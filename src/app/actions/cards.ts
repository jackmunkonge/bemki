'use server';
import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { isCloze } from '@/lib/anki/cards';
import { actionStudent } from '@/lib/session';

const noteType = z.enum(['basic', 'basic-reversed', 'basic-typein', 'cloze']);
const ids = z.array(z.string()).min(1).max(500);

const cardEdit = z.object({
  front: z.string().trim().min(1).max(4000),
  back: z.string().trim().max(4000),
  notes: z.string().trim().max(4000),
  noteType,
  deck: z.string().trim().min(1).max(200).regex(/^[^"]+$/),
});
export type CardEdit = z.input<typeof cardEdit>;

/** Editing an exported card puts it back in the export backlog, so Anki gets the change (same GUID). */
export async function updateCard(id: string, input: CardEdit) {
  await actionStudent();
  const data = cardEdit.parse(input);
  if (data.noteType === 'cloze' && !isCloze(data.front)) return { error: 'cloze' as const };
  const [card] = await db.select({ status: schema.card.status }).from(schema.card).where(eq(schema.card.id, id));
  if (!card) return { error: 'missing' as const };
  await db
    .update(schema.card)
    .set({ ...data, status: card.status === 'exported' ? 'approved' : card.status })
    .where(eq(schema.card.id, id));
  revalidatePath('/', 'layout');
  return {};
}

export async function approveCards(cardIds: string[]) {
  await actionStudent();
  const list = ids.parse(cardIds);
  const cards = await db.select().from(schema.card).where(and(inArray(schema.card.id, list), eq(schema.card.status, 'suggested')));
  const ok = cards.filter((c) => c.noteType !== 'cloze' || isCloze(c.front));
  if (ok.length) {
    await db
      .update(schema.card)
      .set({ status: 'approved', approvedAt: new Date() })
      .where(inArray(schema.card.id, ok.map((c) => c.id)));
  }
  revalidatePath('/', 'layout');
  return { approved: ok.length, skipped: cards.length - ok.length };
}

export async function setCardsNoteType(cardIds: string[], type: string) {
  await actionStudent();
  const nt = noteType.parse(type);
  const list = ids.parse(cardIds);
  const cards = await db.select({ id: schema.card.id, front: schema.card.front }).from(schema.card).where(inArray(schema.card.id, list));
  const ok = cards.filter((c) => nt !== 'cloze' || isCloze(c.front)).map((c) => c.id);
  if (ok.length) await db.update(schema.card).set({ noteType: nt }).where(inArray(schema.card.id, ok));
  revalidatePath('/', 'layout');
  return { changed: ok.length };
}

/** Removes suggested or approved cards. Exported cards stay, since Anki already has them. */
export async function deleteCards(cardIds: string[]) {
  await actionStudent();
  const list = ids.parse(cardIds);
  const removed = await db
    .delete(schema.card)
    .where(and(inArray(schema.card.id, list), inArray(schema.card.status, ['suggested', 'approved'])))
    .returning({ id: schema.card.id });
  revalidatePath('/', 'layout');
  return { deleted: removed.length };
}
