import 'server-only';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { User } from '@/db/schema';
import { unreadCount } from './notifications';

export type NavCounts = { capture: number; inbox: number; homework: number; unread: number; feedback: number };

/** Counts for the class on screen (see `classScope`). The bell and the feedback inbox cover every class. */
export async function navCounts(user: User, courseIds: string[]): Promise<NavCounts> {
  const unread = await unreadCount(user.id);
  const feedback = user.isAdmin
    ? (await db.select({ n: sql<number>`count(*)::int` }).from(schema.feedback).where(eq(schema.feedback.status, 'new')))[0].n
    : 0;
  if (courseIds.length === 0) return { capture: 0, inbox: 0, homework: 0, unread, feedback };
  const [[shots], [cards], [hw]] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.sourceArtifact)
      .where(and(inArray(schema.sourceArtifact.courseId, courseIds), ne(schema.sourceArtifact.status, 'read'))),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.card)
      .where(and(inArray(schema.card.courseId, courseIds), eq(schema.card.status, 'suggested'))),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.homework)
      .where(and(inArray(schema.homework.courseId, courseIds), ne(schema.homework.status, 'done'))),
  ]);
  return { capture: shots.n, inbox: cards.n, homework: hw.n, unread, feedback };
}

/** Cards waiting in each class, for the class menu. */
export async function cardsWaitingByCourse(courseIds: string[]): Promise<Record<string, number>> {
  if (courseIds.length === 0) return {};
  const rows = await db
    .select({ courseId: schema.card.courseId, n: sql<number>`count(*)::int` })
    .from(schema.card)
    .where(and(inArray(schema.card.courseId, courseIds), eq(schema.card.status, 'suggested')))
    .groupBy(schema.card.courseId);
  return Object.fromEntries(rows.map((r) => [r.courseId, r.n]));
}
