# Database migration

For any change to `src/db/schema.ts`. Read the note for each table you touch in `map/objects/` (for example [[card]] or [[class-session]]) and, for `user`, `session`, `account` or `verification`, the Better Auth boundary in [[user]].

The `dev` Neon branch holds real lesson data, and production migrates itself on every deploy of `main` (`vercel.json`). So a migration is tried on a throwaway branch first.

## 1. Write

1. Change `src/db/schema.ts`.
2. `npm run db:generate -- --name <short-name>` writes `drizzle/NNNN_<short-name>.sql`.
3. Read the SQL. Drizzle gets some orders wrong. Fix them by hand:
   - Changing a column's type to an enum: `DROP DEFAULT`, then `SET DATA TYPE ... USING col::text::new_enum`, then `SET DEFAULT`.
   - Adding a `NOT NULL` column to a table with rows needs a default, or a backfill before the constraint.
   - Renames show up as drop plus add, which loses data. Write `RENAME` instead.
4. `npm run db:check` checks that the migration files agree with each other.
5. Copy [run-log.md](run-log.md) to `runs/NNNN-<short-name>.md` and fill in "What changes".

**Check:** `npm run lint` and `npm run db:check` pass, and the run log says what the migration does to existing rows.

## 2. Run on a Neon branch

1. In the Neon console, create a branch from `dev` named `migrate-<short-name>`. It's a copy-on-write copy, so it has the real data and costs nothing until it changes.
2. Copy its pooled connection string, then:
   ```
   DATABASE_URL='<branch url>' npm run db:migrate
   ```
3. Start the app against it: `DATABASE_URL='<branch url>' NEON_STORAGE_BUCKET= npm run dev`. Open the screens that use the changed tables.
4. Paste the output and what you checked into the run log.

**Check:** the migration finished with "Migrations applied", the screens load, and existing rows look right. If not, fix the SQL, delete the branch, and start step 2 again from a new branch.

## 3. Apply

1. Run it on `dev`: `npm run db:migrate` (with `.env.local`'s `DATABASE_URL`).
2. Delete the throwaway branch.
3. Merge to `main`. The Vercel build runs `npm run db:migrate` before `npm run build`, so production migrates with the deploy. If the migration fails, the build fails and the old version stays live.

**Check:** the Vercel build log shows "Migrations applied", and the run log is committed with the migration.

## Never

- Never run `db:seed` against a Neon branch with real data: it wipes every table.
- Never edit a migration that has already run on `dev` or `main`. Write a new one.
