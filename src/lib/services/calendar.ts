import 'server-only';
import { and, asc, desc, eq, gt, gte, inArray, isNull, lte, ne } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { ClassSession, Course, CourseCode, Locale, User } from '@/db/schema';
import { buildIcs, type IcsEvent } from '@/lib/calendar/ics';
import { SCHEDULE_HORIZON_DAYS, slotDates } from '@/lib/calendar/schedule';
import { dateInZone, zonedToUtc } from '@/lib/calendar/zoned';
import { todayISO } from '@/lib/dates';
import { dictionaries } from '@/lib/i18n/server';
import { createT } from '@/lib/i18n/core';
import { token } from '@/lib/ids';

/** A class's calendar UID. Made once when the class is created and never changed. */
export function newClassUid() {
  return `class-${crypto.randomUUID()}@bemki`;
}

/**
 * Creates the classes the weekly schedule gives for the coming weeks. Safe to
 * run on every page load: a slot that already has a class (moved or not) is
 * left alone.
 */
export async function ensureSessions(course: Pick<Course, 'id' | 'calendarEnabled' | 'schedule'>) {
  const s = course.schedule;
  if (!course.calendarEnabled || !s || s.days.length === 0) return;
  const today = dateInZone(new Date(), s.timeZone);
  const dates = slotDates(s, today, SCHEDULE_HORIZON_DAYS);
  if (dates.length === 0) return;
  await db
    .insert(schema.classSession)
    .values(
      dates.map((d) => ({
        uid: newClassUid(),
        courseId: course.id,
        slotDate: d,
        startsAt: zonedToUtc(d, s.start, s.timeZone),
        endsAt: zonedToUtc(d, s.end, s.timeZone),
      })),
    )
    .onConflictDoNothing({ target: [schema.classSession.courseId, schema.classSession.slotDate] });
}

export type CalendarCourse = Pick<Course, 'id' | 'code' | 'calendarEnabled' | 'schedule'> & { role: 'student' | 'teacher' };

/** The user's courses, each with its calendar setting, after topping up their classes. */
export async function calendarCourses(userId: string): Promise<CalendarCourse[]> {
  const rows = await db
    .select({ id: schema.course.id, code: schema.course.code, calendarEnabled: schema.course.calendarEnabled, schedule: schema.course.schedule, role: schema.courseMembership.role })
    .from(schema.courseMembership)
    .innerJoin(schema.course, eq(schema.course.id, schema.courseMembership.courseId))
    .where(eq(schema.courseMembership.userId, userId))
    .orderBy(schema.course.code);
  await Promise.all(rows.map(ensureSessions));
  return rows.sort((a, b) => (a.code === 'pt-br' ? -1 : b.code === 'pt-br' ? 1 : 0));
}

/** Who else is in a course, for "with Camila Rocha" / "with Theo Banda". */
export async function otherMembers(courseId: string, userId: string) {
  const rows = await db
    .select({ id: schema.user.id, name: schema.user.name })
    .from(schema.courseMembership)
    .innerJoin(schema.user, eq(schema.user.id, schema.courseMembership.userId))
    .where(and(eq(schema.courseMembership.courseId, courseId), ne(schema.courseMembership.userId, userId)))
    .orderBy(asc(schema.courseMembership.joinedAt));
  return rows;
}

export async function hasTeacher(courseId: string) {
  const [t] = await db
    .select({ id: schema.courseMembership.id })
    .from(schema.courseMembership)
    .where(and(eq(schema.courseMembership.courseId, courseId), eq(schema.courseMembership.role, 'teacher')));
  return !!t;
}

/** The course's teacher sets and moves classes. With no teacher, an admin can. */
export async function canEditClasses(user: User, courseId: string) {
  const [m] = await db
    .select({ role: schema.courseMembership.role })
    .from(schema.courseMembership)
    .where(and(eq(schema.courseMembership.courseId, courseId), eq(schema.courseMembership.userId, user.id)));
  if (!m) return false;
  if (m.role === 'teacher') return true;
  return user.isAdmin && !(await hasTeacher(courseId));
}

export async function nextClass(courseIds: string[]) {
  if (courseIds.length === 0) return null;
  const [s] = await db
    .select()
    .from(schema.classSession)
    .where(and(inArray(schema.classSession.courseId, courseIds), gt(schema.classSession.endsAt, new Date()), isNull(schema.classSession.cancelledAt)))
    .orderBy(asc(schema.classSession.startsAt))
    .limit(1);
  return s ?? null;
}

/** The date New lesson starts on: the next class, or today when none is booked. */
export async function newLessonDate(courseIds: string[], tz: string) {
  const next = await nextClass(courseIds);
  const date = next && dateInZone(next.startsAt, tz);
  return { date: date ?? todayISO(tz), nextClass: date };
}

export async function pastClasses(courseIds: string[], limit: number) {
  if (courseIds.length === 0) return [];
  return db
    .select()
    .from(schema.classSession)
    .where(and(inArray(schema.classSession.courseId, courseIds), lte(schema.classSession.endsAt, new Date()), isNull(schema.classSession.cancelledAt)))
    .orderBy(desc(schema.classSession.startsAt))
    .limit(limit);
}

export async function sessionById(id: string) {
  const [s] = await db.select().from(schema.classSession).where(eq(schema.classSession.id, id));
  return s ?? null;
}

/** The user's private feed token, made on first use. */
export async function ensureCalendarToken(user: Pick<User, 'id' | 'calendarToken'>) {
  if (user.calendarToken) return user.calendarToken;
  const t = token(16);
  await db.update(schema.user).set({ calendarToken: t }).where(eq(schema.user.id, user.id));
  return t;
}

export function feedUrl(calendarToken: string) {
  const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
  return `${base.replace(/\/$/, '')}/cal/${calendarToken}.ics`;
}

function eventFor(s: ClassSession, code: CourseCode, others: string[], locale: Locale): IcsEvent {
  const t = createT(dictionaries[locale], locale);
  const course = t(`courses.${code}`);
  return {
    uid: s.uid,
    start: s.startsAt,
    end: s.endsAt,
    summary: others.length ? t('calendar.eventWith', { course, names: others.join(', ') }) : t('calendar.event', { course }),
    description: t('calendar.eventDescription'),
    sequence: s.sequence,
    lastModified: s.updatedAt,
    cancelled: !!s.cancelledAt,
  };
}

/** The private feed: every class in the user's calendar courses, from 90 days back. */
export async function feedFor(user: User) {
  const courses = (await calendarCourses(user.id)).filter((c) => c.calendarEnabled);
  const locale: Locale = user.locale ?? 'en';
  const events: IcsEvent[] = [];
  const since = new Date(Date.now() - 90 * 86_400_000);
  for (const c of courses) {
    const others = (await otherMembers(c.id, user.id)).map((m) => m.name);
    const sessions = await db
      .select()
      .from(schema.classSession)
      .where(and(eq(schema.classSession.courseId, c.id), gte(schema.classSession.startsAt, since)))
      .orderBy(asc(schema.classSession.startsAt));
    events.push(...sessions.map((s) => eventFor(s, c.code, others, locale)));
  }
  const t = createT(dictionaries[locale], locale);
  return buildIcs({ name: t('calendar.feedName'), events });
}

/** One class as its own file, for "Add to calendar". Same UID as in the feed. */
export async function singleEventIcs(s: ClassSession, user: User) {
  const [c] = await db.select({ code: schema.course.code }).from(schema.course).where(eq(schema.course.id, s.courseId));
  const others = (await otherMembers(s.courseId, user.id)).map((m) => m.name);
  const locale: Locale = user.locale ?? 'en';
  const t = createT(dictionaries[locale], locale);
  return buildIcs({ name: t('calendar.feedName'), events: [eventFor(s, c.code, others, locale)] });
}
