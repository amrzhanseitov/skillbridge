import type { Db, Queryable } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { conflict, notFound } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { companyIdOf } from '../../middleware/current-user.js';
import type { MessageThread, ThreadList, ThreadMessage } from '../../types/api.js';
import {
  type ApplicationRepository,
  type ApplicationState,
  createApplicationRepository,
} from '../applications/application-repository.js';
import { APPLICATION_NOT_FOUND, ownerStudent, owningCompany } from '../applications/application-workflow.js';
import type { AuthUser } from '../auth/types.js';
import {
  createNotificationRepository,
  NOTIFICATION_KIND,
  type NotificationRepository,
} from '../notifications/notification-repository.js';
import { loadCompanyRelation } from '../shared/privacy.js';
import { createMessageRepository, type MessageRepository } from './message-repository.js';
import { MESSAGE_NOT_FOUND, messageNotice, OWN_MESSAGE_REPORT, readOnlyReason, type ThreadFacts } from './message-rules.js';
import type { ReportMessageInput, SendMessageInput, ThreadQuery } from './message-schemas.js';

export interface MessageService {
  listThreads(viewer: AuthUser): Promise<ThreadList>;
  getThread(viewer: AuthUser, applicationId: string, query: ThreadQuery): Promise<MessageThread>;
  send(viewer: AuthUser, applicationId: string, input: SendMessageInput): Promise<ThreadMessage>;
  /** Marks the viewer's side read and clears the viewer's message notification for the thread. */
  markRead(viewer: AuthUser, applicationId: string): Promise<void>;
  report(viewer: AuthUser, messageId: string, input: ReportMessageInput): Promise<void>;
}

/** The application of a thread, after checking the viewer takes part in it (404 unknown, 403 outsiders). */
async function participantState(
  apps: ApplicationRepository,
  viewer: AuthUser,
  applicationId: string,
  lock: boolean,
): Promise<ApplicationState> {
  const state = await apps.findState(applicationId, { lock });
  if (!state) throw notFound(APPLICATION_NOT_FOUND);
  const authorize = viewer.role === 'student' ? ownerStudent(viewer) : owningCompany(viewer);
  authorize(state);
  return state;
}

/** Sequential on purpose: `q` may be a transaction client, which runs one query at a time. */
async function threadFacts(
  q: Queryable,
  messages: MessageRepository,
  state: ApplicationState,
  viewer: AuthUser,
): Promise<ThreadFacts> {
  const counts = await messages.counts(state.id);
  const { blocked } = await loadCompanyRelation(q, state.studentId, state.companyId);
  return {
    viewerRole: viewer.role,
    status: state.status,
    companyName: state.companyName,
    companyOwnerId: state.companyOwnerId,
    blocked,
    reviewedAt: state.reviewedAt,
    ...counts,
  };
}

async function getThread(db: Db, viewer: AuthUser, applicationId: string, query: ThreadQuery): Promise<MessageThread> {
  const state = await participantState(createApplicationRepository(db), viewer, applicationId, false);
  const messages = createMessageRepository(db);
  const [counterpart, items, facts] = await Promise.all([
    messages.counterpart(applicationId, viewer.role),
    messages.listMessages(applicationId, viewer.role, query.after ?? null),
    threadFacts(db, messages, state, viewer),
  ]);
  if (!counterpart) throw notFound(APPLICATION_NOT_FOUND);
  const reason = readOnlyReason(facts);
  return {
    applicationId,
    applicationStatus: state.status,
    project: { id: state.projectId, title: state.projectTitle },
    counterpart,
    items,
    canSend: reason === null,
    readOnlyReason: reason,
  };
}

/** One unread notification per thread for the other side; the text never contains the body. */
async function notifyRecipient(notifications: NotificationRepository, state: ApplicationState, sender: AuthUser): Promise<void> {
  const fromStudent = sender.role === 'student';
  const recipientId = fromStudent ? state.companyOwnerId : state.studentId;
  if (!recipientId) return;
  const notice = messageNotice({
    applicationId: state.id,
    projectTitle: state.projectTitle,
    senderName: fromStudent ? state.studentName : state.companyName,
  });
  await notifications.createOrBump({ userId: recipientId, kind: NOTIFICATION_KIND.message, refId: state.id, ...notice });
}

/** Locks the application so two sends cannot both pass the pre-reply guard. */
function send(db: Db, viewer: AuthUser, applicationId: string, input: SendMessageInput): Promise<ThreadMessage> {
  return withTransaction(db, async (client) => {
    const state = await participantState(createApplicationRepository(client), viewer, applicationId, true);
    const messages = createMessageRepository(client);
    const reason = readOnlyReason(await threadFacts(client, messages, state, viewer));
    if (reason) throw conflict(reason);
    const message = await messages.insert({
      applicationId,
      senderId: viewer.id,
      senderRole: viewer.role,
      body: input.body,
    });
    // Replying means the sender has read the thread.
    await messages.markRead(applicationId, viewer.role);
    const notifications = createNotificationRepository(client);
    await notifications.markRefRead(viewer.id, NOTIFICATION_KIND.message, applicationId);
    await notifyRecipient(notifications, state, viewer);
    return message;
  });
}

async function markRead(db: Db, viewer: AuthUser, applicationId: string): Promise<void> {
  await participantState(createApplicationRepository(db), viewer, applicationId, false);
  await createMessageRepository(db).markRead(applicationId, viewer.role);
  await createNotificationRepository(db).markRefRead(viewer.id, NOTIFICATION_KIND.message, applicationId);
}

async function report(db: Db, viewer: AuthUser, messageId: string, input: ReportMessageInput): Promise<void> {
  const messages = createMessageRepository(db);
  const message = await messages.findMessage(messageId);
  if (!message) throw notFound(MESSAGE_NOT_FOUND);
  await participantState(createApplicationRepository(db), viewer, message.applicationId, false);
  if (message.senderRole === viewer.role) throw conflict(OWN_MESSAGE_REPORT);
  const stored = await messages.report(message.id, viewer.id, input.reason);
  if (stored) logger.warn({ messageId: message.id, reporterId: viewer.id }, 'message reported');
}

async function listThreads(db: Db, viewer: AuthUser): Promise<ThreadList> {
  const scopeId = viewer.role === 'student' ? viewer.id : companyIdOf(viewer);
  const [items, unreadTotal] = await Promise.all([
    createMessageRepository(db).listThreads({ role: viewer.role, scopeId }),
    // The same count as NotificationList.unreadMessages, so the nav dot and the inbox always agree.
    createNotificationRepository(db).countUnreadThreads(viewer.id),
  ]);
  return { items, unreadTotal };
}

export function createMessageService(db: Db): MessageService {
  return {
    listThreads: (viewer) => listThreads(db, viewer),
    getThread: (viewer, applicationId, query) => getThread(db, viewer, applicationId, query),
    send: (viewer, applicationId, input) => send(db, viewer, applicationId, input),
    markRead: (viewer, applicationId) => markRead(db, viewer, applicationId),
    report: (viewer, messageId, input) => report(db, viewer, messageId, input),
  };
}
