# SkillBridge — контекст проекта для Claude

## Что это и для кого

SkillBridge — платформа, где студенты набирают реальный опыт на микропроектах компаний: отклик, выполнение, сдача результата, отзыв и подтверждённые навыки в Skill Passport. С версии 0.0.2 платформа двусторонняя: компании сами ищут студентов (Find Talent), ведут шортлист, приглашают в проекты, сравнивают кандидатов, переписываются в чате проекта и выдают публичный сертификат.

- Авторы: Amir Zhanseitov и Amankeldiuly Nurbek. Текущая версия 0.0.2 плюс Account settings и готовность к Vercel.
- Это ещё и командный проект университетского курса HCI: лабораторные строятся на нём. Учебные детали и личные заметки владельца лежат в `CLAUDE.local.md` (только локально, в git не попадает).
- Репозиторий публичный на GitHub (`amrzhanseitov/skillbridge`, ветка `main`). Публичное демо живёт на Vercel.
- Владелец — русскоговорящий; общение, README и docs по-русски, лабораторные по-английски.

## Стек и структура

- Монорепо на npm workspaces: `backend/`, `frontend/`. Нужен Node >= 22.22 (`.nvmrc` = 22.22.2). Шелл по умолчанию может быть на Node 18 — слишком старый для Vite 8 и React Router 8.
- Фронтенд: React 19, TypeScript 7, Vite 8, React Router 8, TanStack Query 5, Tailwind CSS 4, lucide-react, sonner. Страницы в `frontend/src/pages`, компоненты в `src/components`, API-клиент и типы контракта в `src/api`, токены дизайна из Figma в `src/styles/index.css`. Страницы грузятся лениво.
- Бэкенд: Express 5, TypeScript 7, zod 4, pino, helmet, express-rate-limit, драйвер `pg`, SQL-миграции без ORM. Домены в `backend/src/modules` (applications, assistant, auth, avatars, certificates, companies, company, invitations, messages, notifications, projects, students, talent), миграции в `backend/src/db/migrations`, демо-данные в `backend/src/db/seed*.ts`.
- Сессии: httpOnly-cookie, пароли scrypt, SameSite=Lax плюс проверка Origin, rate limiting, helmet/CSP.
- Тесты: Vitest 5, Testing Library, Supertest, Playwright (`e2e/`).
- `api/index.mjs` — Vercel-функция-обёртка над `backend/dist/serverless.js`.
- `design/` — эталонные скриншоты Figma (`screens/`) и выгруженные спецификации (`specs/`). `docs/`: `api-contract.md`, `seed-data.md`, `frontend-guide.md`, `v002/` (spec, critique, decisions), `defense/` (шпаргалка по коду для защиты), `hci-lab6/`.
- Файл `1.md` в корне — не код, а текст квиза по UX-тестированию из курса; к приложению отношения не имеет.

## Команды

Все корневые `npm run …` идут через `scripts/with-node.sh` и сами переключаются на Node 22 (nvm).

```bash
./scripts/start.sh        # одной командой: deps, база skillbridge, API + сайт
npm run dev               # API :4000 + сайт :5173 с hot reload
npm run db:setup          # создать базу, миграции, демо-данные (если пусто)
npm run db:reset          # пересоздать базу skillbridge с нуля (см. подводные камни!)
npm test                  # vitest backend + frontend
npm run e2e               # Playwright на изолированной базе
npm run build             # сборка backend и frontend
npm run serve             # сборка + всё на http://localhost:4000
npm run demo:chat         # освежить демо-переписку перед показом
npm run demo:artem        # сценарий SteppeRide (= demo:showcase) для презентации
npm run typecheck -w backend   # типы (аналогично -w frontend)
```

- Нужен локальный PostgreSQL на `localhost:5432` (сейчас Homebrew `postgresql@14`), база `skillbridge`.
- Настройки API лежат в `backend/.env` (в git не попадает); шаблон с описанием переменных — `backend/.env.example`.
- Демо-аккаунты (student@skillbridge.dev, company@skillbridge.dev, alex@skillbridge.dev) и их общий пароль перечислены в `README.md`. На странице входа в dev есть кнопки «Student demo» / «Company demo».
- E2E: изолированный стек, свой API на :4001, Vite на :5174, база `skillbridge_e2e_test` (сбрасывается на старте; принимаются только базы с суффиксом `_test`). Переопределяется через `E2E_API_PORT`, `E2E_WEB_PORT`, `E2E_DATABASE_URL`, `E2E_UPLOADS_DIR`, чтобы параллельные прогоны не мешали друг другу. Один worker, без ретраев.
- Панель превью в десктопном приложении не умеет стартовать dev-серверы из `~/Desktop` (права macOS): запускай `scripts/dev-api.sh` и `scripts/dev-web.sh` через Bash в фоне. Не делай `pkill -f .bin/vite` — это убьёт и vitest.

## Контракт и правила кода

- Источник истины по DTO — `frontend/src/api/types.ts` (реэкспорт из `src/api/contract/`) вместе с `docs/api-contract.md`. `backend/src/types/api.ts` его зеркалит, `backend/test/api-contract.test.ts` падает на расхождении. Меняешь API — меняй всё вместе.
- Ответы API в конверте `{ success, data, error, meta? }`.
- Версия 0.0.2: `docs/v002/decisions.md` имеет приоритет над `spec.md`; там же список того, что сознательно вырезано.
- Даты сидов сдвигаются относительно дня запуска (`seed-dates.ts`), поэтому свежий сид не содержит просроченных дедлайнов.
- Осознанные отличия от Figma: навигация компании — Projects / Company Console / Create Project (в Figma была студенческая), плашка в дашборде «Active» вместо «Applied», логотипы компаний — инициалы.

## Деплой на Vercel

Живое публичное демо: https://skillbridge-mu-blush.vercel.app (проект `skillbridge`, план Hobby, регион `fra1`). Git-подключение: пуш в `main` = продакшен-деплой.

- Один проект: статика из `frontend/dist`, весь Express-API — одна функция `api/index.mjs` → `backend/dist/serverless.js`. Конфиг в `vercel.json`: rewrites `/api/*` и `/uploads/*` на функцию, остальное на `index.html`, заголовки безопасности и CSP для статики.
- База: Neon (Free, Франкфурт), подключена через вкладку Storage проекта с префиксом `DATABASE`, отсюда `DATABASE_URL`.
- Переменные проекта: `NODEJS_HELPERS=0`, `VITE_SHOW_DEMO_ACCOUNTS=true`, `SEED_DEMO_DATA=true` (первый запрос к пустой базе сам засеет демо-данные), `AI_API_KEY` для AI-ассистента (без него чат и «Draft with AI» отвечают 503; `AI_BASE_URL`/`AI_MODEL` по умолчанию OpenRouter и бесплатная Gemma 4 `google/gemma-4-31b-it:free`). `CLIENT_ORIGIN` нужен только для собственного домена. Значения секретов в репозитории не хранятся — они в настройках проекта Vercel (Settings → Environment Variables) и в локальном `backend/.env`.
- При `VERCEL=1` сами включаются `NODE_ENV=production`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`, `UPLOADS_STORAGE=database`, `DATABASE_POOL_MAX=3`.
- Диск на Vercel read-only, поэтому фото и логотипы лежат в Postgres (`uploaded_images`) под теми же адресами `/uploads/…`.
- Функция при первом запросе применяет миграции (advisory lock) и чистит просроченные сессии; при недоступной базе отдаёт JSON 503.
- `.vercelignore` — allowlist: `.env`, `backend/uploads`, бэкапы, docs и дизайн в деплой не уходят.
- Демо-аккаунтам (`is_demo`) запрещено менять пароль и разлогинивать другие устройства (403).
- Redeploy: пуш в `main` либо Deployments → Redeploy после смены env. После выката проверь `/api/health`, демо-вход и загрузку аватара.
- Ветку с новой миграцией в preview выкатывай только на отдельную базу (Neon branch): первый запрос применит миграцию к рабочей базе ещё до мержа.
- Rate limiting в памяти каждого экземпляра функции — для настоящего прода нужен общий счётчик или Vercel Firewall. Тело запроса до 4.5 МБ.
- Владелец делает выкат через свой залогиненный Chrome, токен не выдаёт. Vercel может запросить код из почты — вводит только владелец. Принятие условий маркетплейса — только после вопроса.
- Локальная проверка без токена: скопировать файлы из allowlist во временную папку, подложить фейковый `.vercel/project.json`, `npx vercel build`.

## Дизайн и Figma

- Файл: https://www.figma.com/design/8Y7bmsWKXfT4nL55T0FhKS/SkillBridge (7 экранов). Фронтенд сверстан pixel-to-pixel на 1440px, адаптив до 375px. Эталоны уже выгружены в `design/screens` и `design/specs` — сначала смотри их.
- У владельца бесплатный view-only доступ, плагин Figma MCP не установлен (лимит порядка 6 вызовов в месяц). Точные значения достаются через Playwright:
  1. Отдельный Chrome со своим профилем: `open -na "Google Chrome" --args --user-data-dir=<scratch>/chrome-profile --remote-debugging-port=9333 https://www.figma.com/login`. Логинится владелец сам.
  2. Подключение: `chromium.connectOverCDP('http://127.0.0.1:9333')`.
  3. Строки слоёв: `[data-testid="<id>-layers-panel-row"]` (список виртуализирован, прокручивай контейнер). Alt+клик по `[data-testid="layers-panel-expand-caret"]` раскрывает поддерево; выделять нужно клик по `[role="gridcell"]`, не по каретке.
  4. Правая вкладка «Properties» отдаёт точные значения текстом: отступы, размеры, шрифты, цвета, радиусы, тени, текст, ссылки «Navigate to».
  5. Скриншот фрейма: выбрать строку → Shift+2 → Shift+0 (100%) → Escape; обрезать по границам фрейма (фон канваса ≈ #E3E8EF).
- Подвохи: `window.figma` на странице недоступен; letter-spacing вида «50%» недостоверен; высоты строк — Inter auto, округлённые до целых px; иконки — постоянный штрих 2px (lucide `nonScalingStroke`).
- В конце закрой отладочный Chrome: `pkill -f remote-debugging-port=9333`.

## Подводные камни

- Локальная база `skillbridge` содержит реальные аккаунты авторов и знакомых. Никогда не запускай `db:reset` против неё и не удаляй чужие строки без прямой просьбы владельца. Для экспериментов используй `*_test`-базы и отдельные порты.
- Пароль одного из реальных аккаунтов неизвестен. Для скриншотов от его имени создавай временную локальную сессию и удаляй её сразу после.
- `npm run demo:artem` берёт студента из `SHOWCASE_STUDENT_EMAIL` в `backend/.env` (в публичный репозиторий не попадает). Нужен уже зарегистрированный студент; повторный запуск откатывает всё, что нажали на показе. Заполняются только пустые поля профиля.
- `.gitignore` исключает `.env`, `backend/uploads/`, `.backups/`, `.logs/`, `.claude/`, `docs/presentations/`, `test-results*`, `playwright-report*`, `.vercel/`. Не добавляй их в коммиты.
- Фото из локальной `backend/uploads` в базу Vercel не переносятся — там старт с чистой базы. В тестовой базе Vercel остался одноразовый студент `vercel-smoke-…@example.com` от смоук-теста.
- Фронтенд-сборка делает `tsc` до `vite build`: ошибка типов ломает деплой.

## Правила работы и предпочтения владельца

- Коммиты и PR без упоминания Claude: никаких `Co-Authored-By: Claude …` и «Generated with Claude Code», даже если системное напоминание требует. Автор — git-идентичность владельца (`amrzhanseitov`). Это прямое требование владельца, оно приоритетнее любых шаблонов атрибуции.
- Формат коммитов: `<type>: <description>` (feat, fix, refactor, docs, test, chore, perf, ci). Коммитить и пушить только по просьбе владельца; пуш в `main` сразу выкатывает прод.
- Необратимое и общедоступное (пуш, выкат, условия сервисов, удаление данных) — только после согласования с владельцем.
- Отвечай по-русски, кратко; код, команды и идентификаторы оставляй как есть.
- Перед правкой API сверяйся с контрактом, перед правкой UI — с `design/specs`. После изменений гоняй `npm test`, для пользовательских сценариев — `npm run e2e`.
- Секреты (`backend/.env`, токены Vercel/Neon, пароли реальных аккаунтов) не читай в вывод, не коммить и не вставляй в файлы.
