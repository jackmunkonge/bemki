import 'server-only';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { db, schema } from '@/db';
import { DEFAULT_NOTE_TYPE } from '@/lib/anki/cards';
import type { BatchResult } from '@/lib/batch/format';
import { newGuid } from '@/lib/ids';
import { deckResolver } from './decks';
import { notify } from './notifications';

export type ImportSummary = {
  screenshotsRead: number;
  cardsCreated: number;
  /** Already read: importing the same file twice changes nothing. */
  alreadyRead: number;
  /** IDs in the file that Bemki doesn't know. */
  unknown: number;
  /** Screenshots in the batch the file left out: they stay in the queue. */
  leftInQueue: number;
};

export async function importBatchResult(result: BatchResult, userId: string): Promise<ImportSummary> {
  const ids = result.screenshots.map((s) => s.id);
  const artifacts = ids.length
    ? await db
        .select({ a: schema.sourceArtifact, deckPrefix: schema.course.deckPrefix })
        .from(schema.sourceArtifact)
        .innerJoin(schema.course, eq(schema.course.id, schema.sourceArtifact.courseId))
        .where(inArray(schema.sourceArtifact.id, ids))
    : [];
  const byId = new Map(artifacts.map((r) => [r.a.id, r]));
  const summary: ImportSummary = { screenshotsRead: 0, cardsCreated: 0, alreadyRead: 0, unknown: 0, leftInQueue: 0 };
  const [batch] = await db.select().from(schema.readingBatch).where(eq(schema.readingBatch.id, result.batchId));
  const now = new Date();
  const lessonIds = new Set<string>();
  const deckFor = await deckResolver([...new Set(artifacts.map((r) => r.a.courseId))]);

  await db.transaction(async (tx) => {
    for (const shot of result.screenshots) {
      const row = byId.get(shot.id);
      if (!row) {
        summary.unknown++;
        continue;
      }
      // Re-check inside the transaction so a double submit can't create cards twice.
      const [current] = await tx
        .select({ status: schema.sourceArtifact.status })
        .from(schema.sourceArtifact)
        .where(eq(schema.sourceArtifact.id, shot.id))
        .for('update');
      if (current.status === 'read') {
        summary.alreadyRead++;
        continue;
      }
      await tx
        .update(schema.sourceArtifact)
        .set({ status: 'read', extractedText: shot.text, readAt: now, batchId: batch ? batch.id : row.a.batchId })
        .where(eq(schema.sourceArtifact.id, shot.id));
      summary.screenshotsRead++;
      if (shot.cards.length) {
        await tx.insert(schema.card).values(
          shot.cards.map((c) => ({
            guid: newGuid(),
            courseId: row.a.courseId,
            lessonId: row.a.lessonId,
            contentType: c.type,
            noteType: DEFAULT_NOTE_TYPE[c.type],
            deck: deckFor(row.a.courseId, row.deckPrefix, c.type),
            front: c.bemba,
            back: c.english,
            notes: c.notes,
            sourceArtifactId: row.a.id,
            batchId: batch?.id,
          })),
        );
        summary.cardsCreated += shot.cards.length;
        lessonIds.add(row.a.lessonId);
      }
    }
    if (batch) {
      await tx.update(schema.readingBatch).set({ importedAt: now }).where(eq(schema.readingBatch.id, batch.id));
      const left = await tx
        .select({ id: schema.sourceArtifact.id })
        .from(schema.sourceArtifact)
        .where(and(eq(schema.sourceArtifact.batchId, batch.id), ne(schema.sourceArtifact.status, 'read')));
      summary.leftInQueue = left.length;
      // Screenshots the file skipped go back to waiting so the next batch picks them up.
      if (left.length) {
        await tx
          .update(schema.sourceArtifact)
          .set({ status: 'waiting', batchId: null })
          .where(inArray(schema.sourceArtifact.id, left.map((l) => l.id)));
      }
    }
  });

  if (summary.cardsCreated > 0) {
    // The notification names the lesson when all the cards came from one.
    const [lesson] = lessonIds.size === 1 ? await db.select({ date: schema.lesson.date }).from(schema.lesson).where(inArray(schema.lesson.id, [...lessonIds])) : [];
    await notify([userId], 'cards_imported', { count: summary.cardsCreated, ...(lesson && { date: lesson.date }) }, '/inbox');
  }
  return summary;
}

export type ImportPreview = { read: number; total: number; cards: number; missing: number; unknown: number };

/** What importing the file would do, without saving anything. */
export async function previewBatchResult(result: BatchResult): Promise<ImportPreview> {
  const ids = [...new Set(result.screenshots.map((s) => s.id))];
  const [known, inBatch] = await Promise.all([
    ids.length ? db.select({ id: schema.sourceArtifact.id, status: schema.sourceArtifact.status }).from(schema.sourceArtifact).where(inArray(schema.sourceArtifact.id, ids)) : [],
    db.select({ id: schema.sourceArtifact.id }).from(schema.sourceArtifact).where(and(eq(schema.sourceArtifact.batchId, result.batchId), ne(schema.sourceArtifact.status, 'read'))),
  ]);
  const unread = new Set(known.filter((k) => k.status !== 'read').map((k) => k.id));
  const missing = inBatch.filter((b) => !ids.includes(b.id)).length;
  const cards = ids.filter((id) => unread.has(id)).reduce((n, id) => n + result.screenshots.find((s) => s.id === id)!.cards.length, 0);
  return { read: unread.size, total: unread.size + missing, cards, missing, unknown: ids.length - known.length };
}
