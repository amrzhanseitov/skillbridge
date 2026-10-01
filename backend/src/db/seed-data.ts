/**
 * Static demo data mirroring the Figma file (docs/seed-data.md): companies and projects.
 * People live in seed-people.ts, applications and notifications in seed-activity.ts.
 * Dates are written for "today" = 2026-09-24 (SEED_TODAY); seed.ts shifts every one of them with seedDate()
 * at seed time, so a fresh seed always looks recent while ids and relative dates stay identical.
 */

export type SeedWorkFormat = 'remote' | 'onsite' | 'hybrid';

export interface SeedCompany {
  readonly key: string;
  readonly name: string;
  readonly industry: string;
  readonly description: string;
  readonly website: string;
  readonly logoUrl: string | null;
  /** Key of the owning user (see seed-people.ts), or null for companies without an account. */
  readonly ownerKey: string | null;
  readonly createdAt: string;
}

export interface SeedProject {
  readonly key: string;
  readonly companyKey: string;
  readonly title: string;
  readonly category: string;
  readonly description: string;
  readonly skills: readonly string[];
  readonly deliverables: readonly string[];
  readonly durationWeeks: number;
  readonly deadline: string;
  readonly workFormat: SeedWorkFormat;
  readonly location: string;
  /** null = unpaid. */
  readonly stipendUsd: number | null;
  readonly status: 'open' | 'closed';
  readonly createdAt: string;
}

export const COMPANIES: readonly SeedCompany[] = [
  {
    key: 'stripe',
    name: 'Stripe',
    industry: 'Financial Technology',
    description:
      "Stripe is a financial infrastructure platform for the internet. Millions of companies—from the world's largest enterprises to the most ambitious startups—use Stripe to accept payments, grow their revenue, and accelerate new business opportunities.",
    website: 'https://stripe.com',
    logoUrl: null,
    ownerKey: 'sarah',
    createdAt: '2026-05-04T09:00:00.000Z',
  },
  {
    key: 'brex',
    name: 'Brex',
    industry: 'Corporate Finance',
    description:
      'Brex is a corporate finance platform that combines corporate cards, expense management and business banking in one place. Finance teams at startups and enterprises use Brex to control spend in real time and close their books faster.',
    website: 'https://brex.com',
    logoUrl: null,
    ownerKey: null,
    createdAt: '2026-05-05T09:00:00.000Z',
  },
  {
    key: 'webflow',
    name: 'Webflow',
    industry: 'Web Design Platform',
    description:
      'Webflow is a visual web development platform that lets designers and marketers build, launch and manage professional websites without writing code. Teams use Webflow to ship responsive sites, manage content at scale and grow their audience.',
    website: 'https://webflow.com',
    logoUrl: null,
    ownerKey: null,
    createdAt: '2026-05-06T09:00:00.000Z',
  },
  {
    key: 'vercel',
    name: 'Vercel',
    industry: 'Developer Tools',
    description:
      'Vercel is the developer cloud for building and deploying fast, personalized web experiences. Frontend teams use Vercel to preview every change, ship globally in seconds and keep their sites reliable as traffic grows.',
    website: 'https://vercel.com',
    logoUrl: null,
    ownerKey: null,
    createdAt: '2026-05-07T09:00:00.000Z',
  },
  {
    key: 'linear',
    name: 'Linear',
    industry: 'Productivity Software',
    description:
      'Linear is a purpose-built tool for planning and building products. Modern software teams use Linear to streamline issues, projects and roadmaps with a fast, keyboard-first workflow.',
    website: 'https://linear.app',
    logoUrl: null,
    ownerKey: null,
    createdAt: '2026-05-08T09:00:00.000Z',
  },
  {
    key: 'supabase',
    name: 'Supabase',
    industry: 'Developer Tools',
    description:
      'Supabase is an open-source Postgres development platform that gives developers a database, authentication, storage and edge functions out of the box. Developers use Supabase to launch production-ready backends in a weekend and scale to millions of users.',
    website: 'https://supabase.com',
    logoUrl: null,
    ownerKey: null,
    createdAt: '2026-05-09T09:00:00.000Z',
  },
  {
    key: 'techflow',
    name: 'TechFlow Solutions',
    industry: 'Software Consulting',
    description:
      'TechFlow Solutions is a software consulting firm that modernizes legacy systems for fast-growing businesses. Its engineers specialize in cloud migrations, database performance and maintainable backend architecture.',
    website: 'https://techflow.example.com',
    logoUrl: '/images/logos/techflow.png',
    ownerKey: null,
    createdAt: '2026-05-10T09:00:00.000Z',
  },
  {
    key: 'datapulse',
    name: 'DataPulse Analytics',
    industry: 'Data Analytics',
    description:
      'DataPulse Analytics helps product and operations teams turn raw event data into clear, actionable dashboards. Its platform combines real-time pipelines, public APIs and forecasting models for data-driven decisions.',
    website: 'https://datapulse.example.com',
    logoUrl: '/images/logos/datapulse.png',
    ownerKey: null,
    createdAt: '2026-05-11T09:00:00.000Z',
  },
];

/** Open projects in marketplace order (created_at strictly decreasing), followed by closed ones. */
export const PROJECTS: readonly SeedProject[] = [
  {
    key: 'stripe-checkout',
    companyKey: 'stripe',
    title: 'UI Redesign for Mobile E-Commerce checkout flow',
    category: 'Design / UX Research',
    description:
      'We are looking for a talented design student to completely rethink our mobile checkout experience. Our current drop-off rate at payment input is higher than industry benchmarks. You will audit our flows, draft new design directions, and produce high-fidelity functional prototypes tested with real users.',
    skills: ['Figma', 'Mobile UI', 'User Testing', 'Interactive Prototyping'],
    deliverables: [
      'Competitor benchmark and audit of current checkout bottlenecks',
      'Low-fidelity wireframes of 3 alternative checkout layouts',
      'Interactive Figma high-fidelity prototype including error state handlings',
      'Summary report of usability testing on at least 5 target users',
    ],
    durationWeeks: 4,
    deadline: '2026-10-15',
    workFormat: 'remote',
    location: '',
    stipendUsd: 1200,
    status: 'open',
    createdAt: '2026-08-12T09:00:00.000Z',
  },
  {
    key: 'brex-dashboard',
    companyKey: 'brex',
    title: 'Financial Dashboard Data Visualization',
    category: 'Engineering / Data Visualization',
    description:
      'Brex finance teams need a clearer view of company spend across cards, bills and reimbursements. You will design and build an interactive dashboard prototype that visualizes spend trends, budget utilization and anomalies. Your work will shape the next iteration of our internal finance analytics tools.',
    skills: ['React', 'D3.js', 'Data Viz'],
    deliverables: [
      'Data model and chart inventory for the key spend metrics',
      'Interactive React dashboard with at least 5 D3.js visualizations',
      'Drill-down views for departments and merchant categories',
      'Short technical write-up covering performance and accessibility decisions',
    ],
    durationWeeks: 6,
    deadline: '2026-10-22',
    workFormat: 'remote',
    location: '',
    stipendUsd: 2000,
    status: 'open',
    createdAt: '2026-08-10T09:00:00.000Z',
  },
  {
    key: 'webflow-seo',
    companyKey: 'webflow',
    title: 'Growth & SEO Marketing Campaign Strategy',
    category: 'Marketing / Growth',
    description:
      'Webflow is expanding its template marketplace and wants a data-backed growth plan to reach more freelance designers. You will analyze our organic search performance, identify high-intent keyword clusters and propose a content campaign for the next quarter.',
    skills: ['SEO', 'Content Strategy', 'Analytics'],
    deliverables: [
      'SEO audit of the template marketplace landing pages',
      'Keyword research with prioritized opportunity clusters',
      'Content calendar with 12 article briefs',
      'Campaign KPI dashboard mock-up with success metrics',
    ],
    durationWeeks: 3,
    deadline: '2026-10-18',
    workFormat: 'hybrid',
    location: 'SF',
    stipendUsd: 1000,
    status: 'open',
    createdAt: '2026-08-08T09:00:00.000Z',
  },
  {
    key: 'vercel-regression',
    companyKey: 'vercel',
    title: 'Automated Regression Test Suite Scripting',
    category: 'Engineering / QA Automation',
    description:
      'Our dashboard team ships many times a day and needs stronger protection against regressions. You will write an end-to-end test suite for the critical deployment flows with Playwright and TypeScript, and wire it into CI so every pull request is verified before merge.',
    skills: ['TypeScript', 'Playwright', 'CI/CD'],
    deliverables: [
      'Test plan covering the 10 most critical user flows',
      'Playwright test suite in TypeScript with reusable fixtures',
      'CI/CD pipeline integration with parallel runs and HTML reports',
      'Flakiness analysis and a maintenance guide for the team',
    ],
    durationWeeks: 5,
    deadline: '2026-10-25',
    workFormat: 'remote',
    location: '',
    stipendUsd: 1800,
    status: 'open',
    createdAt: '2026-08-06T09:00:00.000Z',
  },
  {
    key: 'linear-sentiment',
    companyKey: 'linear',
    title: 'Customer Support Sentiment Analysis Engine',
    category: 'Data Science / NLP',
    description:
      'Linear receives thousands of support conversations every month. We want to detect customer sentiment automatically and surface frustrated users before they churn. You will build and evaluate an NLP model that classifies support tickets by sentiment and urgency.',
    skills: ['Python', 'NLP', 'Machine Learning'],
    deliverables: [
      'Cleaned and labeled dataset of anonymized support tickets',
      'Baseline and transformer-based models with an evaluation report',
      'Python inference service exposing a simple REST endpoint',
      'Recommendations for integrating predictions into the support workflow',
    ],
    durationWeeks: 8,
    deadline: '2026-11-01',
    workFormat: 'remote',
    location: '',
    stipendUsd: 3000,
    status: 'open',
    createdAt: '2026-08-04T09:00:00.000Z',
  },
  {
    key: 'supabase-docs',
    companyKey: 'supabase',
    title: 'Developer Documentation & API Auditing',
    category: 'Technical Writing / Developer Relations',
    description:
      'Great docs are a core part of the Supabase developer experience. You will audit our REST and client library reference pages, verify every example against a live PostgreSQL project and rewrite unclear sections so developers can ship faster.',
    skills: ['Technical Writing', 'PostgreSQL', 'Markdown'],
    deliverables: [
      'Audit sheet of inaccurate or outdated endpoint descriptions',
      'Corrected Markdown pages for the REST API reference',
      'Three new end-to-end guides with runnable SQL examples',
      'Style recommendations for future documentation contributors',
    ],
    durationWeeks: 4,
    deadline: '2026-10-20',
    workFormat: 'remote',
    location: '',
    stipendUsd: 1500,
    status: 'open',
    createdAt: '2026-07-27T09:00:00.000Z',
  },
  {
    key: 'stripe-cs-automation',
    companyKey: 'stripe',
    title: 'Customer Success Automation Workflow Map',
    category: 'Operations / Automation',
    description:
      'Our customer success team handles onboarding, renewals and escalations with many manual handoffs. You will map the current workflows, identify repetitive steps and design no-code automations that save time while keeping the customer experience personal.',
    skills: ['Zapier', 'Process Mapping', 'Customer Success'],
    deliverables: [
      'Current-state process map of onboarding and renewal workflows',
      'Automation opportunity matrix with estimated time savings',
      'Working Zapier prototypes for the top 3 automations',
      'Rollout checklist and team training notes',
    ],
    durationWeeks: 3,
    deadline: '2026-10-28',
    workFormat: 'remote',
    location: '',
    stipendUsd: 900,
    status: 'open',
    createdAt: '2026-07-20T09:00:00.000Z',
  },
  {
    key: 'webflow-pricing',
    companyKey: 'webflow',
    title: 'Interactive Pricing Page Prototype',
    category: 'Design / Frontend Prototyping',
    description:
      'Webflow is testing a new pricing page that explains its plans more clearly. You will prototype an interactive, responsive pricing experience in React with smooth Framer Motion transitions and plan comparison states.',
    skills: ['React & TypeScript', 'UI Design & Prototyping', 'Framer Motion'],
    deliverables: [
      'Responsive pricing page prototype in React and TypeScript',
      'Interactive plan comparison with monthly and yearly toggles',
      'Framer Motion micro-interactions for the key states',
      'Handoff notes for the design system team',
    ],
    durationWeeks: 3,
    deadline: '2026-09-05',
    workFormat: 'remote',
    location: '',
    stipendUsd: 900,
    status: 'closed',
    createdAt: '2026-07-01T09:00:00.000Z',
  },
  {
    key: 'datapulse-fastapi',
    companyKey: 'datapulse',
    title: 'Design and Implement REST API Endpoints with FastAPI',
    category: 'Engineering / Backend',
    description:
      'DataPulse needs a clean public API so customers can pull dashboard metrics programmatically. You will design resource-oriented endpoints, implement them with FastAPI and cover them with automated tests and OpenAPI documentation.',
    skills: ['FastAPI', 'Python', 'REST APIs'],
    deliverables: [
      'API design document covering resources, pagination and error formats',
      'FastAPI implementation of 8 read endpoints with request validation',
      'Pytest suite with at least 90% coverage',
      'Published OpenAPI documentation with usage examples',
    ],
    durationWeeks: 4,
    deadline: '2026-08-25',
    workFormat: 'remote',
    location: '',
    stipendUsd: 1000,
    status: 'closed',
    createdAt: '2026-07-06T09:00:00.000Z',
  },
  {
    key: 'techflow-migration',
    companyKey: 'techflow',
    title: 'Migrate Legacy SQLite DB to PostgreSQL for Performance Scale',
    category: 'Engineering / Databases',
    description:
      'Our internal scheduling tool has outgrown its SQLite database. You will design the PostgreSQL schema, write repeatable migration scripts in Python and containerize the setup with Docker so the switch happens with zero downtime.',
    skills: ['PostgreSQL', 'Python', 'Docker'],
    deliverables: [
      'PostgreSQL schema design with indexes for the heaviest queries',
      'Idempotent Python migration and data validation scripts',
      'Docker Compose setup for local development and rollback',
      'Performance comparison report before and after the migration',
    ],
    durationWeeks: 3,
    deadline: '2026-08-05',
    workFormat: 'remote',
    location: '',
    stipendUsd: 800,
    status: 'closed',
    createdAt: '2026-06-22T09:00:00.000Z',
  },
];
