# Notification

One line in a user's notifications inbox. Stored with a `kind` and `vars`; the text is written at read time in the reader's language and time zone.

## Files

- `src/db/schema.ts`: table `notification`, enum `notification_kind`
- `src/lib/services/notifications.ts`: `notify`, `notifyOnce`, `homeworkReminders`, `notificationItems`
- `src/app/actions/notifications.ts`
- `src/components/NotificationList.tsx`
- `src/app/(app)/notifications/page.tsx`

## Used by

- [[notifications-flow]], [[homework-flow]], [[calendar-feed]] (class moved), [[feedback-flow]]

## Rules

- Never store rendered text. Store `kind` and `vars`; any var ending in `At` is an ISO instant and is shown in the reader's time zone.
- A new kind needs strings in `notifications.kinds` in both `en.ts` and `pt.ts`.
- `notifyOnce` uses `groupKey` so a reminder worked out on every page load is stored once.
