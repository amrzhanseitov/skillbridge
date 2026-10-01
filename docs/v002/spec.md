# SkillBridge v0.0.2 build spec: "Companies choose people"

**Company loop:** discover → evaluate → shortlist → invite → talk → hire into a project.
**Student loop:** get found → get invited → see your fit → talk to the company → fix and resubmit → get verified.

**Ground rules for every track**
- **Additive only.** New migrations are 005–009. Every new column has a default. Two statements touch existing rows, both documented: a one-time notice to existing students (005) and filling `accepted_at`/`due_date` on rows already `in_progress` (008).
- **Privacy by default.**
  - Nobody becomes discoverable without opting in.
  - Profiles stay `public`, so shared passport links keep working.
  - Companies never receive a student's email, and only receive GPA when the student allows it.
  - A company's private notes never reach student-facing or public payloads.
- **Contract first.**
  - Foundation (F) writes every shared file, stub and placeholder, so `npm run typecheck && npm test` pass before any track starts.
  - Tracks never edit shared files. If a track needs a contract change, it asks the orchestrator.
  - Existing exported functions and repository methods keep their signatures; tracks add new ones instead.
- **Design.** New UI uses the Figma language: white `Card` with `border-line`, `rounded-xl` and `shadow-card`; navy primary `Button`; `Pill`/`Tag`/`VerifiedTag`; `Modal` on `<dialog>`; the text-12…28 scale; 64px gutters. It must work at 375px.

---

## 1. Features in priority order

### P0 (must ship)

1. **Open to projects: student visibility and discoverability.** In Edit profile, a new "Visibility & availability" section (`#visibility`) offers:
   - a switch "Let companies find me and invite me to projects" (off by default);
   - profile visibility: Everyone / Signed-in companies / Only companies I work with;
   - a "Show GPA" toggle;
   - hours per week and an "available from" date;
   - a list of blocked companies with Unblock.

   The rules are enforced in the service, never only in the UI. A hidden profile returns a 404, never a 403, so its existence can't be probed. Discoverable students show a green "Open to projects · 10 h/week" pill on their profile and passport. A one-time notice goes to every existing student, and there is a nudge on the passport once the student has verified skills. This gate is what makes Talent Search and invitations acceptable.

2. **Evidence-based applicant cards with a Match score.** Every applicant on `/company/projects/:id` and on the console carries server-computed signals:
   - verified skills, with project count and average rating;
   - completed projects;
   - average rating;
   - availability;
   - a Match breakdown against this project's skills.

   The card shows a "92% match" pill and a "Required skills" row: verified chips (success colour with BadgeCheck), self-reported chips (tag colour) and missing chips (dashed border). The breakdown is always visible, so the score is never a black box. Within each group the company can sort by Best match / Newest / Highest rated and tick "Verified only"; both live in the URL. Nothing is ever auto-declined by score.

3. **Find Talent: company talent search at `/company/talent`.**
   - A navy hero band ("Find verified student talent") with a search bar.
   - Filters: skills, verified only, minimum rating, university, available now, and "Match against project" (a dropdown of the company's projects).
   - Results rank by fit, in a 3-column grid of TalentCards styled like ProjectCard. Each card shows the avatar, name linking to the passport, university and headline, star rating, "N verified projects", verified chips, an "Open to projects" dot, the match pill, and any past relation ("Completed UI Redesign ★4.9" or "Invited · pending").
   - Card actions: Shortlist and Invite to project.
   - Only opted-in, non-private, non-blocking students appear. The endpoint has its own per-user rate limit and at most 24 results per page.

4. **Shortlist with private notes and tags.** A bookmark toggle appears on TalentCard, ApplicantCard and on the passport or profile when a company is viewing. "Add note" opens a popover with a textarea and up to 8 tags. `/company/talent?tab=shortlist` shows the pool as the same card grid, with a note preview, tag pills and a tag filter. ApplicantCard shows "Your note". Shortlist rows are joined into company-only queries and nothing else.

5. **Direct invitations.** A company invites a student to a specific open project with a personal message.
   - **Student side.** A new My Projects tab "Invitations (N)" lists cards showing:
     - company logo and name;
     - project title;
     - the quoted message, signed by the recruiter;
     - duration, format, stipend and deadline;
     - skill chips showing what they already have;
     - the expiry date.

     Actions are **Accept & start**, which creates the application directly as `in_progress` with source `invitation`, and **Decline**, with a reason and an optional "Don't let {Company} invite me again".
   - **Project page.** For an invited student, the project page shows an "{Company} invited you" banner in place of Apply.
   - **Company side.** An InviteModal opens from Talent, Shortlist, the passport and completed or declined applicant cards. It shows the project select, a message box with a counter and the quota ("2 of 30 pending"). The project page gets an "Invited" section with pending, declined and expired invitations and a Cancel action.
   - **Anti-spam.** At most 5 pending invitations for an unverified company and 30 for a verified one. One invitation per student per project; a declined one can't be resent. An invitation expires after 14 days or when the project closes or its deadline passes. Blocks are honoured.

6. **Conversations per application, plus a Messages inbox.**
   - A thread is attached to every application; it can start while the student has applied, in progress or submitted.
   - The "Message" button on ApplicantCard and on My Projects rows opens a right-side drawer, full screen on mobile.
   - `/messages` is a two-pane inbox for both roles; the nav item shows an unread dot.
   - Bubbles: your own are navy with white text, the other side's are `bg-subtle`. Timestamps are relative, with day separators. Enter sends and Shift+Enter adds a newline. The thread polls every 10 s while visible.
   - Guards:
     - declined or withdrawn threads are read-only;
     - a thread closes 30 days after completion;
     - while the student has only applied, they can send one message until the company replies;
     - 30 messages per 10 minutes per user;
     - a message can be reported;
     - bodies are plain text, with only http(s) links turned into links.
   - Notifications coalesce to one unread notification per thread and never contain the message body.

7. **Listing hygiene.**
   - The marketplace and filters hide listings whose deadline has passed.
   - Reopening requires a future deadline; PATCH can now extend the deadline.
   - Closing a listing can optionally decline its pending applicants with a "position filled" notice.
   - The console flags expired listings with "Expired · Extend deadline".

   Invitations and talent matching depend on these deadline rules.

### P1 (should ship)

8. **Compare applicants.**
   - Tick a Compare checkbox on up to 4 applicants in "New applications" or "In progress".
   - A sticky white bar appears: "3 selected · Compare · Clear".
   - Compare opens a `max-w-5xl` modal with a real `<table>`:
     - rows for each required skill (verified, self-reported or missing icon, with sr-only labels), then match, rating, verified projects, university, availability, applied date and motivation;
     - the best value in each row gets `bg-success-bg`;
     - Accept and Decline buttons sit under each column.

   On mobile the table scrolls horizontally inside the modal only. The whole feature is frontend-only on `RankedApplicant`.

9. **Revisions, clean exits and due dates.**
   - Company can request changes on submitted work, up to 2 rounds. This returns the application to `in_progress`, shows the student a warning banner with the note, and turns their button into "Resubmit".
   - Company can decline with an optional reason: quick chips plus free text, shown to the student as "Feedback from Stripe".
   - Company can end an engagement that is in progress; a reason is required.
   - Student can leave an in-progress project.
   - Student can replace their submission link before it is reviewed.
   - Accepting sets a real due date (accept date + duration). My Projects and applicant cards show "Due Oct 12 · 9 days left", in warning colour within 3 days and danger colour when overdue.
   - Every transition writes an `application_events` row, which gives an audit trail and powers the timeline.

10. **"Your fit" for students.**
    - ProjectCard shows a match chip, only at 40% or higher, and a check mark on skills the student has.
    - Project details gets a "Your fit" card: progress bar, "You have 3 of 4 skills · 2 verified", and missing skills with the hint "Complete this project to get them verified".
    - The marketplace gets a "Recommended for you" strip (up to 3 cards) and a sort dropdown: Newest / Best match / Closing soon.
    - All of it uses the same scoring engine as the company side.

11. **Company pages and logo.**
    - A public page `/companies/:id` with a logo, tagline, headquarters, team size, website, a verified badge, stats (open projects, projects completed, students verified, average rating given), a grid of open projects, and "How we review" excerpts. Excerpts show the student's first name only and only for public profiles.
    - Logo upload in the Edit company profile modal: PNG/JPEG/WebP up to 2 MB, type checked by magic bytes, never SVG.
    - Company names link to this page after the integration pass.

12. **Notification hygiene.** Opening the bell no longer marks everything read. Clicking an item marks it read (new per-item endpoint). "Mark all as read" stays. Opening a thread marks its message notification read.

### P2 (only if cheap, after P0 and P1 are green)

13. **Verifiable certificates** at `/verify/:code`: a code on each review, a printable card, "Add to LinkedIn", and "View certificate" links. Needs migration 010.
14. **Saved projects**, with a reminder 3 days before the deadline, triggered when the student next loads notifications. Needs migration 011.
15. **Activity timeline modal** on ApplicantCard and My Projects rows, built on `GET /api/applications/:id/events`.
16. **Notification centre** at `/notifications`, with paging.

**Dropped or deferred:**
- Levels and "next steps" gamification: not needed yet.
- DNS domain verification: needs production DNS and an admin process; v0.0.3.
- Account settings and sessions: important, but not this goal; top of v0.0.3.
- Full project editing: only extending the deadline ships now.
- Multi-seat companies.
- "Last active" signal.

---

## 2. DB migrations (F writes all of them before the tracks start; PostgreSQL 14)

```sql
-- 005_student_discovery.sql
-- Students control who sees and finds them. Defaults keep today's behaviour:
-- profiles stay public, and nobody is discoverable until they opt in.
ALTER TABLE student_profiles
  ADD COLUMN is_discoverable BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN discoverable_at TIMESTAMPTZ,            -- first opt-in (consent audit); never cleared
  ADD COLUMN profile_visibility TEXT NOT NULL DEFAULT 'public'
    CHECK (profile_visibility IN ('public', 'companies', 'private')),
  ADD COLUMN show_gpa BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN weekly_hours INT CHECK (weekly_hours BETWEEN 1 AND 60),
  ADD COLUMN available_from DATE;

CREATE INDEX student_profiles_discoverable_idx ON student_profiles (user_id) WHERE is_discoverable;
CREATE INDEX applications_completed_student_idx ON applications (student_id) WHERE status = 'completed';

CREATE TABLE company_blocks (
  student_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, company_id)
);
CREATE INDEX company_blocks_company_idx ON company_blocks (company_id);

-- One-time notice to existing students (no-op on a fresh database).
INSERT INTO notifications (user_id, message, link)
SELECT id, 'New: let companies find you and invite you to projects. Turn it on in Edit profile → Visibility.',
       '/profile/edit#visibility'
FROM users WHERE role = 'student';
```

```sql
-- 006_invitations_and_shortlist.sql
CREATE TABLE project_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  invited_by UUID REFERENCES users (id) ON DELETE SET NULL,
  message TEXT NOT NULL DEFAULT '' CHECK (char_length(message) <= 1000),
  -- 'expired' is derived at read time (see the invitation rules in section 3); it is never stored.
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  decline_reason TEXT CHECK (decline_reason IN ('busy', 'not_interested', 'skills_mismatch', 'other')),
  application_id UUID REFERENCES applications (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  UNIQUE (project_id, student_id)
);
CREATE INDEX project_invitations_student_idx ON project_invitations (student_id, created_at DESC);
CREATE INDEX project_invitations_project_idx ON project_invitations (project_id, status);

ALTER TABLE applications
  ADD COLUMN source TEXT NOT NULL DEFAULT 'marketplace' CHECK (source IN ('marketplace', 'invitation'));

CREATE TABLE company_shortlist (
  company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 2000),
  tags TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 8),
  added_by UUID REFERENCES users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, student_id)
);
CREATE INDEX company_shortlist_tags_idx ON company_shortlist USING GIN (tags);
```

```sql
-- 007_messages.sql
CREATE TABLE application_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  sender_id UUID REFERENCES users (id) ON DELETE SET NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('student', 'company')),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX application_messages_thread_idx ON application_messages (application_id, created_at);

-- Read state per side ('company' covers any future seat of that company).
CREATE TABLE application_thread_reads (
  application_id UUID NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  reader_role TEXT NOT NULL CHECK (reader_role IN ('student', 'company')),
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (application_id, reader_role)
);

CREATE TABLE message_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES application_messages (id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES users (id) ON DELETE SET NULL,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (message_id, reporter_id)
);

-- Lets repeated message notifications collapse into one unread row per thread.
ALTER TABLE notifications
  ADD COLUMN kind TEXT NOT NULL DEFAULT '',
  ADD COLUMN ref_id UUID;
CREATE INDEX notifications_unread_ref_idx ON notifications (user_id, kind, ref_id) WHERE read_at IS NULL;
```

```sql
-- 008_application_workflow.sql
ALTER TABLE applications
  ADD COLUMN accepted_at TIMESTAMPTZ,
  ADD COLUMN due_date DATE,
  ADD COLUMN revision_count INT NOT NULL DEFAULT 0 CHECK (revision_count >= 0),
  ADD COLUMN decision_reason TEXT NOT NULL DEFAULT '' CHECK (char_length(decision_reason) <= 500);

CREATE TABLE application_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users (id) ON DELETE SET NULL,
  actor_role TEXT CHECK (actor_role IN ('student', 'company')),
  type TEXT NOT NULL CHECK (type IN ('applied', 'invitation_accepted', 'accepted', 'declined', 'withdrawn', 'left',
                                     'submitted', 'resubmitted', 'changes_requested', 'engagement_ended', 'reviewed')),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX application_events_app_idx ON application_events (application_id, created_at DESC);

-- Best-effort backfill: an in_progress row's updated_at is the moment it was accepted.
UPDATE applications a
SET accepted_at = a.updated_at,
    due_date = a.updated_at::date + p.duration_weeks * 7
FROM projects p
WHERE p.id = a.project_id AND a.status = 'in_progress' AND a.accepted_at IS NULL;
```

```sql
-- 009_company_brand.sql
ALTER TABLE companies
  ADD COLUMN tagline TEXT NOT NULL DEFAULT '' CHECK (char_length(tagline) <= 140),
  ADD COLUMN headquarters TEXT NOT NULL DEFAULT '' CHECK (char_length(headquarters) <= 80),
  ADD COLUMN team_size TEXT NOT NULL DEFAULT ''
    CHECK (team_size IN ('', '1-10', '11-50', '51-200', '201-1000', '1000+')),
  ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
```

P2 only. These are not part of F; the orchestrator adds them only if the feature is picked up.

```sql
-- 010_certificates.sql  (a volatile default gives every existing and new review its own code)
ALTER TABLE reviews ADD COLUMN certificate_code TEXT NOT NULL
  DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
CREATE UNIQUE INDEX reviews_certificate_code_idx ON reviews (certificate_code);

-- 011_saved_projects.sql
CREATE TABLE saved_projects (
  student_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reminded_at TIMESTAMPTZ,
  PRIMARY KEY (student_id, project_id)
);
```

**Migration safety check (F):** `pg_dump skillbridge` → restore into a scratch DB → `db:migrate` → run a smoke test. The live DB today holds 29 users (4 real), 12 projects, 34 applications and 22 reviews.

---

## 3. API additions

**Conventions (unchanged):**
- The response envelope stays the same.
- Path ids go through `parseId`, so a malformed id returns 404.
- Every body and query is validated with zod.
- Error codes: 400 `VALIDATION_ERROR`, 401, 403 (wrong role or not the owner), 404, 409 `CONFLICT` (state or duplicate), 429 `RATE_LIMITED` (limits and quotas).
- "Today" always means `todayIsoDate()`, so it agrees with `assertAcceptsApplications`.

**New in F:** `userRateLimit(config, { windowMs, limit })`, an express-rate-limit instance keyed by `req.auth.id` with the IP as fallback. It is skipped in tests, like the existing limiters.

### 3.0 Shared engine (F): `backend/src/modules/shared/`

**`match-rules.ts` (pure, unit-tested)**

```
norm(s)       = trim, collapse spaces, lowercase
skillKeys(s)  = unique([norm(s), ...norm(s).split(/\s*(?:&|\/|,|\+|\band\b)\s*/).filter(Boolean)])
                e.g. "React & TypeScript" → ["react & typescript", "react", "typescript"]
skillsMatch(a, b) = skillKeys(a) ∩ skillKeys(b) ≠ ∅

scoreMatch(targetSkills, selfSkills, verified: VerifiedEvidence[]) → MatchBreakdown | null
  targets = targetSkills de-duplicated case-insensitively; empty → null
  for each target t:
    verified      if any v in verified with skillsMatch(t, v.name)
                  (take the one with the highest projectCount, then the highest avgRating)
    self_reported else if any s in selfSkills with skillsMatch(t, s)
    missing       otherwise
  credit: verified with avgRating ≥ 4.0 → 1.0 | verified < 4.0 → 0.8 | self_reported → 0.4 | missing → 0
  score = round(100 × Σcredit / targets.length)
  label: ≥ 80 'strong' | 50–79 'good' | < 50 'partial'
```

Required test personas (seed data):

| Student | Project | Expected score |
|---|---|---|
| Amir | DataPulse FastAPI | 100, strong |
| Amir | Stripe UI Redesign | 10, partial (Figma is self-reported) |
| Alex | Brex dashboard | 47, partial ("React & TypeScript" verifies "React", D3.js is self-reported, Data Viz is missing) |
| Amir | Linear Sentiment | 33 (Python verified) |

**`talent-profiles.ts`**

- `loadTalentProfiles(db, studentIds)` returns `Map<id, TalentProfile>` using two queries, with no N+1:
  1. Verified evidence per (student, `lower(skill)`), from reviews of completed applications: name = `mode()` of the spelling, `count(DISTINCT a.id)`, `round(avg(rating), 1)`.
  2. Profile row: skills, location, availability, `is_discoverable`, `profile_visibility`, plus a stats aggregate.
- `buildSignals(profile, targetSkills | null, topN)` returns `TalentSignals`. `topVerifiedSkills` reuses `passport-rules.matchPercent` and the passport sort order.

**`privacy.ts`**

- SQL fragments (aliases: `u` = users, `sp` = student_profiles):
  - `DISCOVERABLE_BY(companyParam)` = `sp.is_discoverable AND sp.profile_visibility <> 'private' AND NOT EXISTS (company_blocks b WHERE b.student_id = u.id AND b.company_id = <param>)`
  - `RELATED_TO(companyParam)` = the student has a non-withdrawn application to one of the company's projects, **or** a `pending`/`accepted` invitation from it.
- Pure functions: `canViewProfile(visibility, viewer)` and `canSeeGpa(showGpa, viewer)`, where viewer is `anonymous | owner | student | company{related}`.
- `isRelatedToCompany(db, studentId, companyId)`.

**`events.ts`:** `recordEvent(db, { applicationId, actorId, actorRole, type, note })`.

**`lib/dates.ts`:** `dueDateFor(today, durationWeeks) = addDays(today, weeks × 7)`.

**Notifications repository (F):**
- `create()` accepts optional `kind` and `refId`.
- `createOrBump({ userId, message, link, kind, refId })`: if an unread row with the same (user, kind, ref) exists, update its message and set `created_at = now()`; otherwise insert.
- `markOneRead(userId, id)` returns a boolean.
- `markRefRead(userId, kind, refId)`.

### 3.1 Talent and shortlist (T1)

Mounted with `app.use('/api/company', createTalentRouter(...))`. Every route requires `requireAuth('company')` and `userRateLimit(15 min, 120)`.

| Method | Path | Request | Response `data` |
|---|---|---|---|
| GET | `/api/company/talent` | query `TalentQuery` | `TalentCard[]` + `meta` |
| GET | `/api/company/talent/filters` | — | `TalentFilters` |
| GET | `/api/company/shortlist` | query `ShortlistQuery` | `ShortlistEntry[]` |
| GET | `/api/company/shortlist/marks` | — | `ShortlistMark[]` (drives the toggle state everywhere) |
| GET | `/api/company/shortlist/tags` | — | `string[]` (distinct tags, alphabetical) |
| PUT | `/api/company/shortlist/:studentId` | `ShortlistInput` | `{ entry: ShortlistMark }` (idempotent upsert) |
| DELETE | `/api/company/shortlist/:studentId` | — | `{ ok: true }` (idempotent) |

**Talent search rules**

- **Candidates:** `u.role = 'student' AND DISCOVERABLE_BY($company)`.
- **SQL hard filters:**
  - `q`: at most 100 characters; ILIKE (escaped with `escapeLike`) on name, headline and university.
  - `university`: ILIKE contains.
  - `availableNow`: `available_from IS NULL OR available_from <= today`.
  - `minRating` (1–5): the average rating over completed reviews must be at least this; students with no reviews are excluded.
  - Skill pre-filter: a broad ILIKE on self-reported or verified skills.
- **Exact skill logic runs in TypeScript with `skillsMatch`:**
  - `skills`: a comma list of at most 5 entries, each at most 40 characters. The student must have **at least one** of them. With `verifiedOnly`, at least one must be verified.
  - With no target and `verifiedOnly`, the student needs at least 1 completed project.
- **Match target:**
  - `forProject` (a uuid) must belong to the caller's company, otherwise 404 `Project not found`. Its skills become the target.
  - Otherwise the `skills` list is the target.
  - Otherwise `match` is null.
- **Sort:**
  - `match` (the default when a target exists): score desc → averageRating desc, nulls last → completedProjects desc → id.
  - `rating` (the default otherwise), `verified` (verified skill count desc), and `newest` (`u.created_at` desc).
- **Pagination:** `page` ≥ 1; `limit` 1–24, default 12, with `meta.total` counted after the TypeScript filters. At most 1,000 candidates are fetched; hitting the cap is logged. Moving scoring into SQL is documented for v0.0.3.
- **`relation`:** the latest non-withdrawn application by this student to any of the company's projects, and the latest invitation from the company, with its derived status.
- **Never returned:** email, GPA or shortlist notes.

**Filters rules:** `skills` = distinct self-reported and verified skills among discoverable students, most frequent first, at most 40. `universities` = top 30.

**Shortlist rules**

- A student can be added when `DISCOVERABLE_BY` **or** `RELATED_TO` the company holds. Otherwise, or for a non-student id, the answer is 404 `Student not found`.
- The note is trimmed, 0–2000 characters.
- Tags: 0–8, each trimmed and 1–24 characters, unique case-insensitively (400 otherwise).
- At most 200 entries per company; the 201st returns 409 `Your shortlist is full (200)`.
- `GET` omits students who are currently neither discoverable nor related. Their rows and notes are kept and reappear if the student opts in again.
- `tag` filter: exact match, case-insensitive. `q` filter: name ILIKE.

**Privacy test (T1):** the note never appears in any `/api/students/*`, `/api/me/*` or `/api/projects/*` response.

### 3.2 Invitations (T2)

Mounted with `app.use('/api', createInvitationRouter(...))`.

| Method | Path | Auth | Request | Response `data` |
|---|---|---|---|---|
| POST | `/api/company/projects/:id/invitations` | company, `userRateLimit(15 min, 30)` | `InviteInput` | `{ invitation: CompanyInvitation }` (201) |
| GET | `/api/company/invitations` | company | query `projectId?`, `studentId?`, `status?` | `CompanyInvitationList` |
| POST | `/api/company/invitations/:id/cancel` | company | — | `{ invitation: CompanyInvitation }` |
| GET | `/api/me/invitations` | student | query `status` = `pending` \| `all` (default `all`) | `StudentInvitation[]` (pending first by `created_at` desc, then the rest by `responded_at` or `created_at` desc) |
| POST | `/api/invitations/:id/accept` | student | `AcceptInvitationInput` | `{ application: MyApplication }` |
| POST | `/api/invitations/:id/decline` | student | `DeclineInvitationInput` | `{ invitation: StudentInvitation }` |

**Derived expiry:** a pending invitation reads as `expired` when `p.status <> 'open' OR p.deadline < today OR created_at < now() - 14 days`. `StudentInvitation.expiresOn` = the earlier of `created_at + 14d` and the deadline.

**Invite checks, in this order:**
1. The project is owned by the caller's company, else 404.
2. The project is `open` and its deadline has not passed, else 409 (the messages from `assertAcceptsApplications`).
3. The target is a student and `DISCOVERABLE_BY OR RELATED_TO` the company, else 404 `Student not found`. A block also looks like a 404.
4. The student has a non-withdrawn application to this project → 409 `This student already applied, so review their application instead`.
5. An invitation for this (project, student) already exists:
   - `pending` → 409 `You already invited this student to this project`;
   - `declined` → 409 `This student declined this invitation`;
   - `accepted` → 409;
   - `cancelled` or derived `expired` → the row is reopened (status `pending`, new message, `created_at = now()`, response fields cleared).
6. Quota: the company's non-expired pending invitations must be below 5 (unverified) or 30 (`is_verified`), else 429 `You have 5 pending invitations. Wait for replies or cancel one`.

The message is trimmed, 0–1000 characters. The student gets a notification `"{Company} invited you to {Project}"` linking to `/my-projects?tab=invitations`, with `kind='invitation'`. The message body never goes into the notification.

**Accept (one transaction):**
1. Lock the invitation `FOR UPDATE`. It must belong to the caller, else 404 `Invitation not found`.
2. It must be pending and not expired, else 409 `This invitation is no longer open`.
3. `findApplyTarget` (the project row `FOR SHARE`), then `assertAcceptsApplications`.
4. `lockExisting`: a non-withdrawn application → 409 `You already applied to this project`; a withdrawn one → `reactivate`; none → `create` with the motivation (0–2000).
5. Update the application: `status='in_progress'`, `source='invitation'`, `accepted_at=now()`, `due_date=dueDateFor(today, weeks)`.
6. Record the event `invitation_accepted` (actor: student).
7. Mark the invitation `accepted` and set its `application_id`.
8. Notify the company owner, if there is one: `"{Student} accepted your invitation to {Project}"` linking to `/company/projects/:id`.
9. A unique violation (a race with a normal apply) is mapped to 409.

**Decline:** the invitation must be pending, else 409. `reason` is an enum and optional. `blockCompany: true` inserts into `company_blocks` (ON CONFLICT DO NOTHING). The owner is notified with `"{Student} declined your invitation to {Project}"`; the reason is visible in `CompanyInvitation`.

**Cancel:** only a pending invitation can be cancelled, else 409. It sets `cancelled` and `responded_at = now()`. The student is not notified; their card shows "Withdrawn by company".

**Cross-track rule (T5 implements it in `apply`):** applying while a non-expired pending invitation exists → 409 `You're invited to this project, so accept the invitation instead`.

### 3.3 Messages and notifications (T3)

Mounted with `app.use('/api', createMessageRouter(...))`. Participants are the owner student or the owning company, checked via `findState` together with `ownerStudent`/`owningCompany`; anyone else gets 403, as with existing application routes.

| Method | Path | Auth | Request | Response `data` |
|---|---|---|---|---|
| GET | `/api/messages/threads` | any signed-in user | — | `ThreadList` (threads with at least 1 message, newest last message first) |
| GET | `/api/applications/:id/messages` | participant | query `after?` (ISO) | `MessageThread` (oldest first, latest 200; with `after`, only newer items) |
| POST | `/api/applications/:id/messages` | participant, `userRateLimit(10 min, 30)` | `SendMessageInput` | `{ message: ThreadMessage }` (201) |
| POST | `/api/applications/:id/messages/read` | participant | — | `{ ok: true }` |
| POST | `/api/messages/:id/report` | participant of that thread, `userRateLimit(60 min, 10)` | `ReportMessageInput` | `{ ok: true }` (idempotent per reporter) |
| POST | `/api/notifications/:id/read` | any signed-in user | — | `{ unreadCount }` (404 if the notification isn't yours) |

**Rules**

- The body is trimmed, 1–2000 characters.
- `canSend` is false, with the given `readOnlyReason`, when:
  - status is `declined` or `withdrawn` → `This conversation is closed`;
  - status is `completed` and the review is more than 30 days old → `Conversations close 30 days after completion`;
  - the company has no owner → `{Company} doesn't have an active SkillBridge account yet`;
  - the sender is the student, status is `applied`, the student already sent a message, and the company has not sent any → `Wait for {Company} to reply before sending another message`.
- POST while `!canSend` → 409 with that reason.
- `mine` = `sender_role` equals the viewer's role.
- `unreadCount` counts messages from the other side newer than the `last_read_at` of your `reader_role`.
- On send, the recipient is notified with `createOrBump(kind='message', refId=applicationId)`:
  - text: `"New message from {Company | Student name} about {Project}"`;
  - link: `/messages?application=:id`;
  - the recipient is the student or the company owner.
- `read` upserts `application_thread_reads` for your role and runs `markRefRead` on the message notification.
- The thread `counterpart` for a student is the company (name, logo, CompanySummary). For a company it is the student (name, avatar, studentId).

### 3.4 Application workflow (T5), in the applications router

| Method | Path | Auth | Request | Response `data` |
|---|---|---|---|---|
| POST | `/api/applications/:id/decline` | owning company | optional `DeclineInput` (an empty body still works) | `{ applicant }` |
| POST | `/api/applications/:id/request-changes` | owning company | `RequestChangesInput` | `{ applicant }` |
| POST | `/api/applications/:id/end` | owning company | `EndEngagementInput` | `{ applicant }` |
| POST | `/api/applications/:id/leave` | owner student | `LeaveProjectInput` | `{ application }` |
| POST | `/api/applications/:id/submission` | owner student | unchanged | now allowed from `in_progress` **or** `submitted` |
| GET | `/api/applications/:id/events` | participant | — | `ApplicationEvent[]` (oldest first) |

**State machine.** The `docs/api-contract.md` diagram must be updated to match.

```
applied ──accept──▶ in_progress ──submit──▶ submitted ──review──▶ completed
   │                 │  ▲                     │  ▲ └─submit again (replace link, before review)
   │                 │  └──request_changes (≤2)┘
   │                 ├──end (company, reason required)──▶ declined
   │                 └──leave (student)──────────────▶ withdrawn
   ├──decline (reason optional)──▶ declined
   └──withdraw──▶ withdrawn ──apply again──▶ applied
invitation accepted ──▶ in_progress (source='invitation')   [T2]
```

**Rules.** Everything runs inside `runTransition`, with the row `FOR UPDATE`, and `nextStatus` stays the single source of truth. `Transition.from` becomes a list.

- **accept:** sets `accepted_at = now()` and `due_date = dueDateFor(today, weeks)`; event `accepted`.
- **decline:** reason 0–500 characters, stored in `decision_reason`; event `declined` with the reason as note. The notification becomes `"… declined your application for X, see their feedback"` when a reason is given.
- **request_changes** (`submitted` → `in_progress`):
  - note is 10–2000 characters;
  - `revision_count >= 2` → 409 `Revision limit reached (2 rounds), so please review the work`;
  - increments `revision_count` and sets `due_date = GREATEST(due_date, today + 7)`;
  - event `changes_requested`;
  - notifies the student `"{Company} requested changes on {Project}"` linking to `/my-projects?tab=active`;
  - the submission row is kept.
- **end** (`in_progress` → `declined`): reason 10–500 characters, stored in `decision_reason`; event `engagement_ended`; notifies the student linking to `/my-projects?tab=all`.
- **leave** (`in_progress` → `withdrawn`): reason 0–500 characters; event `left`; notifies the company owner `"{Student} left {Project}"`.
- **submit:**
  - from `in_progress`: event `submitted`, or `resubmitted` when `revision_count > 0`; the notification reads "resubmitted" in that case;
  - from `submitted`: replaces the link and notes; event `resubmitted`; notification `"{Student} updated their submission for X"`.
- **apply:**
  - a non-expired pending invitation for this project → 409 (see 3.2);
  - the student already has 10 applications in `applied` status → 409 `You have 10 pending applications. Wait for replies or withdraw one`;
  - event `applied`.
- **review:** every entry of `verifiedSkills` must match a project skill (case-insensitive), else 400 on field `verifiedSkills`: `Verified skills must be skills of this project`. The project's spelling is stored. When the field is omitted, the default is still the project's skills. Event `reviewed`.
- **reactivate:** also resets `source='marketplace'`, `accepted_at`, `due_date`, `revision_count=0` and `decision_reason=''`.
- **New DTO fields:** `MyApplication` and `CompanyApplicant` gain the `ApplicationWorkflowFields`. `lastChangeRequest` comes from a LATERAL subquery that picks the latest `changes_requested` event while the status is `in_progress` and `revision_count > 0`.
- **Compatibility:** all existing 409 messages stay word-for-word.

### 3.5 Company console (T4)

| Method | Path | Change |
|---|---|---|
| GET | `/api/company/dashboard` | `recentApplicants: RankedApplicant[]`, with each applicant's match against their own project. New `reviewQueue: CompanyApplicant[]` = `submitted` applications across all projects, oldest submission first, at most 5. Stats are unchanged. |
| GET | `/api/company/projects` | each row gains `isExpired` (`open && deadline < today`) |
| GET | `/api/company/projects/:id` | `applicants: RankedApplicant[]`: one `loadTalentProfiles` call, then `buildSignals` against the project's skills |
| PATCH | `/api/company/projects/:id` | body `UpdateProjectInput` (see rules below) → `{ project: ProjectDetails }` |
| PATCH | `/api/company/profile` | also accepts `tagline` (0–140), `headquarters` (0–80) and `teamSize` (enum) |

**PATCH project rules:**
- At least one of `status` or `deadline` is required (400).
- `deadline` must be a valid date after today.
- `status: 'open'` with an effective deadline before today → 409 `Set a new deadline before reopening this listing`.
- `declinePending` is only allowed together with `status: 'closed'`, else 400. When true, every `applied` application on the project becomes `declined` with `decision_reason = 'The company closed this listing'`. Each gets an event and the notification `"{Company} closed {Project}, the position has been filled"`. This is all in one transaction.
- `{ status }` alone behaves exactly as today.

### 3.6 Students and privacy (T6)

| Method | Path | Auth | Request | Response `data` |
|---|---|---|---|---|
| PATCH | `/api/me/visibility` | student | `UpdateVisibilityInput` | `{ visibility: StudentVisibility }` |
| DELETE | `/api/me/blocks/:companyId` | student | — | `{ visibility: StudentVisibility }` (idempotent) |
| GET | `/api/me/profile` | student | — | the payload now includes `visibility`, plus `profile.discoverable` and `profile.availability` |
| GET | `/api/students/:id/profile`, `/api/students/:id/passport` | optional | — | viewer rules below |

**Rules**

- `weeklyHours` is an integer 1–60 or null. `availableFrom` is a valid date between today and today + 365, or null.
- If the student has no `student_profiles` row, one is created (upsert).
- Discoverable and private can't both be true:
  - asking for `discoverable: true` together with `private` → 400 on field `discoverable`: `Private profiles can't be discoverable`;
  - setting `private` alone forces `discoverable` to false.
- The first opt-in sets `discoverable_at`.
- **Viewer rules:**
  - `public` → anyone can view;
  - `companies` → the owner or any signed-in company;
  - `private` → the owner or a company that is `RELATED_TO` the student;
  - everyone else → 404 `Student not found`.
- GPA is returned as null when `show_gpa = false`, except for the owner and related companies.
- Public payloads include `discoverable`. Availability is null/null unless the student is discoverable (the owner always sees it).
- Applicant payloads (`CompanyApplicant`) are unchanged, because applying implies consent.

### 3.7 Marketplace fit and hygiene (T6), in the projects router

| Method | Path | Auth | Change |
|---|---|---|---|
| GET | `/api/projects` | optional | `SEARCH_WHERE` adds `p.deadline >= $today`. New `sort` = `newest` (default) \| `match` \| `deadline` (closing soonest, then newest). `sort=match` without a student session → 400 `Sign in as a student to sort by match`. For a student viewer, items carry `match` (scored in TypeScript; for `sort=match`, over at most 500 filtered rows, then paginated with an id tie-break). |
| GET | `/api/projects/filters` | — | skills come only from open listings whose deadline has not passed |
| GET | `/api/projects/recommended` | student (declared before `/:id`) | query `limit` 1–12, default 6 → `RecommendedProject[]`. Candidates: open, deadline not passed, no non-withdrawn application by the student, score ≥ 30. Sort: score desc → deadline asc → `created_at` desc → id. |
| GET | `/api/projects/:id` | optional | `ProjectDetails.match` (students only, otherwise null) |

### 3.8 Company brand (T7, P1)

| Method | Path | Auth | Request | Response `data` |
|---|---|---|---|---|
| GET | `/api/companies/:id` | public (`app.use('/api/companies', …)`) | — | `CompanyPublicProfile` (404 for an unknown or malformed id) |
| POST | `/api/company/logo` | company (inside the avatars router, which is already mounted before domain routes) | raw PNG/JPEG/WebP, at most 2 MB | `{ logoUrl }` |
| DELETE | `/api/company/logo` | company | — | `{ logoUrl: null }` |

**Rules**
- The file type is detected by magic bytes (`detectImageType`). SVG and non-images → 400; too large → 413.
- Files are stored as `uploads/logos/<uuid>.<ext>`, and the previous file is deleted.
- Stats and payload fields:
  - `openProjects`: open, deadline not passed, newest first, at most 12;
  - `projectsCompleted`: the count of reviews;
  - `studentsVerified`: the count of distinct students with at least 1 verified skill;
  - `averageRatingGiven`;
  - `memberSince`: `created_at`.
- `recentReviews`: at most 3 completed reviews, excerpt of 160 characters, `studentFirstName` only, and only for students with `profile_visibility = 'public'`.

---

## 4. DTOs to add to `frontend/src/api/types.ts`

F mirrors every one of these exactly in `backend/src/types/api.ts` and adds each to `ContractChecks` in `test/api-contract.test.ts`.

```ts
// ===================== v0.0.2 =====================

// ---------- shared: availability, matching, signals ----------
export interface Availability {
  /** Hours per week (1–60); null = not specified. */
  readonly weeklyHours: number | null;
  /** YYYY-MM-DD; null = available now. */
  readonly availableFrom: string | null;
}

export type SkillEvidenceLevel = 'verified' | 'self_reported' | 'missing';
export type MatchLabel = 'strong' | 'good' | 'partial';

export interface SkillMatch {
  /** Target (project) skill, in the project's spelling. */
  readonly skill: string;
  readonly level: SkillEvidenceLevel;
  /** Completed projects that verified it; 0 unless verified. */
  readonly projectCount: number;
  /** Average rating of those reviews (one decimal); null unless verified. */
  readonly averageRating: number | null;
}

export interface MatchBreakdown {
  /** 0–100. */
  readonly score: number;
  readonly label: MatchLabel;
  /** One entry per target skill, in target order. */
  readonly skills: readonly SkillMatch[];
}

export interface TalentSignals {
  readonly stats: ProfileStats;
  /** Passport order (projectCount desc, name); max 6. */
  readonly topVerifiedSkills: readonly VerifiedSkill[];
  /** Against the project in context; null when there is no target. */
  readonly match: MatchBreakdown | null;
  readonly location: string;
  readonly availability: Availability;
}

// ---------- companies (MODIFY) ----------
export type TeamSize = '' | '1-10' | '11-50' | '51-200' | '201-1000' | '1000+';

export interface CompanyDetails extends CompanySummary {
  readonly description: string;
  readonly website: string;
  readonly tagline: string;        // NEW
  readonly headquarters: string;   // NEW
  readonly teamSize: TeamSize;     // NEW
}

export interface UpdateCompanyInput {
  readonly name?: string;
  readonly industry?: string;
  readonly description?: string;
  readonly website?: string;
  readonly tagline?: string;       // NEW 0–140
  readonly headquarters?: string;  // NEW 0–80
  readonly teamSize?: TeamSize;    // NEW
}

export interface CompanyReviewExcerpt {
  readonly projectTitle: string;
  readonly rating: number;
  /** First 160 chars of the feedback. */
  readonly excerpt: string;
  readonly studentFirstName: string;
  readonly completedAt: string;
}

export interface CompanyPublicProfile {
  readonly company: CompanyDetails;
  readonly stats: {
    readonly openProjects: number;
    readonly projectsCompleted: number;
    readonly studentsVerified: number;
    readonly averageRatingGiven: number | null;
    readonly memberSince: string;
  };
  /** Open, deadline not passed, newest first, max 12. */
  readonly openProjects: readonly ProjectSummary[];
  /** Max 3; only students with public profiles. */
  readonly recentReviews: readonly CompanyReviewExcerpt[];
}

// ---------- projects (MODIFY) ----------
export type ProjectSort = 'newest' | 'match' | 'deadline';

// ProjectSummary: add
//   /** Only for signed-in students on GET /api/projects; absent otherwise. */
//   readonly match?: MatchBreakdown | null;
// ProjectDetails: add
//   /** Students only; null for anonymous visitors and companies. */
//   readonly match: MatchBreakdown | null;
// ProjectListQuery: add
//   readonly sort?: ProjectSort;

export interface RecommendedProject extends ProjectSummary {
  readonly match: MatchBreakdown;
}

export interface UpdateProjectInput {
  readonly status?: ProjectStatus;
  /** YYYY-MM-DD, after today. */
  readonly deadline?: string;
  /** Only with status 'closed': decline every 'applied' application ("position filled"). */
  readonly declinePending?: boolean;
}

// ---------- applications (MODIFY) ----------
export type ApplicationSource = 'marketplace' | 'invitation';

export interface ChangeRequest {
  readonly note: string;
  readonly requestedAt: string;
}

export interface ApplicationWorkflowFields {
  readonly source: ApplicationSource;
  readonly acceptedAt: string | null;
  /** YYYY-MM-DD; set on accept, pushed to ≥ today + 7 on request-changes. */
  readonly dueDate: string | null;
  /** Change requests used (max 2). */
  readonly revisionCount: number;
  /** Company's decline / end-engagement reason; '' when none. */
  readonly decisionReason: string;
  /** Latest change request while the work is back in progress; null otherwise. */
  readonly lastChangeRequest: ChangeRequest | null;
}

// MyApplication and CompanyApplicant: `extends ApplicationWorkflowFields`

/** Company-side applicant with evidence and match against its project. */
export interface RankedApplicant extends CompanyApplicant {
  readonly signals: TalentSignals;
}

// CompanyDashboard (MODIFY):
//   readonly recentApplicants: readonly RankedApplicant[];
//   /** Submitted work across all projects, oldest submission first, max 5. */
//   readonly reviewQueue: readonly CompanyApplicant[];
// CompanyProjectDetails (MODIFY):
//   readonly applicants: readonly RankedApplicant[];
// CompanyProjectRow (MODIFY): add
//   /** status === 'open' && deadline < today. */
//   readonly isExpired: boolean;

export type ApplicationEventType =
  | 'applied' | 'invitation_accepted' | 'accepted' | 'declined' | 'withdrawn' | 'left'
  | 'submitted' | 'resubmitted' | 'changes_requested' | 'engagement_ended' | 'reviewed';

export interface ApplicationEvent {
  readonly id: string;
  readonly type: ApplicationEventType;
  readonly note: string;
  readonly actorRole: UserRole | null;
  readonly createdAt: string;
}

export interface DeclineInput { readonly reason?: string }          // 0–500
export interface RequestChangesInput { readonly note: string }      // 10–2000
export interface EndEngagementInput { readonly reason: string }     // 10–500
export interface LeaveProjectInput { readonly reason?: string }     // 0–500

// ---------- students: privacy (MODIFY) ----------
export type ProfileVisibility = 'public' | 'companies' | 'private';

// StudentProfile: add
//   /** Opted in to Talent Search / invitations. */
//   readonly discoverable: boolean;
//   readonly availability: Availability;

export type UpdateProfileInput = Partial<Omit<StudentProfile, 'id' | 'avatarUrl' | 'discoverable' | 'availability'>>;

export interface StudentVisibility {
  readonly discoverable: boolean;
  readonly discoverableSince: string | null;
  readonly profileVisibility: ProfileVisibility;
  readonly showGpa: boolean;
  readonly availability: Availability;
  readonly blockedCompanies: readonly CompanySummary[];
}

export interface UpdateVisibilityInput {
  readonly discoverable?: boolean;
  readonly profileVisibility?: ProfileVisibility;
  readonly showGpa?: boolean;
  readonly weeklyHours?: number | null;
  readonly availableFrom?: string | null;
}

// StudentProfilePayload: add
//   /** Owner only (GET /api/me/profile); null on public reads. */
//   readonly visibility: StudentVisibility | null;
export type SkillPassport = Omit<StudentProfilePayload, 'completion' | 'visibility'>;

// ---------- talent & shortlist ----------
export type TalentSort = 'match' | 'rating' | 'verified' | 'newest';

export interface TalentQuery {
  readonly q?: string;
  /** Comma-separated, max 5. */
  readonly skills?: string;
  readonly verifiedOnly?: boolean;
  readonly minRating?: number;
  readonly university?: string;
  readonly availableNow?: boolean;
  /** Id of one of the caller's projects: its skills become the match target. */
  readonly forProject?: string;
  readonly sort?: TalentSort;
  readonly page?: number;
  /** 1–24, default 12. */
  readonly limit?: number;
}

export interface TalentRelation {
  readonly invitation: {
    readonly id: string;
    readonly projectId: string;
    readonly projectTitle: string;
    readonly status: InvitationStatus;
  } | null;
  readonly application: {
    readonly id: string;
    readonly projectId: string;
    readonly projectTitle: string;
    readonly status: ApplicationStatus;
  } | null;
}

export interface TalentCard {
  readonly student: StudentSummary;
  readonly signals: TalentSignals;
  readonly relation: TalentRelation;
}

export interface TalentFilters {
  readonly skills: readonly string[];
  readonly universities: readonly string[];
}

export interface ShortlistMark {
  readonly studentId: string;
  readonly note: string;
  readonly tags: readonly string[];
  readonly updatedAt: string;
}

export interface ShortlistEntry extends TalentCard {
  readonly note: string;
  readonly tags: readonly string[];
  readonly addedAt: string;
  readonly updatedAt: string;
}

export interface ShortlistInput { readonly note?: string; readonly tags?: readonly string[] }
export interface ShortlistQuery { readonly tag?: string; readonly q?: string }

// ---------- invitations ----------
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
export type InvitationDeclineReason = 'busy' | 'not_interested' | 'skills_mismatch' | 'other';

export interface InvitedProject extends ProjectSummary {
  readonly deliverables: readonly string[];
}

export interface StudentInvitation {
  readonly id: string;
  readonly status: InvitationStatus;
  readonly message: string;
  readonly createdAt: string;
  readonly respondedAt: string | null;
  /** YYYY-MM-DD: min(created + 14 days, project deadline). */
  readonly expiresOn: string;
  readonly invitedBy: { readonly fullName: string; readonly avatarUrl: string | null } | null;
  readonly project: InvitedProject;
  /** Own skills vs project skills. */
  readonly match: MatchBreakdown | null;
  readonly applicationId: string | null;
}

export interface CompanyInvitation {
  readonly id: string;
  readonly status: InvitationStatus;
  readonly message: string;
  readonly createdAt: string;
  readonly respondedAt: string | null;
  readonly declineReason: InvitationDeclineReason | null;
  readonly student: StudentSummary;
  readonly project: { readonly id: string; readonly title: string };
  readonly applicationId: string | null;
}

export interface InvitationQuota { readonly pending: number; readonly limit: number }

export interface CompanyInvitationList {
  readonly items: readonly CompanyInvitation[];
  readonly quota: InvitationQuota;
}

export interface CompanyInvitationQuery {
  readonly projectId?: string;
  readonly studentId?: string;
  readonly status?: InvitationStatus;
}

export interface InviteInput { readonly studentId: string; readonly message: string }  // message 0–1000
export interface AcceptInvitationInput { readonly motivation?: string }                // 0–2000
export interface DeclineInvitationInput {
  readonly reason?: InvitationDeclineReason;
  readonly blockCompany?: boolean;
}

// ---------- messages ----------
export interface ThreadCounterpart {
  readonly name: string;
  readonly avatarUrl: string | null;
  readonly role: UserRole;
  /** Set when the counterpart is a student. */
  readonly studentId: string | null;
  /** Set when the counterpart is a company. */
  readonly company: CompanySummary | null;
}

export interface ThreadMessage {
  readonly id: string;
  readonly body: string;
  readonly createdAt: string;
  readonly mine: boolean;
  readonly senderRole: UserRole;
  readonly senderName: string;
  readonly senderAvatarUrl: string | null;
}

export interface MessageThread {
  readonly applicationId: string;
  readonly applicationStatus: ApplicationStatus;
  readonly project: { readonly id: string; readonly title: string };
  readonly counterpart: ThreadCounterpart;
  /** Oldest first; the latest 200 (or only newer than `after`). */
  readonly items: readonly ThreadMessage[];
  readonly counterpartLastReadAt: string | null;
  readonly canSend: boolean;
  readonly readOnlyReason: string | null;
}

export interface ThreadSummary {
  readonly applicationId: string;
  readonly applicationStatus: ApplicationStatus;
  readonly project: { readonly id: string; readonly title: string };
  readonly counterpart: ThreadCounterpart;
  /** preview ≤ 140 chars. */
  readonly lastMessage: { readonly preview: string; readonly createdAt: string; readonly mine: boolean } | null;
  readonly unreadCount: number;
}

export interface ThreadList {
  readonly items: readonly ThreadSummary[];
  readonly unreadTotal: number;
}

export interface SendMessageInput { readonly body: string }     // 1–2000
export interface ReportMessageInput { readonly reason: string } // 0–500
```

`frontend/src/lib/limits.ts` (F): `MAX_REVISIONS = 2`, `MESSAGE_MAX = 2000`, `INVITE_MESSAGE_MAX = 1000`, `SHORTLIST_NOTE_MAX = 2000`, `SHORTLIST_TAGS_MAX = 8`, `TALENT_PAGE_SIZE = 12`, `INVITATION_TTL_DAYS = 14`, `COMPARE_MAX = 4`.

**`endpoints.ts` additions (F)**

`client.ts` gains `http.put`. New and extended API objects:

```ts
talentApi:
  search(q, signal) → { items, meta }
  filters()
  shortlist(q)
  shortlistMarks()
  shortlistTags()
  saveToShortlist(studentId, input)
  removeFromShortlist(studentId)

invitationsApi:
  invite(projectId, input)
  companyList(q)
  cancel(id)
  mine(status?)
  accept(id, input)
  decline(id, input)

messagesApi:
  threads()
  thread(applicationId, after?)
  send(applicationId, input)
  markRead(applicationId)
  report(messageId, input)

companiesApi:
  get(companyId)

applicationsApi (additions):
  decline(id, input?)        // optional, backward compatible
  requestChanges(id, input)
  end(id, input)
  leave(id, input)
  events(id)

companyApi (additions):
  updateProject(id, input)   // setProjectStatus stays as a wrapper
  uploadLogo(file)
  removeLogo()

studentsApi (additions):
  updateVisibility(input)
  unblockCompany(companyId)

projectsApi (additions):
  recommended(limit?)

notificationsApi (additions):
  read(id)
```

**`queryKeys.ts` additions (F)**

```ts
talent: ['talent'],
talentSearch: (q) => ['talent', 'search', q],
talentFilters: ['talent', 'filters'],
shortlist: (q) => ['talent', 'shortlist', q],
shortlistMarks: ['talent', 'shortlist', 'marks'],
shortlistTags: ['talent', 'shortlist', 'tags'],
invitations: ['invitations'],
myInvitations: ['invitations', 'mine'],
companyInvitations: (q) => ['invitations', 'company', q],
messages: ['messages'],
messageThreads: ['messages', 'threads'],
messageThread: (id) => ['messages', 'thread', id],
applicationEvents: (id) => ['applications', 'events', id],
recommendations: ['projects', 'recommended'],
companyPublic: (id) => ['companies', id],
```

**Invalidation contract**

| After | Invalidate |
|---|---|
| shortlist changes | `qk.talent` |
| invitation changes | `qk.invitations`, `qk.talent`, `qk.company`, `qk.applications`, `qk.notifications` |
| sending a message | `qk.messages` |
| workflow actions | `qk.applications`, `qk.company`, `qk.students`, `qk.notifications` |
| visibility change | `qk.students` |

---

## 5. Routes and navigation (F writes `router.tsx`, `navLinks.ts` and `TopNav.tsx`)

**Router**
- Add access level `'auth'` to `page()` → `<RequireAuth>` with no role.
- New lazy routes:

| Path | Page | Access |
|---|---|---|
| `company/talent` | `pages/talent/TalentPage` | `company` (URL state: `?tab=search\|shortlist&q&skills&verifiedOnly&minRating&university&availableNow&forProject&sort&page`) |
| `messages` | `pages/messages/MessagesPage` | `auth`, both roles (`?application=<id>` selects a thread) |
| `companies/:companyId` | `pages/companies/CompanyPublicPage` | public (P1; the stub renders an EmptyState until T7 lands; nothing links to it before the integration pass) |

- URL states on existing pages (no new routes):
  - `my-projects?tab=invitations`: a frontend-only tab (`MyProjectsView = MyApplicationsTab | 'invitations'`, in `pages/my-projects/tabs.ts`). It is the **last** tab, keeping the Figma order: "Invitations" plus a navy count chip when anything is pending.
  - `company/projects/:projectId?sort=match|newest|rating&verified=1` (T4).
  - `/projects?sort=match|deadline` (T6).

**Navigation.** `NavItem` gains `readonly badge?: 'messages'`, and TopNav shows an info-colour dot when `useUnreadMessagesCount() > 0`.

| Role | Nav items |
|---|---|
| Student | Projects · My Projects · **Messages** (badge) · Skill Passport · Profile. "For Companies" is removed for signed-in students (a B2B page in the student nav) and stays for guests. |
| Company | Projects · Company Console · **Find Talent** (`/company/talent`) · **Messages** (badge) · Create Project |
| Guest | unchanged |

Company Console is active on `/company/**`, except `/company/projects/new` and `/company/talent/**`.

**Entry points into the new pages**
- **Console (T4):** a "Find talent" outline button in the console header, and a "Find matching students" link in ProjectHeader → `/company/talent?forProject=:id`.
- **Passport and profile (T6):** Invite and Shortlist buttons when the viewer is a company.
- **Notifications:** deep links as listed in section 3.

---

## 6. Tracks

**Ownership rule.** A track may edit only the files it owns. Everything not listed under a track belongs to Foundation (F) and the Integration pass (I): migrations, both type files, `modules/shared/*`, `lib/*`, `middleware/*`, `routes.ts`, `app.ts`, `db/seed*`, `docs/*`, `README`, frontend `api/*`, `router.tsx`, `components/**` except `NotificationsMenu.tsx`, `lib/**`, `test/render.tsx`, `e2e/helpers.ts`, `test/seed.test.ts` and `test/api-contract.test.ts`. Each track writes its own `backend/test/<name>.test.ts` and `e2e/<name>.spec.ts` and works TDD: tests first, then green, with at least 80% coverage on its module.

**Cross-track widgets.** F creates each file below with its final props and a `null`/minimal render. The owning track implements it; other tracks just place it.

| File (owner) | Exports and props |
|---|---|
| `pages/talent/widgets.tsx` (T1) | `ShortlistToggle({ studentId, studentName, variant?: 'icon' \| 'button', className? })` renders only for companies and is optimistic via `qk.shortlistMarks`. `ShortlistNotePreview({ studentId })` is the "Your note" block, or null. |
| `pages/invitations/widgets.tsx` (T2) | `InviteToProjectButton({ student: { id, fullName }, defaultProjectId?, label?, variant?: 'primary' \| 'outline' \| 'ghost', size?: 'sm' \| 'md', className? })`, which opens the InviteModal. `InvitationsPanel()`. `usePendingInvitationCount(): number`. `ProjectInvitationBanner({ projectId })`. `usePendingInvitation(projectId): StudentInvitation \| null`. `ProjectInvitationsSection({ projectId })` for the company "Invited" group. |
| `pages/messages/widgets.tsx` (T3) | `MessageButton({ applicationId, counterpartName, variant?: 'button' \| 'icon', className? })`, which opens the ConversationDrawer and shows an unread dot from `qk.messageThreads`. `useUnreadMessagesCount(): number`. |
| `pages/companies/widgets.tsx` (T7) | `CompanyLogoUploader({ company: CompanyDetails })` |

F also writes two components fully, with tests:
- `components/ui/MatchPill.tsx`: `{ match: MatchBreakdown | null; audience?: 'company' | 'student'; size?: 'sm' | 'md' }`. It shows "92% match"; strong = success, good = info, partial = gray. For students it is hidden below 40; null renders nothing.
- `components/ui/SkillEvidenceList.tsx`: `{ skills: readonly SkillMatch[]; max?: number; audience?: 'company' | 'student' }`. Verified chips are success-coloured with BadgeCheck and the title "Verified in N projects · avg 4.8". Self-reported chips use `bg-tag`. Missing chips have a dashed `border-line` and muted text, with the student hint "Not yet". Every chip has sr-only text.

### F: Foundation (orchestrator, blocks every track)

**Backend**
- Migrations 005–009.
- `types/api.ts` mirror and the contract test.
- Shared engine: `shared/match-rules.ts`, `talent-profiles.ts`, `privacy.ts`, `events.ts`, with tests; `dueDateFor`.
- `shared/sql.ts` and `rows.ts` updated for the company brand columns.
- Notifications repository additions; `userRateLimit`.
- `routes.ts` mounts new routers whose factories are stubs returning an empty `Router`, one per new module folder:
  - `talent/talent-routes.ts`
  - `invitations/invitation-routes.ts`
  - `messages/message-routes.ts`
  - `companies/company-public-routes.ts`
- Placeholders so everything compiles, each tagged `// TODO(v002:T#)`:
  - `application-rows` maps the plain new columns for real, with `lastChangeRequest: null`;
  - company-service returns `signals: emptySignals()` and `reviewQueue: []`;
  - project and company services return `match: null`;
  - the student repository maps `discoverable` and `availability`; the owner payload returns `visibility: null`.
- Seed: `seed-v002.ts` and `seed-extras.ts`, plus the setup hook (section 7).
- Docs: `docs/api-contract.md` v0.0.2 sections and state diagram; `docs/seed-data.md`.

**Frontend**
- `types.ts`, `client.put`, `endpoints.ts`, `queryKeys.ts`, `router.tsx`, `navLinks.ts`, TopNav dot, `lib/limits.ts`.
- MatchPill and SkillEvidenceList.
- Widget stubs and page stubs (TalentPage, MessagesPage, CompanyPublicPage).
- Every existing fixture updated for the new required fields: `pages/*/testFixtures.ts`, `testData.ts`, `profileFixtures.ts`, `test/render.tsx`.

**Exit criteria**
- `npm run typecheck && npm test && npm run e2e` all pass.
- Migrations apply both on a restored copy of the live DB and on a fresh DB.
- `db:setup` on the live DB applies the demo extras once; a second run does nothing.

### T1: Talent and shortlist (P0: features 3 and 4)

- **Owns:** `backend/src/modules/talent/**`, `backend/test/{talent,shortlist}.test.ts`, `frontend/src/pages/talent/**`, `e2e/talent.spec.ts`.
- **Depends on:** F (shared engine, privacy fragments, tables). It reads `project_invitations`, `applications` and `company_shortlist` through its own SQL.
- **UI:**
  - TalentPage with tabs "Search" and "Shortlist (N)".
  - A navy hero band with SearchBar, then a FilterBar reusing the marketplace look (it can't import from `pages/marketplace`, so it builds its own dropdown in its folder, styled the same).
  - A 3/2/1-column grid of TalentCards, skeletons, the empty state "No students match. Try removing Verified only", and pagination identical to ProjectResults.
  - The note popover styled like FilterMenuPanel, with a tag input.
- **Acceptance:**
  - Backend tests:
    - 401 for anonymous and 403 for students;
    - only discoverable, non-private, non-blocking students are returned;
    - "React" matches a verified "React & TypeScript";
    - `verifiedOnly` works;
    - `forProject` from another company → 404;
    - `limit=25` → 400;
    - response keys never include email, GPA or note;
    - shortlist upsert is idempotent, tags are de-duplicated, company ids and unknown ids → 404, opted-out unrelated students are hidden, and the note never leaks through `/api/students/*`, `/api/me/*` or `/api/projects/*`.
  - Frontend tests: URL-driven filters, the match pill appears once a project is picked, and the toggle is optimistic with rollback on error.
  - **E2E:** Sarah → Find Talent → "Match against: UI Redesign" → cards are sorted by match with verified chips → shortlist Alex with the note "dataviz" → the Shortlist tab shows the note and the tag filter works.

### T2: Invitations (P0: feature 5)

- **Owns:** `backend/src/modules/invitations/**`, `backend/test/invitations.test.ts`, `frontend/src/pages/invitations/**`, `e2e/invitations.spec.ts`.
- **Depends on:** F, and the existing ApplicationRepository methods `findApplyTarget`, `lockExisting`, `create`, `reactivate` and `findMine`, whose signatures T5 must not change.
- **UI:**
  - InviteModal:
    - the project select lists only open, non-expired projects and disables ones already invited (`companyList({ studentId })`);
    - a message box prefilled with "Hi {first name}, …", with a counter;
    - the quota line;
    - the hint "If they accept, the project starts immediately";
    - server errors shown inline.
  - InvitationCard (student): CompanyLogo, VerifiedTag, title (18/700 navy), a quoted message (`border-l-[3px] border-info bg-page`) signed "— Sarah Chen, Stripe", the meta rows (duration, format, green stipend, deadline, "Expires Oct 9"), SkillEvidenceList, and the buttons "Accept & start" (primary), "Decline" (outline; opens a modal with reason chips and a block checkbox) and "View project" (ghost). Expired, declined and withdrawn cards are muted and carry a Pill.
  - ProjectInvitationBanner: an info-coloured banner with Accept and Decline.
  - ProjectInvitationsSection: rows with Cancel and the decline reason.
- **Acceptance:**
  - Backend tests: every invite check (steps 1–6 in 3.2, including 5 pending for an unverified company → 429 and reopening a cancelled invitation). Accept creates an `in_progress` application with source `invitation` and a due date, and notifies the owner. Accepting an expired invitation → 409. An apply-vs-accept race gives exactly one success. Decline with block → the company gets 404 on a new invite and the student disappears from its search. The notification text never contains the message. Another student's invitation → 404.
  - **E2E:** register a student via the API, make them discoverable via PATCH → Sarah invites them to CS Automation → the student sees "Invitations 1" → Accept & start → the Active tab shows the project "In progress" with an "Invited" chip → Sarah's project page lists them In progress.

### T3: Messages and notifications (P0: feature 6; P1: feature 12)

- **Owns:** `backend/src/modules/messages/**`, `backend/src/modules/notifications/**` (after F), `backend/test/{messages,notifications}.test.ts`, `frontend/src/pages/messages/**`, `frontend/src/components/layout/NotificationsMenu.tsx`, `e2e/messages.spec.ts`.
- **Depends on:** F. Nothing else.
- **UI:**
  - ConversationDrawer: a native `<dialog>` placed on the right, 440px wide on desktop and full screen below `sm`.
  - MessagesPage: a thread list (avatar or logo, name, project, preview, unread dot) and a conversation pane; on mobile, list then thread.
  - Composer: TextArea, counter from 1800 characters, "Send"; Enter sends, Shift+Enter adds a newline.
  - Empty state: "Ask {Company} about the brief", with 3 suggestion chips.
  - Read-only threads show a gray banner with the reason.
  - Each message has a kebab menu with Report.
  - A static safety hint: "Never share passwords or pay to get a project."
  - Polling: the thread every 10 s and the thread list every 30 s, only while `document.visibilityState === 'visible'`.
  - NotificationsMenu: per-item read on click, no auto mark-all on close.
- **Acceptance:**
  - Backend tests: another company or student → 403; the pre-reply guard; declined or withdrawn → 409; an ownerless company → `canSend` false; two messages → one unread notification; `read` clears unread and the notification; the thread order and `unreadTotal`; a 2001-character body → 400; reporting is idempotent; per-item read of someone else's notification → 404.
  - **E2E:** Sarah's nav shows the dot → open the Amir thread → reply → sign in as Amir → dot → the reply is visible → Amir answers.

### T4: Hiring console (P0: features 2 and 7, company side; P1: feature 8 and the company UI of feature 9; brand fields of feature 11)

- **Owns:** `backend/src/modules/company/**`, `backend/test/{company,company-signals}.test.ts`, `frontend/src/pages/company/**` (including `landing/`), `e2e/hiring.spec.ts`.
- **Depends on:** F; `applications.listProjectApplicants`/`listRecentApplicants` and `projects.findById` (unchanged signatures); and it places the T1/T2/T3/T7 widgets.
- **UI:**
  - ApplicantCard:
    - MatchPill next to StatusPill;
    - stats line "★ 4.8 · 3 verified projects · 10 h/week";
    - SkillEvidenceList on the project skills, replacing SkillTagList;
    - an "Invited" chip when source is `invitation`;
    - "Due Oct 12 · 9 days left" when in progress;
    - ShortlistToggle, ShortlistNotePreview and MessageButton;
    - a hover or focus Compare checkbox;
    - "Invite to another project" on completed and declined cards.
  - Applicant list: a segmented control (Best match / Newest / Highest rated) and a "Verified only" checkbox, both in the URL; the compare bar and modal.
  - ReviewModal: a secondary "Request changes" action that swaps the body for "What should be improved?" and shows "1 of 2 revisions left"; disabled at the limit. When the rating drops below 3, skills are unchecked with a hint.
  - Decline ConfirmModal: optional reason chips ("Skills don't match yet", "Position filled", "Missing portfolio") plus a textarea.
  - In-progress footer: "End engagement" (ghost, danger tone) opening a ConfirmModal with a required reason.
  - ProjectInvitationsSection placed as the "Invited" group.
  - ListingStatusButton: reopening with a past deadline opens a modal with DeadlineField; closing offers "Also decline N pending applicants".
  - ProjectHeader: "Extend deadline" and "Find matching students".
  - Console:
    - RecentApplicant shows its real status and match, replacing the hardcoded "Reviewing" chip;
    - a new "Needs review" queue card;
    - PostingRow shows an "Expired" gray Pill and "Extend deadline";
    - a "Find talent" button.
  - EditCompanyProfileModal: tagline, headquarters and team size fields, plus CompanyLogoUploader.
  - `/for-companies` copy: "one to twelve weeks" becomes "one week to a few months", and a talent-search mention is added.
- **Acceptance:**
  - Backend tests: seed persona matches on UI Redesign applicants; `reviewQueue` ordering; `isExpired`; PATCH deadline and reopen rules; `declinePending` declines only `applied` applications and notifies each; the new profile fields are validated.
  - Frontend tests: sorting and filtering keep server order within ties; compare allows at most 4, uses an accessible table and can accept from the modal.
  - **E2E:** Sarah → UI Redesign → "Best match" → compare 2 → accept one from the modal; request changes on a submitted applicant (continued in T5).

### T5: Application workflow and My Projects (P1: feature 9; hosts the P0 student surfaces of features 5 and 6)

- **Owns:** `backend/src/modules/applications/**`, `backend/test/{applications,application-workflow,workflow-v002}.test.ts`, `frontend/src/pages/my-projects/**`, `e2e/lifecycle.spec.ts`, `e2e/workflow.spec.ts`.
- **Depends on:** F; it places T2's `InvitationsPanel`/`usePendingInvitationCount` and T3's `MessageButton`.
- **UI:**
  - The Invitations tab.
  - Rows:
    - a "DUE" column for in-progress rows ("Oct 12 · 9 days left", warning within 3 days, danger when overdue), keeping the application deadline for other statuses;
    - a warning-tone "Changes requested" banner with the note, and the action "Resubmit" (the SubmitDeliverablesDialog prefilled with the previous link and notes plus a warning callout);
    - a secondary "Leave project" action (a dialog styled like WithdrawDialog);
    - declined rows show "Feedback from {Company}" in a ClampedText when there is a reason;
    - an "Invited" chip;
    - MessageButton with an unread dot.
  - Titles keep linking as today.
- **Acceptance:**
  - Backend tests:
    - a transition table test covering every new edge;
    - the cap of 2 revisions;
    - `end` requires a reason; `leave` only from `in_progress`;
    - resubmitting from `submitted`;
    - the decline reason is stored and an empty body still works;
    - one event per transition;
    - `accept` sets `accepted_at`/`due_date`;
    - `reactivate` resets the new fields;
    - apply with a pending invitation → 409; an 11th `applied` application → 409;
    - review skills outside the project → 400;
    - every old 409 message is unchanged.
  - **E2E:** company requests changes → the student sees the banner and resubmits → the company reviews → completed with verified skills.

### T6: Student privacy, profile and marketplace fit (P0: features 1 and 7, marketplace side; P1: feature 10)

- **Owns:** `backend/src/modules/students/**`, `backend/src/modules/projects/**`, `backend/test/{students,projects,passport-rules,privacy}.test.ts`, `frontend/src/pages/{profile,passport,marketplace,project-details}/**`, `e2e/student.spec.ts`, `e2e/discovery.spec.ts`.
- **Depends on:** F; it places T1's `ShortlistToggle` and T2's `InviteToProjectButton`, `ProjectInvitationBanner` and `usePendingInvitation`. It keeps `ProjectRepository.findById` and `searchOpen` signatures.
- **UI:**
  - EditProfile: a FormSection "Visibility & availability" (`id="visibility"`, focused from the hash) containing:
    - the switch "Let companies find me and invite me to projects", with helper text listing what companies see (name, headline, university, skills, verified skills; never your email);
    - three radio cards for visibility (selected: navy 1.5px border, `bg-subtle`);
    - the Show GPA toggle;
    - an hours/week select (5 / 10 / 15 / 20 / 30);
    - an "Available from" date;
    - blocked companies with Unblock.
  - Profile and passport header: the pill "Open to projects · 10 h/week" (`bg-success-bg text-success-ink`, 12/700 uppercase, like PassportStatusPill), and "Visible to: Everyone" next to Copy link.
  - A company viewer sees Invite and Shortlist buttons.
  - A one-time dismissible banner "Your passport has verified skills. Let companies find you? [Turn on]" (dismissal kept in localStorage, wrapped in try/catch).
  - Marketplace: the "Recommended for you" strip (20/800 heading, "Based on your skills and company-verified work", up to 3 ProjectCards, horizontal snap on mobile, "See all" → `?sort=match`), shown only to a signed-in student with no filters and at least 1 result; the sort dropdown; MatchPill (student audience) on ProjectCard with a check mark on tags the student has.
  - Project details: a "Your fit" card with ProgressBar and SkillEvidenceList (student audience) and the hint "Complete this project to get them verified"; ProjectInvitationBanner; Apply hidden while an invitation is pending.
  - ApplyModal: a soft hint below 50 characters.
- **Acceptance:**
  - Backend tests:
    - visibility validation, including the discoverable-vs-private rule;
    - the viewer matrix: anonymous, other student, unrelated company, related company, owner × public, companies, private;
    - GPA hiding;
    - expired listings are absent from the list and filters but still reachable by URL;
    - `sort=match` requires a student;
    - `items.match` is present only for students;
    - recommendations exclude applied projects and scores below 30.
  - **E2E:** Amir turns on discovery → Sarah finds him in Talent. A companies-only passport shows "Profile not available" to an anonymous visitor and loads for Sarah.

### T7: Company brand (P1: feature 11), then certificates (P2: feature 13). Starts when the first agent frees up.

- **Owns:** `backend/src/modules/companies/**`, `backend/src/modules/avatars/**`, `backend/test/{company-public,avatar,auth-avatar}.test.ts`, `frontend/src/pages/companies/**`, `e2e/company-page.spec.ts`.
- **Depends on:** F, and T4's modal placement (the stub already exists).
- **UI:** CompanyPublicPage:
  - a white header card: CompanyLogo 72, name, VerifiedTag (or a neutral "Unverified" pill), tagline, a meta row (Globe website · MapPin HQ · Users team size);
  - 3 compact stat cards like ProjectStats;
  - an "Open projects" grid in ProjectCard style (built locally);
  - "How we review" excerpts;
  - empty state "No open projects right now" → Browse marketplace.
- CompanyLogoUploader: a square preview (`rounded-lg`) with the AvatarField interaction pattern.
- **Acceptance:** upload validation matches the avatar rules; replacing a logo deletes the old file; the public payload excludes expired projects and non-public students; a malformed id → 404. **E2E:** Sarah uploads a logo → the marketplace card shows it → `/companies/<stripe>` lists 2 open projects.

### I: Integration pass (orchestrator, after the tracks)

- Wire `CompanyLink` (F adds `components/ui/CompanyLink.tsx`) into ProjectCard, CompanyCard, InvitationCard and ApplicationRow once T7 has shipped.
- `grep -r "TODO(v002"` must return nothing.
- Run the full typecheck, unit tests and e2e.
- Take screenshots at 1440 and 375 of every new or changed page and compare them against the Figma language.
- Update README (v0.0.2 features, new demo flows) and `docs/seed-data.md`.

**Suggested order:** F (~1.5 h) → T1–T6 in parallel (backend first, then UI) → T7 → P2, in the order 15 (T5), 16 (T3), 14 (T6), 13 (T7) → I.

---

## 7. Seed additions (F): additive and idempotent

- **Where the code lives:** `backend/src/db/seed-v002.ts` (data) and `seedV002(db)` in `seed-extras.ts`. Every row uses a deterministic `seedId('<kind>:<key>')` and `ON CONFLICT DO NOTHING`. The whole thing runs in one transaction.
- **When it runs:**
  - at the end of `seedDatabase`, so it covers fresh databases, `db:reset` and e2e;
  - from `setup.ts` when the database is not empty, the environment is not production and the seed user `sarah` exists (the live dev DB).
- **What it may touch:** only demo rows, identified by seed ids. Each insert is guarded with `WHERE NOT EXISTS` against conflicting real state, for example an invitation is skipped if the student has since applied.

**Data**

1. **Discoverability.** Update only where `discoverable_at IS NULL`: set `is_discoverable = true` and `discoverable_at = '2026-09-20'`.

   | Student | Weekly hours | Available |
   |---|---|---|
   | Amir | 15 | now |
   | Alex | 10 | now |
   | Johnathan | 20 | now |
   | Emily | 10 | from 2026-10-15 |
   | student01–12 | alternating 10 / 15 / 20 | now |

   student05 gets `profile_visibility = 'companies'`. Students 13–20 stay not discoverable.

2. **Due dates on seeded in-progress rows.** Where `accepted_at IS NULL`: `accepted_at = updated_at`, `due_date = updated_at::date + weeks × 7`. For Amir on UI Redesign this gives a due date 4 weeks after acceptance.

3. **Invitations.** All companies are verified, so Stripe's quota reads 2 of 30.

   | Key | From → to, project | Status | Details |
   |---|---|---|---|
   | `stripe-cs-amir` | Stripe → Amir, Customer Success Automation | pending | created 2026-09-25 10:00, invited_by Sarah. "Hi Amir, you ramped up fast on our checkout audit. We also need someone to map and automate our customer-success workflows, and your process-minded backend work fits. Interested?" |
   | `linear-amir` | Linear → Amir, Sentiment Analysis | pending | created 2026-09-24 16:00, invited_by null (Linear has no owner). "Hi Amir, your company-verified Python work stood out. Our sentiment engine needs clean, tested data pipelines. Want to join?" |
   | `stripe-checkout-alex` | Stripe → Alex, UI Redesign | pending | created 2026-09-24 11:00. "Hi Alex, your prototyping work for Webflow was excellent. We'd love a second designer on the checkout redesign." |
   | `stripe-checkout-s18` | Stripe → student18, UI Redesign | declined | reason `busy`; created 2026-09-20, responded 2026-09-22. Student18 is not discoverable but is related through a completed CS Automation project, so the invite rules allow it. |

4. **Stripe shortlist.**

   | Student | Tags | Note |
   |---|---|---|
   | Alex | frontend, dataviz | "Outstanding D3 and prototyping evidence (3 verified projects). Invited to the checkout redesign." |
   | Emily | frontend | "Strong React/TypeScript. Applied to CS Automation, decide by Oct 1." |
   | Johnathan | design, research | "Berkeley design student, wants to run on-campus usability tests." |
   | student09 | alumni | "Delivered an excellent checkout audit (5.0). Re-hire for Q4." |

5. **Message threads.**
   - **Amir ↔ Stripe** on application `amir-stripe-checkout`:
     1. Sarah, 09-22 10:05: "Welcome aboard, Amir! I've shared the Figma file. Our biggest drop-off is the card-input step, so start there."
     2. Amir, 09-22 11:40: "Thanks Sarah, I have access. Should the prototype cover Apple Pay, or card input only?"
     3. Sarah, 09-23 09:15: "Card input plus the error states. Apple Pay is a stretch goal."
     4. Amir, 09-25 18:20: "Perfect, I'll share low-fi wireframes of 3 layouts by Friday."

     Read state: the student side read at 09-23 09:20; the company side read at 09-23 09:15, so Sarah has 1 unread.
   - **Johnathan → Stripe** on `johnathan-stripe-checkout`, 09-25 12:10: "Hi! Is usability testing expected to be remote, or can I recruit participants on campus at Berkeley?" Sarah has 1 unread, and the pre-reply guard stops Johnathan from sending a second message.
   - **Emily ↔ Stripe** on `emily-stripe-cs-automation`:
     1. Sarah, 09-24 09:00: "Hi Emily, thanks for applying! Could you share a process map you've built before?"
     2. Emily, 09-24 13:30: "Sure, here's one from my ops internship: https://example.com/emily-process-map"

     Both sides have read it.

6. **Notifications.**
   - Amir, unread: "Stripe invited you to Customer Success Automation Workflow Map" (09-25 10:00) and "Linear invited you to Customer Support Sentiment Analysis Engine" (09-24 16:00), both → `/my-projects?tab=invitations`.
   - Alex, unread: "Stripe invited you to UI Redesign for Mobile E-Commerce checkout flow".
   - Sarah, unread: "New message from Amir Zhanseitov about UI Redesign…" and "New message from Johnathan Higgins about UI Redesign…", both with `kind='message'`, `ref_id` = the application, linking to `/messages?application=<id>`.
   - Sarah, read: "{student18} declined your invitation to UI Redesign…".

**What stays identical to the Figma data:** 7 marketplace listings; Stripe's 2 / 22 / 14 dashboard stats; Amir's My Projects order and passport. **`seed.test.ts` changes:** Amir's unread count goes from 1 to 3. New assertions: Stripe pending invitations = 2, shortlist = 4, Sarah `unreadTotal` = 2, and 16 discoverable students.

---

## 8. MVP gaps to fix now

| Gap | Where it's fixed |
|---|---|
| The marketplace and `/filters` show listings whose deadline has passed; Apply then returns 409. | T6 |
| An expired listing can be "reopened" but still rejects every application, and its deadline can't be changed. Now: PATCH `deadline` plus a reopen check. | T4 |
| Closing a listing leaves `applied` students pending forever. Now: optional decline-all with a "position filled" notice. | T4 |
| Reviews can verify free-text skills that are not in the project (e.g. "React & TypeScript"), which fragments passports and matching. Now: the server requires a subset of the project's skills; the UI unchecks skills when the rating is below 3. | T5 / T4 |
| Console "Recent applicants" hardcodes the "Reviewing" chip, and submitted work has no review queue. | T4 |
| The My Projects DEADLINE column shows the application deadline for work already in progress. Now: a real `due_date`. | T5 |
| Closing the bell marks everything read, and there is no per-item read. | T3 |
| Unlimited pending applications with empty motivations. Now: a cap of 10 applications in `applied` status plus a motivation hint. | T5 / T6 |
| Signed-in students see the B2B "For Companies" nav item. Now: it is replaced by Messages. | F |
| The `/for-companies` copy says "one to twelve weeks", but the API allows 1–52. | T4 |
| Only per-IP rate limits. Now: a per-user `userRateLimit` on every new write endpoint. | F |

**Deferred to v0.0.3:**
- change and reset password, a sessions list and "log out everywhere";
- email verification;
- company verification (DNS TXT) and an admin tool, since every real company stays unverified;
- multi-seat companies;
- full project editing;
- account deletion and export;
- a `show_submission_links` privacy toggle;
- the server-vs-browser "today" mismatch on deadline day.