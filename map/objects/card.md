# Card

One Anki note waiting in Bemki. A card is made from a [[content-entry]] (teacher text) or from a [[source-artifact]] read in a [[reading-batch]]. It moves `suggested` → `approved` → `exported`. Bemki never reviews cards; Anki does.

## Files

- `src/db/schema.ts`: table `card`, enums `note_type`, `card_status`
- `src/lib/anki/cards.ts`: fields per note type, default deck
- `src/lib/services/cards.ts`: entry → suggested card (`syncCardForEntry`)
- `src/lib/services/decks.ts`: deck for a card ([[deck-mapping]] or the default)
- `src/lib/anki/dedupe.ts`: duplicate groups and merging
- `src/lib/anki/csv.ts`: CSV columns, headers and tags
- `src/lib/anki/apkg.ts`: `.apkg` builder and Bemki note types
- `src/lib/anki/ankiconnect.ts`: sending notes to desktop Anki
- `src/app/actions/cards.ts`: edit, approve, note type, tags, deck, merge, delete
- `src/app/actions/export.ts`: every export path
- `src/app/(app)/inbox/page.tsx`
- `src/components/inbox/InboxClient.tsx`: filters (status, course, tag, note type, duplicates), bulk actions, editor

## Used by

- [[approve-card]], [[export-anki]], [[reading-batch-flow]], [[teacher-studio]]
- [[export-job]] records which cards went out
- The dashboard counts cards waiting and the export backlog (`src/lib/services/dashboard.ts`)

## Rules

- `card.guid` is set once (`newGuid()`) and never changes. Every export path (CSV, `.apkg`, AnkiConnect) sends it, so re-exports update notes instead of adding copies.
- Only `approved` (and, when asked, `exported`) cards are exported. A card from a screenshot always needs approval.
- Editing an exported card sets it back to `approved`, so the next export carries the change.
- Merging never deletes an exported card: the exported one survives, else the oldest.
- `ankiNoteId` is only known after AnkiConnect; it is a hint, the GUID is the identity.
- Tags: Anki tags are `bemki`, the course, the content type, then the card's own tags, with spaces turned into `_`.
