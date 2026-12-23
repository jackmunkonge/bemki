# One Next.js app, no separate backend

- **Date:** 2026-12-23
- **Status:** accepted

## Context

One developer, three users, free hosting. Every extra service is something to deploy, secure and keep in step.

## Decision

- One TypeScript Next.js app on Vercel's Hobby plan. Server logic is in server actions (`src/app/actions/`) and route handlers.
- Neon Postgres through Drizzle ORM. Neon's serverless driver in production; plain `pg` when `DATABASE_URL` is localhost, so the app also runs against a local Postgres.
- Better Auth inside Next.js, its tables in the same database.
- Neon Object Storage (S3-compatible) for files, behind `src/lib/storage/`. With no bucket configured in dev, a local-disk stand-in serves signed URLs from `/api/dev-storage`.
- Files go straight between browser and storage by presigned URL, because Vercel functions cap requests at 4.5 MB. The batch zip and the Anki CSV download are built in the browser.
- No email, no background jobs, no scheduled jobs. Notifications are written when things happen and read when a page loads.

## Consequences

- One deploy, one repo, one language.
- Anything slow or scheduled would need rethinking (e.g. Vercel Cron), so features stay request-sized.
- Two environments only: Neon `dev` branch for local work, `main` for production. Pushing a non-`main` branch deploys nothing (`vercel.json` `ignoreCommand`).
