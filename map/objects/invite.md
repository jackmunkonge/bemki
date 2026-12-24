# Invite

A link that lets one person join a [[course]] as a teacher. Also `password_reset_link`, the admin-made reset link.

## Files

- `src/db/schema.ts`: tables `invite`, `password_reset_link`
- `src/lib/services/accounts.ts`
- `src/app/actions/auth.ts`
- `src/app/actions/admin.ts`
- `src/app/invite/[token]/page.tsx`
- `src/app/reset/[token]/page.tsx`
- `scripts/reset-link.ts`

## Used by

- [[redeem-invite]], [[password-reset]]

## Rules

- Tokens are single-use and checked server-side before an account is made or a password set.
- Reset links expire after `RESET_LINK_HOURS`.
