# Calendar feed and class times

Classes come from the course schedule. Each user has a private `.ics` feed URL; "Add to calendar" downloads one class. The teacher (or an admin when there is no teacher) can move a class or the schedule.

## Files

- `src/lib/services/calendar.ts`
- `src/lib/calendar/ics.ts`
- `src/lib/calendar/zoned.ts`
- `src/lib/calendar/schedule.ts`
- `src/app/actions/calendar.ts`
- `src/app/cal/[file]/route.ts`
- `src/app/api/calendar/[id]/route.ts`
- `src/app/(app)/calendar/page.tsx`
- `src/components/calendar/CalendarClient.tsx`

## Steps

1. Loading the calendar or dashboard tops up [[class-session]] rows 56 days ahead (`ensureSessions`).
2. The feed at `/cal/<token>.ics` lists the user's classes from 90 days back. Calendar apps poll it, Google only every few hours.
3. Moving a class (one, or this and later ones) bumps `sequence`, keeps `uid`, and notifies the other members.

## Used by

- [[class-session]], [[course]], [[notification]], [[user]] (`calendarToken`)

## Rules

- A class keeps its event UID forever.
- The feed token is a secret. It is revocable from the calendar page, and the feed needs no session, so it must reveal nothing but class times and names.
