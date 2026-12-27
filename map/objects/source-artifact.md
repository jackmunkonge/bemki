# Source artifact

A screenshot of a Preply slide, uploaded for the Bemba course and read later in a [[reading-batch]]. Status `waiting` → `in_batch` → `read`.

## Files

- `src/db/schema.ts`: table `source_artifact`, enum `reading_status`
- `src/app/actions/capture.ts`: presigned upload, confirm, delete, view URL
- `src/components/capture/Uploader.tsx`
- `src/components/capture/ReadingQueue.tsx`
- `src/app/(app)/capture/page.tsx`
- `src/lib/storage/index.ts`

## Used by

- [[reading-batch-flow]], [[card]] (the inbox shows a card next to its screenshot)

## Rules

- Files never pass through the server: upload and view use presigned URLs.
- Bemki never reads the screenshot itself. It only goes out in a batch download.
