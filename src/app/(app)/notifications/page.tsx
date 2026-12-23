import { Paper, Stack } from '@mantine/core';
import { EmptyState } from '@/components/EmptyState';
import { MarkAllRead, NotificationGroup } from '@/components/NotificationList';
import { PageHeader } from '@/components/PageHeader';
import { getI18n } from '@/lib/i18n/server';
import { notificationItems } from '@/lib/services/notifications';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Notifications' };

export default async function NotificationsPage() {
  const user = await requireUser();
  const { t } = await getI18n(user.locale);
  const items = await notificationItems(user, 60);
  const unread = items.filter((i) => i.unread);

  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        subtitle={unread.length ? t('notifications.subtitle', { count: unread.length }) : t('notifications.subtitleClear')}
        action={<MarkAllRead disabled={unread.length === 0} />}
      />
      {items.length === 0 ? (
        <Paper>
          <EmptyState text={t('notifications.empty')} />
        </Paper>
      ) : (
        <Stack gap={32} maw={760}>
          <NotificationGroup label={t('notifications.unread')} items={unread} />
          <NotificationGroup label={t('notifications.earlier')} items={items.filter((i) => !i.unread)} />
        </Stack>
      )}
    </>
  );
}
