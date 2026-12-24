# Teacher Studio

The teacher opens a lesson by date and writes entries one by one or by bulk paste. Ready entries become suggested cards.

## Files

- `src/components/lessons/Studio.tsx`
- `src/components/lessons/NewLessonForm.tsx`
- `src/app/actions/lessons.ts`
- `src/lib/paste/parser.ts`
- `src/lib/services/cards.ts`
- `src/lib/services/lessons.ts`

## Used by

- [[lesson]], [[content-entry]], [[card]]

## Rules

- Bulk paste must never drop lines silently: a line it can't read is shown, not skipped.
- Content entry must stay fast. That matters more than anything else for the teacher.
