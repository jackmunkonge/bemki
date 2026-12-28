'use server';
import { timingSafeEqual } from 'node:crypto';
import { APIError } from 'better-auth/api';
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

type Result = { error?: 'badToken' | 'alreadySetUp' | 'emailTaken' | 'wrongPassword' | 'invalid' | 'inviteInvalid' | 'resetInvalid' };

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

/** Sets a new password and signs the person out everywhere. */
async function replacePassword(userId: string, password: string) {
  const ctx = await auth.$context;
  await ctx.internalAdapter.updatePassword(userId, await ctx.password.hash(password));
  await db.delete(schema.session).where(eq(schema.session.userId, userId));
}

/**
 * Signs in a teacher who already has an account. One who is in no course (an admin removed them)
 * gets it back with the password they just chose. One who still teaches a course must know their
 * password, so an invite can't take over an account in use. Students can't become teachers.
 */
async function signInTeacher(email: string, password: string) {
  const [user] = await db.select().from(schema.user).where(eq(schema.user.email, email));
  if (user?.role !== 'teacher' || user.isAdmin) return { error: 'emailTaken' as const };
  const [membership] = await db.select({ id: schema.courseMembership.id }).from(schema.courseMembership).where(eq(schema.courseMembership.userId, user.id)).limit(1);
  if (!membership) await replacePassword(user.id, password);
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
    return { user };
  } catch (e) {
    if (e instanceof APIError && e.status === 'UNAUTHORIZED') return { error: 'wrongPassword' as const };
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

/**
 * Joins a course as its teacher through a single-use invite link, which proves who they are.
 * Makes a new account, or reattaches the teacher account that email already has.
 */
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

  let userId: string = await createAccount(parsed.data.email, parsed.data.password);
  let onboarded = false;
  if (userId === 'emailTaken') {
    const existing = await signInTeacher(parsed.data.email, parsed.data.password);
    if (existing.error) {
      await db.update(schema.invite).set({ usedAt: null }).where(eq(schema.invite.id, found.invite.id));
      return { error: existing.error };
    }
    userId = existing.user.id;
    onboarded = existing.user.onboardingCompleted;
  } else {
    await db.update(schema.user).set({ role: 'teacher' }).where(eq(schema.user.id, userId));
  }
  await db.update(schema.invite).set({ usedBy: userId }).where(eq(schema.invite.id, found.invite.id));
  await db.insert(schema.courseMembership).values({ courseId: found.course.id, userId, role: 'teacher' }).onConflictDoNothing();
  redirect(onboarded ? '/' : '/onboarding');
}

/** Admin-made, single-use reset link. Signs the person out everywhere. */
export async function resetPasswordWithLink(input: { token: string; password: string }): Promise<Result> {
  const found = await findUsableResetLink(input.token);
  if (!found) return { error: 'resetInvalid' };
  if (input.password.length < 8 || input.password.length > 128) return { error: 'invalid' };
  await replacePassword(found.link.userId, input.password);
  await db.update(schema.passwordResetLink).set({ usedAt: new Date() }).where(eq(schema.passwordResetLink.id, found.link.id));
  redirect('/sign-in?reset=1');
}
