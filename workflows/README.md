# Workflows

Some jobs are risky and come up again and again. Each one gets a checklist here, so you do it the same safe way every time.

Each checklist is a few numbered steps. Every step ends with a **Done when** line: don't start the next step until it's true.

| When you're… | Follow | The safety check |
|---|---|---|
| Changing anything Bemki sends to Anki | [anki-export-change](anki-export-change/README.md) | `npm run anki:compare` |
| Changing the database (`src/db/schema.ts`) | [database-migration](database-migration/README.md) | CI's `migrations` job and `npm run check:migrations` |
| Adding or changing UI text | No checklist needed | `npm run check:locales` |

Only add a new checklist once the same job has come up a few times.
