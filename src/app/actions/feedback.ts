'use server';
import { and, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { notify } from '@/lib/services/notifications';
import { actionAdmin, actionUser } from '@/lib/session';
import { MAX_UPLOAD_BYTES, storage, storageKey } from '@/lib/storage';

const text = z.string().trim().max(10_000);
const feedbackInput = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bug'), did: text.min(1), expected: text.min(1), happened: text.min(1), page: z.string().max(300).default('') }),
  z.object({ type: z.literal('feature'), description: text.min(1), rating: z.number().int().min(1).max(5), page: z.string().max(300).default('') }),
]);
export type FeedbackInput = z.input<typeof feedbackInput>;

/** A short line that names the report in notifications. */
function summaryOf(f: { type: 'bug' | 'feature'; happened?: string; description?: string }) {
  const s = (f.type === 'bug' ? f.happened : f.description) ?? '';
  const line = s.split(/\r?\n/)[0].trim();
  return line.length > 80 ? `${line.slice(0, 79)}…` : line;
}

/** Admins with their admin features on. */
async function admins(exceptId: string) {
  const rows = await db.select({ id: schema.user.id }).from(schema.user).where(and(eq(schema.user.isAdmin, true), eq(schema.user.adminPaused, false), ne(schema.user.id, exceptId)));
  return rows.map((r) => r.id);
}

export async function createFeedback(input: FeedbackInput) {
  const user = await actionUser();
  const data = feedbackInput.parse(input);
  const [f] = await db
    .insert(schema.feedback)
    .values({ ...data, userId: user.id })
    .returning();
  await notify(await admins(user.id), 'feedback_new', { name: user.name, summary: summaryOf(data), type: data.type }, `/feedback?id=${f.id}`);
  revalidatePath('/', 'layout');
  return f.id;
}

async function ownFeedback(id: string, userId: string) {
  const [f] = await db.select().from(schema.feedback).where(eq(schema.feedback.id, id));
  if (!f || f.userId !== userId) throw new Error('Not found');
  return f;
}

const kind = z.enum(['file', 'screenshot', 'recording']);

export async function requestFeedbackUpload(feedbackId: string, input: { filename: string; contentType: string; size: number }) {
  const user = await actionUser();
  await ownFeedback(feedbackId, user.id);
  if (input.size > MAX_UPLOAD_BYTES.feedback) throw new Error('File too large');
  const key = storageKey('feedback', input.filename);
  return { key, url: await storage().presignPut(key, input.contentType || 'application/octet-stream') };
}

export async function confirmFeedbackAttachments(feedbackId: string, files: { key: string; filename: string; contentType: string; kind: string }[]) {
  const user = await actionUser();
  await ownFeedback(feedbackId, user.id);
  for (const f of files) {
    if (!f.key.startsWith('feedback/')) continue;
    const head = await storage().head(f.key);
    if (!head) continue;
    if (head.size > MAX_UPLOAD_BYTES.feedback) {
      await storage().remove(f.key);
      continue;
    }
    await db
      .insert(schema.feedbackAttachment)
      .values({ feedbackId, kind: kind.parse(f.kind), storageKey: f.key, filename: f.filename.slice(0, 200), contentType: f.contentType || 'application/octet-stream', size: head.size })
      .onConflictDoNothing();
  }
  revalidatePath('/feedback');
}

/** The sender gets a notification each time the status changes. */
export async function setFeedbackStatus(id: string, status: string) {
  const admin = await actionAdmin();
  const next = z.enum(['new', 'planned', 'done', 'wont_do']).parse(status);
  const [f] = await db.select().from(schema.feedback).where(eq(schema.feedback.id, id));
  if (!f || f.status === next) return;
  await db.update(schema.feedback).set({ status: next }).where(eq(schema.feedback.id, id));
  if (f.userId && f.userId !== admin.id) await notify([f.userId], 'feedback_status', { status: next, summary: summaryOf(f), type: f.type }, '/notifications');
  revalidatePath('/', 'layout');
}

/** Bemki sends no email, so a reply reaches the sender as a notification. */
export async function replyToFeedback(id: string, body: string) {
  const admin = await actionAdmin();
  const reply = z.string().trim().min(1).max(5000).parse(body);
  const [f] = await db.select().from(schema.feedback).where(eq(schema.feedback.id, id));
  if (!f) throw new Error('Not found');
  await db.insert(schema.feedbackReply).values({ feedbackId: id, userId: admin.id, body: reply });
  if (f.userId && f.userId !== admin.id) await notify([f.userId], 'feedback_reply', { name: admin.name, summary: summaryOf(f), reply, type: f.type }, '/notifications');
  revalidatePath('/feedback');
}
