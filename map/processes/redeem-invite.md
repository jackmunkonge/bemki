# Redeem an invite

A teacher opens an invite link, makes an account or uses the one they have, and joins the course.

## Files

- `src/app/invite/[token]/page.tsx`
- `src/app/actions/auth.ts`: `signUpWithInvite`
- `src/lib/services/accounts.ts`
- `src/components/AuthForms.tsx`

## Used by

- [[invite]], [[user]], then [[onboarding]]

## Rules

- The token is checked on the server before the account is made, and used once.
- An email that already has a teacher account joins with that account and its data. If the teacher is in no course (an admin removed them), the password they type becomes the new one and old sessions end. If they still teach another course, they must type their current password.
- A failed attempt leaves the invite open.
- A student's account can't redeem an invite.
