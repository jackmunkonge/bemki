import { Paper } from '@mantine/core';
import columns from '@/components/columns.module.css';
import { EmptyState } from '@/components/EmptyState';
import { MarkAllRead, NotificationRows } from '@/components/NotificationList';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { getI18n } from '@/lib/i18n/server';
import { classScope } from '@/lib/services/classes';
import { notificationItems } from '@/lib/services/notifications';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Notifications' };

export default async function NotificationsPage() {
  const user = await requireUser();
  const { t } = await getI18n(user.locale);
  const items = await notificationItems(user, 60, await classScope(user));
  const unread = items.filter((i) => i.unread);
  const read = items.filter((i) => !i.unread);

  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        subtitle={unread.length ? t('notifications.subtitle', { count: unread.length }) : items.length ? t('notifications.subtitleClear') : undefined}
        action={unread.length > 0 && <MarkAllRead />}
      />
      {items.length === 0 ? (
        <Paper>
          <EmptyState text={t('notifications.empty')} />
        </Paper>
      ) : (
        <div className={columns.stack}>
          {unread.length > 0 && (
            <Section title={t('notifications.unread')} gap={8}>
              <NotificationRows items={unread} />
            </Section>
          )}
          {read.length > 0 && (
            <Section title={t('notifications.earlier')} gap={8}>
              <NotificationRows items={read} />
            </Section>
          )}
        </div>
      )}
    </>
  );
}
