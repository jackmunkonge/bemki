# Migrations go straight to dev; CI and guards protect prod

- **Date:** 2026-12-24
- **Status:** accepted

## Context

The migration workflow tried every migration on a throwaway Neon branch before `dev`. That meant creating a branch, copying its URL, migrating, clicking through the app and deleting the branch for every schema change. Only production data has to be safe. `dev` can be reset from `main` at any time.

## Decision

Migrations run straight on `dev`. Prod is protected without a manual branch:

- CI's `migrations` job loads `main`'s schema and seed data into a throwaway Postgres, applies the PR's migrations, and fails if a table lost rows.
- `_tools/migration-guard.ts` refuses SQL that deletes data (`DROP TABLE`, `DROP COLUMN`, `DROP TYPE`, `DROP SCHEMA`, `TRUNCATE`, `DELETE FROM`) unless the statement is marked `-- destructive-ok: <why>`. It runs in CI and inside `npm run db:migrate`, so the Vercel build enforces it too.
- Vercel builds before it migrates (`npm run build && npm run db:migrate`), so a broken build never touches the database. Drizzle applies all pending migrations in one transaction.
- Migrations add first and remove later, so the live code keeps working against the new schema.

The Playwright e2e suite runs in CI only on merges to `main` (or by hand), against a seeded Postgres in CI.

## Consequences

- A migration is one command on `dev`. If it damages dev data, reset `dev` from `main`.
- Seed data stands in for real data in CI. A migration that only breaks on a shape of data the seed lacks can still reach prod. Neon's point-in-time restore is the fallback, and its window on the Free plan is short.
- e2e runs after the merge, alongside the Vercel deploy, so it reports a broken `main` but doesn't stop the deploy. If that matters, deploy from the e2e job instead of Vercel's Git integration.
