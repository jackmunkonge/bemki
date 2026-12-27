import 'server-only';
import { and, desc, eq, inArray, isNull, ne } from 'drizzle-orm';
import type { NotificationItem } from '@/components/NotificationList';
import { db, schema } from '@/db';
import type { FeedbackStatus, Notification, User } from '@/db/schema';
import { timeInZone } from '@/lib/calendar/zoned';
import { addDays, formatDateTime, formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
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

/** The user's latest notifications, newest first, as display-ready rows. */
export async function notificationItems(user: User, limit: number): Promise<NotificationItem[]> {
  const tz = await timeZone();
  const { t, locale } = await getI18n(user.locale);
  const rows = await db
    .select()
    .from(schema.notification)
    .where(eq(schema.notification.userId, user.id))
    .orderBy(desc(schema.notification.createdAt))
    .limit(limit);
  return rows.map((n) => {
    const d = n.data;
    const vars: Record<string, string | number> = { ...d, date: typeof d.date === 'string' ? formatShortDate(d.date, locale) : '' };
    // Instants (fromAt, toAt) read as "Thu 25 Dec, 15:00" in the reader's time zone.
    for (const [k, v] of Object.entries(d)) {
      if (k.endsWith('At') && typeof v === 'string') {
        const at = new Date(v);
        vars[k] = `${formatShortDate(isoDateOf(at, tz), locale)}, ${timeInZone(at, tz)}`;
      }
    }
    if (n.kind === 'feedback_status' && typeof d.status === 'string') vars.status = t(`feedback.statuses.${d.status as FeedbackStatus}`);
    if (n.kind === 'homework_due' && typeof d.date === 'string') {
      const today = todayISO(tz);
      vars.when = d.date === today ? t('notifications.today') : d.date === addDays(today, 1) ? t('notifications.tomorrow') : (vars.date as string);
    }
    return { id: n.id, text: t(`notifications.kinds.${n.kind}`, vars), when: formatDateTime(n.createdAt, locale, tz), href: n.href, unread: !n.readAt };
  });
}
