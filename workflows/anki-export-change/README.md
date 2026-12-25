# Changing the Anki export

Use this whenever you change what Bemki sends to Anki: CSV columns, `.apkg` note types, fields, tags, deck names, or AnkiConnect notes.

Read first: [export-anki](../../map/processes/export-anki.md) and [card](../../map/objects/card.md).

## Why this needs care

Anki recognises a card it has seen before by two hidden IDs:

- the card's **GUID** (its fingerprint), and
- its **note type ID** (which card template it uses).

If either one changes, Anki thinks every card is brand new. Nothing errors. The student just imports again and gets a copy of every card, with all their review history left behind on the old ones.

So this checklist builds a small sample deck, compares it with a copy we know is good, and refuses to pass if any of those IDs moved.

## 1. Make the change

Edit `src/lib/anki/` or `src/app/actions/export.ts`.

If the change affects how a card looks, add a card that shows it to [sample-cards.json](sample-cards.json).

**Done when:** `npm test` passes. The sample deck test may fail for now; step 2 deals with it.

## 2. Compare with the known-good deck

```
npm run anki:compare
```

This builds the sample deck into `out/` and compares it with [known-good/](known-good/). It prints every line that's different.

**Done when:** you've read every difference and each one is something you meant to change. If a GUID or note type ID changed, it fails no matter what: undo that.

## 3. Try it in real Anki

Skip this if step 2 found no differences.

1. In desktop Anki, make a throwaway profile (File → Switch Profile → Add).
2. Import the known-good deck.
3. Import your new deck on top.

To get files you can import, export from the app running on local seed data.

**Done when:**

- the card count didn't go up (the second import updated cards instead of adding copies), and
- the changed cards look right on both sides.

## 4. Save the new version as known-good

```
npm run anki:compare -- --accept
```

This copies `out/` over `known-good/`. Commit `known-good/` along with your code, so the PR shows exactly what changed in the files.

**Done when:** `npm run anki:compare` says the deck matches and `npm test` passes. CI runs the same comparison on your PR.
