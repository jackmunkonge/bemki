import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeWorld } from '@/test/fixtures';
import { calendarCourses, canEditClasses, ensureCalendarToken, ensureSessions, feedUrl, nextClass, pastClasses } from './calendar';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
});

const HOUR = 3600_000;
const addClass = async (slotDate: string, startHours: number, cancelled = false) => {
  const startsAt = new Date(Date.now() + startHours * HOUR);
  const [s] = await db
    .insert(schema.classSession)
    .values({ uid: `uid-${slotDate}`, courseId: w.pt.id, slotDate, startsAt, endsAt: new Date(startsAt.getTime() + HOUR), cancelledAt: cancelled ? new Date() : null })
    .returning();
  return s;
};

it('finds the next class, counting one still running and skipping cancelled ones', async () => {
  const past = await addClass('2025-01-01', -48);
  await addClass('2025-01-02', -24, true);
  await addClass('2025-01-04', 0.2, true);
  const running = await addClass('2025-01-03', -0.5);
  await addClass('2025-01-05', 24);
  expect((await nextClass([w.pt.id]))?.id).toBe(running.id);
  expect((await pastClasses([w.pt.id], 5)).map((c) => c.id)).toEqual([past.id]);
  expect(await nextClass([])).toBeNull();
  expect(await nextClass([w.bemba.id])).toBeNull();
});

it('makes no classes while the calendar is off or has no schedule', async () => {
  const schedule = { days: [2], start: '15:00', end: '16:00', timeZone: 'UTC' };
  await ensureSessions({ id: w.pt.id, calendarEnabled: false, schedule });
  await ensureSessions({ id: w.pt.id, calendarEnabled: true, schedule: null });
  expect(await db.select().from(schema.classSession)).toHaveLength(0);
});

it('lists only your courses, Portuguese first', async () => {
  expect((await calendarCourses(w.student.id)).map((c) => c.code)).toEqual(['pt-br', 'bemba']);
  expect((await calendarCourses(w.teacher.id)).map((c) => c.code)).toEqual(['pt-br']);
});

it('lets the teacher edit classes, and an admin only without one', async () => {
  expect(await canEditClasses(w.teacher, w.pt.id)).toBe(true);
  expect(await canEditClasses(w.student, w.pt.id)).toBe(false);
  expect(await canEditClasses(w.student, w.bemba.id)).toBe(true);
  expect(await canEditClasses({ ...w.student, isAdmin: false }, w.bemba.id)).toBe(false);
  expect(await canEditClasses(w.outsider, w.pt.id)).toBe(false);
});

it('makes the feed token once', async () => {
  const token = await ensureCalendarToken(w.student);
  expect(await ensureCalendarToken({ ...w.student, calendarToken: token })).toBe(token);
  expect(feedUrl(token)).toBe(`http://localhost:3000/cal/${token}.ics`);
});
