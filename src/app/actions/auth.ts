'use server';
import { timingSafeEqual } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, schema } from '@/db';
import { auth } from '@/lib/auth';
import { ensureCourses } from '@/lib/courses';
import { resolveLocale } from '@/lib/i18n/server';
import { ensureOpenInvite, findUsableInvite, findUsableResetLink, userCount } from '@/lib/services/accounts';

type Result = { error?: 'badToken' | 'alreadySetUp' | 'emailTaken' | 'invalid' | 'inviteInvalid' | 'resetInvalid' };

const credentials = z.object({ email: z.email().trim().toLowerCase(), password: z.string().min(8).max(128) });

function sameSecret(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function createAccount(email: string, password: string) {
  try {
    const r = await auth.api.signUpEmail({ body: { email, password, name: email.split('@')[0] }, headers: await headers() });
    return r.user.id;
  } catch (e) {
    const msg = String((e as Error)?.message ?? '');
    if (/exist/i.test(msg)) return 'emailTaken' as const;
    throw e;
  }
}

/** First run: registers the student-admin, in the browser's language. Only works while there are no users and with the right setup token. */
export async function setupFirstAccount(input: { token: string; name: string; email: string; password: string }): Promise<Result> {
  const expected = process.env.SETUP_TOKEN;
  if (!expected) return { error: 'badToken' };
  if ((await userCount()) > 0) return { error: 'alreadySetUp' };
  if (!sameSecret(input.token.trim(), expected)) return { error: 'badToken' };
  const parsed = credentials.extend({ name: z.string().trim().min(1).max(120) }).safeParse(input);
  if (!parsed.success) return { error: 'invalid' };

  const courses = await ensureCourses(db);
  const userId = await createAccount(parsed.data.email, parsed.data.password);
  if (userId === 'emailTaken') return { error: 'emailTaken' };
  await db.update(schema.user).set({ name: parsed.data.name, locale: await resolveLocale(), onboardingCompleted: true, isAdmin: true, role: 'student' }).where(eq(schema.user.id, userId));
  for (const c of courses) {
    await db.insert(schema.courseMembership).values({ courseId: c.id, userId, role: 'student' }).onConflictDoNothing();
    await ensureOpenInvite(c.id, userId);
  }
  revalidatePath('/', 'layout');
  redirect('/');
}

/** Teacher sign-up through a course's single-use invite link. The link itself proves who they are. */
export async function signUpWithInvite(input: { token: string; email: string; password: string }): Promise<Result> {
  const found = await findUsableInvite(input.token);
  if (!found) return { error: 'inviteInvalid' };
  const parsed = credentials.safeParse(input);
  if (!parsed.success) return { error: 'invalid' };

  // Claim the invite first, so two people can't use one link at the same time.
  const claimed = await db
    .update(schema.invite)
    .set({ usedAt: new Date() })
    .where(and(eq(schema.invite.id, found.invite.id), isNull(schema.invite.usedAt)))
    .returning({ usedAt: schema.invite.usedAt });
  if (!claimed.length) return { error: 'inviteInvalid' };

  const userId = await createAccount(parsed.data.email, parsed.data.password);
  if (userId === 'emailTaken') {
    await db.update(schema.invite).set({ usedAt: null }).where(eq(schema.invite.id, found.invite.id));
    return { error: 'emailTaken' };
  }
  await db.update(schema.user).set({ role: 'teacher' }).where(eq(schema.user.id, userId));
  await db.update(schema.invite).set({ usedBy: userId }).where(eq(schema.invite.id, found.invite.id));
  await db.insert(schema.courseMembership).values({ courseId: found.course.id, userId, role: 'teacher' }).onConflictDoNothing();
  redirect('/onboarding');
}

/** Admin-made, single-use reset link. Signs the person out everywhere. */
export async function resetPasswordWithLink(input: { token: string; password: string }): Promise<Result> {
  const found = await findUsableResetLink(input.token);
  if (!found) return { error: 'resetInvalid' };
  if (input.password.length < 8 || input.password.length > 128) return { error: 'invalid' };
  const ctx = await auth.$context;
  const hash = await ctx.password.hash(input.password);
  await ctx.internalAdapter.updatePassword(found.link.userId, hash);
  await db.delete(schema.session).where(eq(schema.session.userId, found.link.userId));
  await db.update(schema.passwordResetLink).set({ usedAt: new Date() }).where(eq(schema.passwordResetLink.id, found.link.id));
  redirect('/sign-in?reset=1');
}
