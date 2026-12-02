# SkillBridge API contract (v0.0.2)

TypeScript shapes live in `frontend/src/api/types.ts` (it re-exports the domain files in `frontend/src/api/contract/`). That file is the source of truth for every DTO named below. `backend/src/types/api.ts` mirrors it, and `backend/test/api-contract.test.ts` fails the typecheck when the two drift apart.

**v0.0.2, "Companies choose people".** New endpoints and rules are marked **NEW** or **CHANGED**. Everything else is unchanged from v0.0.1. The build runs in two waves:
- **W1** (build now): visibility, applicant signals and match, Find Talent, shortlist, invitations, messages, listing hygiene, the workflow changes, student fit, notification hygiene.
- **W2** (after W1 is green): compare applicants (frontend only), company brand and public page, certificates, the activity timeline modal (its endpoint ships in W1).
- **Cut:** marketplace `sort=match`, `GET /api/company/shortlist/tags` (the client derives tags), `counterpartLastReadAt`, replacing a submission while it is `submitted`, saved projects, a notification centre page.

## Conventions

- Base path `/api`. JSON in, JSON out. The frontend dev server proxies `/api` to `http://localhost:4000`.
- Every response uses the envelope `{ success, data, error, meta? }`:
  - success: `{ "success": true, "data": <T>, "error": null }` (+ `meta: { total, page, limit }` for paginated lists)
  - failure: `{ "success": false, "data": null, "error": { "code", "message", "details"? } }`; `details` is `FieldIssue[]` for validation errors.
- Auth: httpOnly cookie `sb_session` (SameSite=Lax). State-changing requests must carry an allowed `Origin`.
- Status codes: 200 OK, 201 created, 400 `VALIDATION_ERROR`, 401 `UNAUTHORIZED` (not signed in), 403 `FORBIDDEN` (wrong role / not the owner), 404 `NOT_FOUND`, 409 `CONFLICT` (duplicate, invalid state transition, or a state quota), 429 `RATE_LIMITED`, 503 `SERVICE_UNAVAILABLE` (the serverless API could not start, e.g. the database is unreachable, or the AI assistant has no model or its provider failed; retry shortly).
- **CHANGED:** 409 covers every state limit (pending invitations, daily invitations, shortlist size, pending applications, revision rounds, the daily Talent card cap). 429 is only for time-window rate limiters.
- IDs are UUIDs. Every path id goes through `parseId`, so a malformed UUID in a path is a 404 (never a 500). A malformed UUID in a query or body is a 400.
- Every body and query is validated with zod. Unknown enum values are a 400. Query booleans are sent as `true` / `false`.
- `deadline`, `dueDate`, `expiresOn` and `availableFrom` are calendar dates `YYYY-MM-DD`; timestamps are ISO strings.
- **"Today"** always means Node's `todayIsoDate()`, passed into SQL as a parameter. SQL never compares dates with `now()` or `CURRENT_DATE`.
- **All user-written text is plain text:** messages, invitation messages, decline/end/leave reasons, change requests, shortlist notes, motivations and feedback. The UI renders it through `components/ui/PlainText`, which links only http(s) URLs.
- Routers mounted at `/api` declare full sub-paths and guard each route individually. They never call `router.use(...)`, so guards cannot leak onto routers mounted after them.
- Existing 409 messages stay word-for-word. New messages are listed in their sections.

### Rate limits

| Limiter | Key | Window | Limit (production) | Applies to |
|---|---|---|---|---|
| `authRateLimit` | IP | 15 min | 30 | `register`, `login`, `password` under `/api/auth` |
| `apiRateLimit` **CHANGED** | user id when a session exists, else `ipKeyGenerator(req.ip)` (runs after `loadSession`) | 15 min | 3000 | all of `/api` |
| `userRateLimit` **NEW**: Talent | user id (IP fallback via `ipKeyGenerator`) | 15 min | 120 | every `/api/company/talent*` and `/api/company/shortlist*` route |
| `userRateLimit`: invite | user id | 15 min | 30 | `POST /api/company/projects/:id/invitations` |
| `userRateLimit`: send message | user id | 10 min | 30 | `POST /api/applications/:id/messages` |
| `userRateLimit`: report | user id | 60 min | 10 | `POST /api/messages/:id/report` |
| `userRateLimit`: AI assistant | user id | 10 min | 20 | `POST /api/assistant/chat` |

All limiters are skipped in tests. Over the limit: 429 `Too many requests, please try again in a few minutes`.

## Shared rules (NEW)

### Reach rule (privacy)

`companyCanReach(company, student)` in `backend/src/modules/shared/privacy.ts` is the only reach rule:

> **NOT blocked** (no `company_blocks` row for the pair) **AND** (the student is discoverable **OR** `RELATED_TO` the company)

- `RELATED_TO`: the student has a non-withdrawn application to one of the company's projects. Pending invitations never grant access.
- Discoverable profiles are always public: the database enforces `CHECK (NOT (is_discoverable AND profile_visibility = 'private'))`.
- Used by: invite (check 4), shortlist (`PUT` and the visible rows of `GET`), and private-profile access.
- Talent search uses only the discoverable branch: never blocked, and opted-in students only. Being related alone never puts a student into search results.
- **Demo users** (`users.is_demo`): when `config.env === 'production'`, demo students are left out of Talent search for companies that are not demo companies. In development and test everyone sees them.
- A company never receives a student's email. `showGpa = false` hides GPA from everyone except the owner. Shortlist notes and tags appear only in the `/api/company/shortlist*` responses.

### Matching (`modules/shared/match-rules.ts`)

```
norm(s)           = trim, collapse spaces, lowercase
skillKeys(s)      = unique([norm(s), ...norm(s).split(/\s*(?:&|\/|,|\+|\band\b)\s*/).filter(Boolean)])
                    e.g. "React & TypeScript" → ["react & typescript", "react", "typescript"]
skillsMatch(a, b) = skillKeys(a) ∩ skillKeys(b) ≠ ∅

scoreMatch(targetSkills, selfSkills, verified[]) → MatchBreakdown | null
  targets = targetSkills de-duplicated case-insensitively; empty → null
  per target t: verified      if some verified skill v matches t (pick the highest projectCount, then averageRating)
                self_reported else if some self-reported skill matches t
                missing       otherwise
  credit: verified with averageRating ≥ 4.0 → 1.0 | verified < 4.0 → 0.8 | self_reported → 0.4 | missing → 0
  score  = round(100 × Σcredit / targets.length)
  label  = ≥ 80 'strong' | 50–79 'good' | < 50 'partial'
```

- Verified evidence comes from reviews of completed applications, per `(student, lower(skill))`: `projectCount` = distinct applications, `averageRating` = the average rating rounded to one decimal.
- Students see match chips only at a score of 40 or more; recommendations use the same threshold. Companies see every score.
- Seed personas: Amir vs DataPulse FastAPI → 100 strong; Amir vs Stripe UI Redesign → 10 partial; Alex vs Brex dashboard → 47 partial; Amir vs Linear Sentiment → 33.

### Invitation expiry (derived)

- `project_invitations.expires_on` is stored as the invite date (or the reopen date) + 14 days.
- A `pending` invitation **reads as** `expired` when `expires_on < $today OR p.deadline < $today OR p.status <> 'open'`. `expired` is never stored.
- `expiresOn` in DTOs = the earlier of `expires_on` and the project deadline. It is the last day the invitation can be accepted.

### Due dates

`dueDateFor(today, durationWeeks) = today + 7 × durationWeeks`. It is set on accept and on "Accept & start". A change request moves it to `GREATEST(due_date, today + 7)`.

## Auth

| Method | Path | Auth | Body | Response `data` |
|---|---|---|---|---|
| POST | `/api/auth/register` | — | `RegisterInput` | `{ user: AuthUser }` (201) |
| POST | `/api/auth/login` | — | `LoginInput` | `{ user: AuthUser }` |
| POST | `/api/auth/logout` | — | — | `{ ok: true }` |
| GET | `/api/auth/me` | any | — | `{ user: AuthUser }` or 401 |
| POST | `/api/auth/password` **NEW** | any | `ChangePasswordInput` | `SignedOutSessions` |
| POST | `/api/auth/logout-others` **NEW** | any | — | `SignedOutSessions` |

Registering as `student` creates an empty `student_profiles` row. Registering as `company` creates a `companies` row owned by the user.

Account settings (`/account` in the frontend, both roles):

- `password` checks `currentPassword` (wrong → 400 `VALIDATION_ERROR`, details `[{ field: 'currentPassword', message: 'Current password is incorrect' }]`). `newPassword` follows the register rules (8–128) and must differ from the current one (400 on `newPassword`: `Choose a password different from the current one`). On success the hash is replaced and every **other** session of the user is deleted in the same transaction; the current session stays signed in.
- `logout-others` deletes every other session of the user and keeps the current one.
- Both answer `{ signedOutSessions: number }`, the number of sessions that ended.

## Projects (public)

| Method | Path | Auth | Notes | Response `data` |
|---|---|---|---|---|
| GET | `/api/projects` | optional **CHANGED** | query `ProjectListQuery` | `ProjectSummary[]` + `meta` |
| GET | `/api/projects/filters` | — | | `ProjectFilters` |
| GET | `/api/projects/recommended` **NEW** | student | query `limit` 1–12 (default 6); declared before `/:id` | `RecommendedProject[]` |
| GET | `/api/projects/:id` | optional | | `ProjectDetails` |

`GET /api/projects` rules:
- **CHANGED:** only `status = 'open'` listings whose `deadline >= today`.
- `q` (trimmed, max 100 chars, `escapeLike`): case-insensitive match on title, company name, category, or any skill.
- `skill`: the project contains that skill (case-insensitive).
- `duration`: `short` = 1–3 weeks, `medium` = 4–6, `long` = 7+.
- `paid`: `paid` → `is_paid = true`, `unpaid` → false. `format`: exact work format.
- **NEW** `sort`:
  - `newest` (default): `created_at DESC`, tie-break `id`;
  - `deadline`: `deadline ASC`, then `created_at DESC`, then `id`;
  - anything else, including the cut `match`, → 400.
- **NEW:** for a signed-in student every item carries `match`, the student's fit, scored in TypeScript for the returned page. For anonymous visitors and companies the field is absent.
- `page` ≥ 1 (default 1), `limit` 1–50 (default 12). Invalid query values → 400.

`GET /api/projects/filters` **CHANGED:** skills come only from open listings whose deadline has not passed.

`GET /api/projects/recommended` **NEW**:
- Anonymous → 401; company → 403.
- Candidates: open, `deadline >= today`, no non-withdrawn application by the student, and a score of 40 or more.
- Sort: score desc, then deadline asc, then `created_at` desc, then `id`.

`GET /api/projects/:id`:
- Returns closed and expired projects too, so shared links keep working.
- `myApplication` is filled only for a signed-in student who has a non-withdrawn application.
- `applicantCount` counts applications that are not `withdrawn`.
- **NEW** `match`: the signed-in student's fit; null for anonymous visitors and companies.
- **NEW** `myInvitation`: the signed-in student's pending, not expired invitation to this project, otherwise null. While it is set, the page shows the "{Company} invited you" banner instead of Apply.

## Applications

| Method | Path | Auth | Body | Response `data` |
|---|---|---|---|---|
| POST | `/api/projects/:id/applications` | student | `ApplyInput` | `{ application: MyApplication }` (201) |
| GET | `/api/me/applications` | student | query `tab` = `MyApplicationsTab` (default `all`) | `MyApplication[]` |
| GET | `/api/applications/:id` | owner student or owning company | | `{ application: MyApplication \| CompanyApplicant }` (student gets `MyApplication`, company gets `CompanyApplicant`) |
| POST | `/api/applications/:id/withdraw` | owner student | — | `{ application: MyApplication }` |
| POST | `/api/applications/:id/submission` | owner student | `SubmitDeliverablesInput` | `{ application: MyApplication }` |
| POST | `/api/applications/:id/accept` | owning company | — | `{ applicant: CompanyApplicant }` |
| POST | `/api/applications/:id/decline` **CHANGED** | owning company | optional `DeclineInput` (an empty body still works) | `{ applicant: CompanyApplicant }` |
| POST | `/api/applications/:id/request-changes` **NEW** | owning company | `RequestChangesInput` | `{ applicant: CompanyApplicant }` |
| POST | `/api/applications/:id/end` **NEW** | owning company | `EndEngagementInput` | `{ applicant: CompanyApplicant }` |
| POST | `/api/applications/:id/leave` **NEW** | owner student | `LeaveProjectInput` | `{ application: MyApplication }` |
| POST | `/api/applications/:id/review` | owning company | `ReviewInput` | `{ applicant: CompanyApplicant }` |
| GET | `/api/applications/:id/events` **NEW** | owner student or owning company | — | `ApplicationEvent[]` (oldest first) |

Unknown or malformed ids → 404 `Application not found`. The wrong student or company → 403.

### State machine (CHANGED)

Anything not drawn here → 409 `CONFLICT` with a clear message.

```
applied ──accept (company)──▶ in_progress ──submit──▶ submitted ──review (company)──▶ completed
   │                            │   ▲                     │
   │                            │   └──request changes────┘   (company, max 2 rounds; the submission row is kept)
   │                            ├──end (company, reason required)──▶ declined    shown as "Ended" (acceptedAt is set)
   │                            └──leave (student)─────────────────▶ withdrawn   shown as "Left"  (acceptedAt is set)
   ├──decline (company, optional reason)──▶ declined
   └──withdraw (student)──▶ withdrawn ──apply again──▶ applied   (all v0.0.2 fields reset)

invitation   pending ──Accept & start (student)──▶ application in_progress   (source 'invitation', dueDate set)
             pending ──decline (student)──▶ declined        pending ──cancel (company)──▶ cancelled
             pending ──expiresOn or deadline passed, or listing closed──▶ expired   (derived, never stored)
             cancelled | expired ──re-invite (only once)──▶ pending
```

- Every transition runs inside one transaction with the application row locked `FOR UPDATE`. `nextStatus` stays the single source of truth; `Transition.from` becomes a list.
- Every successful transition writes exactly one `application_events` row. The actor is the caller.
- New transition refusals use the existing format `{rule} (this application is {status}).`:
  - request changes: "Changes can only be requested on submitted work";
  - end: "Only projects in progress can be ended";
  - leave: "You can only leave a project that is in progress".

| Action | From → to | Event `type` (`note`) |
|---|---|---|
| apply / apply again | — / withdrawn → applied | `applied` |
| accept | applied → in_progress | `accepted` |
| Accept & start (invitation) | — / withdrawn → in_progress | `invitation_accepted` |
| decline | applied → declined | `declined` (reason) |
| close with `declinePending` | applied → declined | `declined` (`The company closed this listing`) |
| withdraw | applied → withdrawn | `withdrawn` |
| submit | in_progress → submitted | `submitted`, or `resubmitted` when `revisionCount > 0` |
| request changes | submitted → in_progress | `changes_requested` (note) |
| end | in_progress → declined | `engagement_ended` (reason) |
| leave | in_progress → withdrawn | `left` (reason) |
| review | submitted → completed | `reviewed` |

### Rules

- **Apply.** Checks, in this order:
  1. unknown project → 404 `Project not found`;
  2. project closed → 409 `This project is closed and no longer accepts applications`;
  3. deadline passed → 409 `The application deadline for this project has passed`;
  4. a non-withdrawn application exists → 409 `You have already applied to this project` (exported as `ALREADY_APPLIED`);
  5. **NEW:** a pending, not expired invitation for this project exists → 409 `You're invited to this project, so accept the invitation instead`;
  6. **NEW:** the student already has 10 applications in `applied` status → 409 `You have 10 pending applications. Wait for replies or withdraw one`.

  `motivation` is 0–2000 chars (trimmed). A `withdrawn` application is reset to `applied`: new motivation, submission and review cleared, and (**NEW**) `source = 'marketplace'`, `accepted_at = null`, `due_date = null`, `revision_count = 0`, `decision_reason = ''`. A unique-index race also returns `ALREADY_APPLIED`.
- **Accept** (**CHANGED**): sets `accepted_at = now()` and `due_date = dueDateFor(today, durationWeeks)`.
- **Decline** (**CHANGED**): the optional `reason` (0–500, trimmed) is stored in `decision_reason` and shown to the student as "Feedback from {Company}".
- **Request changes** (**NEW**): `note` is 10–2000 chars (trimmed).
  - `revisionCount >= 2` → 409 `Revision limit reached (2 rounds), so please review the work`.
  - Otherwise it increments `revision_count` and sets `due_date = GREATEST(due_date, today + 7)`.
  - The student sees `lastChangeRequest` and a "Resubmit" action.
- **End engagement** (**NEW**): `reason` is 10–500 chars, stored in `decision_reason`.
- **Leave** (**NEW**): `reason` is 0–500 chars, stored only as the event note. `decision_reason` stays the company's.
- **Submission:**
  - `linkUrl` must be an `http(s)` URL of at most 500 chars; `notes` 0–2000 chars.
  - Only from `in_progress`. Replacing a submission while it is `submitted` is cut.
  - The first submission creates the `submissions` row. A resubmission after a change request replaces its link, notes and `submitted_at`.
- **Review** (**CHANGED**):
  - `rating` 1–5 (rounded to one decimal); `feedback` 1–2000 chars.
  - `verifiedSkills`: 0–10 unique strings of 1–40 chars. Every entry must match one of the project's skills case-insensitively, else 400 on field `verifiedSkills`: `Verified skills must be skills of this project`. The project's spelling is stored.
  - Omitted `verifiedSkills` → all of the project's skills.
  - Every review gets a unique 12-character `certificateCode` (**W2** UI).
- **Tabs** for `GET /api/me/applications`, ordered by `updated_at DESC`:
  - `all` = every status except `withdrawn`, **plus** withdrawn rows that have `accepted_at` (left projects, **CHANGED**);
  - `active` = `applied` + `in_progress`;
  - `submitted`;
  - `completed`.
- **Pills:** `declined` with `acceptedAt` reads "Ended"; `withdrawn` with `acceptedAt` reads "Left".
- **Workflow fields** (`ApplicationWorkflowFields`, on both `MyApplication` and `CompanyApplicant`, **NEW**):
  - `source`, `acceptedAt`, `dueDate`, `revisionCount`, `decisionReason`;
  - `lastChangeRequest` = the latest `changes_requested` event while the status is `in_progress` and `revision_count > 0`, otherwise null.
- **Events** (`GET /api/applications/:id/events`): oldest first. Pre-v0.0.2 applications have backfilled events (`applied` at `created_at`, `submitted` at `submissions.submitted_at`, `reviewed` at `reviews.created_at`, with `actorRole: null`).

## Invitations (NEW, W1)

Mounted with `app.use('/api', createInvitationRouter(...))`.

| Method | Path | Auth | Request | Response `data` |
|---|---|---|---|---|
| POST | `/api/company/projects/:id/invitations` | company, `userRateLimit(15 min, 30)` | `InviteInput` | `{ invitation: CompanyInvitation }` (201, also for a reopen) |
| GET | `/api/company/invitations` | company | query `CompanyInvitationQuery` | `CompanyInvitationList` |
| POST | `/api/company/invitations/:id/cancel` | company | — | `{ invitation: CompanyInvitation }` |
| GET | `/api/me/invitations` | student | query `status` = `MyInvitationsFilter` (default `all`) | `StudentInvitation[]` |
| POST | `/api/invitations/:id/accept` | student | `AcceptInvitationInput` | `{ application: MyApplication }` |
| POST | `/api/invitations/:id/decline` | student | `DeclineInvitationInput` | `{ invitation: StudentInvitation }` |

**Invite: checks, in this order.**
1. The project belongs to the caller's company, else 404 `Project not found`.
2. The company has an owner, else 409 `This company can't take new people yet`.
3. The project is `open` and its deadline has not passed, else 409 with the Apply messages (checks 2 and 3 there).
4. The target is a student and `companyCanReach`, else 404 `Student not found`. A block also looks like a 404.
5. The student has a non-withdrawn application to this project → 409 `This student already applied, so review their application instead`.
6. An invitation for this (project, student) already exists:
   - `pending` (not expired) → 409 `You already invited this student to this project`;
   - `declined` → 409 `This student declined this invitation`;
   - `accepted` → 409 `This student already accepted an invitation to this project`;
   - `cancelled` or derived `expired` with `reopen_count = 0` → the row is reopened: status `pending`, the new message, `created_at = now()`, `expires_on = today + 14`, response fields cleared, `reopen_count = 1`;
   - `cancelled` or `expired` with `reopen_count >= 1` → 409 `You can re-invite a student to the same project only once`.
7. **Quotas** (409, never 429):
   - pending, not expired invitations must stay below `limit` (5 unverified, 30 verified), else `You have {limit} pending invitations. Wait for replies or cancel one`;
   - an unverified company can send or reopen at most 20 invitations per rolling 24 hours, else `Unverified companies can send up to 20 invitations a day. Try again tomorrow`.

`message` is trimmed plain text, 0–1000 chars.

The student is notified with `{Company} invited you to {Project}` → `/my-projects?tab=invitations` (`kind = 'invitation'`). The notification never contains the message. If the same student was already notified about the same project in the last 7 days, the notification is skipped but the invitation is still reopened.

**Accept (one transaction).**
1. Lock the invitation `FOR UPDATE`. Not the caller's invitation → 404 `Invitation not found`.
2. Not pending, or expired → 409 `This invitation is no longer open`.
3. The company has no owner → 409 `This company can't take new people yet`.
4. `findApplyTarget` (the project row `FOR SHARE`), then `assertAcceptsApplications` (the Apply messages).
5. `createOrReactivate`, with `motivation` 0–2000 chars: a non-withdrawn application → 409 `You have already applied to this project`; a withdrawn one is reactivated; otherwise a new one is created.
6. `markStarted(id, { source: 'invitation', dueDate: dueDateFor(today, weeks) })` sets `in_progress` and `accepted_at = now()`.
7. Event `invitation_accepted` (actor: student).
8. The invitation becomes `accepted` with `application_id` and `responded_at` set.
9. The owner is notified: `{Student} accepted your invitation to {Project}` → `/company/projects/:id`.

A unique-index race with a normal apply → 409 `You have already applied to this project`. The UI then shows a toast and a "Say hi to {Company}" MessageButton on the Active row.

**Decline:**
- The invitation must be pending and not expired, else 409 `This invitation is no longer open`. Another student's invitation → 404.
- `reason` is an optional `InvitationDeclineReason`, visible in `CompanyInvitation.declineReason`.
- `blockCompany: true` also inserts into `company_blocks` (`ON CONFLICT DO NOTHING`).
- The owner is notified: `{Student} declined your invitation to {Project}` → `/company/projects/:id`. A block is never disclosed.

**Cancel:**
- The invitation's project must belong to the caller's company, else 404 `Invitation not found`.
- Only a pending, not expired invitation can be cancelled, else 409 `Only pending invitations can be cancelled`.
- It sets `cancelled` and `responded_at = now()`. The student is not notified; their card reads "Withdrawn by company".

**Lists:**
- `GET /api/company/invitations`:
  - company-wide, which feeds the Talent "Invited (N)" tab and the project page "Invited" group;
  - filters `projectId`, `studentId` and `status` (derived status);
  - newest first (`created_at DESC`, then `id`);
  - `quota` is always returned.
- `unavailableProjects` (only with `studentId`, otherwise `[]`): the caller's projects that the InviteModal must disable for that student. The first matching reason wins:
  1. `already_applied`: a non-withdrawn application;
  2. `already_invited`: a pending (not expired) or accepted invitation;
  3. `declined`;
  4. `reinvite_limit`: cancelled or expired and already reopened once.
- `GET /api/me/invitations`: pending (not expired) invitations first by `created_at DESC`, then the rest by `COALESCE(responded_at, created_at) DESC`. `status=pending` returns only pending, not expired invitations.

**Cross-module rules:**
- Apply refuses while an open invitation exists (Apply check 5).
- `ProjectDetails.myInvitation` carries the open invitation.
- Talent search with a target project hides students who were already invited to it.

## Talent and shortlist (NEW, W1)

Mounted with `app.use('/api/company', createTalentRouter(...))`. Every route has `requireAuth('company')` and `userRateLimit(15 min, 120)`. Anonymous → 401, students → 403.

| Method | Path | Request | Response `data` |
|---|---|---|---|
| GET | `/api/company/talent` | query `TalentQuery` | `TalentCard[]` + `meta` |
| GET | `/api/company/talent/filters` | — | `TalentFilters` |
| GET | `/api/company/shortlist` | query `ShortlistQuery` | `ShortlistEntry[]` |
| GET | `/api/company/shortlist/marks` | — | `ShortlistMark[]` (drives the bookmark toggle and "Your note" everywhere) |
| PUT | `/api/company/shortlist/:studentId` | `ShortlistInput` | `{ entry: ShortlistMark }` (idempotent upsert) |
| DELETE | `/api/company/shortlist/:studentId` | — | `{ ok: true }` (idempotent) |

**Talent search rules:**
- **Candidates:** `u.role = 'student'`, discoverable, and not blocked by the caller (the discoverable branch of the reach rule), plus the demo-user rule.
- **SQL filters** (every ILIKE input goes through `escapeLike`):
  - `q`: at most 100 chars; ILIKE on name, headline and university.
  - `university`: at most 160 chars; ILIKE contains.
  - `availableNow`: `available_from IS NULL OR available_from <= $today`.
  - `minRating` (1–5): the average rating over completed reviews must be at least this; students without reviews are excluded.
  - Skill pre-filter: a broad ILIKE on self-reported or verified skills.
- **Exact skill logic (TypeScript, `skillsMatch`):**
  - `skills` is a comma list of at most 5 entries, each at most 40 chars; the student must have at least one of them.
  - `verifiedOnly` with a target: at least one target skill must be verified.
  - `verifiedOnly` without a target: at least one completed project.
- **Target:**
  - `forProject` must be one of the caller's projects, else 404 `Project not found`; a malformed id → 400. Its skills are the target, and students who already have a non-withdrawn application or a pending/accepted invitation for it are hidden.
  - Otherwise the `skills` list is the target.
  - Otherwise `signals.match` is null.
- **Sort:**
  - `match` (the default with a target): score desc, then `averageRating` desc with nulls last, then `completedProjects` desc, then `id`. Without a target it falls back to `rating`.
  - `rating` (the default without a target): `averageRating` desc with nulls last, then `completedProjects` desc, then `id`.
  - `verified`: verified skill count desc, then `id`.
  - `newest`: `u.created_at` desc, then `id`.
- **Pagination:** `page` ≥ 1; `limit` 1–24 (default 12; `limit=25` → 400). `meta.total` is counted after the TypeScript filters. At most 1,000 candidates are fetched; hitting the cap is logged.
- **`relation`:**
  - the latest invitation from the caller to this student (any project, derived status);
  - the latest non-withdrawn application of this student to any of the caller's projects, with `rating` when completed.
- **Cards never contain** email, GPA or shortlist notes. `signals.availability` is `{ null, null }` unless the student is discoverable, which search results always are.
- **Daily cap:** an unverified company that has been served 300 or more cards in the last 24 hours gets 409 `Unverified companies can view up to 300 student cards a day. Try again tomorrow`.

**Filters:**
- `skills`: distinct self-reported and verified skills among the students the caller can find in search, letter case merged, most frequent first, at most 40.
- `universities`: the top 30.

**Shortlist rules:**
- `PUT`: the student must be one the caller `companyCanReach`. Otherwise, and for company or unknown ids, → 404 `Student not found`.
- `note` is trimmed, 0–2000 chars.
- `tags`: 0–8, each trimmed and 1–24 chars, unique case-insensitively; otherwise 400.
- Omitted fields keep their current value; a new row starts with `''` and `[]`.
- At most 200 rows per company. Adding the 201st → 409 `Your shortlist is full (200)`.
- `GET /shortlist` and `GET /shortlist/marks` return only rows whose student the caller can currently reach. Hidden rows and their notes are kept and reappear when the student is reachable again.
- `GET /shortlist`: newest added first. `tag` is an exact, case-insensitive match; `q` matches the student name with ILIKE. `signals.match` is null. The client derives the tag filter from the rows.
- Notes and tags never appear in any `/api/students/*`, `/api/me/*`, `/api/projects/*` or student-facing response.

## Messages (NEW, W1)

Mounted with `app.use('/api', createMessageRouter(...))`. There is one thread per application.
- Participants are the owner student and the owning company, checked with `findState` + `ownerStudent` / `owningCompany`.
- Anyone else → 403. An unknown application → 404 `Application not found`.

| Method | Path | Auth | Request | Response `data` |
|---|---|---|---|---|
| GET | `/api/messages/threads` | any signed-in user | — | `ThreadList` (threads with at least 1 message, newest last message first) |
| GET | `/api/applications/:id/messages` | participant | query `after?` (ISO timestamp) | `MessageThread` (oldest first, latest 200; with `after`, only newer items) |
| POST | `/api/applications/:id/messages` | participant, `userRateLimit(10 min, 30)` | `SendMessageInput` | `{ message: ThreadMessage }` (201) |
| POST | `/api/applications/:id/messages/read` | participant | — | `{ ok: true }` |
| POST | `/api/messages/:id/report` | participant of that thread, `userRateLimit(60 min, 10)` | `ReportMessageInput` | `{ ok: true }` (idempotent per reporter) |

**Rules:**
- `body` is trimmed plain text, 1–2000 chars, else 400.
- `canSend` is false with this `readOnlyReason` (the first match wins):
  1. status `declined` or `withdrawn` → `This conversation is closed`;
  2. the student has blocked the company → `This conversation is closed` (both sides, until the student unblocks);
  3. status `completed` and the review is more than 30 days old → `Conversations close 30 days after completion`;
  4. the company has no owner → `{Company} doesn't have an active SkillBridge account yet`;
  5. the sender is the student, status is `applied`, the student already sent a message and the company has sent none → `Wait for {Company} to reply before sending another message`.
- `POST` while `!canSend` → 409 with that reason.
- `mine` = `sender_role` equals the viewer's role.
- `unreadCount` = messages from the other side newer than the `last_read_at` of your side (`application_thread_reads`, per role).
- `ThreadList.unreadTotal` = threads with `unreadCount > 0`.
- Reading a thread with `GET` does not mark it read; the client calls `POST …/read`.
- `read` upserts your side's `last_read_at` and runs `markRefRead(user, 'message', applicationId)`. Sending also marks the thread read for the sender's side.
- On send, the recipient (the student, or the company owner) is notified with `createOrBump(kind = 'message', refId = applicationId)`:
  - text `New message from {Company name | Student full name} about {Project}`;
  - link `/messages?application=:id`;
  - one unread notification per thread; it never contains the body.
- **Counterpart:**
  - for a student viewer: the company, with its logo as `avatarUrl` and its `CompanySummary`;
  - for a company viewer: the student, with `studentId`;
  - an unverified company shows "Not verified yet" plus the safety hint "Never share passwords or pay to get a project."
- **Report:**
  - `reason` is 0–500 chars;
  - reporting your own message → 409 `You can't report your own message`;
  - the report is persisted and logged with `logger.warn({ messageId, reporterId })`;
  - the student's message menu also offers "Block {Company}" (`PUT /api/me/blocks/:companyId`).
- **Polling:**
  - the thread list every 30 s, only on `/messages`;
  - an open thread every 10 s, with `after`;
  - both only while `document.visibilityState === 'visible'`;
  - the nav dot reads `NotificationList.unreadMessages`, so it adds no polling of its own.

## Notifications (any signed-in user)

| Method | Path | Response `data` |
|---|---|---|
| GET | `/api/notifications` | `NotificationList` (latest 20; **CHANGED:** plus `unreadMessages`) |
| POST | `/api/notifications/read-all` | `{ unreadCount: 0 }` |
| POST | `/api/notifications/:id/read` **NEW** | `{ unreadCount }` (idempotent; someone else's or an unknown id → 404 `Notification not found`) |

- **CHANGED:** opening the bell no longer marks everything read. Clicking an item marks that item read; "Mark all as read" stays.
- `unreadMessages` = message threads with unread messages for the viewer (the same number as `ThreadList.unreadTotal`). The TopNav dot and the hamburger dot use it.
- `createOrBump` keeps one unread row per `(user_id, kind, ref_id)`, using a partial unique index `WHERE read_at IS NULL AND ref_id IS NOT NULL` and `INSERT … ON CONFLICT … DO UPDATE` (new message, `created_at = now()`). Items keep their v0.0.1 fields; `kind` and `ref_id` are not exposed.

Notifications are created on (v0.0.1):
- apply (to the company owner);
- accept, decline and review (to the student);
- submission (to the company owner).

**New in v0.0.2:**

| Trigger | Recipient | Text | Link |
|---|---|---|---|
| invite or reopen (at most once per student and project in 7 days) | student | `{Company} invited you to {Project}` | `/my-projects?tab=invitations` |
| invitation accepted | company owner | `{Student} accepted your invitation to {Project}` | `/company/projects/:id` |
| invitation declined | company owner | `{Student} declined your invitation to {Project}` | `/company/projects/:id` |
| message sent (coalesced per thread) | the other side | `New message from {Name} about {Project}` | `/messages?application=:id` |
| decline with a reason | student | `{Company} declined your application for {Project}, see their feedback` | `/my-projects?tab=all` |
| request changes | student | `{Company} requested changes on {Project}` | `/my-projects?tab=active` |
| end engagement | student | `{Company} ended the engagement on {Project}` | `/my-projects?tab=all` |
| leave | company owner | `{Student} left {Project}` | `/company/projects/:id` |
| resubmission | company owner | `{Student} resubmitted deliverables for {Project}` | `/company/projects/:id` |
| close with `declinePending` | each declined student | `{Company} closed {Project}, the position has been filled` | `/my-projects?tab=all` |
| one-time notice (migration) | every student | `New: let companies find you and invite you to projects. Turn it on in Edit profile → Visibility.` | `/profile/edit#visibility` |
| one-time notice (migration) | every company owner | `New: Find Talent — search verified students and invite them to your projects` | `/company/talent` |

## AI assistant (any signed-in user)

| Method | Path | Response `data` |
|---|---|---|
| POST | `/api/assistant/chat` | `AssistantReply` `{ reply }` |

- Body `AssistantChatInput`: `messages` 1-20 items, oldest first, each `{ role: 'user' | 'assistant', text }` with 1-2000 chars. The client cannot send a `system` message (400).
- The server forwards the conversation to any OpenAI-compatible chat API (`AI_BASE_URL`/chat/completions, model `AI_MODEL`, key `AI_API_KEY`; defaults: OpenRouter, `google/gemma-4-31b-it:free`). The system prompt adds the user's role, first name and SkillBridge facts from the session, never from the body. The model sees no database data.
- The chat widget and the "Draft with AI" buttons (motivation in Apply, description in Create Project) both use this endpoint.
- 503 `SERVICE_UNAVAILABLE`: `The AI assistant is not configured on this server yet.` (no `AI_API_KEY`), `The free AI limit is used up for now. Please try again later.` (provider 429), `The AI assistant is unavailable right now. Please try again in a minute.` (any other provider failure or a 25 s timeout).

## Company console (company role only)

| Method | Path | Body | Response `data` |
|---|---|---|---|
| GET | `/api/company/dashboard` | — | `CompanyDashboard` |
| GET | `/api/company/projects` | — | `CompanyProjectRow[]` (all statuses, newest first) |
| POST | `/api/company/projects` | `CreateProjectInput` | `{ project: ProjectDetails }` (201) |
| GET | `/api/company/projects/:id` | — | `CompanyProjectDetails` (404 if the project belongs to another company) |
| PATCH | `/api/company/projects/:id` **CHANGED** | `UpdateProjectInput` | `{ project: ProjectDetails }` |
| PATCH | `/api/company/profile` | `UpdateCompanyInput` | `{ company: CompanyDetails }` |

**Dashboard:**
- `activeListings` (**CHANGED**) = open projects whose `deadline >= today`, so the seed parity of 2 holds.
- `totalApplications` = non-withdrawn applications across all company projects.
- `completedVerifications` = reviews written by the company.
- `activeProjects` = open projects, newest first; expired ones are included and flagged by `isExpired`.
- `recentApplicants` (**CHANGED**) = the latest `applied` applications as `RankedApplicant`, each matched against its own project, max 5.
- `reviewQueue` (**NEW**) = `submitted` applications across all projects, oldest submission first (`submitted_at ASC`, then `id`), max 5.

`CompanyProjectRow.isExpired` (**NEW**) = `status === 'open' && deadline < today`. The console shows "Expired · Extend deadline".

**Project page:**
- `applicants` in `CompanyProjectDetails` are `RankedApplicant`s, built with one `loadTalentProfiles` call and `buildSignals` against the project's skills.
- They exclude `withdrawn`, except (**CHANGED**) withdrawn rows with `accepted_at`, which form the "Left" group.
- Order: `submitted`, `applied`, `in_progress`, `completed`, `declined`, `withdrawn`, then newest first. The client keeps this server order and sorts only within a group (`?sort=match|newest|rating&verified=1`).
- The match pill shows for `applied` applicants; `in_progress` and `completed` applicants show signals without a pill.

`CreateProjectInput` validation (unchanged):
- `title` 5–140; `category` 0–60; `description` 20–5000;
- `skills` 1–10 unique (1–40 chars); `deliverables` 1–10 (1–200 chars);
- `durationWeeks` a 1–52 integer; `deadline` a valid date after today; `workFormat` enum; `location` 0–80;
- `stipendUsd` an integer 1–100000, required when `isPaid`, stored as null when not paid.

`PATCH /api/company/projects/:id` rules (**CHANGED**):
- At least one of `status` or `deadline` is required, else 400.
- `deadline` must be a valid date after today, else 400 on field `deadline`.
- `status: 'open'` with an effective deadline (the new one, else the stored one) before today → 409 `Set a new deadline before reopening this listing`.
- `declinePending` is only allowed together with `status: 'closed'`, else 400 on field `declinePending`.
  - When true, every `applied` application becomes `declined` with `decision_reason = 'The company closed this listing'`, through `ApplicationRepository.declineAllApplied`.
  - Each gets an event and the notification `{Company} closed {Project}, the position has been filled`.
  - All of this runs in one transaction.
- `{ status }` alone behaves exactly as in v0.0.1.

`UpdateCompanyInput` validation:
- `name` 1–120; `industry` 0–80; `description` 0–2000; `website` empty or an http(s) URL of at most 300 chars;
- **W2** `tagline` 0–140; **W2** `headquarters` 0–80; **W2** `teamSize` a `TeamSize` value.

Until W2 ships, unknown keys are stripped.

## Students

| Method | Path | Auth | Response `data` |
|---|---|---|---|
| GET | `/api/me/profile` | student | `StudentProfilePayload` (with `completion` and, **NEW**, `visibility`) |
| PATCH | `/api/me/profile` | student | body `UpdateProfileInput` → `StudentProfilePayload` (owner payload) |
| PATCH | `/api/me/visibility` **NEW** | student | body `UpdateVisibilityInput` → `{ visibility: StudentVisibility }` |
| PUT | `/api/me/blocks/:companyId` **NEW** | student | — → `{ visibility: StudentVisibility }` (idempotent; unknown company → 404 `Company not found`) |
| DELETE | `/api/me/blocks/:companyId` **NEW** | student | — → `{ visibility: StudentVisibility }` (idempotent) |
| GET | `/api/students/:id/profile` | optional **CHANGED** | `StudentProfilePayload` (`completion: null`, `visibility: null`) |
| GET | `/api/me/passport` | student | `SkillPassport` |
| GET | `/api/students/:id/passport` | optional **CHANGED** | `SkillPassport` |

- Verified skills are aggregated from `reviews.verified_skills` of the student's completed applications. `matchPercent`: 1 project → 50, 2 → 75, 3 → 90, then +2 per extra project, capped at 98.
- `ProfileCompletion.percent` = the sum of the weights of the filled fields, rounded to an integer:
  - avatar 10, headline 10, location 10, about 15;
  - education (university + degree) 20, skills (≥ 3) 20;
  - portfolio URL 7.5, GitHub URL 7.5.

  `missing` tips, in this order: "Add a profile photo", "Add your headline", "Add your location", "Write a short bio", "Add your education", "Add at least 3 skills", "Add custom portfolio project link", "Link verified GitHub repository".
- `UpdateProfileInput` validation:
  - `fullName` 1–120; `headline` 0–120; `location` 0–120; `about` 0–2000;
  - `university`/`degree` 0–160; years 1950–2100 (end ≥ start);
  - `gpa` 0–4 (two decimals) or null; `skills` 0–20 unique (1–40 chars);
  - `portfolioUrl`/`githubUrl` empty or an http(s) URL of at most 300 chars.

  `discoverable` and `availability` are changed only through `PATCH /api/me/visibility`.

**Viewer rules (NEW)**, for both `/api/students/:id/profile` and `/api/students/:id/passport`:
- `public` → anyone.
- `private` → the owner, or a company that `companyCanReach` the student (related and not blocked).
- Everyone else → 404 `Student not found`, never a 403, so a hidden profile can't be probed.

**Payload rules (NEW):**
- `gpa` is null for everyone but the owner when `showGpa = false`.
- `profile.discoverable` is always present.
- `profile.availability` is `{ weeklyHours: null, availableFrom: null }` unless the student is discoverable; the owner always sees the stored values.
- `visibility` is only filled for the owner.
- Applicant payloads (`CompanyApplicant`) are unchanged, because applying implies consent.

**`PATCH /api/me/visibility` (NEW):**
- `weeklyHours` is an integer 1–60 or null.
- `availableFrom` is a valid date between today and today + 365, or null. It is validated only when it differs from the stored value, so re-saving a stored date that has since passed still works.
- A student without a `student_profiles` row gets one (upsert).
- Discoverable and private can't be combined:
  - a request that would leave the profile both discoverable and private → 400 on field `discoverable`: `Private profiles can't be discoverable`;
  - setting `private` alone forces `discoverable` to false.
- The first opt-in sets `discoverable_at` (the consent record, never cleared). It is returned as `discoverableSince`.
- The opt-in helper text says the truth: "Anyone with a company account can find you and invite you".

**Blocks (NEW):** a block (`company_blocks`) stops the company from finding, inviting or shortlisting the student. It also removes the company's access to a private profile and makes their threads read-only.
- Existing applications and their applicant cards stay.
- The company is never told.
- Blocks are listed in `StudentVisibility.blockedCompanies`, most recent first.
- A block is created by `PUT /api/me/blocks/:companyId`, by the message menu, or by declining an invitation with `blockCompany: true`.

## Company brand and public page (NEW, W2)

| Method | Path | Auth | Request | Response `data` |
|---|---|---|---|---|
| GET | `/api/companies/:id` | public (`app.use('/api/companies', …)`) | — | `CompanyPublicProfile` (unknown or malformed id → 404 `Company not found`) |
| POST | `/api/company/logo` | company (in the avatars router, mounted before the domain routes) | raw PNG/JPEG/WebP, max 2 MB | `{ logoUrl }` |
| DELETE | `/api/company/logo` | company | — | `{ logoUrl: null }` |

- **Logo upload:**
  - the type is detected by magic bytes (`detectImageType`); SVG and non-images → 400, too large → 413;
  - files are stored as `uploads/logos/<uuid>.<ext>` and served at `/uploads/logos/…`;
  - replacing or removing a logo deletes the previous file only when it lives under `/uploads/logos/`, so seeded `/images/logos/*.png` files are never touched.
- **Public payload:**
  - `openProjects`: open, deadline not passed, newest first, at most 12;
  - `stats.openProjects`: the count of those listings;
  - `projectsCompleted`: the count of reviews;
  - `studentsVerified`: distinct students with at least 1 skill verified by this company;
  - `averageRatingGiven`: one decimal, or null;
  - `memberSince`: `created_at`.
- `recentReviews`: at most 3, with a 160-character excerpt and `studentFirstName` only, only for students whose profile is `public`.
- The page shows a VerifiedTag for verified companies and nothing (no "Unverified" pill) otherwise. Company names link here through `components/ui/CompanyLink` after the integration pass.

## Certificates (NEW, W2)

| Method | Path | Auth | Response `data` |
|---|---|---|---|
| GET | `/api/certificates/:code` | public (`app.use('/api/certificates', …)`) | `Certificate` |

- `code` is case-insensitive and normalised to upper case. Anything other than 12 characters of `0-9A-F`, or an unknown code → 404 `Certificate not found`.
- Every review has a code (`reviews.certificate_code`, migration 010). It appears as `Review.certificateCode` wherever a review is returned.
- `student.id` is set only while the student's profile is public (so the page can link to the passport). The full name is always shown, because the student shares the link on purpose.
- Frontend page: `/verify/:code`, a printable card with "Add to LinkedIn".

## Profile photo (any signed-in user)

| Method | Path | Body | Response `data` |
|---|---|---|---|
| POST | `/api/me/avatar` | raw image bytes, `Content-Type: image/png \| image/jpeg \| image/webp`, max 2 MB | `{ avatarUrl }` |
| DELETE | `/api/me/avatar` | — | `{ avatarUrl: null }` |

- The file type is detected from its magic bytes (SVG and non-images → 400, too large → 413).
- Files are stored under `backend/uploads/avatars/<uuid>.<ext>` and served at `/uploads/avatars/…`. The previous upload is deleted on replace.
- With `UPLOADS_STORAGE=database` (the default on Vercel, whose disk is read-only) the bytes live in `uploaded_images` (migration 011) instead, under the same `/uploads/<folder>/<uuid>.<ext>` URLs, served with `Cache-Control: public, max-age=31536000, immutable`. Company logos (`/api/company/logo`) follow the same rule.
- Students' photo lives in `student_profiles.avatar_url`, company users' in `users.avatar_url`. `AuthUser.avatarUrl` reflects it.

## Limits at a glance (v0.0.2)

| Limit | Value | Error |
|---|---|---|
| Invitation message | 0–1000 chars | 400 |
| Pending invitations per company | < 5 unverified, < 30 verified | 409 |
| New or reopened invitations per rolling 24 h | 20 (unverified only) | 409 |
| Re-invite after cancel/expiry | once per (project, student) | 409 |
| Invitation lifetime | 14 days, or the deadline or closing if earlier | derived `expired` |
| Talent page size | 1–24 (default 12) | 400 |
| Talent cards per rolling 24 h | 300 (unverified only) | 409 |
| Shortlist | 200 rows; note 0–2000; 0–8 tags of 1–24 chars | 409 / 400 |
| Message body | 1–2000 chars | 400 |
| AI assistant conversation | 1-20 messages of 1-2000 chars | 400 |
| Pending (`applied`) applications per student | 10 | 409 |
| Change requests per application | 2 | 409 |
| Decline / leave reason | 0–500 chars | 400 |
| End-engagement reason | 10–500 chars | 400 |
| Change request note | 10–2000 chars | 400 |
| Thread closes | 30 days after completion | read-only |
