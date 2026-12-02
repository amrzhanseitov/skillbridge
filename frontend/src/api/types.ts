/**
 * SkillBridge API contract (v0.0.2) — the source of truth for every DTO; see docs/api-contract.md.
 * The backend returns exactly these shapes inside the response envelope. `backend/src/types/api.ts` mirrors them and
 * `backend/test/api-contract.test.ts` fails the typecheck when the two drift apart.
 * Dates: `YYYY-MM-DD` for calendar dates (deadline, dueDate, expiresOn, availableFrom); ISO 8601 for timestamps.
 *
 * The DTOs are grouped by domain in `./contract/*`; always import them from this file. Relative imports in these
 * files carry `.js` because the backend typechecks them under NodeNext resolution (type-only, nothing is bundled).
 * v0.0.2 additions are marked "v0.0.2" in their doc comments. Existing fields keep their name and meaning.
 */
export type * from './contract/common.js';
export type * from './contract/companies.js';
export type * from './contract/projects.js';
export type * from './contract/applications.js';
export type * from './contract/console.js';
export type * from './contract/matching.js';
export type * from './contract/students.js';
export type * from './contract/talent.js';
export type * from './contract/invitations.js';
export type * from './contract/messages.js';
export type * from './contract/notifications.js';
export type * from './contract/assistant.js';
