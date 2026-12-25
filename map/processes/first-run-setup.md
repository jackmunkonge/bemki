# First-run setup

The student-admin makes the first account on a fresh deploy with the `SETUP_TOKEN`.

## Files

- `src/app/setup/page.tsx`
- `src/app/actions/auth.ts`: `setupFirstAccount`
- `src/lib/services/accounts.ts`: `userCount`

## Used by

- [[user]], then [[onboarding]]

## Rules

- Setup only works while there are no users, and only with the right token.
