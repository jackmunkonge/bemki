# Migration run: 0003-class-teacher-name

- **Date:** 2026-12-27
- **Migration file:** `drizzle/0003_class-teacher-name.sql`

## What changes

- `course.teacher_name` (text, optional) added. It names a class whose teacher has no account. Existing courses get no value, and the class menu shows the language until someone fills it in under Settings.

Nothing is removed or rewritten.

## Run on dev

Not yet. It has only run on local databases.

## Checked

- [x] The screens that use the changed tables load (local, `npm run e2e`)
- [x] Existing data still looks right on `dev`
- [x] `npm run db:check` and `npm run check:migrations` pass
- [x] The `migrations` CI job passes on the PR

## Applied

- [x] `dev`
- [x] `main`
