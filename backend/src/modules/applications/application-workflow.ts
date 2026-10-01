import type { Db, DbClient } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import { forbidden, notFound } from '../../lib/errors.js';
import { companyIdOf } from '../../middleware/current-user.js';
import type { ApplicationEventType, ApplicationStatus } from '../../types/api.js';
import type { AuthUser } from '../auth/types.js';
import { createNotificationRepository, type NotificationRepository } from '../notifications/notification-repository.js';
import { recordEvent } from '../shared/events.js';
import {
  type ApplicationRepository,
  type ApplicationState,
  createApplicationRepository,
} from './application-repository.js';
import { type ApplicationAction, type Notice, nextStatus } from './application-rules.js';

/**
 * The transition engine: every workflow action locks the application row, checks access and the state machine
 * (`nextStatus`), writes the new state, records exactly one `application_events` row and then runs the action's
 * follow-up (notifications, read model), all in one transaction. The actions themselves live in
 * `application-actions.ts`.
 */

export const APPLICATION_NOT_FOUND = 'Application not found';

export type Authorize = (state: ApplicationState) => void;

export function ownerStudent(user: AuthUser): Authorize {
  return (state) => {
    if (state.studentId !== user.id) throw forbidden('You can only manage your own applications');
  };
}

export function owningCompany(user: AuthUser): Authorize {
  const companyId = companyIdOf(user);
  return (state) => {
    if (state.companyId !== companyId) throw forbidden('You can only manage applications to your own projects');
  };
}

/** The participant check for reads: the owner student or the owning company, depending on the viewer's role. */
export function participant(viewer: AuthUser): Authorize {
  return viewer.role === 'student' ? ownerStudent(viewer) : owningCompany(viewer);
}

/** Re-reads after a write; a miss means the row vanished mid-request (an internal error, not a 404). */
export function loaded<T>(value: T | null): T {
  if (value === null) throw new Error('Application could not be loaded after update');
  return value;
}

export interface TransitionContext {
  readonly state: ApplicationState;
  /** The status `nextStatus` allowed; `write` must store it. */
  readonly next: ApplicationStatus;
  /** `todayIsoDate()` of this request. */
  readonly today: string;
  readonly apps: ApplicationRepository;
  readonly notifications: NotificationRepository;
}

export interface TransitionEvent {
  readonly type: ApplicationEventType;
  readonly note?: string;
}

export interface Transition<T> {
  readonly action: ApplicationAction;
  /** The caller; also the event's actor. */
  readonly actor: AuthUser;
  readonly authorize: Authorize;
  /** Extra state checks after the state machine (e.g. the revision limit). */
  readonly guard?: (state: ApplicationState) => void;
  /** Stores the new state; default: only the status. Runs before the event is recorded. */
  readonly write?: (context: TransitionContext) => Promise<void>;
  readonly event: TransitionEvent | ((state: ApplicationState) => TransitionEvent);
  /** Notifications and the response, after the event. */
  readonly finish: (context: TransitionContext) => Promise<T>;
}

async function perform<T>(client: DbClient, applicationId: string, transition: Transition<T>): Promise<T> {
  const apps = createApplicationRepository(client);
  const state = await apps.findState(applicationId, { lock: true });
  if (!state) throw notFound(APPLICATION_NOT_FOUND);
  transition.authorize(state);
  const next = nextStatus(transition.action, state.status);
  transition.guard?.(state);
  const context: TransitionContext = {
    state,
    next,
    today: todayIsoDate(),
    apps,
    notifications: createNotificationRepository(client),
  };
  await (transition.write ? transition.write(context) : apps.setStatus(applicationId, next));
  const event = typeof transition.event === 'function' ? transition.event(state) : transition.event;
  await recordEvent(client, {
    applicationId,
    actorId: transition.actor.id,
    actorRole: transition.actor.role,
    type: event.type,
    note: event.note ?? '',
  });
  return transition.finish(context);
}

/** Runs one workflow transition in its own transaction with the application row locked FOR UPDATE. */
export function runTransition<T>(db: Db, applicationId: string, transition: Transition<T>): Promise<T> {
  return withTransaction(db, (client) => perform(client, applicationId, transition));
}

export async function notifyCompanyOwner(
  notifications: NotificationRepository,
  state: ApplicationState,
  notice: Notice,
): Promise<void> {
  if (state.companyOwnerId) await notifications.create({ userId: state.companyOwnerId, ...notice });
}

export function notifyStudent(notifications: NotificationRepository, state: ApplicationState, notice: Notice): Promise<void> {
  return notifications.create({ userId: state.studentId, ...notice });
}
