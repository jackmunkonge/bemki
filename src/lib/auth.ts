import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { db, schema } from '@/db';

/**
 * Better Auth with email and password only. Bemki sends no email, so there is
 * no verification and no reset email (see decisions/auth-without-email.md).
 *
 * Public sign-up is closed: /sign-up/email over HTTP is refused. Accounts are
 * created only by server actions that first check an invite or the setup
 * token, calling auth.api.signUpEmail directly (no HTTP request involved).
 */
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 days
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      role: { type: 'string', input: false, defaultValue: 'student' },
      isAdmin: { type: 'boolean', input: false, defaultValue: false },
      locale: { type: 'string', input: false, required: false },
      onboardingCompleted: { type: 'boolean', input: false, defaultValue: false },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/sign-up/email' && ctx.request) {
        throw new APIError('FORBIDDEN', { message: 'Sign-up is by invite only' });
      }
    }),
  },
  plugins: [nextCookies()],
});
