import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { createT } from '@/lib/i18n/core';
import { en } from '@/lib/i18n/en';
import { makeWorld } from '@/test/fixtures';
import { homeworkAbout, homeworkList, memberNames } from './homework';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
});

const add = async (courseId: string, title: string, dueDate: string, status: 'not_started' | 'in_progress' | 'done' = 'not_started') =>
  (await db.insert(schema.homework).values({ courseId, title, instructions: '', dueDate, status, createdBy: w.teacher.id }).returning())[0];

it('lists one class: open by due date, finished with when it was last handed in', async () => {
  await add(w.pt.id, 'later', '2026-01-09');
  await add(w.pt.id, 'sooner', '2025-12-26', 'in_progress');
  await add(w.bemba.id, 'other class', '2025-12-24');
  const done = await add(w.pt.id, 'done', '2025-12-18', 'done');
  await add(w.pt.id, 'ticked off', '2025-12-17', 'done');
  const [, last] = await db
    .insert(schema.submission)
    .values([new Date('2025-12-17T10:00:00Z'), new Date('2025-12-18T10:00:00Z')].map((submittedAt) => ({ homeworkId: done.id, userId: w.student.id, note: 'x', submittedAt })))
    .returning();

  const list = await homeworkList([w.pt.id]);
  expect(list.open.map((h) => h.title)).toEqual(['sooner', 'later']);
  expect(list.doneCount).toBe(2);
  expect(list.done.find((d) => d.hw.id === done.id)!.handedInAt).toEqual(last.submittedAt);
  expect(list.done.find((d) => d.hw.title === 'ticked off')!.handedInAt).toBeNull();
  expect(await homeworkList([])).toEqual({ open: [], done: [], doneCount: 0 });
});

it('says who homework is for', async () => {
  const t = createT(en, 'en');
  expect(await memberNames(w.pt.id, 'teacher')).toHaveLength(1);
  expect(await memberNames(w.bemba.id, 'teacher')).toHaveLength(0);
  expect(homeworkAbout(t, 'Portuguese', { teacher: false, teacherName: 'Camila', students: [] })).toBe('For your Portuguese class with Camila');
  expect(homeworkAbout(t, 'Portuguese', { teacher: false, teacherName: null, students: [] })).toBe('For your Portuguese class');
  expect(homeworkAbout(t, 'Portuguese', { teacher: true, teacherName: 'Camila', students: ['Theo'] })).toBe('For Theo’s Portuguese class');
});
