# Migration run: 0002-admin-paused

- **Date:** 2026-12-26
- **Migration file:** `drizzle/0002_admin-paused.sql`

## What changes

- `user.admin_paused` (boolean, required, default `false`) added. Existing users get `false`, so every admin keeps their admin features on.

Nothing is removed or rewritten.

## Run on dev

```
Pending: 0002_admin-paused
Migrations applied
```

## Checked

- [x] The screens that use the changed tables load (local, `npm run e2e`)
- [x] Existing data still looks right on `dev`
- [x] `npm run db:check` and `npm run check:migrations` pass
- [x] The `migrations` CI job passes on the PR

## Applied

- [x] `dev`, on 2026-12-26
- [x] `main`, with the deploy of (PR)
