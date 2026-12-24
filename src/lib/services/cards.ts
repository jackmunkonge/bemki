import 'server-only';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { ContentEntry } from '@/db/schema';
import { cardFieldsFromEntry, DEFAULT_NOTE_TYPE } from '@/lib/anki/cards';
import { newGuid } from '@/lib/ids';
import { deckResolver } from './decks';

/**
 * Keeps a lesson entry's suggested card in step with the entry:
 * - ready entry, no card: create a suggested card
 * - ready entry, card still suggested: refresh its fields from the entry
 * - draft entry, card still suggested: remove the card
 * Once the student has approved or exported a card, it is theirs and the
 * entry no longer changes it.
 */
export async function syncCardForEntry(entry: ContentEntry) {
  const [existing] = await db.select().from(schema.card).where(eq(schema.card.contentEntryId, entry.id));
  if (entry.status === 'draft') {
    if (existing?.status === 'suggested') await db.delete(schema.card).where(eq(schema.card.id, existing.id));
    return;
  }
  const fields = cardFieldsFromEntry(entry);
  if (existing) {
    if (existing.status === 'suggested') {
      await db.update(schema.card).set({ ...fields, contentType: entry.type }).where(eq(schema.card.id, existing.id));
    }
    return;
  }
  const [lesson] = await db
    .select({ courseId: schema.lesson.courseId, deckPrefix: schema.course.deckPrefix })
    .from(schema.lesson)
    .innerJoin(schema.course, eq(schema.course.id, schema.lesson.courseId))
    .where(eq(schema.lesson.id, entry.lessonId));
  const deckFor = await deckResolver([lesson.courseId]);
  await db.insert(schema.card).values({
    guid: newGuid(),
    courseId: lesson.courseId,
    lessonId: entry.lessonId,
    noteType: DEFAULT_NOTE_TYPE[entry.type],
    deck: deckFor(lesson.courseId, lesson.deckPrefix, entry.type),
    contentType: entry.type,
    contentEntryId: entry.id,
    ...fields,
  });
}
