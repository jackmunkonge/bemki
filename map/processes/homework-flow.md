# Homework

The teacher sets homework; the student works on it, hands it in with files, and gets reminders.

## Files

- `src/app/actions/homework.ts`
- `src/components/homework/HomeworkForm.tsx`
- `src/components/homework/DetailActions.tsx`
- `src/components/homework/upload.ts`
- `src/lib/services/notifications.ts`: `homeworkReminders`

## Used by

- [[homework]], [[notification]]

## Rules

- Only teachers and admins create, edit or delete homework and its brief files (`canManageHomework`, `actionHomeworkManager`), in courses they belong to. Other students only change its status and hand it in.
- Reminders are worked out on page load for homework due today or tomorrow and stored once per due date.
