import 'server-only';
import { and, asc, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { CourseCode } from '@/db/schema';
import { addDays } from '@/lib/dates';
import { storage } from '@/lib/storage';

export async function cardCountsByCourse(courseIds: string[], status: 'suggested' | 'approved') {
  if (!courseIds.length) return { total: 0, byCourse: [] as { code: CourseCode; n: number }[] };
  const rows = await db
    .select({ code: schema.course.code, n: sql<number>`count(*)::int` })
    .from(schema.card)
    .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
    .where(and(inArray(schema.card.courseId, courseIds), eq(schema.card.status, status)))
    .groupBy(schema.course.code)
    .orderBy(schema.course.code);
  const byCourse = rows.sort((a, b) => (a.code === 'pt-br' ? -1 : b.code === 'pt-br' ? 1 : 0));
  return { total: rows.reduce((s, r) => s + r.n, 0), byCourse };
}

/** The cards on the review tray, in the card inbox's order. */
export async function suggestedQueue(courseIds: string[], limit = 50) {
  if (!courseIds.length) return [];
  return db
    .select({ id: schema.card.id, front: schema.card.front, back: schema.card.back, noteType: schema.card.noteType, code: schema.course.code })
    .from(schema.card)
    .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
    .leftJoin(schema.lesson, eq(schema.lesson.id, schema.card.lessonId))
    .where(and(inArray(schema.card.courseId, courseIds), eq(schema.card.status, 'suggested')))
    .orderBy(desc(schema.lesson.date), asc(schema.card.createdAt), asc(schema.card.front))
    .limit(limit);
}

/** Homework not done yet, soonest first, and how much of it there is. */
export async function homeworkDue(courseIds: string[], limit = 3) {
  if (!courseIds.length) return { items: [], open: 0 };
  const open = and(inArray(schema.homework.courseId, courseIds), ne(schema.homework.status, 'done'));
  const items = await db.select().from(schema.homework).where(open).orderBy(asc(schema.homework.dueDate), asc(schema.homework.createdAt)).limit(limit);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.homework).where(open);
  return { items, open: n };
}

export async function readingQueue(courseIds: string[], thumbs = 9) {
  if (!courseIds.length) return { count: 0, previews: [] };
  const waiting = await db
    .select({ id: schema.sourceArtifact.id, key: schema.sourceArtifact.storageKey })
    .from(schema.sourceArtifact)
    .where(and(inArray(schema.sourceArtifact.courseId, courseIds), ne(schema.sourceArtifact.status, 'read')))
    .orderBy(asc(schema.sourceArtifact.createdAt));
  const previews = await Promise.all(waiting.slice(0, thumbs).map(async (w) => ({ id: w.id, url: await storage().presignGet(w.key) })));
  return { count: waiting.length, previews };
}

/** The latest exports that took cards from this course. */
export async function exportsFor(code: CourseCode, limit: number) {
  return (
    db
      .select()
      .from(schema.exportJob)
      // The first exports didn't record their courses; count those for every class.
      .where(sql`${schema.exportJob.byCourse} ->> ${code} is not null or ${schema.exportJob.byCourse} = '{}'::jsonb`)
      .orderBy(desc(schema.exportJob.createdAt))
      .limit(limit)
  );
}

export async function lastExport(code: CourseCode) {
  return (await exportsFor(code, 1))[0] ?? null;
}

export async function teacherHomework(courseIds: string[], today: string) {
  if (!courseIds.length) return [];
  return db
    .select({ hw: schema.homework, code: schema.course.code })
    .from(schema.homework)
    .innerJoin(schema.course, eq(schema.course.id, schema.homework.courseId))
    .where(and(inArray(schema.homework.courseId, courseIds), gte(schema.homework.dueDate, addDays(today, -14))))
    .orderBy(asc(schema.homework.dueDate))
    .limit(4);
}

/** A teacher's drafts on the dashboard's tray, newest lesson first, and how many there are in all. */
export async function draftQueue(courseIds: string[], limit = 50) {
  if (!courseIds.length) return { items: [], total: 0 };
  const drafts = and(inArray(schema.lesson.courseId, courseIds), eq(schema.contentEntry.status, 'draft'));
  const { id, type, text, translation, explanation, example } = schema.contentEntry;
  const [items, [{ n }]] = await Promise.all([
    db
      .select({ id, type, text, translation, explanation, example, lessonId: schema.lesson.id, date: schema.lesson.date, code: schema.course.code })
      .from(schema.contentEntry)
      .innerJoin(schema.lesson, eq(schema.lesson.id, schema.contentEntry.lessonId))
      .innerJoin(schema.course, eq(schema.course.id, schema.lesson.courseId))
      .where(drafts)
      .orderBy(desc(schema.lesson.date), asc(schema.contentEntry.position))
      .limit(limit),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.contentEntry).innerJoin(schema.lesson, eq(schema.lesson.id, schema.contentEntry.lessonId)).where(drafts),
  ]);
  return { items, total: n };
}

/** What became of the items in one month's lessons (`month` is YYYY-MM). */
export async function monthItems(courseIds: string[], month: string) {
  if (!courseIds.length) return { approved: 0, waiting: 0, drafts: 0 };
  const [row] = await db
    .select({
      approved: sql<number>`count(*) filter (where ${schema.card.status} in ('approved', 'exported'))::int`,
      waiting: sql<number>`count(*) filter (where ${schema.card.status} = 'suggested')::int`,
      drafts: sql<number>`count(*) filter (where ${schema.contentEntry.status} = 'draft')::int`,
    })
    .from(schema.contentEntry)
    .innerJoin(schema.lesson, eq(schema.lesson.id, schema.contentEntry.lessonId))
    .leftJoin(schema.card, eq(schema.card.contentEntryId, schema.contentEntry.id))
    .where(and(inArray(schema.lesson.courseId, courseIds), sql`to_char(${schema.lesson.date}, 'YYYY-MM') = ${month}`));
  return row;
}
