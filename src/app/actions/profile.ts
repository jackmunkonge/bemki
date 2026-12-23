'use server';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, schema } from '@/db';
import { auth } from '@/lib/auth';
import { actionUser, currentUser } from '@/lib/session';

const localeSchema = z.enum(['en', 'pt-BR']);
const nameSchema = z.string().trim().min(1).max(120);

/** Steps 2 and 3 of onboarding: language, then full name. */
export async function completeOnboarding(input: { locale: string; name: string }) {
  const user = await currentUser();
  if (!user) redirect('/sign-in');
  const locale = localeSchema.parse(input.locale);
  const name = nameSchema.parse(input.name);
  await db.update(schema.user).set({ locale, name, onboardingCompleted: true }).where(eq(schema.user.id, user.id));
  revalidatePath('/', 'layout');
  redirect('/');
}

export async function updateProfile(input: { locale: string; name: string }) {
  const user = await actionUser();
  await db
    .update(schema.user)
    .set({ locale: localeSchema.parse(input.locale), name: nameSchema.parse(input.name) })
    .where(eq(schema.user.id, user.id));
  revalidatePath('/', 'layout');
}

export async function changePassword(input: { current: string; next: string }) {
  await actionUser();
  if (input.next.length < 8) return { error: 'short' as const };
  try {
    await auth.api.changePassword({
      body: { currentPassword: input.current, newPassword: input.next, revokeOtherSessions: true },
      headers: await headers(),
    });
    return {};
  } catch {
    return { error: 'wrong' as const };
  }
}
