## v0.0.2 spec review: "Companies choose people"

**Verdict:** the product direction is right, but four things need fixing before F starts:
- the seed data expires by date;
- blocks can be bypassed through RELATED_TO;
- the application code that all tracks share is missing pieces;
- the e2e specs depend on each other.

### 1. Blockers (fix in the spec before F)

1. **The seed data expires by date.** Every seed timestamp is fixed ("today is 2026-09-24", `backend/src/db/seed-data.ts`), and the real date is already 2026-09-26.
   - The seeded invitations reach their 14-day limit on Oct 8–9.
   - UI Redesign's deadline is Oct 15, and every open listing is past its deadline by Nov 2.
   - The new rule that hides past-deadline listings, and the expiry calculated at read time, will break `seed.test` ("7 marketplace listings", "Stripe pending = 2"), the e2e runs and the demo on a calendar date.
   - The expiry SQL also mixes the database's `now()` with Node's `todayIsoDate()`.
   - **Fix:**
     - Add a `seedDate()` helper that shifts every seed date by `todayIsoDate() - '2026-09-24'` days at seed time.
     - Store `project_invitations.expires_on DATE` (= invite day + 14).
     - Calculate expiry from `expires_on < $today OR p.deadline < $today OR p.status <> 'open'`, with `$today` always passed in from Node.
2. **Blocks can be bypassed.** Invite, shortlist and private-profile access all use `DISCOVERABLE_BY OR RELATED_TO`, but only `DISCOVERABLE_BY` checks `company_blocks`. A student who blocked a company they once completed a project with can still be invited by it.
   - **Fix:** use `NOT blocked AND (DISCOVERABLE_BY OR RELATED_TO)` everywhere. Put it in `privacy.ts` as one function, `companyCanReach(paramIdx)`.
3. **RELATED_TO counts stored `pending` invitations, including expired ones.** A company that invites a student who later goes private keeps access to the profile (and GPA) indefinitely.
   - **Fix:** RELATED_TO = the student has a non-withdrawn application to one of the company's projects. Every accepted invitation already has one, and pending invitations should not grant access.
4. **The seeded Linear invitation leads nowhere.** Linear has no owner. If Amir accepts it, he is `in_progress` on a project nobody can review or message.
   - **Fix:** drop `linear-amir` (Amir's unread count becomes 2). Also refuse invite and accept when `companies.owner_id IS NULL`.
5. **Demo students would appear to real companies.** On the live database, `seedV002` makes student01–12 discoverable, so real companies would see and invite fake demo students.
   - **Fix:** leave demo students out of Talent for companies that aren't demo companies (email `@skillbridge.dev` or seed ids, via a `users.is_demo` flag or a helper). Alternatively, skip the discoverability step of seed-extras on the live database.

### 2. Contradictions with the code and contract

- **Existing 409 message:** the accept step 4 message "You already applied to this project" differs from the existing `ALREADY_APPLIED` = "You have already applied to this project" (`backend/src/modules/applications/application-service.ts`). F should export the constant, and T2 should reuse `createOrReactivate`, which is private today.
- **`ApplicationState` is missing fields** (`application-repository.ts`): `durationWeeks`, `revisionCount`, `dueDate`, `source` and `reviewedAt`. T2 and T5 need them for due dates, T5 for the revision cap, and T3 for the 30-day close. `ApplyTarget` also lacks `durationWeeks`. F should add them to `STATE_SELECT` / `findApplyTarget`.
- **The same status writes would exist in three tracks.** T2's invitation accept and T4's `declinePending` would write `applications.status`, `accepted_at` and `due_date` with their own SQL, bypassing `nextStatus`. F should add `ApplicationRepository.markStarted(id, { source, dueDate })` and `declineAllApplied(projectId, reason): ApplicationState[]`, for use by T2, T4 and T5.
- **An existing test breaks.** The review subset rule fails `backend/test/application-workflow.test.ts:186` (`'Research'` is not a project skill). That is a behaviour change, not "unchanged", so T5 must update the test explicitly.
- **`seed.test.ts:185` asserts Sarah has 2 unread and a fixed item order.** Two message notifications make it 4, and the order changes. The spec only mentions Amir's count.
- **T6's e2e does nothing.** "Amir turns on discovery" is a no-op because the seed already makes Amir discoverable. Use a newly registered student or student13–20.
- **Leaving a project goes to `withdrawn`.** `TAB_STATUSES.all` and `listProjectApplicants` both hide withdrawn rows, so the engagement disappears for both sides. Ending an engagement goes to `declined`, so the pill reads "Declined".
  - Show `status === 'declined' && acceptedAt` as "Ended".
  - Decide whether a withdrawn row with `acceptedAt` shows as "Left" on My Projects.
- **`activeListings` still counts past-deadline open listings** next to the new "Expired" flag. Count `deadline >= today`; the seed parity (2) still holds.
- **Match thresholds disagree.** Recommendations start at a score of 30, but the student MatchPill hides below 40, so recommended cards scoring 30–39 show no pill. Use 40 for both.
- **The console "real status" is always `applied`,** because `listRecentApplicants` filters on it. That item is cosmetic.
- **Quota error codes are inconsistent.** The invitation quota returns 429, while the shortlist-full and 10-applications limits return 409. They are all state limits, so use 409 and keep 429 for time-window limiters.
- **Ambiguities to settle:**
  - The default applicant sort: keep server order, so `seed.test` applicant indices and the Figma layout hold.
  - Whether `signals.availability` is shown for applicants who aren't discoverable.
  - Whether match is shown for in-progress or completed applicants. Amir, the demo lead, would show "10% partial" on the project he is doing; suggest showing match only for `applied` applicants.

### 3. Migration hazards

- **005:** add `CHECK (NOT (is_discoverable AND profile_visibility = 'private'))`, so the database enforces the rule and not only the service. `student_profiles_discoverable_idx (user_id)` duplicates the primary key, so drop it or index `(profile_visibility)`. The one-time notice only goes to students; add one for company owners ("New: Find Talent").
- **008:** add a backfill of `application_events` (`applied` at `created_at`, `submitted` at `s.submitted_at`, `reviewed` at `r.created_at`); otherwise all 34 existing timelines are empty. Note that `updated_at::date` uses the database timezone, while "today" is Node-local.
- **007:** `createOrBump` races and can create duplicate unread rows. Use a partial unique index on `(user_id, kind, ref_id) WHERE read_at IS NULL AND ref_id IS NOT NULL` with `INSERT … ON CONFLICT … WHERE … DO UPDATE`.
- **Seed-extras "once":** add a marker row (for example `seed_runs('v002')`), and guard message inserts with `status IN ('applied', 'in_progress')`, because live rows may have moved on.
- **Visibility PATCH:** `availableFrom` validation rejects re-saving a stored date that is now in the past. Validate only changed values, or store past dates as null.
- **Restore test:** extend the check with before and after row counts per table, and the notifications delta (should equal the number of students).

### 4. Security, privacy and abuse

- **Signed-in companies aren't verified.** Anyone can create a company account in seconds, and every real company stays unverified. The "Signed-in companies" setting and Talent search are therefore open to any account, and 120 requests per 15 minutes × 24 cards is roughly 11k profiles an hour per account.
  - Label the setting honestly ("Anyone with a company account").
  - Add a daily card cap for unverified companies (for example 300 a day).
  - Say so in the opt-in helper text.
- **Invite harassment loop.** Cancel then re-invite reopens the row and notifies the student again, with no limit. Allow reopening a cancelled invitation once, never notify the same student about the same project twice in 7 days, and cap new invitations for unverified companies at 20 a day.
- **The rate limiter will throw.** `userRateLimit` on express-rate-limit v8 fails its startup validation (`ERR_ERL_KEY_GEN_IPV6`) if the key falls back to raw `req.ip`. Use `req.auth?.id ?? ipKeyGenerator(req.ip)`. It is skipped in tests, so add a unit test that builds it with `env: 'development'`.
- **Polling versus the per-IP limit.** The global limit is 3000 per 15 minutes per IP and runs before the session is loaded (`backend/src/middleware/rate-limit.ts`). With notifications at 30 s, the thread list at 30 s and an open thread at 10 s, one tab makes about 150 requests per 15 minutes, so a campus NAT with 20 users hits 429 on everything, including login. Fix:
  - Put `unreadMessages` inside `GET /api/notifications`, which is already polled.
  - Poll the thread list only on `/messages`.
  - Key the global limiter by session when one is present.
- **ILIKE escaping:** escape `university` and the skill pre-filter with `escapeLike` too, not only `q`.
- **Missing ownership checks:** cancelling an invitation must return 404 unless its project belongs to the caller's company (not stated). `PUT/DELETE /shortlist/:studentId` and `DELETE /me/blocks/:companyId` need `parseId`.
- **GPA:** the "related companies see a hidden GPA" exception contradicts "only receive GPA when the student allows it". Make `show_gpa=false` hide it from everyone except the owner.
- **Plain-text rendering:** invitation messages, decline and end reasons, and shortlist notes need the same plain-text and http(s)-linkify rules as chat messages. Build `href` from `new URL(...)`, use `rel="noopener noreferrer nofollow ugc"`, and strip bidi-override characters.
- **Name impersonation:** a company can rename itself "Google". Show "Not verified yet" plus the safety hint on InvitationCard and on the thread header for unverified companies. On `/companies/:id`, show nothing rather than an "Unverified" pill, which would stigmatise every real customer.
- **Reports go nowhere:** they have no reader. At least call `logger.warn` with the ids, and add "Block {Company}" to the student's report menu (it reuses `company_blocks`).
- **Logo files:** logo removal must only unlink files under `/uploads/logos/`. Seeded logos live at `/images/logos/*.png` and must never be touched; `avatar-storage.ts` hard-codes the `avatars` folder, so parameterise it.
- **Review race:** replacing a submission while it is `submitted` races with the company's open ReviewModal, so the company could approve a link it never saw. Either cut the feature or send `submittedAt` with the review and return 409 on a mismatch.

### 5. Pieces that would feel half-done

- **InviteModal can't disable projects the student already applied to.** `companyList({ studentId })` only knows about invitations. Return `unavailableProjects: {projectId, reason}[]` when `studentId` is given.
- **Talent "Match against UI Redesign" ranks first the students who already completed UI Redesign** (student03–12, 100%), and none of them can be invited to it. Hide students with a non-withdrawn application or invitation to the target project by default.
- **The "Open to projects" dot is always on in Talent,** since every result has opted in. Show "Available now · 10 h/week" or "From Oct 15" instead.
- **A company has no place to see all its invitations,** only per project, even though an unverified company needs one to manage a quota of 5. Add a third Talent tab, "Invited (N)".
- **Invitation accept goes straight to `in_progress`,** so the student can't ask anything first. At minimum, show a "Say hi to {Company}" MessageButton right after accepting.
- **Empty states to add:**
  - Invitations: "Turn on Open to projects", linking to `/profile/edit#visibility`. This is the main lever for getting students to opt in.
  - Messages, for both roles.
  - Talent when nobody has opted in, which is the real situation on the live database.
  - Invite for a company with no open projects: CTA to create one.
- **Invalidation gaps:**
  - Invitation actions and workflow actions must also invalidate `qk.projects` (`myApplication`, recommendations).
  - Workflow actions must also invalidate `qk.messages` (`canSend`).
  - Marking a thread read must also invalidate `qk.notifications`.
  - Shortlist changes should invalidate only `['talent','shortlist']`, not all of `qk.talent`. Otherwise every toggle refetches the search and spends 4 of the 120-request budget.
- **Unread dot on mobile:** it also needs to show on the TopNav hamburger (below `lg`). Check that 5 nav items plus the bell fit at 1024px.
- **Cleaner project page state:** add `ProjectDetails.myInvitation` on the server. That removes T6's dependency on T2's hook and an extra request.

### 6. Parallelization hazards

- **Reused UI lives in folders owned by other tracks.**
  - The files: `pages/company/shared/{Pill,ConfirmModal,useServerFieldErrors}`, `manage/ClampedText`, `create/DeadlineField` (T4), `marketplace/{SearchBar,ProjectCard,FilterDropdown,FilterMenuPanel}` and `profile/edit/{AvatarField,FormSection}` (T6).
  - Who needs them: T1, T2, T5 and T7.
  - **Fix:** F moves them to `components/ui`, leaving re-export stubs at the old paths.
  - F also builds `Switch`, `SegmentedControl`, `ChoiceChips`, `Drawer`, `Popover`, `TagInput`, `ProgressBar` and `DueDateLabel`. T4 and T5 both render "Due Oct 12 · 9 days left".
- **TopNav bundle:** TopNav importing `useUnreadMessagesCount` from `pages/messages/widgets.tsx` pulls the drawer into the main bundle, which loads on every page. Put the hook in `api/` and fill it in F, using the notifications payload.
- **Test fixtures:** `backend/test/fixtures.ts` and `helpers.ts` belong to F. F must add builders up front: `makeDiscoverable`, `blockCompany`, `insertInvitation`, `insertMessage`, `shortlist`.
- **The e2e specs depend on each other.** They run serially against one seeded database. "Request changes (continued in T5)" chains `hiring.spec` into `workflow.spec`, and T4 accepting UI Redesign applicants changes what T1 and T3 see. Every spec should create its own company, students and project through the API, and only read the seed.
- **Routers mounted at `/api`** (invitations, messages) must never use `router.use(...)`. Otherwise `requireAuth` leaks onto routers mounted after them, such as the public `/api/companies`. Write the rule from the existing `routes.ts` comment into the spec.
- **T4 is overloaded** (console, evaluation UI, compare, review changes, listing hygiene, brand). Move brand fields and the logo to T7, and demote Compare.

### 7. What to cut

- Marketplace `sort=match` (scoring 500 rows in TypeScript, then paginating). Keep the per-card match and "Recommended".
- Replacing a submission while `submitted` (the review race above).
- `/companies/:id`, tagline, headquarters and team size: move them to P2. Keep the logo upload, which reuses the avatar code.
- Compare: move to P2 until P0 is green.
- `GET /shortlist/tags` (derive tags on the client from at most 200 rows) and `counterpartLastReadAt` (no UI uses it).
- Optionally, the `companies` visibility level, since it is weak without company verification. Dropping it shrinks the viewer test matrix from 15 to 10 cases.