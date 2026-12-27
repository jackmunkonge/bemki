# Export to Anki

Approved cards leave Bemki three ways: a CSV file, an Anki package (`.apkg`), or straight into desktop Anki through AnkiConnect.

## Files

- `src/app/actions/export.ts`
- `src/lib/anki/csv.ts`
- `src/lib/anki/apkg.ts`
- `src/lib/anki/ankiconnect.ts`
- `src/lib/services/decks.ts`
- `src/components/export/ExportClient.tsx`
- `src/app/(app)/export/page.tsx`

## Steps

1. The student picks courses and whether to include cards already exported.
2. CSV or `.apkg`: `exportCards` builds the file on the server, records an [[export-job]] and marks the cards `exported`. The browser saves it.
3. AnkiConnect: the browser asks Anki for permission at `127.0.0.1:8765`, gets the notes from `ankiConnectNotes`, creates decks, adds or updates each note, then `markSentToAnki` stores the Anki note IDs and records the job.

## Used by

- [[card]], [[export-job]], [[deck-mapping]]

## Rules

- Every path sends `card.guid` as the note's identity. A re-export must update, never duplicate.
- The `.apkg` note types have fixed IDs (`APKG_MODELS`). Changing an ID or a field list makes Anki treat them as new note types.
- AnkiConnect runs in the browser only: the server never talks to the student's Anki.
- Any change here follows [anki-export-change](../../workflows/anki-export-change/README.md).
