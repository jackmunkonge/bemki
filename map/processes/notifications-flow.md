# Notifications

Events write [[notification]] rows; the bell and the notifications page show them in the reader's language and time zone.

## Files

- `src/lib/services/notifications.ts`
- `src/app/(app)/layout.tsx`: runs reminders on each page load
- `src/app/actions/notifications.ts`
- `src/components/NotificationList.tsx`
- `src/app/(app)/notifications/page.tsx`

## Used by

- [[homework-flow]], [[calendar-feed]], [[feedback-flow]], [[teacher-studio]]

## Rules

- There is no email and no push: the inbox is the only channel, so anything a user must know goes here.
