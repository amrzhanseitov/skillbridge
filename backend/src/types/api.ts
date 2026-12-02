/**
 * Response/request DTOs of the public API (v0.0.2). This file mirrors `frontend/src/api/types.ts` (the source of
 * truth, where every field is documented); `test/api-contract.test.ts` fails the typecheck if the two drift apart.
 * The DTOs are grouped by domain in `./contract/*`, like the frontend; always import them from this file.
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
