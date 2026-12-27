# Impact: change X → check Y

Built by `npm run map:impact` from the notes in `objects/` and `processes/`. Do not edit by hand: change a note, then rebuild. CI fails if this file is out of date.

## Before changing a file, read

| File | Notes |
|---|---|
| `scripts/reset-link.ts` | [[invite]], [[password-reset]] |
| `src/app/(app)/calendar/page.tsx` | [[calendar-feed]], [[class-session]] |
| `src/app/(app)/capture/page.tsx` | [[reading-batch-flow]], [[source-artifact]] |
| `src/app/(app)/export/page.tsx` | [[export-anki]], [[export-job]] |
| `src/app/(app)/feedback/page.tsx` | [[feedback]], [[feedback-flow]] |
| `src/app/(app)/homework/[id]/page.tsx` | [[homework]] |
| `src/app/(app)/homework/page.tsx` | [[homework]] |
| `src/app/(app)/inbox/page.tsx` | [[approve-card]], [[card]] |
| `src/app/(app)/layout.tsx` | [[notifications-flow]] |
| `src/app/(app)/lessons/[id]/page.tsx` | [[lesson]] |
| `src/app/(app)/lessons/page.tsx` | [[lesson]] |
| `src/app/(app)/notifications/page.tsx` | [[notification]], [[notifications-flow]] |
| `src/app/actions/admin.ts` | [[course]], [[invite]], [[password-reset]], [[user]] |
| `src/app/actions/auth.ts` | [[first-run-setup]], [[invite]], [[password-reset]], [[redeem-invite]], [[user]] |
| `src/app/actions/calendar.ts` | [[calendar-feed]], [[class-session]], [[course]] |
| `src/app/actions/capture.ts` | [[reading-batch]], [[reading-batch-flow]], [[source-artifact]] |
| `src/app/actions/cards.ts` | [[approve-card]], [[card]] |
| `src/app/actions/classes.ts` | [[course]] |
| `src/app/actions/export.ts` | [[card]], [[deck-mapping]], [[export-anki]], [[export-job]] |
| `src/app/actions/feedback.ts` | [[feedback]], [[feedback-flow]] |
| `src/app/actions/homework.ts` | [[homework]], [[homework-flow]] |
| `src/app/actions/lessons.ts` | [[content-entry]], [[lesson]], [[teacher-studio]] |
| `src/app/actions/notifications.ts` | [[notification]], [[notifications-flow]] |
| `src/app/actions/profile.ts` | [[onboarding]], [[user]] |
| `src/app/api/auth/[...all]/route.ts` | [[user]] |
| `src/app/api/calendar/[id]/route.ts` | [[calendar-feed]] |
| `src/app/cal/[file]/route.ts` | [[calendar-feed]] |
| `src/app/invite/[token]/page.tsx` | [[invite]], [[redeem-invite]] |
| `src/app/onboarding/OnboardingFlow.tsx` | [[onboarding]] |
| `src/app/onboarding/page.tsx` | [[onboarding]] |
| `src/app/reset/[token]/page.tsx` | [[invite]], [[password-reset]] |
| `src/app/setup/page.tsx` | [[first-run-setup]] |
| `src/components/AuthForms.tsx` | [[redeem-invite]] |
| `src/components/ClassSwitcher.tsx` | [[course]] |
| `src/components/LessonTimeline.tsx` | [[lesson]] |
| `src/components/NotificationList.tsx` | [[notification]], [[notifications-flow]] |
| `src/components/calendar/CalendarClient.tsx` | [[calendar-feed]], [[class-session]] |
| `src/components/calendar/NextClassCard.tsx` | [[class-session]] |
| `src/components/capture/BatchActions.tsx` | [[reading-batch]], [[reading-batch-flow]] |
| `src/components/capture/ReadingQueue.tsx` | [[source-artifact]] |
| `src/components/capture/Uploader.tsx` | [[source-artifact]] |
| `src/components/dashboard/DraftTray.tsx` | [[teacher-studio]] |
| `src/components/export/ExportClient.tsx` | [[deck-mapping]], [[export-anki]] |
| `src/components/feedback/FeedbackInbox.tsx` | [[feedback]], [[feedback-flow]] |
| `src/components/feedback/FeedbackModal.tsx` | [[feedback]], [[feedback-flow]] |
| `src/components/homework/DetailActions.tsx` | [[homework]], [[homework-flow]] |
| `src/components/homework/HomeworkForm.tsx` | [[homework]], [[homework-flow]] |
| `src/components/homework/upload.ts` | [[homework]], [[homework-flow]] |
| `src/components/inbox/InboxClient.tsx` | [[approve-card]], [[card]] |
| `src/components/lessons/EntryForm.tsx` | [[teacher-studio]] |
| `src/components/lessons/LessonRows.tsx` | [[lesson]] |
| `src/components/lessons/NewLesson.tsx` | [[lesson]], [[teacher-studio]] |
| `src/components/lessons/PasteSheet.tsx` | [[teacher-studio]] |
| `src/components/lessons/Studio.tsx` | [[content-entry]], [[teacher-studio]] |
| `src/components/lessons/fields.ts` | [[teacher-studio]] |
| `src/components/settings/SettingsForms.tsx` | [[course]] |
| `src/db/schema.ts` | [[card]], [[class-session]], [[content-entry]], [[course]], [[deck-mapping]], [[export-job]], [[feedback]], [[homework]], [[invite]], [[lesson]], [[notification]], [[reading-batch]], [[source-artifact]], [[user]] |
| `src/lib/anki/ankiconnect.ts` | [[card]], [[export-anki]] |
| `src/lib/anki/apkg.ts` | [[card]], [[export-anki]] |
| `src/lib/anki/cards.ts` | [[approve-card]], [[card]] |
| `src/lib/anki/csv.ts` | [[card]], [[export-anki]] |
| `src/lib/anki/dedupe.ts` | [[approve-card]], [[card]] |
| `src/lib/auth-client.ts` | [[user]] |
| `src/lib/auth.ts` | [[user]] |
| `src/lib/batch/format.ts` | [[reading-batch]], [[reading-batch-flow]] |
| `src/lib/calendar/format.ts` | [[class-session]] |
| `src/lib/calendar/ics.ts` | [[calendar-feed]], [[class-session]] |
| `src/lib/calendar/schedule.ts` | [[calendar-feed]], [[class-session]] |
| `src/lib/calendar/zoned.ts` | [[calendar-feed]], [[class-session]] |
| `src/lib/courses.ts` | [[course]] |
| `src/lib/paste/parser.ts` | [[content-entry]], [[teacher-studio]] |
| `src/lib/services/accounts.ts` | [[first-run-setup]], [[invite]], [[password-reset]], [[redeem-invite]] |
| `src/lib/services/batches.ts` | [[reading-batch]], [[reading-batch-flow]] |
| `src/lib/services/calendar.ts` | [[calendar-feed]], [[class-session]] |
| `src/lib/services/cards.ts` | [[card]], [[content-entry]], [[teacher-studio]] |
| `src/lib/services/decks.ts` | [[card]], [[deck-mapping]], [[export-anki]] |
| `src/lib/services/lessons.ts` | [[lesson]], [[teacher-studio]] |
| `src/lib/services/notifications.ts` | [[homework-flow]], [[notification]], [[notifications-flow]] |
| `src/lib/session.ts` | [[user]] |
| `src/lib/storage/index.ts` | [[feedback-flow]], [[source-artifact]] |

## After changing what a note describes, also check

| Note | Linked from |
|---|---|
| [[approve-card]] | [[card]], [[reading-batch-flow]] |
| [[calendar-feed]] | [[class-session]], [[notification]], [[notifications-flow]] |
| [[card]] | [[approve-card]], [[content-entry]], [[course]], [[deck-mapping]], [[export-anki]], [[lesson]], [[reading-batch]], [[reading-batch-flow]], [[source-artifact]], [[teacher-studio]] |
| [[class-session]] | [[calendar-feed]], [[course]], [[lesson]] |
| [[content-entry]] | [[card]], [[lesson]], [[teacher-studio]] |
| [[course]] | [[calendar-feed]], [[class-session]], [[deck-mapping]], [[invite]], [[lesson]] |
| [[deck-mapping]] | [[card]], [[course]], [[export-anki]] |
| [[export-anki]] | [[approve-card]], [[card]], [[deck-mapping]], [[export-job]] |
| [[export-job]] | [[card]], [[export-anki]] |
| [[feedback]] | [[feedback-flow]] |
| [[feedback-flow]] | [[feedback]], [[notification]], [[notifications-flow]] |
| [[first-run-setup]] | [[onboarding]], [[user]] |
| [[homework]] | [[course]], [[homework-flow]] |
| [[homework-flow]] | [[homework]], [[notification]], [[notifications-flow]] |
| [[invite]] | [[course]], [[password-reset]], [[redeem-invite]] |
| [[lesson]] | [[content-entry]], [[course]], [[teacher-studio]] |
| [[notification]] | [[calendar-feed]], [[feedback]], [[feedback-flow]], [[homework-flow]], [[notifications-flow]] |
| [[notifications-flow]] | [[class-session]], [[homework]], [[notification]] |
| [[onboarding]] | [[first-run-setup]], [[redeem-invite]], [[user]] |
| [[password-reset]] | [[invite]], [[user]] |
| [[reading-batch]] | [[card]], [[reading-batch-flow]], [[source-artifact]] |
| [[reading-batch-flow]] | [[card]], [[lesson]], [[reading-batch]], [[source-artifact]] |
| [[redeem-invite]] | [[invite]], [[onboarding]], [[user]] |
| [[source-artifact]] | [[card]], [[lesson]], [[reading-batch]], [[reading-batch-flow]] |
| [[teacher-studio]] | [[card]], [[content-entry]], [[lesson]], [[notifications-flow]] |
| [[user]] | [[calendar-feed]], [[feedback-flow]], [[first-run-setup]], [[onboarding]], [[password-reset]], [[redeem-invite]] |
