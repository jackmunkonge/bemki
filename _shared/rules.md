# Rules every task reads

These hold for every change to Bemki. If a change would break one, stop and raise it instead.

- **Anki does the reviewing.** Never add spaced repetition. Bemki organises cards; Anki reviews them.
- **Every card suggested from a screenshot needs the student's approval before export.** Only `approved` cards are exported (`src/app/actions/export.ts`).
- **Bemki never calls an AI service.** Screenshot reading goes through the batch download and import (`src/lib/batch/`, `src/app/actions/capture.ts`). The interface never names an AI model or product: say "your AI tool".
- **The batch result format is versioned.** The importer rejects a version it doesn't know. A change to the format updates `PROMPT.md` (`batchPrompt`), the schema (generated from the zod schema) and the importer together, in `src/lib/batch/format.ts`, and bumps `BATCH_FORMAT_VERSION`.
- **A class keeps its event UID forever,** so a change moves the event instead of creating a new one. `class_session.uid` is set once; moves bump `sequence` (see `map/objects/class-session.md`).
- **Every user-facing string exists in English and Portuguese.** Add it to `src/lib/i18n/en.ts` and `pt.ts`; `npm run check:locales` must pass.
- **A card's stable ID never changes,** so re-exports don't create duplicates. `card.guid` is set once at creation (`newGuid()`) and is never updated. The `.apkg` note type IDs (`APKG_MODELS`) never change either. Any export change follows `workflows/anki-export-change/`.
- **Colours come from the design tokens** (`src/theme/tokens.ts`, `_shared/design.md`). The logo orange `#EE9475` is the only accent in student view; accent text uses `accent-strong`. Teacher view swaps only the accent trio. In student view each class tints `paper`, `surface`, `sunken` and `line` (`tints` in `src/theme/tokens.ts`).
- **Files never pass through the server.** Uploads and downloads use short-lived presigned URLs; storage credentials never reach the browser. Storage sits behind `src/lib/storage/` so it can be replaced. Every upload kind has a size cap (`MAX_UPLOAD_BYTES`); feedback recordings are the biggest risk to the free storage and transfer limits.
- **Sign-up is by invite only.** `/api/auth/sign-up/email` is refused over HTTP; accounts are created only by server actions that check an invite or the setup token.
- **The map stays true.** A change to a data type or flow updates its note in `map/` and reruns `npm run map:impact`. CI checks links, listed files and `impact.md`.
