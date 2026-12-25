# Migration run: NNNN-short-name

<!-- Copy this file to runs/NNNN-short-name.md and fill it in as you go. -->

- **Date:**
- **Migration file:** `drizzle/NNNN_short-name.sql`

## What changes

In plain words: what gets added, changed or removed, and what happens to the rows already there. If any line is marked `destructive-ok`, say what it deletes and why that's safe.

## Run on dev

```
(paste what npm run db:migrate printed)
```

## Checked

- [ ] The screens that use the changed tables load
- [ ] Existing data still looks right
- [ ] `npm run db:check` and `npm run check:migrations` pass
- [ ] The `migrations` CI job passes on the PR

## Applied

- [ ] `dev`, on (date)
- [ ] `main`, with the deploy of (PR)
