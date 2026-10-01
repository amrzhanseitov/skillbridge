# Frontend guide (for everyone building pages)

SkillBridge frontend: Vite 8 + React 19 + TypeScript 7 + React Router 8 (data router) + TanStack Query 5 + Tailwind CSS v4 + lucide-react + sonner (toasts). Everything runs on **Node 22** — prefix commands with `export PATH="$HOME/.nvm/versions/node/v22.22.2/bin:$PATH" &&`.

## Running things (already running — do not start/stop them)
- Web: http://localhost:5173 (Vite HMR, proxies `/api` → API). API: http://localhost:4000 (tsx watch). Logs: `.logs/web.log`, `.logs/api.log`.
- Typecheck: `npm run typecheck -w frontend`. Tests: `npm test -w frontend` (vitest + Testing Library, jsdom).
- Screenshots of the running app: `node scripts/screenshot.mjs <path> <out.png> [--as student|company|alex] [--width 1440] [--dpr 2] [--full] [--click "<selector>"]` (from the repo root). Save screenshots in your own scratch folder under `/private/tmp/…`, never in the repo.
- Demo accounts (password `skillbridge`): `student@skillbridge.dev` (Amir Zhanseitov), `company@skillbridge.dev` (Sarah Chen @ Stripe), `alex@skillbridge.dev` (Alex Mercer). The backend + seed are being finished in parallel; if an endpoint 404s or data is missing, build against the types and re-check later.
- **Never run `npm install`/`npm i`** (parallel installs corrupt the workspace). If you truly need a dependency, stop and say so in your report.

## Design references
- Figma screenshots at 2× (1440px wide frames): `design/screens/<frame>.png` — project-marketplace, project-details, my-projects, skill-passport, company-dashboard, create-project, student-profile.
- Exact layer specs: `design/specs/<frame>.txt` (auto-layout direction/gap/padding, sizes, fonts, colors, radii, shadows, icon names). **Match them pixel-for-pixel at 1440px**: same paddings, gaps, font sizes/weights, colors, radii, borders. Icon frames are lucide icon names (`Frame:calendar` → `<Calendar />` from lucide-react; `check-circle` → `CircleCheck`, `edit-2` → `Pen`, `briefcase` → `Briefcase`).
- Pages that are not in Figma must look like they belong to the same product: same cards (white, 1px `border-line`, `rounded-xl`, `shadow-card`), navy primary buttons, 64px page gutters, section titles 18–20px bold navy, body 14–15px slate, tags, pills, generous whitespace.
- Below 1440px keep it responsive: columns stack under `lg` (1024px), grids go 3 → 2 → 1, nothing overflows at 375px.

## Tokens (Tailwind utilities from `src/styles/index.css`)
Colors: `navy` #1B2A4A (primary, headings), `navy-hover`, `ink` #0F172A, `body` #475569, `muted` #94A3B8, `line` #E2E8F0, `page` #F8FAFC, `subtle` #F1F5F9, `tag` #EEF2F6 / `tag-ink` #2B3D5E, `success` #22C55E / `success-bg` #DCFCE7 / `success-ink` #15803D, `warning` #F59E0B / `warning-bg` #FEF3C7 / `warning-ink` #B45309, `info` #3B82F6 / `info-bg` #EFF6FF / `info-ink` #1D4ED8, `danger` #EF4444 / `danger-bg` / `danger-ink`.
Type scale: `text-10 … text-48` = exact px sizes with Figma's rounded Inter auto line heights (12→15px, 14→17px, 18→22px …). For multi-line paragraphs set the Figma line height explicitly, e.g. `leading-[1.5]` / `leading-[1.6]`. Weights: `font-medium` 500, `font-semibold` 600, `font-bold` 700, `font-extrabold` 800. Letter-spacing values in the specs (`-50%`, `50%`, `100%`) are unreliable — measure against the screenshot (e.g. the project-details category needs 0).
Shadows: `shadow-card` (Figma card shadow), `shadow-popover` (menus/modals). Radii: 4 `rounded`, 6 `rounded-md`, 8 `rounded-lg`, 12 `rounded-xl`, pills `rounded-full`. Icons: Figma draws lucide icons with a constant 2px stroke → use `nonScalingStroke` (keeps the default 2px stroke at any CSS size).

## Shared building blocks (import, don't copy)
- `components/layout/PageContainer` — 1440 max width, `lg:px-16` gutters. `AppLayout`/`TopNav` are global (sticky 72px nav) — pages render only their content.
- `components/ui/Button` — `<Button variant size loading icon>` and `<ButtonLink to=…>`; variants `primary | outline | secondary | ghost | danger | inverse`; sizes `xs` 31px, `sm` 32px, `md` 41px, `lg` 45px, `xl` 47px (see file header). `buttonClasses()` for custom elements.
- `components/ui/Badges` — `Tag` (skill tag, optional `onRemove`), `VerifiedTag` (✓ VERIFIED), `StatusPill status audience` (applied/in_progress/submitted/completed/declined/withdrawn colors from Figma), `Chip` ("Reviewing" style).
- `components/ui/Card`, `components/ui/Avatar` (`Avatar name src size`, initials fallback) and `CompanyLogo company size`.
- `components/ui/Modal` — `<Modal open onClose title description footer size busy>` on native `<dialog>`.
- `components/ui/FormControls` — `Field label htmlFor error hint`, `TextInput` (45px, `leading`/`trailing` slots), `TextArea`, `Select`.
- `components/ui/PageState` — `PageLoader`, `Spinner`, `ErrorState error onRetry`, `EmptyState icon title description action`.
- `lib/format` — `formatDate` ("Oct 15, 2026"), `formatShortDate`, `formatWeeks`, `formatStipend`, `formatUsd`, `formatWorkFormat`, `formatRating`, `statusLabel`, `formatRelativeTime`, `initials`, `todayIso`. `lib/cn`, `lib/useDocumentTitle` (call it on every page), `lib/useDismiss`.
- `auth/useAuth` — `{ user, isLoading, login, register, logout }`, `homePathFor(role)`, `safeNextPath(next)`. Routes are already guarded in `src/router.tsx` (`RequireAuth role`, `GuestOnly`).
- `api/endpoints` — typed functions for every endpoint (`authApi`, `projectsApi`, `applicationsApi`, `companyApi`, `studentsApi`, `notificationsApi`); `api/types` — all DTOs (source of truth, see `docs/api-contract.md`); `api/queryKeys` — `qk.*` keys; `api/client` — `ApiError` (`.status`, `.code`, `.fieldError(field)`), `errorMessage(err)`.
- Tests: `src/test/render.tsx` → `renderWithProviders(ui, { user, route, path })` with `studentUser` / `companyUser` fixtures.

## Data & UX rules
- Server state only through TanStack Query (`useQuery` / `useMutation`). After a mutation invalidate the affected prefixes (`qk.applications`, `qk.projects`, `qk.company`, `qk.students`, `qk.notifications`) so every page stays consistent.
- Every page handles loading (`PageLoader` or skeletons shaped like the content), errors (`ErrorState` with retry) and empty data (`EmptyState` with a helpful action).
- Mutations: disable the button + show `loading` while pending, `toast.success(...)` on success, show `errorMessage(err)` in a toast or inline; map `ApiError.fieldError(field)` onto form fields. Validate forms on the client with the same limits as `docs/api-contract.md` before sending.
- Links, not `onClick` navigation, for anything that navigates (`<Link>` / `ButtonLink`), so middle-click and accessibility work. Buttons have accessible names; icons are `aria-hidden`; images have `alt`.
- Keep URL state in search params where it makes sense (filters, tabs) so reload/back works.
- Code rules: TypeScript strict, no `any`, named prop interfaces, no mutation of props/state (spread copies), files ≤ 400 lines (split into components inside your page folder), no `console.log`.

## v0.0.2 shared blocks (Foundation)
- `components/ui`: `Switch`, `SegmentedControl`, `ChoiceChips`, `Drawer` (right-side native dialog), `Popover`, `TagInput`, `ProgressBar`, `DueDateLabel`, `PlainText` (ALL user-written text: messages, invitation messages, reasons, notes, motivations), `MatchPill`, `SkillEvidenceList`, `CompanyLink`, `ImageUploadField`, plus the moved `Pill`, `ConfirmModal`, `useServerFieldErrors`, `ClampedText`, `DeadlineField`, `SearchBar`, `FilterDropdown`, `FilterMenuPanel`, `ProjectCard`, `AvatarField`, `FormSection` (old paths re-export them).
- `lib`: `dates`, `limits` (client-side limits mirroring the contract), `plainText`, `url`, `tagList`, `imageFile`, `figma`.
- `api`: `types.ts` re-exports `api/contract/*.ts` (the v0.0.2 DTOs); `endpoints.ts` (`talentApi`, `shortlistApi`, `invitationsApi`, `messagesApi`, workflow calls on `applicationsApi`, visibility on `studentsApi`, `projectsApi.recommended`, `companyPublicApi`, `companyApi.uploadLogo/removeLogo`, `certificatesApi`); `queryKeys.ts` (`qk.*` + `INVALIDATE` groups — use them after mutations); `useUnreadMessagesCount()`.
- Cross-track widgets have FINAL props in `pages/{talent,invitations,messages,companies}/widgets.tsx`; the owning track implements them, others only place them.
- Contract docs: `docs/api-contract.md` (v0.0.2), `docs/v002/{decisions,spec,critique}.md` (decisions override the spec).

## File ownership (parallel agents!)
Only create/edit files inside **your own track folders** (listed in your task). Do not edit shared files: `src/components/**`, `src/api/**`, `src/auth/**`, `src/lib/**`, `src/styles/**`, `src/router.tsx`, `src/main.tsx`, `src/test/**`, other tracks' folders, other backend modules, migrations, `backend/src/types/**`, `backend/src/modules/shared/**`, `routes.ts`, `app.ts`, config/package files. Page-local components, hooks and tests go inside your folder. If a shared piece is missing or buggy, work around it locally and list the needed change in your final report.
