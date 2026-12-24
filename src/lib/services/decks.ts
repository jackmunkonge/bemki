import 'server-only';
import { inArray } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { ContentType } from '@/db/schema';
import { defaultDeck } from '@/lib/anki/cards';

export type DeckResolver = (courseId: string, deckPrefix: string, type: ContentType) => string;

/**
 * The deck new cards go to: the course's mapping for that content type if one
 * is set (Settings in Export), else the default `Prefix::Type`. Changing a
 * mapping affects new cards only; existing cards keep their deck.
 */
export async function deckResolver(courseIds: string[]): Promise<DeckResolver> {
  const rows = courseIds.length ? await db.select().from(schema.deckMapping).where(inArray(schema.deckMapping.courseId, courseIds)) : [];
  const map = new Map(rows.map((r) => [`${r.courseId}:${r.contentType}`, r.deck]));
  return (courseId, deckPrefix, type) => map.get(`${courseId}:${type}`) ?? defaultDeck(deckPrefix, type);
}
