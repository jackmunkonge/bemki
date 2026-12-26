import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeWorld, notificationsFor } from '@/test/fixtures';
import { request } from '@/test/request';
import { homeworkReminders, markRead, notificationItems, notify } from './notifications';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
});

it('starts a new notification once the grouped one has been read', async () => {
  const add = (count: number) => notify([w.student.id], 'lesson_content', { name: 'Camila', count, date: '2025-12-23' }, '/lessons/1', 'lesson:1');
  await add(1);
  await add(2);
  await markRead(w.student.id);
  await add(4);
  expect((await notificationsFor(w.student.id)).map((n) => n.data.count).sort()).toEqual([3, 4]);
});

it('reminds a student once per due date about unfinished homework due today or tomorrow', async () => {
  const due = (title: string, dueDate: string, status: 'not_started' | 'done' = 'not_started') =>
    db.insert(schema.homework).values({ courseId: w.pt.id, title, dueDate, status });
  await due('today', '2025-12-31');
  await due('tomorrow', '2026-01-01');
  await due('later', '2026-01-02');
  await due('overdue', '2025-12-30');
  await due('finished', '2025-12-31', 'done');
  await homeworkReminders(w.student, '2025-12-31');
  await markRead(w.student.id);
  await homeworkReminders(w.student, '2025-12-31');
  expect((await notificationsFor(w.student.id)).map((n) => n.data.title).sort()).toEqual(['today', 'tomorrow']);

  await db.update(schema.homework).set({ dueDate: '2026-01-01' });
  await homeworkReminders(w.student, '2026-01-01');
  expect((await notificationsFor(w.student.id)).filter((n) => n.data.title === 'today')).toHaveLength(2);
  await homeworkReminders(w.teacher, '2025-12-31');
  expect(await notificationsFor(w.teacher.id)).toHaveLength(0);
});

it("writes notifications in the reader's language and time zone", async () => {
  await notify([w.student.id, w.teacher.id], 'class_moved', { name: 'Camila', fromAt: '2025-12-25T18:00:00Z', toAt: '2025-12-27T01:00:00Z' }, '/calendar');
  request.cookies.set('tz', 'America/Sao_Paulo');
  const [en] = await notificationItems(w.student, 10);
  expect(en).toMatchObject({ text: 'Camila moved a class from Thu 25 Dec, 15:00 to Fri 26 Dec, 22:00', unread: true, href: '/calendar' });
  const [pt] = await notificationItems(w.teacher, 10);
  expect(pt.text).not.toBe(en.text);
  expect(pt.text).toContain('22:00');
});
