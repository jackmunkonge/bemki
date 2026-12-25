# Reading batch

A zip of up to 20 waiting screenshots, with `PROMPT.md` and the result schema, that the student reads with their own AI tool and imports back.

## Files

- `src/db/schema.ts`: table `reading_batch`
- `src/lib/batch/format.ts`: `BATCH_FORMAT_VERSION`, prompt, zod schema, parser
- `src/lib/services/batches.ts`: `importBatchResult`
- `src/app/actions/capture.ts`: `createReadingBatch`, `importReadingResults`
- `src/components/capture/BatchActions.tsx`

## Used by

- [[reading-batch-flow]], [[source-artifact]], [[card]]

## Rules

- This is a boundary. The result format is versioned; the importer rejects a version it doesn't know.
- A format change updates the prompt, the schema and the importer together in `src/lib/batch/format.ts`, and bumps `BATCH_FORMAT_VERSION`.
- Bemki never calls an AI service and never names one in the interface.
