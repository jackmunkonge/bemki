# Classes come from a weekly schedule in the course's time zone

- **Date:** 2026-12-24
- **Status:** accepted

## Context

The Portuguese class is weekly at a fixed local time, booked on Preply. The student and teacher may be in different time zones, and daylight saving changes on different dates in each. Calendar apps subscribe to a feed and identify an event by its UID, so a class must keep one UID however often it moves. Vercel's free plan has no comfortable background jobs.

## Decision

- A course has a `schedule`: weekdays, start and end as wall-clock times, and a time zone (`ClassSchedule` in `src/db/schema.ts`).
- Each class is a `class_session` row with a UID, UTC start and end, a `sequence` and a `slotDate`: the schedule date it came from.
- Rows are made on page load (`ensureSessions`) up to 56 days ahead. The unique `(course, slotDate)` key makes this idempotent, and a moved class keeps its `slotDate`, so it isn't made again.
- Moving a class changes its times and bumps `sequence`; it never makes a new row. "This and later classes" also changes the schedule.
- Each user has a private feed at `/cal/<token>.ics`, from 90 days back. "Add to calendar" downloads one class with the same UID.
- Times are shown in the viewer's time zone. The teacher, or an admin when a course has no teacher, can change times.

## Consequences

- A daylight-saving change keeps the local class time, because each instant is worked out from wall-clock time per date.
- No cron job, and nothing in the feed depends on one: whoever opens Bemki tops up the classes.
- Google Calendar may take hours to show a change to a subscribed feed. A move also notifies the other members, and "Add to calendar" gives an instant copy.
- Two-way Google Calendar sync would need OAuth and a custom domain; see the Later list in PLAN.md.
