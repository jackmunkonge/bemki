# Bemki

A private, mobile-friendly web app that turns language lessons into Anki flashcards: Portuguese content typed in by the teacher, Chibemba from Preply screenshots read in batches. It also tracks homework.

See [AGENTS.md](AGENTS.md) for where things live.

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
npm run lint && npm test && npm run check:locales && npm run check:links && npm run check:impact && npm run check:migrations && npm run build
npm run test:api             # server actions and routes; needs a local Postgres, uses its own bemki_test database
npm run e2e                  # Playwright; needs a local Postgres, never touches Neon
```

CI (`.github/workflows/ci.yml`) runs the checks on every pull request and replays new migrations on seeded data. The e2e suite runs only on merges to `main`. Node 24.21 or later is needed for the `.apkg` export (`node:sqlite`).
