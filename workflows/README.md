# Workflows

Numbered steps for work that comes up again and again. Each step leaves something you can open, and the next step waits until it passes its check.

| Work | Folder | Check |
|---|---|---|
| Changing the Anki export | [anki-export-change/](anki-export-change/README.md) | `npm run anki:compare`: the sample deck matches known-good, and no GUID or note type ID changed |
| Database migration | [database-migration/](database-migration/README.md) | the migration runs cleanly on a throwaway Neon branch |
| New UI text | none needed | `npm run check:locales` |

Add a workflow only after the same work has come up a few times.
