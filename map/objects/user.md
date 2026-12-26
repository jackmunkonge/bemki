# User

A person with an account: the student (who is also the admin) or a teacher. Accounts, sessions and passwords belong to Better Auth.

## Files

- `src/db/schema.ts`: tables `user`, `session`, `account`, `verification`, enums `role`, `locale`
- `src/lib/auth.ts`: Better Auth config and extra user fields
- `src/lib/auth-client.ts`
- `src/lib/session.ts`: `actionUser`, `actionStudent`, `actionAdmin`, page guards
- `src/app/actions/auth.ts`
- `src/app/actions/profile.ts`
- `src/app/actions/admin.ts`: `setAdminPaused`
- `src/app/api/auth/[...all]/route.ts`

## Used by

- Every page and server action. [[onboarding]], [[redeem-invite]], [[password-reset]], [[first-run-setup]].

## Rules

- This is a boundary. The Better Auth tables' names, columns and types must match what Better Auth expects. Extra fields Better Auth reads (`role`, `isAdmin`, `locale`, `onboardingCompleted`) are declared as `additionalFields` in `src/lib/auth.ts` as well as in the schema. Fields only Bemki uses, like `calendarToken` and `adminPaused`, live in the schema alone.
- Sign-up is by invite only: `/api/auth/sign-up/email` is refused over HTTP.
- No email is ever sent. Recovery is an admin-made reset link.
- An admin can turn their own admin features off in Settings (`adminPaused`). `currentUser` then reports `isAdmin` as false, so every admin check fails, and they get no `feedback_new` notifications. Only `setAdminPaused` still works, to turn them back on. Code that reads `isAdmin` straight from the table must check `adminPaused` too.
- `calendarToken` is a secret; resetting it breaks the old feed URL.
