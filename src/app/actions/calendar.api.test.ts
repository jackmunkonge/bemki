import { asc, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { dateInZone, timeInZone } from '@/lib/calendar/zoned';
import { makeWorld, notificationsFor, signInAs } from '@/test/fixtures';
import { moveClass, resetCalendarToken, setCalendarEnabled, setSchedule } from './calendar';

let w: Awaited<ReturnType<typeof makeWorld>>;
const zone = 'America/Sao_Paulo';
const weekly = (courseId: string) => ({ courseId, days: [4, 2], start: '15:00', end: '16:00', timeZone: zone });
const classes = (courseId: string) => db.select().from(schema.classSession).where(eq(schema.classSession.courseId, courseId)).orderBy(asc(schema.classSession.slotDate));

beforeEach(async () => {
  w = await makeWorld();
  await signInAs(w.teacher);
});

describe('setSchedule', () => {
  it('creates eight weeks of classes at the wall-clock time, and no more when repeated', async () => {
    await setSchedule(weekly(w.pt.id));
    const made = await classes(w.pt.id);
    expect(made).toHaveLength(16);
    expect(new Set(made.map((c) => c.uid)).size).toBe(16);
    for (const c of made) expect([timeInZone(c.startsAt, zone), timeInZone(c.endsAt, zone)]).toEqual(['15:00', '16:00']);
    await setSchedule(weekly(w.pt.id));
    expect(await classes(w.pt.id)).toEqual(made);
  });

  it('is for the teacher; an admin can only when the course has none', async () => {
    await signInAs(w.student);
    await expect(setSchedule(weekly(w.pt.id))).rejects.toThrow('Not allowed');
    await setSchedule(weekly(w.bemba.id));
    expect(await classes(w.bemba.id)).toHaveLength(16);
    await signInAs(w.outsider);
    await expect(setSchedule(weekly(w.pt.id))).rejects.toThrow('Not allowed');
  });

  it('rejects an end before the start, a bad time and an unknown zone', async () => {
    await expect(setSchedule({ ...weekly(w.pt.id), end: '14:00' })).rejects.toThrow();
    await expect(setSchedule({ ...weekly(w.pt.id), start: '9:00' })).rejects.toThrow();
    await expect(setSchedule({ ...weekly(w.pt.id), timeZone: 'Mars/Base' })).rejects.toThrow();
  });
});

describe('moveClass', () => {
  beforeEach(() => setSchedule(weekly(w.pt.id)));

  it('moves one class, keeping its UID and slot, bumping its sequence and telling the student', async () => {
    const [first, second] = await classes(w.pt.id);
    const move = { sessionId: first.id, date: first.slotDate, start: '18:00', end: '19:00', timeZone: zone, scope: 'one' as const };
    expect(await moveClass(move)).toEqual({ changed: true });
    const after = await classes(w.pt.id);
    expect(after).toHaveLength(16);
    expect(after[0]).toMatchObject({ id: first.id, uid: first.uid, slotDate: first.slotDate, sequence: 1, movedFrom: first.startsAt, movedBy: w.teacher.id });
    expect(timeInZone(after[0].startsAt, zone)).toBe('18:00');
    expect(after[1]).toEqual(second);
    expect(await notificationsFor(w.student.id)).toMatchObject([{ kind: 'class_moved', data: { name: 'Camila Rocha', fromAt: first.startsAt.toISOString() } }]);

    expect(await moveClass(move)).toEqual({ changed: false });
    expect((await classes(w.pt.id))[0].sequence).toBe(1);
  });

  it('moves the following classes too, keeping their dates and leaving earlier ones', async () => {
    const before = await classes(w.pt.id);
    await moveClass({ sessionId: before[1].id, date: before[1].slotDate, start: '10:00', end: '11:30', timeZone: zone, scope: 'following' });
    const after = await classes(w.pt.id);
    expect(after[0]).toEqual(before[0]);
    for (const [i, c] of after.entries()) {
      if (i === 0) continue;
      expect(c).toMatchObject({ uid: before[i].uid, sequence: 1 });
      expect([dateInZone(c.startsAt, zone), timeInZone(c.startsAt, zone), timeInZone(c.endsAt, zone)]).toEqual([before[i].slotDate, '10:00', '11:30']);
    }
    const [course] = await db.select().from(schema.course).where(eq(schema.course.id, w.pt.id));
    expect(course.schedule).toEqual({ days: [2, 4], start: '10:00', end: '11:30', timeZone: zone });
  });

  it('refuses the student and an unknown class', async () => {
    const [first] = await classes(w.pt.id);
    const move = { sessionId: first.id, date: first.slotDate, start: '18:00', end: '19:00', timeZone: zone, scope: 'one' as const };
    await expect(moveClass({ ...move, sessionId: 'nope' })).rejects.toThrow('Not found');
    await signInAs(w.student);
    await expect(moveClass(move)).rejects.toThrow('Not allowed');
    expect((await classes(w.pt.id))[0]).toEqual(first);
  });
});

it('resetCalendarToken replaces only your own token', async () => {
  const token = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0].calendarToken;
  await resetCalendarToken();
  const first = await token(w.teacher.id);
  await resetCalendarToken();
  expect(await token(w.teacher.id)).toMatch(/^\w{16}$/);
  expect(await token(w.teacher.id)).not.toBe(first);
  expect(await token(w.student.id)).toBeNull();
});

it('setCalendarEnabled is for admins', async () => {
  await expect(setCalendarEnabled(w.bemba.id, true)).rejects.toThrow('Admins only');
  await signInAs(w.student);
  await setCalendarEnabled(w.bemba.id, true);
  const [course] = await db.select().from(schema.course).where(eq(schema.course.id, w.bemba.id));
  expect(course.calendarEnabled).toBe(true);
});
