# Bemki: where to go

- **Rules every change must keep:** [_shared/rules.md](_shared/rules.md). Read before any change.
- **Before changing a data type or flow:** read its note in [map/](map/README.md). [map/impact.md](map/impact.md) lists, for each file, the notes to read first.
- **Repeated work (Anki export changes, migrations, fixes from feedback):** follow the numbered steps in [workflows/](workflows/README.md).
- **Why things are built the way they are:** [decisions/](decisions/). New decisions start from [_templates/decision.md](_templates/decision.md).
- **Any UI work (Figma mockups or code):** read [_shared/design.md](_shared/design.md) first. Load the `unslop` skill, build in Mantine style with the Bemki tokens, and design one screen at a time at 375, 834 and 1440.
- **Brand assets:** [assets/](assets/). The logo is `assets/logo.svg`; `npm run icons` regenerates the PWA icons from it.

## Where the code lives

| Area | Files |
|---|---|
| Data model | `src/db/schema.ts`; migrations in `drizzle/`, made and applied with the [database-migration](workflows/database-migration/README.md) workflow |
| Auth, invites, reset links | `src/lib/auth.ts`, `src/app/actions/auth.ts`, `src/lib/services/accounts.ts` |
| Sessions and access checks | `src/lib/session.ts` (every server action starts with `actionUser` / `actionStudent` / `actionTeacher` / `actionHomeworkManager` / `actionAdmin`) |
| Teacher Studio, bulk paste | `src/components/lessons/Studio.tsx`, `src/app/actions/lessons.ts`, parser in `src/lib/paste/parser.ts` |
| Entry → suggested card | `src/lib/services/cards.ts`, field mapping in `src/lib/anki/cards.ts` |
| Capture and reading batches | `src/app/actions/capture.ts`, `src/lib/batch/format.ts`, `src/lib/services/batches.ts` |
| Card inbox, tags, dedupe | `src/app/(app)/inbox/`, `src/components/inbox/InboxClient.tsx`, `src/app/actions/cards.ts`, `src/lib/anki/dedupe.ts` |
| Anki export (CSV, `.apkg`, AnkiConnect) | `src/lib/anki/csv.ts`, `src/lib/anki/apkg.ts`, `src/lib/anki/ankiconnect.ts` (browser), `src/app/actions/export.ts`, `src/components/export/ExportClient.tsx` |
| Deck mapping | `src/lib/services/decks.ts`, `saveDeckMapping` in `src/app/actions/export.ts` |
| Classes and calendar feed | `src/lib/calendar/`, `src/lib/services/calendar.ts`, `src/app/actions/calendar.ts`, `src/app/cal/[file]/route.ts` (feed), `src/app/api/calendar/[id]/route.ts` (one class), `src/components/calendar/` |
| Bug reports and feature requests | `src/components/feedback/FeedbackModal.tsx`, `src/app/actions/feedback.ts`, admin inbox in `src/app/(app)/feedback/` |
| Homework | `src/app/(app)/homework/`, `src/app/actions/homework.ts` |
| Notifications, homework reminders | `src/lib/services/notifications.ts`, `src/app/(app)/notifications/` |
| File storage | `src/lib/storage/` (Neon Object Storage, local disk in dev) |
| Strings (EN and PT) | `src/lib/i18n/en.ts` defines the keys, `pt.ts` must match |
| Theme and tokens | `src/theme/` |
| Map, workflows and their checks | `map/`, `workflows/`, `_tools/` (including the migration guard) |
| Unit and API tests | next to the file they cover: `*.test.ts` (no database) and `*.api.test.ts` (local Postgres); shared helpers in `src/test/` |
| End-to-end tests | `e2e/`, `playwright.config.ts` |

## Checks before you finish

`npm run lint` (types), `npm test`, `npm run test:api`, `npm run check:locales`, `npm run check:links`, `npm run check:impact`, `npm run check:migrations`, and `npm run build`. CI runs all of them on every PR, plus `npm run db:check` and a replay of new migrations on seeded data. If you changed a note in `map/`, run `npm run map:impact` first.

The API tests (`npm run test:api`) call the real server actions and routes. They need a Postgres on localhost, and create, migrate and empty their own `bemki_test` database (or `TEST_DATABASE_URL`, which must be local and end in `_test`).

The Playwright e2e suite (`e2e/`, `npm run e2e`) runs in CI only on merges to `main`. Locally it needs a Postgres on localhost: it migrates and re-seeds `bemki_e2e` (or `E2E_DATABASE_URL`, which must be local) and starts its own dev server on port 3100, so it never touches Neon. Run it when you change a flow it covers.

## Running it

Copy `.env.example` to `.env.local`. Any Postgres works for dev (a localhost URL uses node-postgres). `npm run db:migrate`, then `npm run db:seed` for the Figma mockup data, then `npm run dev`. Seeded logins: `theo@example.com` (student, admin) and `camila@example.com` (teacher), password `bemki-dev-password`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
