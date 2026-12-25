# Course

One of the two fixed courses, Bemba (`bem`) and Portuguese (`pt-br`), with its members, deck prefix and class schedule.

## Files

- `src/db/schema.ts`: tables `course`, `course_membership`, type `ClassSchedule`
- `src/lib/courses.ts`
- `src/components/CourseFlag.tsx`
- `src/app/actions/admin.ts`: remove a teacher
- `src/app/actions/calendar.ts`: `setSchedule`, `setCalendarEnabled`
- `src/components/settings/SettingsForms.tsx`

## Used by

- Almost everything: [[lesson]], [[card]], [[homework]], [[invite]], [[class-session]], [[deck-mapping]]

## Rules

- `schedule` is wall-clock time (days, start, end) plus a time zone. Class instants are worked out from it per date, so a daylight-saving change keeps the local time.
- Who can change classes: the course's teacher, or an admin when the course has no teacher (`canEditClasses`).
