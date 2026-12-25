# Read screenshots in a batch

Bemba slides arrive as screenshots, are read by the student's own AI tool outside Bemki, and come back as suggested cards.

## Files

- `src/app/actions/capture.ts`
- `src/lib/batch/format.ts`
- `src/lib/services/batches.ts`
- `src/components/capture/BatchActions.tsx`
- `src/app/(app)/capture/page.tsx`

## Steps

1. Upload screenshots ([[source-artifact]], `waiting`).
2. Download a batch: a zip with up to 20 screenshots, `PROMPT.md` and the schema. The screenshots become `in_batch` ([[reading-batch]]).
3. The student reads it with their AI tool and imports the JSON result.
4. `importBatchResult` checks the version and schema, then makes suggested [[card]] rows and marks the screenshots `read`.

## Used by

- [[approve-card]]

## Rules

- Bemki never calls an AI service.
- The result format is versioned; see [[reading-batch]].
