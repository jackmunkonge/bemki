import { eq } from 'drizzle-orm';
import type { Db } from '@/db';
import * as schema from '@/db/schema';
import type { CourseCode } from '@/db/schema';

export const COURSES: { code: CourseCode; deckPrefix: string; calendarEnabled: boolean }[] = [
  { code: 'pt-br', deckPrefix: 'PT-BR', calendarEnabled: true },
  { code: 'bemba', deckPrefix: 'Bemba', calendarEnabled: false },
];

/** Creates the two courses if they don't exist. Safe to run any number of times. */
export async function ensureCourses(db: Db) {
  for (const c of COURSES) {
    await db.insert(schema.course).values(c).onConflictDoNothing({ target: schema.course.code });
  }
  return db.select().from(schema.course);
}

export async function courseIdByCode(db: Db, code: CourseCode) {
  const [c] = await db.select({ id: schema.course.id }).from(schema.course).where(eq(schema.course.code, code));
  return c?.id;
}

export const COURSE_FLAG: Record<CourseCode, string> = { 'pt-br': '🇧🇷', bemba: '🇿🇲' };
