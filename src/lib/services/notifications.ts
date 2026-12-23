import 'server-only';
import { and, desc, eq, inArray, isNull, ne } from 'drizzle-orm';
import type { NotificationItem } from '@/components/NotificationList';
import { db, schema } from '@/db';
import type { Notification, User } from '@/db/schema';
import { formatDateTime, formatShortDate } from '@/lib/dates';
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
    const vars = { ...d, date: typeof d.date === 'string' ? formatShortDate(d.date, locale) : '' };
    return { id: n.id, text: t(`notifications.kinds.${n.kind}`, vars), when: formatDateTime(n.createdAt, locale, tz), href: n.href, unread: !n.readAt };
  });
}
