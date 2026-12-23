# Bemki: where to go

- **What Bemki is, its features and roadmap:** [PLAN.md](PLAN.md)
- **Rules every change must keep:** [_shared/rules.md](_shared/rules.md). Read before any change.
- **Why things are built the way they are:** [decisions/](decisions/). New decisions start from [_templates/decision.md](_templates/decision.md).
- **Any UI work (Figma mockups or code):** read [_shared/design.md](_shared/design.md) first. Load the `unslop` skill, build in Mantine style with the Bemki tokens, and design one screen at a time at 375, 834 and 1440.
- **Brand assets:** [assets/](assets/). The logo is `assets/logo.svg`; `npm run icons` regenerates the PWA icons from it.

## Where the code lives

| Area | Files |
|---|---|
| Data model | `src/db/schema.ts`; migrations in `drizzle/` (`npm run db:generate`, then `npm run db:migrate`) |
| Auth, invites, reset links | `src/lib/auth.ts`, `src/app/actions/auth.ts`, `src/lib/services/accounts.ts` |
| Sessions and access checks | `src/lib/session.ts` (every server action starts with `actionUser` / `actionStudent` / `actionAdmin`) |
| Teacher Studio, bulk paste | `src/components/lessons/Studio.tsx`, `src/app/actions/lessons.ts`, parser in `src/lib/paste/parser.ts` |
| Entry → suggested card | `src/lib/services/cards.ts`, field mapping in `src/lib/anki/cards.ts` |
| Capture and reading batches | `src/app/actions/capture.ts`, `src/lib/batch/format.ts`, `src/lib/services/batches.ts` |
| Card inbox | `src/app/(app)/inbox/`, `src/components/inbox/InboxClient.tsx`, `src/app/actions/cards.ts` |
| Anki CSV export | `src/lib/anki/csv.ts`, `src/app/actions/export.ts` |
| Homework | `src/app/(app)/homework/`, `src/app/actions/homework.ts` |
| Notifications | `src/lib/services/notifications.ts`, `src/app/(app)/notifications/` |
| File storage | `src/lib/storage/` (Neon Object Storage, local disk in dev) |
| Strings (EN and PT) | `src/lib/i18n/en.ts` defines the keys, `pt.ts` must match |
| Theme and tokens | `src/theme/` |

## Checks before you finish

`npm run lint` (types), `npm test`, `npm run check:locales`, and `npm run build`.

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
