import 'server-only';
import { and, asc, desc, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm';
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

export async function latestSuggestedCard(courseIds: string[]) {
  if (!courseIds.length) return null;
  const [row] = await db
    .select({ front: schema.card.front, back: schema.card.back, code: schema.course.code })
    .from(schema.card)
    .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
    .where(and(inArray(schema.card.courseId, courseIds), eq(schema.card.status, 'suggested'), ne(schema.card.noteType, 'cloze')))
    .orderBy(desc(schema.card.createdAt))
    .limit(1);
  return row ?? null;
}

export async function homeworkDue(courseIds: string[], today: string, limit = 3) {
  const weekEnd = addDays(today, 6);
  if (!courseIds.length) return { items: [], dueThisWeek: 0 };
  const items = await db
    .select({ hw: schema.homework, code: schema.course.code })
    .from(schema.homework)
    .innerJoin(schema.course, eq(schema.course.id, schema.homework.courseId))
    .where(and(inArray(schema.homework.courseId, courseIds), ne(schema.homework.status, 'done')))
    .orderBy(asc(schema.homework.dueDate))
    .limit(limit);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.homework)
    .where(and(inArray(schema.homework.courseId, courseIds), ne(schema.homework.status, 'done'), lte(schema.homework.dueDate, weekEnd)));
  return { items, dueThisWeek: n };
}

export async function readingQueue(thumbs = 5) {
  const waiting = await db
    .select({ id: schema.sourceArtifact.id, key: schema.sourceArtifact.storageKey, createdAt: schema.sourceArtifact.createdAt })
    .from(schema.sourceArtifact)
    .where(ne(schema.sourceArtifact.status, 'read'))
    .orderBy(asc(schema.sourceArtifact.createdAt));
  const previews = await Promise.all(waiting.slice(0, thumbs).map(async (w) => ({ id: w.id, url: await storage().presignGet(w.key) })));
  return { count: waiting.length, oldest: waiting[0]?.createdAt ?? null, previews };
}

export async function lastExport() {
  const [job] = await db.select().from(schema.exportJob).orderBy(desc(schema.exportJob.createdAt)).limit(1);
  return job ?? null;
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
