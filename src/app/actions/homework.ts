'use server';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { courseMembersExcept, notify } from '@/lib/services/notifications';
import { MAX_UPLOAD_BYTES, storage, storageKey } from '@/lib/storage';
import { actionHomeworkManager, actionUser, assertCourseAccess } from '@/lib/session';

const homeworkInput = z.object({
  id: z.string().optional(),
  courseId: z.string(),
  title: z.string().trim().min(1).max(300),
  instructions: z.string().trim().max(10_000),
  dueDate: z.iso.date(),
});
export type HomeworkInput = z.input<typeof homeworkInput>;

async function homeworkFor(id: string, userId: string) {
  const [hw] = await db.select().from(schema.homework).where(eq(schema.homework.id, id));
  if (!hw) throw new Error('Not found');
  await assertCourseAccess(userId, hw.courseId);
  return hw;
}

export async function saveHomework(input: HomeworkInput) {
  const user = await actionHomeworkManager();
  const data = homeworkInput.parse(input);
  await assertCourseAccess(user.id, data.courseId);
  if (data.id) {
    const hw = await homeworkFor(data.id, user.id);
    await db.update(schema.homework).set({ title: data.title, instructions: data.instructions, dueDate: data.dueDate, courseId: hw.courseId }).where(eq(schema.homework.id, hw.id));
    revalidatePath('/', 'layout');
    return hw.id;
  }
  const [hw] = await db
    .insert(schema.homework)
    .values({ courseId: data.courseId, title: data.title, instructions: data.instructions, dueDate: data.dueDate, createdBy: user.id })
    .returning();
  const others = await courseMembersExcept(data.courseId, user.id);
  await notify(others, 'homework_set', { name: user.name, title: hw.title }, `/homework/${hw.id}`);
  revalidatePath('/', 'layout');
  return hw.id;
}

export async function setHomeworkStatus(id: string, status: 'not_started' | 'in_progress' | 'done') {
  const user = await actionUser();
  await homeworkFor(id, user.id);
  await db.update(schema.homework).set({ status: z.enum(['not_started', 'in_progress', 'done']).parse(status) }).where(eq(schema.homework.id, id));
  revalidatePath('/', 'layout');
}

/** Handing homework in marks it done. */
export async function handIn(id: string, note: string) {
  const user = await actionUser();
  const hw = await homeworkFor(id, user.id);
  const [sub] = await db.insert(schema.submission).values({ homeworkId: id, userId: user.id, note: note.trim().slice(0, 10_000) }).returning();
  await db.update(schema.homework).set({ status: 'done' }).where(eq(schema.homework.id, id));
  const teachers = await courseMembersExcept(hw.courseId, user.id, 'teacher');
  await notify(teachers, 'homework_handed_in', { name: user.name, title: hw.title }, `/homework/${id}`);
  revalidatePath('/', 'layout');
  return sub.id;
}

export async function deleteHomework(id: string) {
  const user = await actionHomeworkManager();
  await homeworkFor(id, user.id);
  const files = await db.select({ key: schema.homeworkAttachment.storageKey }).from(schema.homeworkAttachment).where(eq(schema.homeworkAttachment.homeworkId, id));
  await db.delete(schema.homework).where(eq(schema.homework.id, id));
  await Promise.all(files.map((f) => storage().remove(f.key).catch(() => undefined)));
  revalidatePath('/', 'layout');
}

export async function requestAttachmentUpload(homeworkId: string, input: { filename: string; contentType: string; size: number }) {
  const user = await actionUser();
  await homeworkFor(homeworkId, user.id);
  if (input.size > MAX_UPLOAD_BYTES.attachment) throw new Error('File too large');
  const key = storageKey('homework', input.filename);
  return { key, url: await storage().presignPut(key, input.contentType || 'application/octet-stream') };
}

export async function confirmAttachments(
  homeworkId: string,
  kind: 'brief' | 'submission',
  submissionId: string | null,
  files: { key: string; filename: string; contentType: string }[],
) {
  // The brief's files are part of the homework, so only people who manage homework change them.
  const user = kind === 'submission' ? await actionUser() : await actionHomeworkManager();
  await homeworkFor(homeworkId, user.id);
  for (const f of files) {
    if (!f.key.startsWith('homework/')) continue;
    const head = await storage().head(f.key);
    if (!head) continue;
    if (head.size > MAX_UPLOAD_BYTES.attachment) {
      await storage().remove(f.key);
      continue;
    }
    await db
      .insert(schema.homeworkAttachment)
      .values({ homeworkId, submissionId, kind, storageKey: f.key, filename: f.filename.slice(0, 200), contentType: f.contentType || 'application/octet-stream', size: head.size, uploadedBy: user.id })
      .onConflictDoNothing();
  }
  revalidatePath(`/homework/${homeworkId}`);
}

export async function deleteAttachment(id: string) {
  const user = await actionUser();
  const [a] = await db.select().from(schema.homeworkAttachment).where(eq(schema.homeworkAttachment.id, id));
  if (!a) return;
  await homeworkFor(a.homeworkId, user.id);
  if (a.kind === 'brief') await actionHomeworkManager();
  await db.delete(schema.homeworkAttachment).where(and(eq(schema.homeworkAttachment.id, id)));
  await storage().remove(a.storageKey).catch(() => undefined);
  revalidatePath(`/homework/${a.homeworkId}`);
}
