# Auth works without email

- **Date:** 2026-12-23
- **Status:** accepted

## Context

Bemki has no custom domain yet, so it can't send email reliably. It has three or so users: the student-admin and one teacher per course. A stranger who finds the site must not be able to make an account.

## Decision

- Email and password through Better Auth, with no email verification and no reset email.
- Public sign-up is closed. `/api/auth/sign-up/email` is refused when it comes over HTTP (`src/lib/auth.ts`). Accounts are created only by server actions in `src/app/actions/auth.ts`:
  - **First run:** while there are no users, `/setup` registers the student-admin, but only with the `SETUP_TOKEN` environment variable, so whoever reaches a fresh deploy first can't claim it.
  - **Invites:** each course has one single-use teacher invite link. The link is what proves who the person is. It closes when used and reopens with a new token if an admin removes the teacher. A removed teacher who uses their old email gets the same account back with the password they choose. A teacher who still has another course must enter their current password, so an invite can't take over an account in use.
- Forgotten passwords: an admin makes a single-use reset link (valid 24 hours) in Settings and sends it by hand. If the only admin is locked out, `npm run reset-link -- email` makes one straight from the database.

## Consequences

- No dependency on an email provider, and nothing to configure for DNS.
- Recovery needs a person in the loop. That's fine at this size.
- When a custom domain arrives, add Resend for verification and reset emails, and Google sign-in.
