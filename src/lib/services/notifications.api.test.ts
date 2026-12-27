import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeCard, makeLesson, makeWorld, notificationsFor } from '@/test/fixtures';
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

const none = { classes: [], current: null };

it("writes notifications in the reader's language and time zone", async () => {
  await notify([w.student.id, w.teacher.id], 'class_moved', { name: 'Camila Rocha', fromAt: '2025-12-25T18:00:00Z', toAt: '2025-12-27T01:00:00Z' }, '/calendar');
  request.cookies.set('tz', 'America/Sao_Paulo');
  const [en] = await notificationItems(w.student, 10, none);
  expect(en).toMatchObject({ text: 'Camila moved a class from Thu 25 Dec to Fri 26 Dec', detail: '22:00', unread: true, href: '/calendar' });
  const [pt] = await notificationItems(w.teacher, 10, none);
  expect(pt.text).not.toBe(en.text);
  expect(pt.text).toContain('26 dez');
});

it('gives the times when a class moves within its day', async () => {
  const [s] = await db
    .insert(schema.classSession)
    .values({ uid: 'u1', courseId: w.pt.id, slotDate: '2025-12-25', startsAt: new Date('2025-12-25T19:00:00Z'), endsAt: new Date('2025-12-25T20:00:00Z') })
    .returning();
  await notify([w.student.id], 'class_moved', { name: 'Camila', fromAt: '2025-12-25T18:00:00Z', toAt: '2025-12-25T19:00:00Z' }, '/calendar', `class_moved:${s.id}`);
  request.cookies.set('tz', 'America/Sao_Paulo');
  const [n] = await notificationItems(w.student, 10, none);
  expect(n).toMatchObject({ text: 'Camila moved a class from Thu 25 Dec, 15:00 to Thu 25 Dec, 16:00', detail: '16:00 to 17:00', course: 'pt-br' });
});

it('says which class each one belongs to, and switches when it is the other one', async () => {
  const lesson = await makeLesson(w.pt.id);
  const [hw] = await db.insert(schema.homework).values({ courseId: w.pt.id, title: 'Read', dueDate: '2025-12-26' }).returning();
  await makeCard(w.pt.id, { lessonId: lesson.id });
  await notify([w.student.id], 'lesson_content', { name: 'Camila', count: 2, date: '2025-12-23' }, `/lessons/${lesson.id}`);
  await notify([w.student.id], 'homework_set', { name: 'Camila', title: 'Read' }, `/homework/${hw.id}`);
  await notify([w.student.id], 'cards_imported', { count: 3, date: '2025-12-15' }, '/inbox');
  await notify([w.student.id], 'feedback_status', { summary: 'Sort', status: 'planned', type: 'feature' }, '/notifications');
  const classes = [w.pt, w.bemba].map((c) => ({ id: c.id, code: c.code, deckPrefix: c.deckPrefix, name: c.code === 'pt-br' ? 'Camila' : null }));
  const items = await notificationItems(w.student, 10, { classes, current: classes[1] });
  const by = (kind: string) => items.find((i) => i.kind === kind);
  expect(by('lesson_content')).toMatchObject({ course: 'pt-br', detail: '1 is ready in your inbox', switchTo: { code: 'pt-br', name: 'Camila' } });
  expect(by('homework_set')).toMatchObject({ detail: 'Due Fri 26 Dec', switchTo: { code: 'pt-br' } });
  expect(by('cards_imported')).toMatchObject({ course: 'bemba', detail: 'From the lesson of Mon 15 Dec', switchTo: null });
  expect(by('feedback_status')).toMatchObject({ course: null, detail: 'Feature request', switchTo: null });
});
