# Homework

A task the teacher sets with a due date, the student's submission, and attached files.

## Files

- `src/db/schema.ts`: tables `homework`, `submission`, `homework_attachment`
- `src/app/actions/homework.ts`
- `src/components/homework/HomeworkForm.tsx`
- `src/components/homework/DetailActions.tsx`
- `src/components/homework/upload.ts`
- `src/components/HomeworkRow.tsx`
- `src/app/(app)/homework/page.tsx`
- `src/app/(app)/homework/[id]/page.tsx`

## Used by

- [[homework-flow]], [[notifications-flow]] (reminders), the dashboard

## Rules

- Only teachers and admins create, edit or delete homework and its brief files (`canManageHomework`, `actionHomeworkManager`), in courses they belong to. Other students only change its status and hand it in.
- Attachments go straight to storage through presigned URLs, with a size cap per kind (`src/lib/storage/types.ts`).
- `dueDate` is a calendar date, not an instant: reminders compare it with today in the viewer's time zone.
