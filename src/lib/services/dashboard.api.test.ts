import { expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeCard, makeLesson, makeScreenshot, makeWorld } from '@/test/fixtures';
import { cardCountsByCourse, homeworkDue, lastExport, latestSuggestedCard, readingQueue, teacherHomework } from './dashboard';

it('counts cards by course, Portuguese first, and shows the latest that is not cloze', async () => {
  const { pt, bemba } = await makeWorld();
  await makeCard(bemba.id, { front: 'amenshi', createdAt: new Date('2025-12-02') });
  await makeCard(pt.id, { createdAt: new Date('2025-12-01') });
  await makeCard(pt.id, { noteType: 'cloze', createdAt: new Date('2025-12-03') });
  const ids = [pt.id, bemba.id];
  expect(await cardCountsByCourse(ids, 'suggested')).toEqual({ total: 3, byCourse: [{ code: 'pt-br', n: 2 }, { code: 'bemba', n: 1 }] });
  expect(await cardCountsByCourse(ids, 'approved')).toEqual({ total: 0, byCourse: [] });
  expect(await latestSuggestedCard(ids)).toMatchObject({ front: 'amenshi', code: 'bemba' });
  expect(await latestSuggestedCard([])).toBeNull();
});

it('lists open homework by due date and counts the next seven days', async () => {
  const { pt } = await makeWorld();
  const add = (title: string, dueDate: string, status: 'not_started' | 'done' = 'not_started') => db.insert(schema.homework).values({ courseId: pt.id, title, dueDate, status });
  await add('in 7 days', '2025-12-30');
  await add('in 6 days', '2025-12-29');
  await add('today', '2025-12-23');
  await add('finished', '2025-12-23', 'done');
  await add('old', '2025-12-01', 'done');
  const due = await homeworkDue([pt.id], '2025-12-23', 2);
  expect(due.items.map((i) => i.hw.title)).toEqual(['today', 'in 6 days']);
  expect(due.dueThisWeek).toBe(2);
  const forTeacher = await teacherHomework([pt.id], '2025-12-23');
  expect(forTeacher.map((i) => i.hw.title)).not.toContain('old');
  expect(forTeacher).toHaveLength(4);
});

it('shows the reading queue, oldest first, and the last export', async () => {
  const { bemba } = await makeWorld();
  const lesson = await makeLesson(bemba.id);
  await makeScreenshot(bemba.id, lesson.id, { createdAt: new Date('2025-12-02') });
  const oldest = await makeScreenshot(bemba.id, lesson.id, { createdAt: new Date('2025-12-01') });
  await makeScreenshot(bemba.id, lesson.id, { status: 'read', createdAt: new Date('2025-11-01') });
  expect(await readingQueue(1)).toMatchObject({ count: 2, oldest: oldest.createdAt, previews: [{ id: oldest.id }] });

  expect(await lastExport()).toBeNull();
  await db.insert(schema.exportJob).values([
    { cardCount: 1, createdAt: new Date('2025-12-01') },
    { cardCount: 2, createdAt: new Date('2025-12-02') },
  ]);
  expect((await lastExport())?.cardCount).toBe(2);
});
