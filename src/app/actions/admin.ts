'use server';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db, schema } from '@/db';
import { createResetLink, ensureOpenInvite } from '@/lib/services/accounts';
import { actionAdmin } from '@/lib/session';

const baseUrl = () => process.env.BETTER_AUTH_URL || 'http://localhost:3000';

/** Removing a course's teacher reopens its invite link with a fresh token. Their account stays. */
export async function removeTeacher(courseId: string) {
  const admin = await actionAdmin();
  await db.delete(schema.courseMembership).where(and(eq(schema.courseMembership.courseId, courseId), eq(schema.courseMembership.role, 'teacher')));
  await ensureOpenInvite(courseId, admin.id);
  revalidatePath('/settings');
}

/** A single-use link, valid 24 hours, that the admin sends to the person by hand. */
export async function makeResetLink(userId: string) {
  const admin = await actionAdmin();
  const link = await createResetLink(userId, admin.id);
  return `${baseUrl()}/reset/${link.token}`;
}
