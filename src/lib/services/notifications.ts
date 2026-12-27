import 'server-only';
import { and, count, desc, eq, inArray, isNull, ne } from 'drizzle-orm';
import type { NotificationItem } from '@/components/NotificationList';
import { db, schema } from '@/db';
import type { CourseCode, FeedbackStatus, Locale, Notification, User } from '@/db/schema';
import { firstName } from '@/lib/calendar/format';
import { timeInZone } from '@/lib/calendar/zoned';
import type { ClassOption } from '@/lib/classes';
import { addDays, daysBetween, formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { timeZone } from '@/lib/time-zone';

type Kind = Notification['kind'];

/**
 * Creates an in-app notification for each user. With a groupKey, an unread
 * notification for the same thing is updated instead of piling up (e.g. a
 * teacher adding items to one lesson over an evening).
 */
export async function notify(userIds: string[], kind: Kind, data: Record<string, string | number>, href: string, groupKey?: string) {
  for (const userId of new Set(userIds)) {
    if (groupKey) {
      const [existing] = await db
        .select()
        .from(schema.notification)
        .where(and(eq(schema.notification.userId, userId), eq(schema.notification.groupKey, groupKey), isNull(schema.notification.readAt)));
      if (existing) {
        const merged = { ...existing.data, ...data };
        if (typeof data.count === 'number' && typeof existing.data.count === 'number') merged.count = existing.data.count + data.count;
        await db.update(schema.notification).set({ data: merged, createdAt: new Date() }).where(eq(schema.notification.id, existing.id));
        continue;
      }
    }
    await db.insert(schema.notification).values({ userId, kind, data, href, groupKey });
  }
}

/** Lowers the count of a group's unread notifications after an undo, and removes those left with nothing to say. */
export async function takeBack(groupKey: string, count: number) {
  if (count <= 0) return;
  const unread = await db.select().from(schema.notification).where(and(eq(schema.notification.groupKey, groupKey), isNull(schema.notification.readAt)));
  for (const n of unread) {
    const left = Number(n.data.count ?? 0) - count;
    if (left > 0) await db.update(schema.notification).set({ data: { ...n.data, count: left } }).where(eq(schema.notification.id, n.id));
    else await db.delete(schema.notification).where(eq(schema.notification.id, n.id));
  }
}

/** Like notify, but only once ever per groupKey (read or not), for reminders worked out on page load. */
export async function notifyOnce(userId: string, kind: Kind, data: Record<string, string | number>, href: string, groupKey: string) {
  const [existing] = await db
    .select({ id: schema.notification.id })
    .from(schema.notification)
    .where(and(eq(schema.notification.userId, userId), eq(schema.notification.groupKey, groupKey)));
  if (!existing) await db.insert(schema.notification).values({ userId, kind, data, href, groupKey });
}

/**
 * Homework reminders, worked out when a page loads (Bemki has no scheduled
 * jobs): one notification per piece of homework that isn't done and is due
 * today or tomorrow. A new due date gets a new reminder.
 */
export async function homeworkReminders(user: User, today: string) {
  if (user.role !== 'student') return;
  const due = await db
    .select({ id: schema.homework.id, title: schema.homework.title, dueDate: schema.homework.dueDate })
    .from(schema.homework)
    .innerJoin(schema.courseMembership, eq(schema.courseMembership.courseId, schema.homework.courseId))
    .where(
      and(
        eq(schema.courseMembership.userId, user.id),
        ne(schema.homework.status, 'done'),
        inArray(schema.homework.dueDate, [today, addDays(today, 1)]),
      ),
    );
  for (const h of due) {
    await notifyOnce(user.id, 'homework_due', { title: h.title, date: h.dueDate }, `/homework/${h.id}`, `homework_due:${h.id}:${h.dueDate}`);
  }
}

/** Members of a course other than the actor, optionally only one role. */
export async function courseMembersExcept(courseId: string, actorId: string, role?: 'student' | 'teacher') {
  const rows = await db
    .select({ userId: schema.courseMembership.userId })
    .from(schema.courseMembership)
    .where(
      and(
        eq(schema.courseMembership.courseId, courseId),
        ne(schema.courseMembership.userId, actorId),
        role ? eq(schema.courseMembership.role, role) : undefined,
      ),
    );
  return rows.map((r) => r.userId);
}

export async function unreadCount(userId: string) {
  const rows = await db
    .select({ id: schema.notification.id })
    .from(schema.notification)
    .where(and(eq(schema.notification.userId, userId), isNull(schema.notification.readAt)));
  return rows.length;
}

export async function markRead(userId: string, ids?: string[]) {
  await db
    .update(schema.notification)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(schema.notification.userId, userId),
        isNull(schema.notification.readAt),
        ids ? inArray(schema.notification.id, ids) : undefined,
      ),
    );
}

type Scope = { classes: ClassOption[]; current: ClassOption | null };

/** "16:40" today, "Mon" this past week, "Tue 16 Dec" before that. */
function shortWhen(at: Date, tz: string, locale: Locale) {
  const date = isoDateOf(at, tz);
  const ago = daysBetween(date, todayISO(tz));
  if (ago <= 0) return timeInZone(at, tz);
  const day = formatShortDate(date, locale);
  return ago < 7 ? day.split(' ')[0] : day;
}

/** What each notification is about, looked up in one go: its course and a detail or two. */
async function subjectsOf(rows: Notification[]) {
  const idIn = (href: string, path: string) => new RegExp(`^/${path}/([\\w-]+)$`).exec(href)?.[1];
  const ids = (path: string) => [...new Set(rows.map((n) => idIn(n.href, path)).filter((x) => x !== undefined))];
  const sessionOf = (n: Notification) => (n.kind === 'class_moved' ? n.groupKey?.split(':')[1] : undefined);
  const [lessonIds, homeworkIds, sessionIds] = [ids('lessons'), ids('homework'), rows.map(sessionOf).filter((x) => x !== undefined)];
  const [lessons, waiting, homework, sessions] = await Promise.all([
    lessonIds.length
      ? db.select({ id: schema.lesson.id, code: schema.course.code }).from(schema.lesson).innerJoin(schema.course, eq(schema.course.id, schema.lesson.courseId)).where(inArray(schema.lesson.id, lessonIds))
      : [],
    lessonIds.length
      ? db
          .select({ lessonId: schema.card.lessonId, n: count() })
          .from(schema.card)
          .where(and(inArray(schema.card.lessonId, lessonIds), eq(schema.card.status, 'suggested')))
          .groupBy(schema.card.lessonId)
      : [],
    homeworkIds.length
      ? db
          .select({ id: schema.homework.id, code: schema.course.code, dueDate: schema.homework.dueDate })
          .from(schema.homework)
          .innerJoin(schema.course, eq(schema.course.id, schema.homework.courseId))
          .where(inArray(schema.homework.id, homeworkIds))
      : [],
    sessionIds.length
      ? db
          .select({ id: schema.classSession.id, code: schema.course.code, startsAt: schema.classSession.startsAt, endsAt: schema.classSession.endsAt })
          .from(schema.classSession)
          .innerJoin(schema.course, eq(schema.course.id, schema.classSession.courseId))
          .where(inArray(schema.classSession.id, sessionIds))
      : [],
  ]);
  return (n: Notification) => {
    const lessonId = idIn(n.href, 'lessons');
    return {
      lesson: lessons.find((l) => l.id === lessonId),
      ready: waiting.find((w) => w.lessonId === lessonId)?.n ?? 0,
      homework: homework.find((h) => h.id === idIn(n.href, 'homework')),
      session: sessions.find((s) => s.id === sessionOf(n)),
    };
  };
}

/** The user's latest notifications, newest first, as display-ready rows. */
export async function notificationItems(user: User, limit: number, { classes, current }: Scope): Promise<NotificationItem[]> {
  const tz = await timeZone();
  const { t, locale } = await getI18n(user.locale);
  const rows = await db
    .select()
    .from(schema.notification)
    .where(eq(schema.notification.userId, user.id))
    .orderBy(desc(schema.notification.createdAt))
    .limit(limit);
  const subjectOf = await subjectsOf(rows);
  const today = todayISO(tz);

  return rows.map((n) => {
    const d = n.data;
    const { lesson, ready, homework, session } = subjectOf(n);
    const date = typeof d.date === 'string' ? formatShortDate(d.date, locale) : '';
    const vars: Record<string, string | number> = { ...d, date };
    if (typeof d.name === 'string') vars.name = firstName(d.name);
    let course: CourseCode | null = lesson?.code ?? homework?.code ?? session?.code ?? null;
    let detail: string | null = null;

    switch (n.kind) {
      case 'lesson_content':
        if (ready && user.role === 'student') detail = t('notifications.readyInInbox', { count: ready });
        break;
      case 'cards_imported':
        // Batches are only ever read from Chibemba slides.
        course = 'bemba';
        if (date) detail = t('notifications.fromLesson', { date });
        break;
      case 'homework_set':
        if (homework) detail = t('homework.due', { date: formatShortDate(homework.dueDate, locale) });
        break;
      case 'homework_due':
        vars.when = d.date === today ? t('notifications.today') : d.date === addDays(today, 1) ? t('notifications.tomorrow') : date;
        break;
      case 'class_moved': {
        const [from, to] = [new Date(d.fromAt), new Date(d.toAt)];
        const [fromDate, toDate] = [from, to].map((at) => formatShortDate(isoDateOf(at, tz), locale));
        // Within a day only the time says what changed; between days the time goes underneath.
        const sameDay = fromDate === toDate;
        vars.fromAt = sameDay ? `${fromDate}, ${timeInZone(from, tz)}` : fromDate;
        vars.toAt = sameDay ? `${toDate}, ${timeInZone(to, tz)}` : toDate;
        const start = timeInZone(to, tz);
        const known = session?.startsAt.getTime() === to.getTime();
        if (known) detail = t('calendar.time', { start, end: timeInZone(session!.endsAt, tz) });
        else if (!sameDay) detail = start;
        break;
      }
      case 'feedback_status':
        vars.status = t(`feedback.statuses.${d.status as FeedbackStatus}`);
    }
    if (n.kind.startsWith('feedback') && (d.type === 'bug' || d.type === 'feature')) detail = t(`feedback.types.${d.type}`);

    const own = course && current && course !== current.code ? classes.find((c) => c.code === course) : undefined;
    return {
      id: n.id,
      kind: n.kind,
      text: t(`notifications.kinds.${n.kind}`, vars),
      detail,
      when: shortWhen(n.createdAt, tz, locale),
      href: n.href,
      unread: !n.readAt,
      course,
      switchTo: own ? { code: own.code, name: own.name ?? t(`courses.${own.code}`) } : null,
    };
  });
}
