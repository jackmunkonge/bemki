# Changing the database

Use this whenever you change `src/db/schema.ts`.

Read first: the note for each table you touch in [map/objects/](../../map/objects/) (for example [card](../../map/objects/card.md)). For the `user`, `session`, `account` or `verification` tables, also read [user](../../map/objects/user.md): those belong to Better Auth.

## The big picture

A **migration** is a small SQL file that changes the database's shape, such as adding a table or a column. Each one runs once, in order.

There are two databases:

- **`dev`**: for testing. If you break it, reset it from production in one click. No harm done.
- **`main`** (production): real people's data. This is what we protect.

Five safety nets stand between a bad migration and production:

1. **CI tests it on a copy.** On every PR, CI loads production's shape plus sample data, runs your migration, and fails if any table lost rows.
2. **A guard blocks deleting things.** `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE FROM` and friends are refused unless the line above says `-- destructive-ok: <why>`. This runs in CI and again just before the real migration.
3. **Build first.** Vercel only migrates after the app builds. A broken build never touches the database.
4. **All or nothing.** All new migrations run together. If one fails, none of them stick, and the old app keeps running.
5. **Rewind.** Neon can restore production to a moment before the deploy. It only goes back a few hours, so check the app soon after any deploy that migrates.

## 1. Write the migration

1. Change `src/db/schema.ts`.
2. Run `npm run db:generate -- --name <short-name>`. This writes `drizzle/NNNN_<short-name>.sql`.
3. **Read the SQL.** Drizzle sometimes gets things wrong. Watch for:
   - **Renames.** Drizzle writes a rename as "delete the old column, add a new one", which throws the data away. Change it to `RENAME`.
   - **New required (`NOT NULL`) columns.** Existing rows have nothing to put there. Give the column a default, or fill it in before making it required.
   - **Turning a column into an enum.** Drop the default, change the type (`USING col::text::new_enum`), then set the default again.
4. **Add now, remove later.** For a few seconds the old code runs against the new database. So add things first. Only remove a column or table in a later release, once no code uses it, and mark that line `-- destructive-ok: <why>`.
5. Copy [run-log.md](run-log.md) to `runs/NNNN-<short-name>.md` and fill in "What changes".

**Done when:** `npm run lint`, `npm run db:check` and `npm run check:migrations` pass, and the run log says what happens to existing rows.

## 2. Try it on dev

1. Run `npm run db:migrate`. It uses the `DATABASE_URL` in `.env.local`, which points at `dev`. It lists the migrations it's about to run, then prints "Migrations applied".
2. Run `npm run dev` and open the screens that use the changed tables.
3. Paste the output, and what you checked, into your run log.

If it fails or the data looks wrong: fix the SQL, reset `dev` in the Neon console (Branches → `dev` → Reset from parent), and do this step again.

**Done when:** you saw "Migrations applied", the screens load, and the existing data looks right.

## 3. Ship it

1. Open the PR. The `migrations` CI job must pass.
2. Merge to `main`. Vercel builds the app, then migrates production.
3. Open the live app and check the changed screens.

**Done when:** the Vercel build log shows "Migrations applied", and your run log is committed with the migration.

## If production goes wrong

- **The migration failed:** nothing changed, because it's all or nothing. Fix the SQL in a new PR.
- **It ran, but the data is wrong:** in the Neon console, restore `main` to just before the deploy (Restore, then pick the time from the Vercel build log). Do it quickly: the restore window is only a few hours.

## Never

- **Never run `db:seed` against a Neon database.** It wipes every table.
- **Never edit a migration that has already run** on `dev` or `main`. Write a new one instead.
- **Never add `-- destructive-ok` just to get CI to pass.** Read what the line deletes first.
