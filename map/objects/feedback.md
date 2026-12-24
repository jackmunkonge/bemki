# Feedback

A bug report or feature request from any user, with attachments and admin replies. Status `new` → `planned` / `done` / `wont_do`.

## Files

- `src/db/schema.ts`: tables `feedback`, `feedback_attachment`, `feedback_reply`
- `src/app/actions/feedback.ts`
- `src/components/feedback/FeedbackModal.tsx`
- `src/components/feedback/FeedbackInbox.tsx`
- `src/app/(app)/feedback/page.tsx`

## Used by

- [[feedback-flow]], [[notification]]

## Rules

- Screenshots and recordings go straight to storage through presigned URLs, capped at `MAX_UPLOAD_BYTES.feedback`.
- Screen capture uses `getDisplayMedia`, which iPhone and iPad lack; there the buttons are hidden and users upload a file.
- Only admins see the inbox. The sender is notified on every status change and reply.
