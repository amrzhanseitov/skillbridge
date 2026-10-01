# Demo seed data (mirrors the Figma file)

The demo is written as if "today" were **2026-09-24** (`SEED_TODAY` in `backend/src/db/seed-dates.ts`); every date in this file uses that calendar. At seed time `seedDate()` shifts **every** seed date and timestamp by `todayIsoDate() − 2026-09-24` days (timestamps keep their time of day), for the base seed and the v0.0.2 extras alike. A fresh seed therefore always looks recent: open deadlines stay 3–5 weeks ahead, seeded invitations never expire, and nothing is dated in the future. Tests assert relative dates (`seedDate('2026-10-15')`, not `'2026-10-15'`).

Seeding is idempotent:
- `db:reset` drops the schema, migrates and seeds everything (base + v0.0.2 extras), in one transaction.
- `db:setup` seeds everything into an **empty** database. On a database that already has data (the local `skillbridge` DB with real test accounts) it only applies the v0.0.2 extras, **once** (marker row `seed_runs('v002')`), and only outside production. A second run does nothing.
- Every demo row uses a deterministic id (`seedId('<kind>:<key>')`), so ids, URLs and certificate codes are identical after every re-seed.
- Every demo user has `users.is_demo = true` (migration 005 also flags existing `@skillbridge.dev` rows). In production, Talent search hides demo students from non-demo companies.

## Demo accounts (password for all: `skillbridge`)

| Email | Name | Role | Notes |
|---|---|---|---|
| `student@skillbridge.dev` | Amir Zhanseitov | student | main demo student (Figma profile) — avatar `/images/avatars/amir.png` |
| `company@skillbridge.dev` | Sarah Chen | company | owner of **Stripe** — avatar `/images/avatars/sarah.png` (see note below) |
| `alex@skillbridge.dev` | Alex Mercer | student | Figma skill passport persona — avatar `/images/avatars/alex.png` |

Note on avatars: `AuthUser.avatarUrl` comes from `student_profiles.avatar_url` for students. For company users add a nullable `avatar_url` column on `users` in a new migration `003_user_avatar.sql`, and make `AuthUser.avatarUrl` = `COALESCE(student_profiles.avatar_url, users.avatar_url)`.

## Companies (all `is_verified = true`)

| Name | Industry | Owner | logo_url |
|---|---|---|---|
| Stripe | Financial Technology | Sarah Chen | null |
| Brex | Corporate Finance | — | null |
| Webflow | Web Design Platform | — | null |
| Vercel | Developer Tools | — | null |
| Linear | Productivity Software | — | null |
| Supabase | Developer Tools | — | null |
| TechFlow Solutions | Software Consulting | — | `/images/logos/techflow.png` |
| DataPulse Analytics | Data Analytics | — | `/images/logos/datapulse.png` |

Stripe description (verbatim from Figma): "Stripe is a financial infrastructure platform for the internet. Millions of companies—from the world's largest enterprises to the most ambitious startups—use Stripe to accept payments, grow their revenue, and accelerate new business opportunities." Write a similar 2–3 sentence description for every other company. Websites: `https://stripe.com` etc.

## Projects

Open projects, newest first (`created_at` strictly decreasing in this order so the marketplace matches Figma):

| # | Company | Title | Category | Skills (first 3 are shown on cards) | Weeks | Deadline | Format | Stipend |
|---|---|---|---|---|---|---|---|---|
| 1 | Stripe | UI Redesign for Mobile E-Commerce checkout flow | Design / UX Research | Figma, Mobile UI, User Testing, Interactive Prototyping | 4 | 2026-10-15 | remote | 1200 |
| 2 | Brex | Financial Dashboard Data Visualization | Engineering / Data Visualization | React, D3.js, Data Viz | 6 | 2026-10-22 | remote | 2000 |
| 3 | Webflow | Growth & SEO Marketing Campaign Strategy | Marketing / Growth | SEO, Content Strategy, Analytics | 3 | 2026-10-18 | hybrid, location `SF` | 1000 |
| 4 | Vercel | Automated Regression Test Suite Scripting | Engineering / QA Automation | TypeScript, Playwright, CI/CD | 5 | 2026-10-25 | remote | 1800 |
| 5 | Linear | Customer Support Sentiment Analysis Engine | Data Science / NLP | Python, NLP, Machine Learning | 8 | 2026-11-01 | remote | 3000 |
| 6 | Supabase | Developer Documentation & API Auditing | Technical Writing / Developer Relations | Technical Writing, PostgreSQL, Markdown | 4 | 2026-10-20 | remote | 1500 |
| 7 | Stripe | Customer Success Automation Workflow Map | Operations / Automation | Zapier, Process Mapping, Customer Success | 3 | 2026-10-28 | remote | 900 |

Project 1 description (verbatim): "We are looking for a talented design student to completely rethink our mobile checkout experience. Our current drop-off rate at payment input is higher than industry benchmarks. You will audit our flows, draft new design directions, and produce high-fidelity functional prototypes tested with real users."
Project 1 deliverables (verbatim): "Competitor benchmark and audit of current checkout bottlenecks", "Low-fidelity wireframes of 3 alternative checkout layouts", "Interactive Figma high-fidelity prototype including error state handlings", "Summary report of usability testing on at least 5 target users".
Write realistic descriptions (2–4 sentences) and 3–4 deliverables for every other project.

Closed projects (status `closed`, older `created_at`, deadlines in Aug–Sep 2026):

| Company | Title | Skills | Weeks |
|---|---|---|---|
| TechFlow Solutions | Migrate Legacy SQLite DB to PostgreSQL for Performance Scale | PostgreSQL, Python, Docker | 3 |
| DataPulse Analytics | Design and Implement REST API Endpoints with FastAPI | FastAPI, Python, REST APIs | 4 |
| Webflow | Interactive Pricing Page Prototype | React & TypeScript, UI Design & Prototyping, Framer Motion | 3 |

## Students

- **Amir Zhanseitov** — headline "Information Systems Student", location "Almaty, Kazakhstan", about: "I am a 3rd-year Information Systems student passionate about backend development, API design, and data-driven solutions. I enjoy translating business rules into scalable code and robust databases. Currently seeking hands-on micro-projects to tackle real-world industry challenges and expand my verifiable skills portfolio.", university "Kazakh-British Technical University", degree "Bachelor of Information Systems", 2023–2027, GPA 3.70, skills Python, FastAPI, PostgreSQL, Git, Figma, Docker, REST APIs, SQLAlchemy; portfolio and GitHub **empty** (so completion = 85%).
- **Alex Mercer** — headline "Computer Science & Design Student", university "Stanford University", degree "B.S. Computer Science & Design", about: "Full-stack designer and engineer with a passion for web developer tools and intuitive user experiences. Hand-on experience completing micro-projects for Brex, Webflow, and Supabase.", skills React, TypeScript, D3.js, Figma, Node.js.
- **Johnathan Higgins** — UC Berkeley, skills Figma, User Research, Tailwind.
- **Emily Zhao** — Georgia Tech, skills React, TypeScript, Node.js.
- ~20 generated students (realistic names, universities such as MIT, NYU, University of Toronto, TU Munich, KBTU, Nazarbayev University, UCL…) with 3–5 skills each, used to fill the Stripe applicant counts below. Give them all the password `skillbridge` and emails `student01@skillbridge.dev`…

## Applications

Amir (`updated_at` newest first in this order):
1. Stripe · UI Redesign — `in_progress`
2. Vercel · Regression Test Suite — `applied`
3. Brex · Financial Dashboard — `submitted` (link `https://github.com/amir-zh/brex-dashboard-viz`, notes "Interactive D3 dashboard with drill-down charts, deployed preview and README with setup steps.")
4. Supabase · Developer Documentation & API Auditing — `completed` on 2026-09-01, review 4.8, feedback "Remarkable accuracy and clean documentation formatting. Amir systematically audited our REST API and corrected all endpoint descriptions in Markdown.", verified skills Python, FastAPI, PostgreSQL
5. DataPulse · REST API Endpoints with FastAPI — `completed` 2026-08-20, review 5.0, feedback about clean FastAPI endpoints and tests, verified FastAPI, Python, REST APIs
6. TechFlow · Migrate SQLite → PostgreSQL — `completed` 2026-07-30, review 4.6, feedback about a zero-downtime migration, verified PostgreSQL, Python, Docker

Resulting stats for Amir: 3 completed projects, 5 verified skills (Python 3, FastAPI 2, PostgreSQL 2, Docker 1, REST APIs 1), average rating 4.8.

Alex: completed Brex · Financial Dashboard (5.0, "Alex produced phenomenal charts for our internal financial tool. His attention to design details while writing highly robust, performant D3 graphs was exceptional. Highly recommended student.", verified React & TypeScript, UI Design & Prototyping), Supabase · Developer Documentation (4.8, "Remarkable accuracy and clean documentation formatting. Alex systematically audited our REST API and corrected all endpoint descriptions correctly in Markdown.", verified React & TypeScript, REST API Integration), Webflow · Interactive Pricing Page Prototype (4.9, verified React & TypeScript, UI Design & Prototyping). → React & TypeScript 3 (90%), UI Design & Prototyping 2 (75%), REST API Integration 1 (50%).

Stripe applicant numbers (these make the company console match Figma: 2 active listings, 22 applications, 14 completed verifications):
- UI Redesign: 18 non-withdrawn applications = Johnathan Higgins `applied` (most recent), Amir `in_progress`, 2 generated `submitted`, 11 generated `completed` (with reviews 4.2–5.0), 3 generated `declined`.
- Customer Success Automation: 4 = Emily Zhao `applied` (second most recent), 3 generated `completed`.
- Only Johnathan and Emily are `applied`, so the "Recent Applicants" card shows exactly those two.
- Give every application a short motivation text.

## Notifications

- Amir: "Stripe accepted your application for UI Redesign for Mobile E-Commerce checkout flow" → `/my-projects?tab=active` (unread); "Supabase verified your skills: Python, FastAPI, PostgreSQL" → `/passport` (read).
- Sarah: "Johnathan Higgins applied to UI Redesign for Mobile E-Commerce checkout flow" → `/company/projects/<id>` (unread); "Emily Zhao applied to Customer Success Automation Workflow Map" → `/company/projects/<id>` (unread).

Every seeded review gets a deterministic 12-character certificate code (`certificateCode(<application key>)` in `seed-ids.ts`), so `/verify/:code` links survive a re-seed. Existing reviews on a migrated database got a random code from migration 010.

## v0.0.2 extras (`seed-v002.ts` data, `seedV002` / `applySeedV002` in `seed-extras.ts`)

The extras run at the end of every fresh seed and once on an already seeded development database. They only touch demo rows, and every step re-checks the real state first: a real application, a decline, a closed listing, a block, a private profile, an earlier opt-out (`discoverable_at` already set) or a thread that already has messages makes that step skip, never fail. On a database migrated from v0.0.1, migration 008 has already backfilled `accepted_at` / `due_date` and the application events, so those steps are no-ops there.

### Discoverability

`is_discoverable = true`, `discoverable_at = 2026-09-20 09:00` (first opt-in), profile stays `public`, `show_gpa = true`. Only where `discoverable_at IS NULL` and the profile is public.

| Student | Weekly hours | Available from |
|---|---|---|
| Amir | 15 | now |
| Alex | 10 | now |
| Johnathan | 20 | now |
| Emily | 10 | 2026-10-15 |
| student01–12 | 10 / 15 / 20, repeating | now |

16 demo students are discoverable; student13–20 are not.

### Workflow backfill

Amir's in-progress UI Redesign row gets `accepted_at` = its `updated_at` (2026-09-22 10:00) and `due_date` = that date + 4 weeks (2026-10-20). Every demo application gets a timeline: `applied` (created_at), `accepted` (in-progress rows), `submitted` (submission time), `reviewed` (review time), `declined` / `withdrawn` (updated_at). Amir's UI Redesign timeline is `applied → accepted`.

### Invitations (all from Stripe; `invited_by` = Stripe's owner, Sarah; `expires_on` = invite date + 14)

| Key | Student, project | Status | Created | Details |
|---|---|---|---|---|
| `stripe-cs-amir` | Amir, Customer Success Automation | pending | 09-23 10:00 | "Hi Amir, you ramped up fast on our checkout audit. We also need someone to map and automate our customer-success workflows, and your process-minded backend work fits. Interested?" Expires 10-07. |
| `stripe-checkout-alex` | Alex, UI Redesign | pending | 09-22 11:00 | "Hi Alex, your prototyping work for Webflow was excellent. We'd love a second designer on the checkout redesign." |
| `stripe-checkout-s18` | student18 (Madina Karimova), UI Redesign | declined (`busy`), responded 09-22 09:00 | 09-20 10:00 | Madina is not discoverable but is related to Stripe through her completed CS Automation project. |

Stripe therefore has **2 pending** invitations (quota "2 of 30"; every seeded company is verified). There is no Linear invitation: Linear has no owner, so nobody could answer or review it. A pending invitation is only seeded while its listing is open and not past its deadline, the student has no application to it, and Stripe can reach the student (not blocked; discoverable-and-public or related).

### Stripe shortlist (private to Stripe; `added_by` Sarah)

| Student | Tags | Note |
|---|---|---|
| Alex | frontend, dataviz | "Outstanding D3 and prototyping evidence (3 verified projects). Invited to the checkout redesign." |
| Emily | frontend | "Strong React/TypeScript. Applied to CS Automation, decide by Oct 1." |
| Johnathan | design, research | "Berkeley design student, wants to run on-campus usability tests." |
| student09 (Ethan Walker) | alumni | "Delivered an excellent checkout audit (5.0). Re-hire for Q4." |

### Message threads

A thread is only seeded while its application is `applied` or `in_progress`, Stripe has an owner and is not blocked, and the thread is still empty.

- **Amir ↔ Stripe** (`amir-stripe-checkout`, in progress):
  1. Sarah, 09-22 10:05: "Welcome aboard, Amir! I've shared the Figma file. Our biggest drop-off is the card-input step, so start there."
  2. Amir, 09-22 11:40: "Thanks Sarah, I have access. Should the prototype cover Apple Pay, or card input only?"
  3. Sarah, 09-23 09:15: "Card input plus the error states. Apple Pay is a stretch goal."
  4. Amir, 09-23 18:20: "Perfect, I'll share low-fi wireframes of 3 layouts by Friday."

  Read state: student side 09-23 09:20, company side 09-23 09:15, so Sarah has this thread unread and Amir has none.
- **Johnathan → Stripe** (`johnathan-stripe-checkout`, applied), 09-23 16:10: "Hi! Is usability testing expected to be remote, or can I recruit participants on campus at Berkeley?" Unread for Sarah; the pre-reply guard stops Johnathan from sending a second message.
- **Emily ↔ Stripe** (`emily-stripe-cs-automation`, applied): Sarah 09-23 11:00 "Hi Emily, thanks for applying! Could you share a process map you've built before?"; Emily 09-23 13:30 "Sure, here's one from my ops internship: https://example.com/emily-process-map". Read on both sides.

Sarah has **2 unread threads** (Amir, Johnathan), which is what `unreadMessages` reports; Amir has 0.

### Notifications (only when the invitation or thread above was seeded)

| User | Message | Link | kind / ref_id | State |
|---|---|---|---|---|
| Amir | "Stripe invited you to Customer Success Automation Workflow Map" (09-23 10:00) | `/my-projects?tab=invitations` | `invitation` / the invitation | unread |
| Alex | "Stripe invited you to UI Redesign for Mobile E-Commerce checkout flow" (09-22 11:00) | `/my-projects?tab=invitations` | `invitation` / the invitation | unread |
| Sarah | "New message from Amir Zhanseitov about UI Redesign for Mobile E-Commerce checkout flow" (09-23 18:20) | `/messages?application=<id>` | `message` / the application | unread |
| Sarah | "New message from Johnathan Higgins about UI Redesign for Mobile E-Commerce checkout flow" (09-23 16:10) | `/messages?application=<id>` | `message` / the application | unread |
| Sarah | "Madina Karimova declined your invitation to UI Redesign for Mobile E-Commerce checkout flow" (09-22 09:00) | `/company/projects/<id>` | `invitation` / the invitation | read |

On a fresh seed Amir has **2** unread notifications and Sarah **4**. A database migrated from v0.0.1 also has the one-time notices from migration 005 (one per student: "New: let companies find you and invite you to projects. Turn it on in Edit profile → Visibility." → `/profile/edit#visibility`; one per company owner: "New: Find Talent — search verified students and invite them to your projects" → `/company/talent`), so there Amir has 3 and Sarah 5.

### What stays identical to Figma

7 marketplace listings in the same order; Stripe's console stats 2 / 22 / 14 (`activeListings` counts open listings whose deadline has not passed); Amir's My Projects order and passport; Alex's passport.
