# Class session

One scheduled class of a [[course]], with a stable calendar UID. Generated from the course schedule up to 56 days ahead.

## Files

- `src/db/schema.ts`: table `class_session`
- `src/lib/calendar/schedule.ts`: `slotDates`, `SCHEDULE_HORIZON_DAYS`
- `src/lib/calendar/zoned.ts`: wall-clock time ↔ UTC
- `src/lib/calendar/ics.ts`: iCalendar output
- `src/lib/calendar/format.ts`
- `src/lib/services/calendar.ts`
- `src/app/actions/calendar.ts`
- `src/app/(app)/calendar/page.tsx`
- `src/components/calendar/CalendarClient.tsx`
- `src/components/calendar/NextClassCard.tsx`

## Used by

- [[calendar-feed]], [[notifications-flow]], the dashboard's next class

## Rules

- A class keeps its `uid` forever. Moving it changes the times and bumps `sequence`; it never makes a new row.
- `slotDate` is the schedule slot the class came from and never changes, even when the class moves. The unique `(course, slotDate)` key keeps generation idempotent, so a moved class is not generated again.
- Times are stored as UTC instants and shown in the viewer's time zone.
