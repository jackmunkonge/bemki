# AnkiConnect is called from the browser, never the server

- **Date:** 2026-12-24
- **Status:** accepted

## Context

AnkiConnect is an Anki add-on that listens on `127.0.0.1:8765` on the student's computer. Bemki's server runs on Vercel and can't reach it. Anki has no cloud write API.

## Decision

- The export page calls AnkiConnect from the browser. The first call (`requestPermission`) makes Anki ask the student whether to trust Bemki's address.
- The server only prepares the notes (`ankiConnectNotes`) and records what was sent (`markSentToAnki`).
- Notes use Anki's built-in note types by their English names (Basic, Cloze and so on), the same as the CSV import. If one is missing, nothing is sent and the page says which.
- A note Anki already has, by the `ankiNoteId` kept from the last send, is updated and moved to its deck. A new one is added. If Anki refuses it as a duplicate (for example, it came in earlier from a CSV), the existing note is found by its first field in that deck and linked instead.
- The code is in `src/lib/anki/ankiconnect.ts`.

## Consequences

- Works only on a desktop where Anki is open. On a phone the export page offers files instead.
- AnkiConnect can't set a note's GUID when adding, so the link to Anki is `ankiNoteId`, not the GUID. A card first sent by AnkiConnect and later exported as a CSV is matched by Anki's duplicate check on the first field, not by GUID.
- Cards exported as `.apkg` use Bemki's own note types, so they don't match notes sent by AnkiConnect. The export page asks the student to keep to one format.
