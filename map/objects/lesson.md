# Lesson

One class on one date in one [[course]]. Holds [[content-entry]] rows and [[source-artifact]] screenshots. Unique on `(course, date)`.

## Files

- `src/db/schema.ts`: table `lesson`
- `src/lib/services/lessons.ts`: `getOrCreateLesson`, `listLessons`, `summarise`
- `src/app/actions/lessons.ts`
- `src/app/(app)/lessons/page.tsx`
- `src/app/(app)/lessons/[id]/page.tsx`
- `src/components/lessons/NewLesson.tsx`
- `src/components/lessons/LessonRows.tsx`
- `src/components/LessonTimeline.tsx`

## Used by

- [[teacher-studio]], [[reading-batch-flow]], [[card]], the dashboard and the calendar's "N items added"

## Rules

- One lesson per course per date. Opening a date that exists returns the existing lesson.
- A lesson is not a [[class-session]]: a class is the scheduled time, a lesson is what was taught. They are matched by date.
