'use server';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { isCloze } from '@/lib/anki/cards';
import { mergeSurvivor, mergeText } from '@/lib/anki/dedupe';
import { actionStudent, userCourses } from '@/lib/session';

const noteType = z.enum(['basic', 'basic-reversed', 'basic-typein', 'cloze']);
const ids = z.array(z.string()).min(1).max(500);
/** Anki tags have no spaces; `::` makes a hierarchy. */
const tag = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .transform((t) => t.replace(/\s+/g, '_'));
const tags = z.array(tag).max(30).transform((ts) => [...new Set(ts)]);
const deck = z.string().trim().min(1).max(200).regex(/^[^"]+$/);

const cardEdit = z.object({
  front: z.string().trim().min(1).max(4000),
  back: z.string().trim().max(4000),
  notes: z.string().trim().max(4000),
  noteType,
  deck,
  tags: tags.default([]),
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

/** Undo for an approval: the cards wait for approval again. A card Anki has ever had stays as it is. */
export async function unapproveCards(cardIds: string[]) {
  const user = await actionStudent();
  const list = ids.parse(cardIds);
  const courseIds = (await userCourses(user.id)).map((c) => c.id);
  const back = await db
    .update(schema.card)
    .set({ status: 'suggested', approvedAt: null })
    .where(and(inArray(schema.card.id, list), inArray(schema.card.courseId, courseIds), eq(schema.card.status, 'approved'), isNull(schema.card.exportedAt)))
    .returning({ id: schema.card.id });
  revalidatePath('/', 'layout');
  return { restored: back.length };
}

/** Sets the note type of several cards. A changed exported card goes back to the backlog, so Anki gets it. */
export async function setCardsNoteType(cardIds: string[], type: string) {
  await actionStudent();
  const nt = noteType.parse(type);
  const list = ids.parse(cardIds);
  const cards = await db.select({ id: schema.card.id, front: schema.card.front, noteType: schema.card.noteType, status: schema.card.status }).from(schema.card).where(inArray(schema.card.id, list));
  const ok = cards.filter((c) => nt !== 'cloze' || isCloze(c.front));
  for (const c of ok.filter((c) => c.noteType !== nt)) {
    await db
      .update(schema.card)
      .set({ noteType: nt, status: c.status === 'exported' ? 'approved' : c.status })
      .where(eq(schema.card.id, c.id));
  }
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

/** Adds tags to several cards. A changed exported card goes back to the backlog, so Anki gets it. */
export async function addTagsToCards(cardIds: string[], newTags: string[]) {
  await actionStudent();
  const list = ids.parse(cardIds);
  const add = tags.parse(newTags);
  const cards = await db.select({ id: schema.card.id, tags: schema.card.tags, status: schema.card.status }).from(schema.card).where(inArray(schema.card.id, list));
  for (const c of cards) {
    const next = [...new Set([...c.tags, ...add])];
    if (next.length === c.tags.length) continue;
    await db
      .update(schema.card)
      .set({ tags: next, status: c.status === 'exported' ? 'approved' : c.status })
      .where(eq(schema.card.id, c.id));
  }
  revalidatePath('/', 'layout');
  return { changed: cards.length };
}

/** Moves several cards to one deck. */
export async function setCardsDeck(cardIds: string[], deckName: string) {
  await actionStudent();
  const list = ids.parse(cardIds);
  const name = deck.parse(deckName);
  const cards = await db.select({ id: schema.card.id, status: schema.card.status, deck: schema.card.deck }).from(schema.card).where(inArray(schema.card.id, list));
  for (const c of cards.filter((c) => c.deck !== name)) {
    await db
      .update(schema.card)
      .set({ deck: name, status: c.status === 'exported' ? 'approved' : c.status })
      .where(eq(schema.card.id, c.id));
  }
  revalidatePath('/', 'layout');
  return { changed: cards.length };
}

/**
 * Merges duplicate cards into one. The card Anki already has survives (its GUID
 * is in Anki), else the oldest. Its back, notes and tags gain whatever the
 * others add, and the others are removed. Exported cards are never removed,
 * since Anki has them.
 */
export async function mergeCards(cardIds: string[]) {
  await actionStudent();
  const list = ids.parse(cardIds);
  const cards = await db.select().from(schema.card).where(inArray(schema.card.id, list));
  if (cards.length < 2) return { merged: 0 };
  if (new Set(cards.map((c) => c.courseId)).size > 1) throw new Error('Cards from different courses');
  const keep = mergeSurvivor(cards);
  const others = cards.filter((c) => c.id !== keep.id);
  const back = keep.back.trim() ? keep.back : (others.find((o) => o.back.trim())?.back ?? '');
  const extraBacks = others.map((o) => o.back).filter((b) => b.trim() && b.trim().toLowerCase() !== back.trim().toLowerCase());
  const notes = mergeText(keep.notes, ...others.map((o) => o.notes), ...extraBacks);
  const mergedTags = [...new Set([...keep.tags, ...others.flatMap((o) => o.tags)])];
  const changed = back !== keep.back || notes !== keep.notes || mergedTags.length !== keep.tags.length;
  await db
    .update(schema.card)
    .set({ back, notes, tags: mergedTags, status: changed && keep.status === 'exported' ? 'approved' : keep.status })
    .where(eq(schema.card.id, keep.id));
  const removable = others.filter((o) => o.status !== 'exported').map((o) => o.id);
  if (removable.length) await db.delete(schema.card).where(inArray(schema.card.id, removable));
  revalidatePath('/', 'layout');
  return { merged: removable.length, keptId: keep.id };
}
