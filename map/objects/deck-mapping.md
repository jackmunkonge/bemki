# Deck mapping

The Anki deck a [[course]]'s cards of one content type go to. Without a mapping a card uses the course's default deck (`<prefix>::<Type>`).

## Files

- `src/db/schema.ts`: table `deck_mapping`
- `src/lib/services/decks.ts`: `deckResolver`
- `src/app/actions/export.ts`: `saveDeckMapping`
- `src/components/export/ExportClient.tsx`: `DeckMappingForm`

## Used by

- [[card]] (new cards get the mapped deck), [[export-anki]]

## Rules

- A mapping applies to cards made after it is saved. Existing cards keep their deck until moved in the inbox.
- An empty deck name removes the mapping.
