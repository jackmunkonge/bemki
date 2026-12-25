# Password reset

With no email, an admin makes a reset link and sends it by hand. If the admin is locked out, a script makes one from the database.

## Files

- `src/app/actions/admin.ts`: `makeResetLink`
- `src/app/reset/[token]/page.tsx`
- `src/app/actions/auth.ts`: `resetPasswordWithLink`
- `src/lib/services/accounts.ts`
- `scripts/reset-link.ts`

## Used by

- [[invite]], [[user]]

## Rules

- Links are single-use and expire after `RESET_LINK_HOURS`.
