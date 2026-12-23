'use server';
import { and, eq, inArray, max } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, schema } from '@/db';
import type { ContentEntry } from '@/db/schema';
import { syncCardForEntry } from '@/lib/services/cards';
import { getOrCreateLesson } from '@/lib/services/lessons';
import { courseMembersExcept, notify } from '@/lib/services/notifications';
import { actionUser, assertCourseAccess, courseByCode } from '@/lib/session';
import { toCloze } from '@/lib/paste/parser';

const entryInput = z.object({
  type: z.enum(['vocab', 'phrase', 'idiom', 'correction', 'grammar', 'cloze']),
  text: z.string().trim().min(1).max(2000),
  translation: z.string().trim().max(2000).default(''),
  explanation: z.string().trim().max(4000).default(''),
  example: z.string().trim().max(2000).default(''),
});
export type EntryInput = z.input<typeof entryInput>;

async function teacher() {
  const user = await actionUser();
  if (user.role !== 'teacher') throw new Error('Teachers only');
  return user;
}

async function lessonForTeacher(lessonId: string, userId: string) {
  const [lesson] = await db.select().from(schema.lesson).where(eq(schema.lesson.id, lessonId));
  if (!lesson) throw new Error('Lesson not found');
  await assertCourseAccess(userId, lesson.courseId);
  return lesson;
}

function normalise(e: z.output<typeof entryInput>) {
  return e.type === 'cloze' ? { ...e, text: toCloze(e.text) } : e;
}

/** Tells the student about newly ready content, one grouped notification per lesson. */
async function announceReady(lesson: { id: string; courseId: string; date: string }, actor: { id: string; name: string }, count: number) {
  if (count <= 0) return;
  const students = await courseMembersExcept(lesson.courseId, actor.id, 'student');
  await notify(students, 'lesson_content', { name: actor.name, count, date: lesson.date }, `/lessons/${lesson.id}`, `lesson:${lesson.id}`);
}

export async function openLesson(date: string) {
  const user = await teacher();
  const iso = z.iso.date().parse(date);
  const pt = await courseByCode('pt-br');
  await assertCourseAccess(user.id, pt.id);
  const lesson = await getOrCreateLesson(pt.id, iso, user.id);
  redirect(`/lessons/${lesson.id}`);
}

export async function addEntries(lessonId: string, items: EntryInput[], status: 'draft' | 'ready') {
  const user = await teacher();
  const lesson = await lessonForTeacher(lessonId, user.id);
  const parsed = z.array(entryInput).min(1).max(200).parse(items).map(normalise);
  const [{ top }] = await db.select({ top: max(schema.contentEntry.position) }).from(schema.contentEntry).where(eq(schema.contentEntry.lessonId, lessonId));
  const rows = await db
    .insert(schema.contentEntry)
    .values(parsed.map((p, i) => ({ ...p, lessonId, status, createdBy: user.id, position: (top ?? -1) + 1 + i })))
    .returning();
  for (const r of rows) await syncCardForEntry(r);
  if (status === 'ready') await announceReady(lesson, user, rows.length);
  revalidatePath(`/lessons/${lessonId}`);
  return rows.length;
}

export async function updateEntry(id: string, input: EntryInput) {
  const user = await teacher();
  const [entry] = await db.select().from(schema.contentEntry).where(eq(schema.contentEntry.id, id));
  if (!entry) throw new Error('Not found');
  await lessonForTeacher(entry.lessonId, user.id);
  const [updated] = await db.update(schema.contentEntry).set(normalise(entryInput.parse(input))).where(eq(schema.contentEntry.id, id)).returning();
  await syncCardForEntry(updated);
  revalidatePath(`/lessons/${entry.lessonId}`);
}

export async function setEntriesStatus(lessonId: string, ids: string[] | 'all', status: 'draft' | 'ready') {
  const user = await teacher();
  const lesson = await lessonForTeacher(lessonId, user.id);
  const where = and(eq(schema.contentEntry.lessonId, lessonId), ids === 'all' ? undefined : inArray(schema.contentEntry.id, ids));
  const before = await db.select().from(schema.contentEntry).where(where);
  const changing = before.filter((e) => e.status !== status);
  if (!changing.length) return;
  const updated: ContentEntry[] = await db
    .update(schema.contentEntry)
    .set({ status })
    .where(inArray(schema.contentEntry.id, changing.map((e) => e.id)))
    .returning();
  for (const e of updated) await syncCardForEntry(e);
  if (status === 'ready') await announceReady(lesson, user, updated.length);
  revalidatePath(`/lessons/${lessonId}`);
}

export async function deleteEntry(id: string) {
  const user = await teacher();
  const [entry] = await db.select().from(schema.contentEntry).where(eq(schema.contentEntry.id, id));
  if (!entry) return;
  await lessonForTeacher(entry.lessonId, user.id);
  // A card still waiting in the inbox goes with it; an approved card is the student's to keep.
  await db.delete(schema.card).where(and(eq(schema.card.contentEntryId, id), eq(schema.card.status, 'suggested')));
  await db.delete(schema.contentEntry).where(eq(schema.contentEntry.id, id));
  revalidatePath(`/lessons/${entry.lessonId}`);
}
