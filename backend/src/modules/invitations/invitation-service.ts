import type { Db } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import type {
  CompanyInvitation,
  CompanyInvitationList,
  MyApplication,
  MyInvitationsFilter,
  StudentInvitation,
} from '../../types/api.js';
import type { AuthUser } from '../auth/types.js';
import { cancel, invite, listForCompany } from './company-invitations.js';
import type {
  AcceptInvitationInput,
  CompanyInvitationQuery,
  DeclineInvitationInput,
  InviteInput,
} from './invitation-schemas.js';
import { accept, decline, listMine } from './student-invitations.js';

export { INVITATION_NOT_FOUND } from './invitation-rules.js';

/**
 * Direct invitations (docs/api-contract.md, "Invitations"). "Today" is read once per call from Node's
 * `todayIsoDate()` and passed to every query, so the derived `expired` status agrees with `assertAcceptsApplications`.
 */
export interface InvitationService {
  invite(company: AuthUser, projectId: string, input: InviteInput): Promise<CompanyInvitation>;
  listForCompany(company: AuthUser, query: CompanyInvitationQuery): Promise<CompanyInvitationList>;
  cancel(company: AuthUser, invitationId: string): Promise<CompanyInvitation>;
  listMine(student: AuthUser, filter: MyInvitationsFilter): Promise<StudentInvitation[]>;
  accept(student: AuthUser, invitationId: string, input: AcceptInvitationInput): Promise<MyApplication>;
  decline(student: AuthUser, invitationId: string, input: DeclineInvitationInput): Promise<StudentInvitation>;
}

export function createInvitationService(db: Db, today: () => string = todayIsoDate): InvitationService {
  return {
    invite: (company, projectId, input) => invite(db, company, projectId, input, today()),
    listForCompany: (company, query) => listForCompany(db, company, query, today()),
    cancel: (company, invitationId) => cancel(db, company, invitationId, today()),
    listMine: (student, filter) => listMine(db, student, filter, today()),
    accept: (student, invitationId, input) => accept(db, student, invitationId, input, today()),
    decline: (student, invitationId, input) => decline(db, student, invitationId, input, today()),
  };
}
