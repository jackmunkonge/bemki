import { expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeCard, makeLesson, makeScreenshot, makeWorld } from '@/test/fixtures';
import { cardCountsByCourse, draftQueue, homeworkDue, lastExport, monthItems, readingQueue, suggestedQueue, teacherHomework } from './dashboard';

it('counts cards by course, Portuguese first, and queues the suggested ones newest lesson first', async () => {
  const { pt, bemba } = await makeWorld();
  const lesson = await makeLesson(bemba.id, '2025-12-20');
  await makeCard(bemba.id, { front: 'amenshi', lessonId: lesson.id, createdAt: new Date('2025-12-02') });
  await makeCard(pt.id, { createdAt: new Date('2025-12-01') });
  await makeCard(pt.id, { noteType: 'cloze', createdAt: new Date('2025-12-03') });
  const ids = [pt.id, bemba.id];
  expect(await cardCountsByCourse(ids, 'suggested')).toEqual({ total: 3, byCourse: [{ code: 'pt-br', n: 2 }, { code: 'bemba', n: 1 }] });
  expect(await cardCountsByCourse(ids, 'approved')).toEqual({ total: 0, byCourse: [] });
  const older = await makeLesson(pt.id, '2025-12-01');
  await makeCard(pt.id, { front: 'older', lessonId: older.id });
  const queue = await suggestedQueue(ids);
  expect(queue.filter((c) => ['amenshi', 'older'].includes(c.front)).map((c) => c.front)).toEqual(['amenshi', 'older']);
  expect(await suggestedQueue([bemba.id])).toMatchObject([{ front: 'amenshi', code: 'bemba' }]);
  expect(await suggestedQueue(ids, 1)).toHaveLength(1);
  expect(await suggestedQueue([])).toEqual([]);
});

it('lists open homework by due date and counts all of it', async () => {
  const { pt } = await makeWorld();
  const add = (title: string, dueDate: string, status: 'not_started' | 'done' = 'not_started') => db.insert(schema.homework).values({ courseId: pt.id, title, dueDate, status });
  await add('in 7 days', '2025-12-30');
  await add('in 6 days', '2025-12-29');
  await add('today', '2025-12-23');
  await add('finished', '2025-12-23', 'done');
  await add('old', '2025-12-01', 'done');
  const due = await homeworkDue([pt.id], 2);
  expect(due.items.map((i) => i.title)).toEqual(['today', 'in 6 days']);
  expect(due.open).toBe(3);
  expect(await homeworkDue([])).toEqual({ items: [], open: 0 });
  const forTeacher = await teacherHomework([pt.id], '2025-12-23');
  expect(forTeacher.map((i) => i.hw.title)).not.toContain('old');
  expect(forTeacher).toHaveLength(4);
});

it('shows the reading queue, oldest first, and the last export', async () => {
  const { pt, bemba } = await makeWorld();
  const lesson = await makeLesson(bemba.id);
  await makeScreenshot(bemba.id, lesson.id, { createdAt: new Date('2025-12-02') });
  const oldest = await makeScreenshot(bemba.id, lesson.id, { createdAt: new Date('2025-12-01') });
  await makeScreenshot(bemba.id, lesson.id, { status: 'read', createdAt: new Date('2025-11-01') });
  expect(await readingQueue([bemba.id], 1)).toMatchObject({ count: 2, previews: [{ id: oldest.id }] });
  expect(await readingQueue([pt.id])).toEqual({ count: 0, previews: [] });

  expect(await lastExport('bemba')).toBeNull();
  await db.insert(schema.exportJob).values([
    { cardCount: 1, createdAt: new Date('2025-12-01') },
    { cardCount: 2, byCourse: { 'pt-br': 2 }, createdAt: new Date('2025-12-02') },
  ]);
  expect((await lastExport('pt-br'))?.cardCount).toBe(2);
  // The first exports didn't say which class they were for, so they count for both.
  expect((await lastExport('bemba'))?.cardCount).toBe(1);
});

it('queues a teacher\'s drafts, newest lesson first, and says what became of the month\'s items', async () => {
  const { pt, bemba } = await makeWorld();
  const [older, newer, november] = [await makeLesson(pt.id, '2025-12-18'), await makeLesson(pt.id, '2025-12-23'), await makeLesson(pt.id, '2025-11-27')];
  const add = async (lessonId: string, text: string, status: 'draft' | 'ready', card?: 'suggested' | 'approved' | 'exported') => {
    const [e] = await db.insert(schema.contentEntry).values({ lessonId, type: 'vocab', text, translation: 'x', status }).returning();
    if (card) await makeCard(pt.id, { contentEntryId: e.id, status: card });
  };
  await add(older.id, 'old draft', 'draft');
  await add(newer.id, 'new draft', 'draft');
  await add(newer.id, 'waiting', 'ready', 'suggested');
  await add(newer.id, 'approved', 'ready', 'approved');
  await add(older.id, 'in Anki', 'ready', 'exported');
  await add(november.id, 'last month', 'draft');
  const queue = await draftQueue([pt.id], 2);
  expect(queue.items.map((d) => [d.text, d.date])).toEqual([
    ['new draft', '2025-12-23'],
    ['old draft', '2025-12-18'],
  ]);
  expect(queue.total).toBe(3);
  expect(await monthItems([pt.id], '2025-12')).toEqual({ approved: 2, waiting: 1, drafts: 2 });
  expect(await monthItems([bemba.id], '2025-12')).toEqual({ approved: 0, waiting: 0, drafts: 0 });
  expect(await draftQueue([])).toEqual({ items: [], total: 0 });
});
