import { addDays, dueDateFor, todayIsoDate } from '../lib/dates.js';
import { REWORK_DAYS } from '../modules/applications/application-rules.js';
import { hashPassword } from '../modules/auth/password.js';
import { INVITATION_TTL_DAYS } from '../modules/invitations/invitation-rules.js';
import { assertDemoSeedAllowed } from './admin.js';
import { type Db, type Queryable, withTransaction } from './pool.js';
import { companyId, userId } from './seed-ids.js';
import { DEMO_PASSWORD } from './seed-people.js';
import {
  type Applicant,
  projectOf,
  SHOWCASE_CERTIFICATE,
  type ShowcaseContext,
  type ShowcaseStudent,
  showcaseApplicationId,
  showcaseInvitationId,
  showcaseProjectId,
} from './showcase-model.js';
import { showcaseNotices } from './showcase-notices.js';
import {
  APP_STORE_KIT,
  APP_STORE_KIT_WORK,
  personalize,
  REFERRAL_APPLICANTS,
  REFERRAL_INVITATION,
  REFERRAL_SCREENS,
  SHORTLIST,
  SHOWCASE_COMPANY,
  SHOWCASE_OWNER,
  SHOWCASE_PROFILE,
  SHOWCASE_PROJECTS,
  UNLOCK_FLOW,
  UNLOCK_FLOW_WORK,
} from './showcase-story.js';
import {
  at,
  dayOf,
  insertApplication,
  insertEvents,
  insertNotifications,
  insertReview,
  insertSubmission,
  insertThread,
  type Parties,
} from './showcase-writers.js';

/**
 * `npm run demo:showcase -- <student email>`: builds the SteppeRide story (showcase-story.ts) around one existing
 * student account, so a single login shows every v0.0.2 feature. Every run first removes what an earlier run (or
 * a live demo) left behind for SteppeRide, so it doubles as "reset the demo". Outside SteppeRide it only fills
 * the student's empty profile fields and opts them into Talent search when they never chose a visibility.
 */

export interface ShowcaseOptions {
  readonly studentEmail: string;
  readonly now?: Date;
  readonly env?: string;
}

export interface ShowcaseResult {
  readonly studentName: string;
  readonly ownerEmail: string;
  readonly companyId: string;
  /** The resubmitted work waiting for the company's review, and its project. */
  readonly currentApplicationId: string;
  readonly currentProjectId: string;
  readonly referralProjectId: string;
  readonly certificateCode: string;
  readonly messages: number;
}

async function findStudent(q: Queryable, email: string): Promise<ShowcaseStudent> {
  const { rows } = await q.query<{ id: string; full_name: string; role: string }>(
    'SELECT id, full_name, role FROM users WHERE lower(email) = lower($1)',
    [email],
  );
  const row = rows[0];
  if (!row) throw new Error(`No account with email ${email}. Sign up as a student first.`);
  if (row.role !== 'student') throw new Error(`${email} is a company account; the showcase needs a student.`);
  return { id: row.id, fullName: row.full_name, firstName: row.full_name.split(' ')[0] ?? row.full_name };
}

async function ensureOwner(q: Queryable, passwordHash: string): Promise<string> {
  const { rows } = await q.query<{ id: string; role: string }>(
    `INSERT INTO users (id, email, password_hash, full_name, role, is_demo)
     VALUES ($1, $2, $3, $4, 'company', true)
     ON CONFLICT ((lower(email))) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id, role`,
    [userId(SHOWCASE_OWNER.key), SHOWCASE_OWNER.email, passwordHash, SHOWCASE_OWNER.fullName],
  );
  const row = rows[0];
  if (row?.role !== 'company') throw new Error(`${SHOWCASE_OWNER.email} exists but is not a company account`);
  return row.id;
}

async function ensureCompany(q: Queryable, ownerId: string, now: Date): Promise<string> {
  const c = SHOWCASE_COMPANY;
  const { rows } = await q.query<{ id: string }>(
    `INSERT INTO companies (id, owner_id, name, industry, description, website, logo_url, is_verified, tagline,
                            headquarters, team_size, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9, $10, $11)
     ON CONFLICT (owner_id) DO UPDATE SET
       name = EXCLUDED.name, industry = EXCLUDED.industry, description = EXCLUDED.description,
       website = EXCLUDED.website, logo_url = EXCLUDED.logo_url, is_verified = true, tagline = EXCLUDED.tagline,
       headquarters = EXCLUDED.headquarters, team_size = EXCLUDED.team_size, created_at = EXCLUDED.created_at,
       updated_at = now()
     RETURNING id`,
    [
      companyId(SHOWCASE_COMPANY.key),
      ownerId,
      c.name,
      c.industry,
      c.description,
      c.website,
      c.logoUrl,
      c.tagline,
      c.headquarters,
      c.teamSize,
      at(now, c.joinedAgo),
    ],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('Could not create the showcase company');
  return id;
}

/** Removes everything SteppeRide-related an earlier run or a live demo created (projects cascade to the rest). */
async function reset(q: Queryable, company: string, ownerId: string): Promise<void> {
  await q.query('DELETE FROM projects WHERE company_id = $1', [company]);
  for (const table of ['company_shortlist', 'company_blocks', 'talent_views']) {
    await q.query(`DELETE FROM ${table} WHERE company_id = $1`, [company]);
  }
  const markers = [SHOWCASE_COMPANY.name, ...SHOWCASE_PROJECTS.map((project) => project.title)];
  await q.query(
    `DELETE FROM notifications n
     WHERE n.user_id = $1 OR EXISTS (SELECT 1 FROM unnest($2::text[]) AS m(marker) WHERE position(m.marker IN n.message) > 0)`,
    [ownerId, markers],
  );
}

/** Fills only empty fields; opts into Talent search only when the student never chose a visibility themselves. */
async function fillProfile(q: Queryable, studentId: string, now: Date): Promise<void> {
  const p = SHOWCASE_PROFILE;
  await q.query(
    `INSERT INTO student_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [studentId],
  );
  await q.query(
    `UPDATE student_profiles SET
       headline = CASE WHEN headline IN ('', 'Student') THEN $2 ELSE headline END,
       about = COALESCE(NULLIF(about, ''), $3),
       university = COALESCE(NULLIF(university, ''), $4),
       degree = COALESCE(NULLIF(degree, ''), $5),
       study_start_year = COALESCE(study_start_year, $6),
       study_end_year = COALESCE(study_end_year, $7),
       skills = CASE WHEN cardinality(skills) = 0 THEN $8 ELSE skills END,
       weekly_hours = COALESCE(weekly_hours, $9),
       available_from = COALESCE(available_from, $10::date),
       is_discoverable = CASE WHEN discoverable_at IS NULL AND profile_visibility = 'public' THEN true ELSE is_discoverable END,
       discoverable_at = CASE WHEN discoverable_at IS NULL AND profile_visibility = 'public' THEN $11 ELSE discoverable_at END,
       updated_at = now()
     WHERE user_id = $1`,
    [studentId, p.headline, p.about, p.university, p.degree, p.studyStartYear, p.studyEndYear, [...p.skills], p.weeklyHours, todayIsoDate(now), now],
  );
}

async function insertProjects(ctx: ShowcaseContext): Promise<void> {
  const today = todayIsoDate(ctx.now);
  for (const project of SHOWCASE_PROJECTS) {
    await ctx.q.query(
      `INSERT INTO projects (id, company_id, title, category, description, skills, deliverables, duration_weeks,
                             deadline, work_format, location, is_paid, stipend_usd, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15)`,
      [
        showcaseProjectId(project.key),
        ctx.companyId,
        project.title,
        project.category,
        project.description,
        [...project.skills],
        [...project.deliverables],
        project.durationWeeks,
        addDays(today, project.deadlineInDays),
        project.workFormat,
        project.location,
        project.stipendUsd !== null,
        project.stipendUsd,
        project.status,
        at(ctx.now, project.createdAgo),
      ],
    );
  }
}

const partiesOf = (ctx: ShowcaseContext, studentId = ctx.student.id): Parties => ({ studentId, ownerId: ctx.ownerId });

/** Earlier finished work: applied → accepted → submitted → reviewed, with a certificate. */
async function seedFinishedWork(ctx: ShowcaseContext): Promise<void> {
  const w = APP_STORE_KIT_WORK;
  const id = showcaseApplicationId(APP_STORE_KIT);
  await insertApplication(ctx.q, ctx.now, {
    id,
    projectId: showcaseProjectId(APP_STORE_KIT),
    studentId: ctx.student.id,
    status: 'completed',
    source: 'marketplace',
    motivation: w.motivation,
    createdAgo: w.appliedAgo,
    updatedAgo: w.reviewedAgo,
    acceptedAgo: w.acceptedAgo,
    dueDate: dueDateFor(dayOf(ctx.now, w.acceptedAgo), projectOf(APP_STORE_KIT).durationWeeks),
  });
  await insertSubmission(ctx.q, ctx.now, id, w.submission, w.submittedAgo);
  const feedback = personalize(w.review.feedback, ctx.student.firstName);
  await insertReview(ctx.q, ctx.now, id, { ...w.review, feedback, certificateCode: SHOWCASE_CERTIFICATE }, w.reviewedAgo);
  await insertEvents(ctx.q, ctx.now, id, partiesOf(ctx), [
    { type: 'applied', actor: 'student', ago: w.appliedAgo },
    { type: 'accepted', actor: 'company', ago: w.acceptedAgo },
    { type: 'submitted', actor: 'student', ago: w.submittedAgo },
    { type: 'reviewed', actor: 'company', ago: w.reviewedAgo },
  ]);
}

/** The current work: invited → accepted → submitted → changes requested → resubmitted, plus the chat. */
async function seedCurrentWork(ctx: ShowcaseContext): Promise<number> {
  const w = UNLOCK_FLOW_WORK;
  const id = showcaseApplicationId(UNLOCK_FLOW);
  const firstDue = dueDateFor(dayOf(ctx.now, w.acceptedAgo), projectOf(UNLOCK_FLOW).durationWeeks);
  const reworkDue = addDays(dayOf(ctx.now, w.changesRequestedAgo), REWORK_DAYS);
  await insertApplication(ctx.q, ctx.now, {
    id,
    projectId: showcaseProjectId(UNLOCK_FLOW),
    studentId: ctx.student.id,
    status: 'submitted',
    source: 'invitation',
    motivation: w.motivation,
    createdAgo: w.acceptedAgo,
    updatedAgo: w.resubmittedAgo,
    acceptedAgo: w.acceptedAgo,
    dueDate: firstDue > reworkDue ? firstDue : reworkDue,
    revisionCount: 1,
  });
  await ctx.q.query(
    `INSERT INTO project_invitations (id, project_id, student_id, invited_by, message, status, application_id, expires_on,
                                      created_at, responded_at)
     VALUES ($1, $2, $3, $4, $5, 'accepted', $6, $7, $8, $9)`,
    [
      showcaseInvitationId(UNLOCK_FLOW),
      showcaseProjectId(UNLOCK_FLOW),
      ctx.student.id,
      ctx.ownerId,
      personalize(w.invitationMessage, ctx.student.firstName),
      id,
      addDays(dayOf(ctx.now, w.invitedAgo), INVITATION_TTL_DAYS),
      at(ctx.now, w.invitedAgo),
      at(ctx.now, w.acceptedAgo),
    ],
  );
  await insertSubmission(ctx.q, ctx.now, id, w.submission, w.resubmittedAgo);
  await insertEvents(ctx.q, ctx.now, id, partiesOf(ctx), [
    { type: 'invitation_accepted', actor: 'student', ago: w.acceptedAgo },
    { type: 'submitted', actor: 'student', ago: w.firstSubmittedAgo },
    { type: 'changes_requested', actor: 'company', ago: w.changesRequestedAgo, note: w.changeRequest },
    { type: 'resubmitted', actor: 'student', ago: w.resubmittedAgo },
  ]);
  const messages = w.messages.map((message) => ({ ...message, body: personalize(message.body, ctx.student.firstName) }));
  return insertThread(ctx.q, ctx.now, id, partiesOf(ctx), messages, {
    studentAgo: w.studentReadAgo,
    companyAgo: w.companyReadAgo,
  });
}

/** Open referral project: a pending invitation for the student and four other applicants. */
async function seedOpenRole(ctx: ShowcaseContext): Promise<{ readonly messages: number; readonly applicants: readonly Applicant[] }> {
  const invitedDay = dayOf(ctx.now, REFERRAL_INVITATION.ago);
  await ctx.q.query(
    `INSERT INTO project_invitations (id, project_id, student_id, invited_by, message, status, expires_on, created_at)
     VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)`,
    [
      showcaseInvitationId(REFERRAL_SCREENS),
      showcaseProjectId(REFERRAL_SCREENS),
      ctx.student.id,
      ctx.ownerId,
      personalize(REFERRAL_INVITATION.message, ctx.student.firstName),
      addDays(invitedDay, INVITATION_TTL_DAYS),
      at(ctx.now, REFERRAL_INVITATION.ago),
    ],
  );
  const applicants = await existingApplicants(ctx.q);
  let messages = 0;
  for (const applicant of applicants) {
    const id = showcaseApplicationId(`${REFERRAL_SCREENS}:${applicant.studentKey}`);
    await insertApplication(ctx.q, ctx.now, {
      id,
      projectId: showcaseProjectId(REFERRAL_SCREENS),
      studentId: applicant.id,
      status: 'applied',
      source: 'marketplace',
      motivation: applicant.motivation,
      createdAgo: applicant.appliedAgo,
      updatedAgo: applicant.appliedAgo,
    });
    await insertEvents(ctx.q, ctx.now, id, partiesOf(ctx, applicant.id), [
      { type: 'applied', actor: 'student', ago: applicant.appliedAgo },
    ]);
    if (applicant.messages?.length) {
      const last = Math.min(...applicant.messages.map((message) => message.ago));
      messages += await insertThread(ctx.q, ctx.now, id, partiesOf(ctx, applicant.id), applicant.messages, {
        studentAgo: last,
        companyAgo: last + 60,
      });
    }
  }
  return { messages, applicants };
}

/** The demo applicants that exist in this database (skips any that were removed). */
async function existingApplicants(q: Queryable): Promise<Applicant[]> {
  const ids = REFERRAL_APPLICANTS.map((applicant) => userId(applicant.studentKey));
  const { rows } = await q.query<{ id: string; full_name: string }>(
    `SELECT id, full_name FROM users WHERE id = ANY($1::uuid[]) AND role = 'student'`,
    [ids],
  );
  const names = new Map(rows.map((row) => [row.id, row.full_name]));
  return REFERRAL_APPLICANTS.flatMap((applicant) => {
    const id = userId(applicant.studentKey);
    const fullName = names.get(id);
    return fullName ? [{ ...applicant, id, fullName }] : [];
  });
}

async function insertShortlist(ctx: ShowcaseContext): Promise<void> {
  for (const entry of SHORTLIST) {
    const studentId = entry.studentKey ? userId(entry.studentKey) : ctx.student.id;
    await ctx.q.query(
      `INSERT INTO company_shortlist (company_id, student_id, note, tags, added_by, created_at, updated_at)
       SELECT $1, u.id, $3, $4, $5, $6, $6 FROM users u WHERE u.id = $2 AND u.role = 'student'
       ON CONFLICT DO NOTHING`,
      [ctx.companyId, studentId, entry.note, [...entry.tags], ctx.ownerId, at(ctx.now, entry.ago)],
    );
  }
}

/** (Re)builds the whole showcase in one transaction; refuses production. */
export async function seedShowcase(db: Db, options: ShowcaseOptions): Promise<ShowcaseResult> {
  assertDemoSeedAllowed(options.env ?? process.env.NODE_ENV ?? 'development');
  const now = options.now ?? new Date();
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  return withTransaction(db, async (q) => {
    const student = await findStudent(q, options.studentEmail);
    const ownerId = await ensureOwner(q, passwordHash);
    const company = await ensureCompany(q, ownerId, now);
    await reset(q, company, ownerId);
    const ctx: ShowcaseContext = { q, now, student, ownerId, companyId: company };
    await fillProfile(q, student.id, now);
    await insertProjects(ctx);
    await seedFinishedWork(ctx);
    const currentMessages = await seedCurrentWork(ctx);
    const openRole = await seedOpenRole(ctx);
    await insertShortlist(ctx);
    await insertNotifications(q, now, showcaseNotices(ctx, openRole.applicants));
    return {
      studentName: student.fullName,
      ownerEmail: SHOWCASE_OWNER.email,
      companyId: company,
      currentApplicationId: showcaseApplicationId(UNLOCK_FLOW),
      currentProjectId: showcaseProjectId(UNLOCK_FLOW),
      referralProjectId: showcaseProjectId(REFERRAL_SCREENS),
      certificateCode: SHOWCASE_CERTIFICATE,
      messages: currentMessages + openRole.messages,
    };
  });
}
