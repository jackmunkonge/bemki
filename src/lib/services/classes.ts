import 'server-only';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { db, schema } from '@/db';
import type { User } from '@/db/schema';
import { firstName } from '@/lib/calendar/format';
import { CLASS_COOKIE, pickClass, type ClassOption } from '@/lib/classes';
import { userCourses } from '@/lib/session';

/** The user's classes, each with its name for the class menu. */
export const classOptions = cache(async (userId: string): Promise<ClassOption[]> => {
  const courses = await userCourses(userId);
  if (courses.length === 0) return [];
  const ids = courses.map((c) => c.id);
  const [teachers, stored] = await Promise.all([
    db
      .select({ courseId: schema.courseMembership.courseId, name: schema.user.name })
      .from(schema.courseMembership)
      .innerJoin(schema.user, eq(schema.user.id, schema.courseMembership.userId))
      .where(and(inArray(schema.courseMembership.courseId, ids), eq(schema.courseMembership.role, 'teacher')))
      .orderBy(asc(schema.courseMembership.joinedAt)),
    db.select({ id: schema.course.id, teacherName: schema.course.teacherName }).from(schema.course).where(inArray(schema.course.id, ids)),
  ]);
  return courses.map((c) => {
    const name = teachers.find((t) => t.courseId === c.id)?.name ?? stored.find((s) => s.id === c.id)?.teacherName;
    return { id: c.id, code: c.code, deckPrefix: c.deckPrefix, name: name ? firstName(name) : null };
  });
});

const classCookie = cache(async () => (await cookies()).get(CLASS_COOKIE)?.value);

/**
 * What the user is looking at. A student sees one class at a time: the one in
 * the cookie, checked against their courses. A teacher sees all of theirs, and
 * has no switcher and no tint.
 */
export async function classScope(user: Pick<User, 'id' | 'role'>) {
  const classes = await classOptions(user.id);
  if (user.role === 'teacher') return { classes, current: null, courseIds: classes.map((c) => c.id) };
  const current = pickClass(classes, await classCookie());
  return { classes, current, courseIds: current ? [current.id] : [] };
}
