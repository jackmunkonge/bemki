import 'server-only';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { ContentType, CourseCode } from '@/db/schema';

export type LessonSummary = {
  id: string;
  date: string;
  courseId: string;
  courseCode: CourseCode;
  /** Unreviewed while it has suggested cards or screenshots not yet read. */
  reviewed: boolean;
  entryCounts: Partial<Record<ContentType, number>>;
  entries: number;
  drafts: number;
  screenshots: number;
  screenshotsWaiting: number;
  cards: number;
  cardsSuggested: number;
  cardsApproved: number;
};

export async function getOrCreateLesson(courseId: string, date: string, userId: string) {
  await db.insert(schema.lesson).values({ courseId, date, createdBy: userId }).onConflictDoNothing();
  const [l] = await db
    .select()
    .from(schema.lesson)
    .where(and(eq(schema.lesson.courseId, courseId), eq(schema.lesson.date, date)));
  return l;
}

export async function listLessons(courseIds: string[], limit?: number): Promise<LessonSummary[]> {
  if (courseIds.length === 0) return [];
  const q = db
    .select({ id: schema.lesson.id, date: schema.lesson.date, courseId: schema.lesson.courseId, courseCode: schema.course.code })
    .from(schema.lesson)
    .innerJoin(schema.course, eq(schema.course.id, schema.lesson.courseId))
    .where(inArray(schema.lesson.courseId, courseIds))
    .orderBy(desc(schema.lesson.date), schema.course.code);
  const lessons = limit ? await q.limit(limit) : await q;
  return summarise(lessons);
}

export async function summarise(
  lessons: { id: string; date: string; courseId: string; courseCode: CourseCode }[],
): Promise<LessonSummary[]> {
  if (lessons.length === 0) return [];
  const ids = lessons.map((l) => l.id);
  const [entries, artifacts, cards] = await Promise.all([
    db
      .select({ lessonId: schema.contentEntry.lessonId, type: schema.contentEntry.type, status: schema.contentEntry.status, n: sql<number>`count(*)::int` })
      .from(schema.contentEntry)
      .where(inArray(schema.contentEntry.lessonId, ids))
      .groupBy(schema.contentEntry.lessonId, schema.contentEntry.type, schema.contentEntry.status),
    db
      .select({ lessonId: schema.sourceArtifact.lessonId, status: schema.sourceArtifact.status, n: sql<number>`count(*)::int` })
      .from(schema.sourceArtifact)
      .where(inArray(schema.sourceArtifact.lessonId, ids))
      .groupBy(schema.sourceArtifact.lessonId, schema.sourceArtifact.status),
    db
      .select({ lessonId: schema.card.lessonId, status: schema.card.status, n: sql<number>`count(*)::int` })
      .from(schema.card)
      .where(inArray(schema.card.lessonId, ids))
      .groupBy(schema.card.lessonId, schema.card.status),
  ]);
  return lessons.map((l) => {
    const s: LessonSummary = {
      ...l,
      reviewed: true,
      entryCounts: {},
      entries: 0,
      drafts: 0,
      screenshots: 0,
      screenshotsWaiting: 0,
      cards: 0,
      cardsSuggested: 0,
      cardsApproved: 0,
    };
    for (const e of entries.filter((e) => e.lessonId === l.id)) {
      s.entries += e.n;
      s.entryCounts[e.type] = (s.entryCounts[e.type] ?? 0) + e.n;
      if (e.status === 'draft') s.drafts += e.n;
    }
    for (const a of artifacts.filter((a) => a.lessonId === l.id)) {
      s.screenshots += a.n;
      if (a.status !== 'read') s.screenshotsWaiting += a.n;
    }
    for (const c of cards.filter((c) => c.lessonId === l.id)) {
      s.cards += c.n;
      if (c.status === 'suggested') s.cardsSuggested += c.n;
      if (c.status === 'approved') s.cardsApproved += c.n;
    }
    s.reviewed = s.cardsSuggested === 0 && s.screenshotsWaiting === 0;
    return s;
  });
}

/** A few words from a lesson, to preview it in a list. Only what the student can already see. */
export async function lessonWords(lessonId: string, limit = 4) {
  const rows = await db
    .select({ text: schema.contentEntry.text })
    .from(schema.contentEntry)
    .where(and(eq(schema.contentEntry.lessonId, lessonId), eq(schema.contentEntry.status, 'ready'), inArray(schema.contentEntry.type, ['idiom', 'vocab', 'phrase'])))
    .orderBy(asc(schema.contentEntry.position))
    .limit(limit);
  return rows.map((r) => r.text);
}
