# The map

One note per data type in [objects/](objects/) and one per flow in [processes/](processes/). Each note lists the files that make it up, what uses it, and the rules it must keep. Read the note before changing what it describes, so you find every place that depends on it.

[impact.md](impact.md) is built from the notes: for each file, the notes to read before changing it.

## Writing a note

- Name it after the thing, in lower case with hyphens: `class-session.md`. Flow notes that would clash with an object get `-flow`.
- Sections, in order: a short description, `## Files` (one backticked repo path per bullet, then an optional note after a colon), optional `## Steps`, `## Used by`, `## Rules`.
- Link to other notes as `[[note-name]]`.
- After changing a note, run `npm run map:impact`. `npm run check:links` fails if a link, or a listed file, doesn't exist.

## Boundaries most likely to break

- Better Auth's tables: [[user]]
- The reading batch result format: [[reading-batch]]
- Card GUIDs and `.apkg` note type IDs: [[card]], [[export-anki]]
- Class UIDs: [[class-session]]
