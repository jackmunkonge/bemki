# Approve a card

The student checks suggested cards in the card inbox, edits them, picks a note type, tags and deck, merges duplicates, and approves them for export.

## Files

- `src/app/(app)/inbox/page.tsx`
- `src/components/inbox/InboxClient.tsx`
- `src/app/actions/cards.ts`
- `src/lib/anki/dedupe.ts`
- `src/lib/anki/cards.ts`

## Steps

1. The inbox page loads the user's cards and works out duplicate groups (same course and normalised front).
2. The student edits fields, tags or deck (`updateCard`), or acts in bulk (`approveCards`, `setCardsNoteType`, `addTagsToCards`, `setCardsDeck`, `deleteCards`).
3. For a duplicate, `mergeCards` keeps one card and folds in the others' back, notes and tags.

## Used by

- [[card]], [[export-anki]]

## Rules

- Approval is the gate: nothing from a screenshot reaches Anki without it.
- A merge never deletes an exported card, and never changes the surviving card's GUID.
