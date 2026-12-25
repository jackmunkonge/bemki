import 'server-only';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { User } from '@/db/schema';
import { userCourses } from '@/lib/session';
import { unreadCount } from './notifications';

export type NavCounts = { capture: number; inbox: number; homework: number; unread: number; feedback: number };

export async function navCounts(user: User): Promise<NavCounts> {
  const courseIds = (await userCourses(user.id)).map((c) => c.id);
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
