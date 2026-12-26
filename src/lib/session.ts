import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { auth } from './auth';
import type { CourseCode, User } from '@/db/schema';

/**
 * The signed-in user's row, or null. Cached per request. An admin who turned
 * their admin features off comes back with `isAdmin` false and `adminPaused`
 * true, so every admin check treats them as a regular user.
 */
export const currentUser = cache(async (): Promise<User | null> => {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return null;
  const [row] = await db.select().from(schema.user).where(eq(schema.user.id, s.user.id));
  if (!row) return null;
  const adminPaused = row.isAdmin && row.adminPaused;
  return { ...row, isAdmin: row.isAdmin && !adminPaused, adminPaused };
});

/** For pages inside the app shell: signed in and onboarded. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect('/sign-in');
  if (!user.onboardingCompleted) redirect('/onboarding');
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!user.isAdmin) redirect('/');
  return user;
}

export async function requireStudent(): Promise<User> {
  const user = await requireUser();
  if (user.role !== 'student') redirect('/');
  return user;
}

/** For server actions: throws instead of redirecting. */
export async function actionUser(): Promise<User> {
  const user = await currentUser();
  if (!user || !user.onboardingCompleted) throw new Error('Not signed in');
  return user;
}

export async function actionStudent(): Promise<User> {
  const user = await actionUser();
  if (user.role !== 'student') throw new Error('Students only');
  return user;
}

export async function actionTeacher(): Promise<User> {
  const user = await actionUser();
  if (user.role !== 'teacher') throw new Error('Teachers only');
  return user;
}

/** Teachers and admins set, edit and delete homework; other students only work on it. */
export function canManageHomework(user: Pick<User, 'role' | 'isAdmin'>) {
  return user.role === 'teacher' || user.isAdmin;
}

export async function actionHomeworkManager(): Promise<User> {
  const user = await actionUser();
  if (!canManageHomework(user)) throw new Error('Teachers and admins only');
  return user;
}

export async function actionAdmin(): Promise<User> {
  const user = await actionUser();
  if (!user.isAdmin) throw new Error('Admins only');
  return user;
}

/** Courses the user belongs to (the student belongs to both; a teacher to the ones they were invited to). */
export const userCourses = cache(async (userId: string) => {
  return db
    .select({ id: schema.course.id, code: schema.course.code, deckPrefix: schema.course.deckPrefix, role: schema.courseMembership.role })
    .from(schema.courseMembership)
    .innerJoin(schema.course, eq(schema.course.id, schema.courseMembership.courseId))
    .where(eq(schema.courseMembership.userId, userId))
    .orderBy(schema.course.code);
});

export async function assertCourseAccess(userId: string, courseId: string) {
  const [m] = await db
    .select({ id: schema.courseMembership.id })
    .from(schema.courseMembership)
    .where(and(eq(schema.courseMembership.userId, userId), eq(schema.courseMembership.courseId, courseId)));
  if (!m) throw new Error('No access to this course');
}

export async function courseByCode(code: CourseCode) {
  const [c] = await db.select().from(schema.course).where(eq(schema.course.code, code));
  if (!c) throw new Error(`Course ${code} missing`);
  return c;
}
