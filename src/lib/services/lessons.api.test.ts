import { expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeCard, makeLesson, makeScreenshot, makeWorld } from '@/test/fixtures';
import { getOrCreateLesson, listLessons } from './lessons';

it('makes one lesson per course and date, even when asked twice at once', async () => {
  const { pt, bemba, teacher } = await makeWorld();
  const [a, b] = await Promise.all([1, 2].map(() => getOrCreateLesson(pt.id, '2025-12-23', teacher.id)));
  expect(a.id).toBe(b.id);
  expect((await getOrCreateLesson(bemba.id, '2025-12-23', teacher.id)).id).not.toBe(a.id);
});

it('lists newest first, with counts, and calls a lesson reviewed when nothing waits', async () => {
  const { pt, bemba } = await makeWorld();
  const older = await makeLesson(pt.id, '2025-12-16');
  const newer = await makeLesson(bemba.id, '2025-12-23');
  await db.insert(schema.contentEntry).values([
    { lessonId: older.id, type: 'vocab', text: 'a', status: 'ready' },
    { lessonId: older.id, type: 'vocab', text: 'b' },
    { lessonId: older.id, type: 'idiom', text: 'c', status: 'ready' },
  ]);
  await makeCard(pt.id, { lessonId: older.id, status: 'approved' });
  await makeScreenshot(bemba.id, newer.id);
  await makeScreenshot(bemba.id, newer.id, { status: 'read' });
  await makeCard(bemba.id, { lessonId: newer.id });

  expect(await listLessons([pt.id, bemba.id])).toMatchObject([
    { id: newer.id, courseCode: 'bemba', reviewed: false, screenshots: 2, screenshotsWaiting: 1, cards: 1, cardsSuggested: 1 },
    { id: older.id, courseCode: 'pt-br', reviewed: true, entries: 3, drafts: 1, entryCounts: { vocab: 2, idiom: 1 }, cards: 1, cardsSuggested: 0 },
  ]);
  expect((await listLessons([pt.id])).map((l) => l.id)).toEqual([older.id]);
  expect(await listLessons([pt.id, bemba.id], 1)).toHaveLength(1);
  expect(await listLessons([])).toEqual([]);
});
