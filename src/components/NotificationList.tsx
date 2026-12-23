'use client';
import { Anchor, Box, Button, Divider, Group, Indicator, Paper, Popover, ActionIcon, Stack, Text, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { Bell } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { markNotificationsRead } from '@/app/actions/notifications';
import { useI18n } from '@/lib/i18n/client';

export type NotificationItem = { id: string; text: string; when: string; href: string; unread: boolean };

export function MarkAllRead({ disabled, variant = 'light', size }: { disabled: boolean; variant?: 'light' | 'subtle'; size?: 'xs' | 'sm' }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      size={size}
      disabled={disabled}
      loading={pending}
      onClick={() =>
        start(async () => {
          await markNotificationsRead();
          router.refresh();
        })
      }
    >
      {t('notifications.markAllRead')}
    </Button>
  );
}

function NotificationRows({ items, onOpen }: { items: NotificationItem[]; onOpen?: () => void }) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <Stack gap={0}>
      {items.map((n, i) => (
        <UnstyledButton
          key={n.id}
          px={{ base: 16, sm: 20 }}
          py={14}
          className="row-hover"
          style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined }}
          onClick={() => {
            onOpen?.();
            start(async () => {
              if (n.unread) await markNotificationsRead([n.id]);
              router.push(n.href);
            });
          }}
        >
          <Group gap={12} wrap="nowrap" align="flex-start">
            <Box mt={8} w={8} h={8} style={{ borderRadius: 99, flexShrink: 0, background: n.unread ? 'var(--bemki-accent)' : 'transparent' }} />
            <Box style={{ flex: 1, minWidth: 0 }}>
              <Text fz="md" fw={n.unread ? 600 : 400}>
                {n.text}
              </Text>
              <Text fz="sm" c="dimmed">
                {n.when}
              </Text>
            </Box>
          </Group>
        </UnstyledButton>
      ))}
    </Stack>
  );
}

export function NotificationGroup({ label, items }: { label: string; items: NotificationItem[] }) {
  if (!items.length) return null;
  return (
    <Box>
      <Text fz="sm" fw={600} c="dimmed" mb={8}>
        {label}
      </Text>
      <Paper p={0} style={{ overflow: 'hidden' }}>
        <NotificationRows items={items} />
      </Paper>
    </Box>
  );
}

/** The header bell: unread count, and a dropdown with the latest few notifications. */
export function NotificationBell({ unread, items }: { unread: number; items: NotificationItem[] }) {
  const { t } = useI18n();
  const [opened, { toggle, close }] = useDisclosure();
  return (
    <Popover opened={opened} onChange={(o) => !o && close()} position="bottom-end" width={360} shadow="md" offset={8} trapFocus returnFocus>
      <Indicator
        label={unread}
        disabled={unread === 0}
        size={16}
        offset={6}
        styles={{ indicator: { background: 'var(--bemki-accent)', color: 'var(--bemki-ink)', fontSize: 11, fontWeight: 600 } }}
      >
        <Popover.Target>
          <ActionIcon onClick={toggle} aria-label={t('nav.notifications')} aria-expanded={opened} variant="default" radius="xl">
            <Bell size={18} strokeWidth={1.5} />
          </ActionIcon>
        </Popover.Target>
      </Indicator>
      <Popover.Dropdown p={0} maw="calc(100vw - 24px)" style={{ overflow: 'hidden' }}>
        <Group justify="space-between" wrap="nowrap" px={{ base: 16, sm: 20 }} py={12}>
          <Text fz={17} lh="24px" fw={600}>
            {t('notifications.title')}
          </Text>
          <MarkAllRead disabled={unread === 0} variant="subtle" size="xs" />
        </Group>
        <Divider color="var(--bemki-line)" />
        {items.length === 0 ? (
          <Text c="dimmed" fz="sm" ta="center" py={32} px={16}>
            {t('notifications.empty')}
          </Text>
        ) : (
          <Box mah={420} style={{ overflowY: 'auto' }}>
            <NotificationRows items={items} onOpen={close} />
          </Box>
        )}
        <Divider color="var(--bemki-line)" />
        <Box px={{ base: 16, sm: 20 }} py={12}>
          <Anchor component={Link} href="/notifications" onClick={close} fz="sm" fw={600}>
            {t('notifications.seeAll')}
          </Anchor>
        </Box>
      </Popover.Dropdown>
    </Popover>
  );
}
