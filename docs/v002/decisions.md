# v0.0.2 — final decisions (these OVERRIDE `spec.md` wherever they differ)

`spec.md` is the detailed build spec, `critique.md` the staff-engineer review. This file is the orchestrator's final ruling.

## Scope

**Wave 1 (build now):** features 1 (visibility), 2 (applicant signals + match), 3 (Find Talent), 4 (shortlist), 5 (invitations), 6 (messages), 7 (listing hygiene), 9 (workflow: request changes ≤ 2, decline reasons, end engagement, leave project, due dates, events) **without** "replace submission while `submitted`", 10 (student fit: per-card match chip, "Your fit" card, "Recommended for you" strip; marketplace sort = `newest` | `deadline` only), 12 (notification hygiene).

**Wave 2 (after Wave 1 is green):** 8 compare applicants, 11 company brand (logo upload, tagline/HQ/team size, public `/companies/:id`, `CompanyLink` wiring), 13 certificates (`/verify/:code`), 15 activity timeline modal (UI on top of the Wave 1 events endpoint). Their migrations (009 brand, 010 certificates) are written in Foundation so the schema is stable.

**Cut:** marketplace `sort=match`; `GET /company/shortlist/tags` (derive tags on the client); `counterpartLastReadAt`; saved projects (14); notification centre page (16); DNS verification; account settings (v0.0.3).

## Privacy

- `profile_visibility` is `'public' | 'private'` only (no `'companies'` level). DB: `CHECK (NOT (is_discoverable AND profile_visibility = 'private'))`. Drop the redundant `student_profiles_discoverable_idx (user_id)`; index `(is_discoverable) WHERE is_discoverable` or nothing.
- One reach rule, in `modules/shared/privacy.ts`: `companyCanReach` = **NOT blocked AND (discoverable-and-public OR RELATED_TO)**. `RELATED_TO` = the student has a **non-withdrawn application** to one of the company's projects (pending invitations never grant access). Used by invite, shortlist, private-profile access and talent search.
- Private profile: visible to the owner and to companies that are `RELATED_TO`; everyone else → 404 `Student not found`.
- `show_gpa = false` hides GPA from everyone except the owner.
- Demo users: new `users.is_demo BOOLEAN NOT NULL DEFAULT false`; migration sets it for existing `@skillbridge.dev` rows and the seed sets it for demo users. In **production** (`config.env === 'production'`) demo students are excluded from talent search for non-demo companies; in development/test everyone sees them, so the local demo works for real test accounts.
- Opt-in helper text says the truth: "Anyone with a company account can find you and invite you" (companies are not verified yet).
- Unverified companies: InvitationCard and the conversation header show a neutral "Not verified yet" chip plus the safety hint "Never share passwords or pay to get a project." `/companies/:id` shows no "Unverified" pill.

## Invitations

- Store `project_invitations.expires_on DATE` (= invite date + 14 days) and `reopen_count INT NOT NULL DEFAULT 0`. Derived `expired` = `status = 'pending' AND (expires_on < $today OR p.deadline < $today OR p.status <> 'open')`; `$today` always comes from Node `todayIsoDate()` — never mix with SQL `now()`.
- Invite and accept are refused when the company has no owner (`owner_id IS NULL`): 409 `This company can't take new people yet`.
- A cancelled or expired invitation can be reopened **once** (`reopen_count` 0 → 1); a second reopen → 409. The same student is never notified about the same project twice within 7 days (skip the notification, still reopen).
- Quotas (all **409**, never 429 — 429 is only for time-window limiters): pending < 5 (unverified company) / < 30 (verified); unverified companies at most 20 new invitations per rolling 24 h.
- `GET /api/company/invitations?studentId=` also returns `unavailableProjects: { projectId, reason }[]` (already applied / already invited / declined) so the InviteModal can disable those options.
- Talent search with a target project hides students who already have a non-withdrawn application or a pending/accepted invitation for that project.
- Talent page has a third tab **"Invited (N)"** (company-wide invitation list, cancel from there).
- After "Accept & start", the student sees a toast + the Active row shows a "Say hi to {Company}" MessageButton.
- Seed: drop `linear-amir` (Linear has no owner).

## Messages & notifications

- `NotificationList` gains `unreadMessages: number` (unread message threads for the viewer); the TopNav dot and the hamburger dot use it — no extra polling. Thread list is polled (30 s) only on `/messages`; an open thread every 10 s; only while `document.visibilityState === 'visible'`.
- `createOrBump` uses a partial unique index `(user_id, kind, ref_id) WHERE read_at IS NULL AND ref_id IS NOT NULL` and `INSERT … ON CONFLICT … DO UPDATE`.
- Reports: persist + `logger.warn({ messageId, reporterId })`; the student's message menu also offers "Block {Company}" (reuses `company_blocks`).
- All user-written text (messages, invitation messages, decline/end reasons, shortlist notes, motivations) renders through `components/ui/PlainText` (Foundation): plain text, http(s)-only linkify with `href` from `new URL(...)`, `rel="noopener noreferrer nofollow ugc"`, `target="_blank"`, bidi-override characters stripped.

## Application workflow

- No "replace submission while `submitted`" (review race). Submission stays `in_progress` → `submitted` (and `resubmitted` after a change request).
- MatchPill is shown for `applied` applicants (and in Talent / Compare); `in_progress`/`completed` applicants show signals but no match pill.
- `declined` with `acceptedAt` → pill "Ended"; `withdrawn` with `acceptedAt` → "Left". The student's `all` tab and the company applicant list keep withdrawn rows that have `accepted_at` (company group "Left").
- `activeListings` counts `status = 'open' AND deadline >= today` (seed parity 2 holds).
- Recommendation threshold = 40, same as the student MatchPill.
- Review `verifiedSkills` must be a subset of the project skills (case-insensitive) — update `backend/test/application-workflow.test.ts` explicitly for the new rule.
- All existing 409 messages stay word-for-word; export `ALREADY_APPLIED`.
- Foundation extends the application repository: `ApplicationState` gains `durationWeeks, revisionCount, dueDate, source, acceptedAt, reviewedAt`; `ApplyTarget` gains `durationWeeks`; new `markStarted(id, { source, dueDate })` and `declineAllApplied(projectId, reason) → ApplicationState[]`; `createOrReactivate` exported for invitations.
- Migration 008 backfills `application_events` (`applied` at `created_at`, `submitted` at `submissions.submitted_at`, `reviewed` at `reviews.created_at`).

## Seed

- `seedDate(iso)` shifts every seed date by `(todayIsoDate() − 2026-09-24)` days **at seed time** — for the base seed and the v0.0.2 extras — so fresh seeds (e2e, `db:reset`) never expire. `seed.test.ts` asserts relative dates.
- Live DB (`skillbridge`, already seeded): extras run once, guarded by a `seed_runs('v002')` marker row; every insert is `WHERE NOT EXISTS` against real state; message inserts only when the application is still `applied`/`in_progress`; base demo rows are not rewritten.
- One-time notices: students ("New: let companies find you and invite you to projects. Turn it on in Edit profile → Visibility.") and company owners ("New: Find Talent — search verified students and invite them to your projects").

## Infrastructure

- `userRateLimit` keys by `req.auth?.id ?? ipKeyGenerator(req.ip)` (express-rate-limit v8 IPv6 rule); unit-test it built with `env: 'development'`. Move `loadSession` **before** `apiRateLimit` and key the global limiter by user id when a session exists.
- Unverified companies: talent search capped at 300 result cards per rolling 24 h (409 with a clear message).
- `escapeLike` for every ILIKE input (`q`, `university`, skill pre-filter). `parseId` for every path id. Routers mounted at `/api` never call `router.use(...)`.
- Foundation moves reusable UI into `frontend/src/components/ui/` and leaves re-export stubs at the old paths: `Pill`, `ConfirmModal`, `useServerFieldErrors`, `ClampedText`, `DeadlineField`, `SearchBar`, `FilterDropdown`, `FilterMenuPanel`, `ProjectCard`, `AvatarField`, `FormSection`. It also builds `Switch`, `SegmentedControl`, `ChoiceChips`, `Drawer`, `Popover`, `TagInput`, `ProgressBar`, `DueDateLabel`, `PlainText`, `MatchPill`, `SkillEvidenceList`, `CompanyLink` (plain link to `/companies/:id`, used in Wave 2).
- `useUnreadMessagesCount` lives in `frontend/src/api/` (reads the notifications query) so TopNav doesn't import page code.
- **Parallel test isolation:** every track runs backend tests with its own `TEST_DATABASE_URL=postgres://localhost:5432/skillbridge_<track>_test` and `TEST_UPLOADS_DIR=/tmp/skillbridge-<track>-uploads`; `playwright.config.ts` reads `E2E_API_PORT`, `E2E_WEB_PORT`, `E2E_DATABASE_URL` so each track runs e2e on its own ports and DB. Every e2e spec creates its own company/students/project through the API and only reads the seed.
- `backend/test/fixtures.ts`/`helpers.ts` (Foundation) gain builders: `makeDiscoverable`, `blockCompany`, `insertInvitation`, `insertMessage`, `addToShortlist`.
- Nav — student: Projects · My Projects · Messages · Skill Passport · Profile ("For Companies" stays for guests only). Company: Projects · Company Console · Find Talent · Messages · Create Project. Must fit at 1024 px; the unread dot also shows on the hamburger.

## Live data safety

The live DB `skillbridge` holds real accounts (4 non-demo users, 2 real projects). Migrations are additive and must first be applied to a copy restored from `.backups/skillbridge-before-v002.dump` (`pg_restore` into `skillbridge_restore_test`), with per-table row counts compared before/after. Never `db:reset` the live DB.
