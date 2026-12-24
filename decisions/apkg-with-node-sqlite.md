# The Anki package is built with node:sqlite and Bemki's own note types

- **Date:** 2026-12-24
- **Status:** accepted

## Context

An `.apkg` is a zip holding a SQLite database (`collection.anki2`). Building one needs SQLite on the server. Native modules such as `better-sqlite3` complicate Vercel builds, and WASM SQLite adds a large bundle. The CSV import maps onto the student's own note types by name, but an `.apkg` has to carry its note types.

## Decision

- Build the database in memory with Node's built-in `node:sqlite` (`DatabaseSync(':memory:')`, then `serialize()`), zip it with `jszip`, and send it to the browser. This needs Node 24.21 or later (`engines` in `package.json`).
- The package carries four note types named "Bemki Basic", "Bemki Basic (and reversed card)", "Bemki Basic (type in the answer)" and "Bemki Cloze", with fixed IDs (`APKG_MODELS` in `src/lib/anki/apkg.ts`).
- Each note's `guid` is the card's GUID, so importing again updates notes. Deck IDs come from a hash of the deck name.
- The package has no media and no scheduling data.

## Consequences

- No native dependency and no extra bundle.
- The fixed note type IDs are a contract like the GUID: changing one makes Anki import every card as new. The [anki-export-change](../workflows/anki-export-change/README.md) workflow fails if one changes.
- Cards exported as CSV use the student's own note types, and cards exported as `.apkg` use Bemki's. The same GUID then arrives on two different note types, which Anki may handle as a copy or a note type change, depending on the import options. The export page asks the student to keep to one format.
