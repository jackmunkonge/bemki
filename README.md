# Bemki

A private, mobile-friendly web app that turns language lessons into Anki flashcards: Portuguese content typed in by the teacher, Chibemba from Preply screenshots read in batches. It also tracks homework.

See [PLAN.md](PLAN.md) for what it does and [AGENTS.md](AGENTS.md) for where things live.

## Develop

```sh
npm install
cp .env.example .env.local   # fill in DATABASE_URL, BETTER_AUTH_SECRET, SETUP_TOKEN
npm run db:migrate
npm run db:seed              # optional: mockup data. Wipes the database.
npm run dev
```

With the `NEON_STORAGE_*` variables empty, files are stored in `.data/storage`.

## Checks

```sh
npm run lint && npm test && npm run check:locales && npm run check:links && npm run check:impact && npm run build
```

CI runs the same checks on every pull request (`.github/workflows/ci.yml`). Node 24.21 or later is needed for the `.apkg` export (`node:sqlite`).
