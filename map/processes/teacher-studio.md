# Teacher Studio

The teacher opens a lesson by date and writes entries one by one or by bulk paste. Ready entries become suggested cards.

## Files

- `src/components/lessons/Studio.tsx`
- `src/components/lessons/EntryForm.tsx`
- `src/components/lessons/PasteSheet.tsx`
- `src/components/lessons/fields.ts`
- `src/components/lessons/NewLesson.tsx`
- `src/components/dashboard/DraftTray.tsx`
- `src/app/actions/lessons.ts`
- `src/lib/paste/parser.ts`
- `src/lib/services/cards.ts`
- `src/lib/services/lessons.ts`

## Used by

- [[lesson]], [[content-entry]], [[card]]

## Rules

- Bulk paste must never drop lines silently: a line it can't read is shown, not skipped.
- Undo after "Mark ready" takes back the suggested cards (`undoReady`), except cards the student has already approved.
- Content entry must stay fast. That matters more than anything else for the teacher.
