'use server';
import { and, eq, gte, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { dateInZone, TIME_RE, zonedToUtc } from '@/lib/calendar/zoned';
import { isValidTimeZone } from '@/lib/dates';
import { token } from '@/lib/ids';
import { canEditClasses, ensureSessions, sessionById } from '@/lib/services/calendar';
import { courseMembersExcept, notify } from '@/lib/services/notifications';
import { actionAdmin, actionUser } from '@/lib/session';

const time = z.string().regex(TIME_RE);
const zone = z.string().refine(isValidTimeZone);

const scheduleInput = z
  .object({
    courseId: z.string(),
    days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
    start: time,
    end: time,
    timeZone: zone,
  })
  .refine((v) => v.end > v.start, { path: ['end'] });

/** Sets a course's weekly class pattern. Classes already created keep their times. */
export async function setSchedule(input: z.input<typeof scheduleInput>) {
  const user = await actionUser();
  const data = scheduleInput.parse(input);
  if (!(await canEditClasses(user, data.courseId))) throw new Error('Not allowed');
  const schedule = { days: [...new Set(data.days)].sort(), start: data.start, end: data.end, timeZone: data.timeZone };
  const [course] = await db
    .update(schema.course)
    .set({ schedule, calendarEnabled: true })
    .where(eq(schema.course.id, data.courseId))
    .returning();
  await ensureSessions(course);
  revalidatePath('/', 'layout');
}

const moveInput = z
  .object({
    sessionId: z.string(),
    date: z.iso.date(),
    start: time,
    end: time,
    timeZone: zone,
    scope: z.enum(['one', 'following']),
  })
  .refine((v) => v.end > v.start, { path: ['end'] });

/**
 * Moves a class. The class keeps its UID and bumps its sequence, so every
 * subscribed calendar moves the event. "Every class from now" also changes the
 * times of the later classes and of the weekly schedule; their dates stay.
 */
export async function moveClass(input: z.input<typeof moveInput>) {
  const user = await actionUser();
  const data = moveInput.parse(input);
  const s = await sessionById(data.sessionId);
  if (!s) throw new Error('Not found');
  if (!(await canEditClasses(user, s.courseId))) throw new Error('Not allowed');
  const startsAt = zonedToUtc(data.date, data.start, data.timeZone);
  const endsAt = zonedToUtc(data.date, data.end, data.timeZone);
  if (startsAt.getTime() === s.startsAt.getTime() && endsAt.getTime() === s.endsAt.getTime() && data.scope === 'one') return { changed: false };
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(schema.classSession)
      .set({ startsAt, endsAt, sequence: s.sequence + 1, movedFrom: s.startsAt, movedBy: user.id, movedAt: now })
      .where(eq(schema.classSession.id, s.id));

    if (data.scope === 'following') {
      const [course] = await tx.select().from(schema.course).where(eq(schema.course.id, s.courseId));
      if (course.schedule) {
        await tx
          .update(schema.course)
          .set({ schedule: { ...course.schedule, start: data.start, end: data.end, timeZone: data.timeZone } })
          .where(eq(schema.course.id, course.id));
      }
      const later = await tx
        .select()
        .from(schema.classSession)
        .where(and(eq(schema.classSession.courseId, s.courseId), gte(schema.classSession.startsAt, s.startsAt), isNull(schema.classSession.cancelledAt)));
      for (const l of later) {
        if (l.id === s.id) continue;
        const day = dateInZone(l.startsAt, data.timeZone);
        await tx
          .update(schema.classSession)
          .set({ startsAt: zonedToUtc(day, data.start, data.timeZone), endsAt: zonedToUtc(day, data.end, data.timeZone), sequence: l.sequence + 1 })
          .where(eq(schema.classSession.id, l.id));
      }
    }
  });

  const others = await courseMembersExcept(s.courseId, user.id);
  await notify(others, 'class_moved', { name: user.name, fromAt: s.startsAt.toISOString(), toAt: startsAt.toISOString() }, '/calendar', `class_moved:${s.id}`);
  revalidatePath('/', 'layout');
  return { changed: true };
}

/** A new feed token: the old feed URL stops working at once. */
export async function resetCalendarToken() {
  const user = await actionUser();
  await db.update(schema.user).set({ calendarToken: token(16) }).where(eq(schema.user.id, user.id));
  revalidatePath('/calendar');
}

export async function setCalendarEnabled(courseId: string, enabled: boolean) {
  await actionAdmin();
  const [course] = await db.update(schema.course).set({ calendarEnabled: enabled }).where(eq(schema.course.id, courseId)).returning();
  await ensureSessions(course);
  revalidatePath('/', 'layout');
}
