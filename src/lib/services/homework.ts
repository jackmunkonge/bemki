import 'server-only';
import { and, asc, count, desc, eq, inArray, max, ne } from 'drizzle-orm';
import { db, schema } from '@/db';
import { firstName } from '@/lib/calendar/format';
import type { T } from '@/lib/i18n/core';

const RECENT = 10;

/** Open homework by due date, the last few finished, and how many are finished in all. */
export async function homeworkList(courseIds: string[]) {
  if (!courseIds.length) return { open: [], done: [], doneCount: 0 };
  const inClass = inArray(schema.homework.courseId, courseIds);
  const isDone = and(inClass, eq(schema.homework.status, 'done'));
  const handedIn = db
    .select({ homeworkId: schema.submission.homeworkId, at: max(schema.submission.submittedAt).as('at') })
    .from(schema.submission)
    .groupBy(schema.submission.homeworkId)
    .as('handed_in');
  const [open, done, [total]] = await Promise.all([
    db.select().from(schema.homework).where(and(inClass, ne(schema.homework.status, 'done'))).orderBy(asc(schema.homework.dueDate)),
    db
      .select({ hw: schema.homework, handedInAt: handedIn.at })
      .from(schema.homework)
      .leftJoin(handedIn, eq(handedIn.homeworkId, schema.homework.id))
      .where(isDone)
      .orderBy(desc(schema.homework.updatedAt))
      .limit(RECENT),
    db.select({ n: count() }).from(schema.homework).where(isDone),
  ]);
  return { open, done, doneCount: total.n };
}

/** First names of the people in a course with a role, oldest member first. */
export async function memberNames(courseId: string, role: 'student' | 'teacher') {
  const rows = await db
    .select({ name: schema.user.name })
    .from(schema.courseMembership)
    .innerJoin(schema.user, eq(schema.user.id, schema.courseMembership.userId))
    .where(and(eq(schema.courseMembership.courseId, courseId), eq(schema.courseMembership.role, role)))
    .orderBy(asc(schema.courseMembership.joinedAt));
  return rows.map((r) => firstName(r.name));
}

/** Who a piece of homework is for, under the title of its panel. */
export function homeworkAbout(t: T, course: string, { teacher, teacherName, students }: { teacher: boolean; teacherName: string | null; students: string[] }) {
  if (teacher) return students.length ? t('homework.forStudent', { course, name: students.join(', ') }) : undefined;
  return teacherName ? t('homework.forClass', { course, name: teacherName }) : t('homework.forCourse', { course });
}
