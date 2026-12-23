'use server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db, schema } from '@/db';
import { buildAnkiCsv } from '@/lib/anki/csv';
import { todayISO } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { actionStudent, userCourses } from '@/lib/session';

/**
 * Builds the Anki CSV of approved cards (plus already-exported ones if asked),
 * records the export and marks the cards exported. GUIDs never change, so
 * re-importing updates notes in Anki instead of duplicating them.
 */
export async function exportCsv(includeExported: boolean) {
  const user = await actionStudent();
  const courseIds = (await userCourses(user.id)).map((c) => c.id);
  const statuses: ('approved' | 'exported')[] = includeExported ? ['approved', 'exported'] : ['approved'];
  const rows = await db
    .select({ card: schema.card, courseCode: schema.course.code })
    .from(schema.card)
    .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
    .where(and(inArray(schema.card.courseId, courseIds), inArray(schema.card.status, statuses)))
    .orderBy(asc(schema.card.deck), asc(schema.card.createdAt));
  if (rows.length === 0) return null;
  const csv = buildAnkiCsv(rows.map((r) => ({ ...r.card, courseCode: r.courseCode })));
  const [job] = await db.insert(schema.exportJob).values({ cardCount: rows.length, createdBy: user.id }).returning();
  await db
    .update(schema.card)
    .set({ status: 'exported', exportedAt: new Date(), lastExportJobId: job.id })
    .where(inArray(schema.card.id, rows.map((r) => r.card.id)));
  revalidatePath('/', 'layout');
  return { csv, filename: `bemki-anki-${todayISO(await timeZone())}.csv`, count: rows.length };
}
