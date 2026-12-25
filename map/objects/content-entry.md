# Content entry

One item the teacher writes in a lesson: vocabulary, a correction, a phrase, an idiom, grammar or a cloze. Entries start as `draft`; a `ready` entry makes or updates a suggested [[card]].

## Files

- `src/db/schema.ts`: table `content_entry`, enums `content_type`, `entry_status`
- `src/lib/paste/parser.ts`: bulk paste
- `src/app/actions/lessons.ts`: add, update, set status, delete
- `src/lib/services/cards.ts`: `syncCardForEntry`
- `src/components/lessons/Studio.tsx`

## Used by

- [[teacher-studio]], [[lesson]], [[card]]

## Rules

- An entry has at most one card. Changing a ready entry updates its card; it never makes a second card, and never changes the card's GUID.
- Deleting an entry deletes its card only while the card is `suggested`; an approved or exported card is the student's to keep.
