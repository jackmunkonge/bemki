# Redeem an invite

A teacher opens an invite link, makes an account and joins the course.

## Files

- `src/app/invite/[token]/page.tsx`
- `src/app/actions/auth.ts`: `signUpWithInvite`
- `src/lib/services/accounts.ts`
- `src/components/AuthForms.tsx`

## Used by

- [[invite]], [[user]], then [[onboarding]]

## Rules

- The token is checked on the server before the account is made, and used once.
