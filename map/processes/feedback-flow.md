# Feedback

Any user sends a bug report or feature request from the navbar. Admins read them in the feedback inbox, set a status and reply.

## Files

- `src/components/feedback/FeedbackModal.tsx`
- `src/app/actions/feedback.ts`
- `src/components/feedback/FeedbackInbox.tsx`
- `src/app/(app)/feedback/page.tsx`
- `src/lib/storage/index.ts`

## Steps

1. The modal saves the report (`createFeedback`), then uploads files through presigned URLs and confirms them.
2. Other admins get a `feedback_new` notification, unless they turned their admin features off (see [[user]]).
3. Status changes and replies notify the sender.

## Used by

- [[feedback]], [[notification]]

## Rules

- Feedback stays in the admin inbox. An item becomes a workflow folder only when it becomes real work.
