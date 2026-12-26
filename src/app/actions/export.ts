'use server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import type { CourseCode } from '@/db/schema';
import { buildApkg } from '@/lib/anki/apkg';
import { ANKI_NOTE_TYPE_NAME, CONTENT_TYPES } from '@/lib/anki/cards';
import { ankiTags, buildAnkiCsv, cardToFields, type ExportCard } from '@/lib/anki/csv';
import { todayISO } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { actionStudent, assertCourseAccess, userCourses } from '@/lib/session';

const courseCodes = z.array(z.enum(['pt-br', 'bemba'])).min(1);
const exportInput = z.object({ format: z.enum(['csv', 'apkg']), courses: courseCodes, includeExported: z.boolean() });
export type ExportInput = z.input<typeof exportInput>;

type Row = { card: typeof schema.card.$inferSelect; courseCode: CourseCode };

/** Approved cards (and exported ones if asked) in the chosen courses, by deck. */
async function cardsToExport(userId: string, courses: CourseCode[], includeExported: boolean): Promise<Row[]> {
  const courseIds = (await userCourses(userId)).filter((c) => courses.includes(c.code)).map((c) => c.id);
  if (courseIds.length === 0) return [];
  const statuses: ('approved' | 'exported')[] = includeExported ? ['approved', 'exported'] : ['approved'];
  return db
    .select({ card: schema.card, courseCode: schema.course.code })
    .from(schema.card)
    .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
    .where(and(inArray(schema.card.courseId, courseIds), inArray(schema.card.status, statuses)))
    .orderBy(asc(schema.card.deck), asc(schema.card.createdAt));
}

const toExportCard = (r: Row): ExportCard => ({ ...r.card, courseCode: r.courseCode });

function byCourse(rows: Row[]) {
  const out: Partial<Record<CourseCode, number>> = {};
  for (const r of rows) out[r.courseCode] = (out[r.courseCode] ?? 0) + 1;
  return out;
}

async function buildFile(format: 'csv' | 'apkg', cards: ExportCard[], date: string) {
  if (format === 'apkg') {
    const bytes = await buildApkg(cards);
    return { filename: `bemki-${date}.apkg`, data: Buffer.from(bytes).toString('base64'), encoding: 'base64' as const };
  }
  return { filename: `bemki-${date}.csv`, data: buildAnkiCsv(cards), encoding: 'text' as const };
}

/** Records an export and marks its cards exported. GUIDs never change, so Anki updates notes it already has. */
async function recordExport(userId: string, format: 'csv' | 'apkg' | 'ankiconnect', rows: Row[], noteIds?: Map<string, number>) {
  const [job] = await db
    .insert(schema.exportJob)
    .values({ format, cardCount: rows.length, cardIds: rows.map((r) => r.card.id), byCourse: byCourse(rows), createdBy: userId })
    .returning();
  const now = new Date();
  if (noteIds) {
    for (const r of rows) {
      await db
        .update(schema.card)
        .set({ status: 'exported', exportedAt: now, lastExportJobId: job.id, ankiNoteId: noteIds.get(r.card.id) ?? r.card.ankiNoteId })
        .where(eq(schema.card.id, r.card.id));
    }
  } else {
    await db
      .update(schema.card)
      .set({ status: 'exported', exportedAt: now, lastExportJobId: job.id })
      .where(inArray(schema.card.id, rows.map((r) => r.card.id)));
  }
  revalidatePath('/', 'layout');
  return job;
}

/** Builds the Anki CSV or package for the chosen courses and marks those cards exported. */
export async function exportCards(input: ExportInput) {
  const user = await actionStudent();
  const data = exportInput.parse(input);
  const rows = await cardsToExport(user.id, data.courses, data.includeExported);
  if (rows.length === 0) return null;
  const file = await buildFile(data.format, rows.map(toExportCard), todayISO(await timeZone()));
  await recordExport(user.id, data.format, rows);
  return { ...file, count: rows.length };
}

/** A past export's file again, with its cards as they are now. Statuses don't change. */
export async function downloadExport(jobId: string) {
  const user = await actionStudent();
  const [job] = await db.select().from(schema.exportJob).where(eq(schema.exportJob.id, jobId));
  if (!job || job.cardIds.length === 0) return null;
  const courseIds = (await userCourses(user.id)).map((c) => c.id);
  const rows = await db
    .select({ card: schema.card, courseCode: schema.course.code })
    .from(schema.card)
    .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
    .where(and(inArray(schema.card.id, job.cardIds), inArray(schema.card.courseId, courseIds)))
    .orderBy(asc(schema.card.deck), asc(schema.card.createdAt));
  if (rows.length === 0) return null;
  const format = job.format === 'apkg' ? 'apkg' : 'csv';
  return { ...(await buildFile(format, rows.map(toExportCard), job.createdAt.toISOString().slice(0, 10))), count: rows.length };
}

export type AnkiConnectNote = {
  id: string;
  ankiNoteId: number | null;
  deck: string;
  modelName: string;
  fields: Record<string, string>;
  tags: string[];
};

/** What the browser sends to AnkiConnect: Anki's built-in note types and field names. */
export async function ankiConnectNotes(input: { courses: CourseCode[]; includeExported: boolean }): Promise<AnkiConnectNote[]> {
  const user = await actionStudent();
  const rows = await cardsToExport(user.id, courseCodes.parse(input.courses), z.boolean().parse(input.includeExported));
  return rows.map((r) => {
    const c = toExportCard(r);
    const [f1, f2] = cardToFields(c);
    const names = c.noteType === 'cloze' ? ['Text', 'Back Extra'] : ['Front', 'Back'];
    return { id: r.card.id, ankiNoteId: r.card.ankiNoteId, deck: c.deck, modelName: ANKI_NOTE_TYPE_NAME[c.noteType], fields: { [names[0]]: f1, [names[1]]: f2 }, tags: ankiTags(c) };
  });
}

/** Records the cards Anki accepted, with their Anki note IDs, so the next send updates them. Cards never approved are ignored. */
export async function markSentToAnki(sent: { id: string; noteId: number }[]) {
  const user = await actionStudent();
  const list = z.array(z.object({ id: z.string(), noteId: z.number().int().positive() })).max(5000).parse(sent);
  if (list.length === 0) return;
  const courseIds = (await userCourses(user.id)).map((c) => c.id);
  const rows = await db
    .select({ card: schema.card, courseCode: schema.course.code })
    .from(schema.card)
    .innerJoin(schema.course, eq(schema.course.id, schema.card.courseId))
    .where(and(inArray(schema.card.id, list.map((s) => s.id)), inArray(schema.card.courseId, courseIds), inArray(schema.card.status, ['approved', 'exported'])));
  if (rows.length === 0) return;
  await recordExport(user.id, 'ankiconnect', rows, new Map(list.map((s) => [s.id, s.noteId])));
}

const deckName = z.string().trim().max(200).regex(/^[^"]*$/);

/** Sets the deck new cards of one type go to. An empty deck goes back to the default. */
export async function saveDeckMapping(courseId: string, contentType: string, deck: string) {
  const user = await actionStudent();
  await assertCourseAccess(user.id, courseId);
  const type = z.enum(CONTENT_TYPES as [string, ...string[]]).parse(contentType) as (typeof CONTENT_TYPES)[number];
  const name = deckName.parse(deck);
  if (!name) {
    await db.delete(schema.deckMapping).where(and(eq(schema.deckMapping.courseId, courseId), eq(schema.deckMapping.contentType, type)));
  } else {
    await db
      .insert(schema.deckMapping)
      .values({ courseId, contentType: type, deck: name })
      .onConflictDoUpdate({ target: [schema.deckMapping.courseId, schema.deckMapping.contentType], set: { deck: name } });
  }
  revalidatePath('/export');
}
