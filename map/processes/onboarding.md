# Onboarding

Three steps after an account is made: email and password, app language, name.

## Files

- `src/app/onboarding/page.tsx`
- `src/app/onboarding/OnboardingFlow.tsx`
- `src/app/actions/profile.ts`: `completeOnboarding`

## Used by

- [[user]], after [[first-run-setup]] or [[redeem-invite]]

## Rules

- Pages in `(app)` send a user who hasn't finished onboarding back here.
