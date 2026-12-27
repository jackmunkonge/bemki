'use server';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { createResetLink, ensureOpenInvite } from '@/lib/services/accounts';
import { actionAdmin, actionUser } from '@/lib/session';

const baseUrl = () => process.env.BETTER_AUTH_URL || 'http://localhost:3000';

/** Turns your own admin features off or back on. The one admin action that works while they are off. */
export async function setAdminPaused(paused: boolean) {
  const user = await actionUser();
  if (!user.isAdmin && !user.adminPaused) throw new Error('Admins only');
  await db.update(schema.user).set({ adminPaused: z.boolean().parse(paused) }).where(eq(schema.user.id, user.id));
  revalidatePath('/', 'layout');
}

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

/** The name the class menu shows while a course has no teacher account. Empty goes back to the course's own name. */
export async function setTeacherName(courseId: string, name: string) {
  await actionAdmin();
  const teacherName = z.string().trim().max(120).parse(name) || null;
  await db.update(schema.course).set({ teacherName }).where(eq(schema.course.id, courseId));
  revalidatePath('/', 'layout');
}
