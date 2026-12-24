# Changing the Anki export

For any change to what Bemki sends to Anki: CSV columns or headers, `.apkg` note types, fields or tags, deck names, or AnkiConnect notes. Read [[export-anki]] and [[card]] first.

The danger is silent: a changed GUID or note type ID doesn't fail anywhere, but the next import adds every card again as a copy, and the student's review history stays with the old notes.

## 1. Change

Make the change in `src/lib/anki/` or `src/app/actions/export.ts`. If it changes what a card looks like, add a card to [sample-cards.json](sample-cards.json) that shows it.

**Check:** `npm test` passes, apart from the sample deck test, which step 2 explains.

## 2. Rebuild the sample deck and compare

```
npm run anki:compare
```

This builds the sample in every format into `out/` (`sample.csv`, and `sample-apkg.json`, a readable dump of the `.apkg`), then compares it with [known-good/](known-good/).

**Check:** it prints each line that changed. Every difference must be one you meant. It fails outright, whatever known-good says, if any GUID changed or a Bemki note type got a new ID.

## 3. Try it in Anki

Only when step 2 showed differences. In desktop Anki, make a test profile (File, then Switch Profile, then Add). Import the known-good deck first, then the new one, and check:

- The card count didn't go up: the second import updated notes instead of adding them.
- The changed cards look right on both sides.

To get importable files from `out/`, use the app's export on local seed data, or ask for a one-off `.apkg` from the sample.

## 4. Accept

```
npm run anki:compare -- --accept
```

This copies `out/` to `known-good/`. Commit `known-good/` with the code change, so the PR shows the effect on real files.

**Check:** `npm run anki:compare` prints that the sample deck matches, and `npm test` passes. CI runs the same comparison.
