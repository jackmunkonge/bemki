# Export job

A record of one export: format (`csv`, `apkg`, `ankiconnect`), the card IDs and the count per course.

## Files

- `src/db/schema.ts`: table `export_job`, enum `export_format`
- `src/app/actions/export.ts`: `recordExport`, `downloadExport`
- `src/app/(app)/export/page.tsx`

## Used by

- [[export-anki]], the dashboard's "last exported"

## Rules

- "Download again" rebuilds the file from `cardIds` with today's card text, and doesn't change any card's status.
