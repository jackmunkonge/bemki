import { expect, it } from 'vitest';
import { notify, unreadCount } from '@/lib/services/notifications';
import { makeWorld, notificationsFor, signInAs } from '@/test/fixtures';
import { markNotificationsRead } from './notifications';

it("marks the given notifications, or all of them, and never someone else's", async () => {
  const { student, teacher } = await makeWorld();
  await notify([student.id, teacher.id], 'homework_set', { title: 'One' }, '/homework/1');
  await notify([student.id, student.id], 'homework_set', { title: 'Two' }, '/homework/2');
  await signInAs(student);
  const [mine] = await notificationsFor(student.id);
  const [theirs] = await notificationsFor(teacher.id);
  expect(await unreadCount(student.id)).toBe(2);
  await markNotificationsRead([mine.id, theirs.id]);
  expect(await unreadCount(student.id)).toBe(1);
  await markNotificationsRead();
  expect(await unreadCount(student.id)).toBe(0);
  expect(await unreadCount(teacher.id)).toBe(1);
});
