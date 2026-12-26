# Workflows

Some jobs are risky and come up again and again. Each one gets a checklist here, so you do it the same safe way every time.

Each checklist is a few numbered steps. Every step ends with a **Done when** line: don't start the next step until it's true.

| When you're… | Follow | The safety check |
|---|---|---|
| Changing anything Bemki sends to Anki | [anki-export-change](anki-export-change/README.md) | `npm run anki:compare` |
| Changing the database (`src/db/schema.ts`) | [database-migration](database-migration/README.md) | CI's `migrations` job and `npm run check:migrations` |
| Fixing a bug or building a request from the feedback inbox | [Feedback to fix](#feedback-to-fix), below | The student approves the spec, and tests pass |
| Adding or changing UI text | No checklist needed | `npm run check:locales` |

## Feedback to fix

1. **Triage:** read the report and decide whether to act on it. **Done when** it's clear what's wrong or wanted.
2. **Spec:** write down what will change. **Done when** the student has approved it.
3. **Build:** make the change. **Done when** it matches the approved spec.
4. **Verify:** check the change against the original report. **Done when** tests pass.

Feedback stays in the admin inbox until it becomes real work.

Only add a new checklist once the same job has come up a few times.
