'use client';
import { AppShell, Avatar, Badge, Box, Burger, Group, Menu, NavLink, Stack, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { BookOpen, CalendarDays, ClipboardList, Download, House, Images, Inbox, LogOut, MessageSquare, Settings } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { authClient } from '@/lib/auth-client';
import { useI18n } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n/core';
import type { NavCounts } from '@/lib/services/counts';
import { FeedbackModalProvider, useOpenFeedback } from './feedback/FeedbackModal';
import { Logo } from './Logo';
import { NotificationBell, type NotificationItem } from './NotificationList';

type Item = { href: string; label: MessageKey; icon: typeof House; count?: keyof NavCounts };

const STUDENT_NAV: Item[] = [
  { href: '/', label: 'nav.dashboard', icon: House },
  { href: '/lessons', label: 'nav.lessons', icon: BookOpen },
  { href: '/capture', label: 'nav.capture', icon: Images, count: 'capture' },
  { href: '/inbox', label: 'nav.inbox', icon: Inbox, count: 'inbox' },
  { href: '/homework', label: 'nav.homework', icon: ClipboardList, count: 'homework' },
  { href: '/calendar', label: 'nav.calendar', icon: CalendarDays },
  { href: '/export', label: 'nav.export', icon: Download },
];

const TEACHER_NAV: Item[] = [
  { href: '/', label: 'nav.dashboard', icon: House },
  { href: '/lessons', label: 'nav.lessons', icon: BookOpen },
  { href: '/homework', label: 'nav.homework', icon: ClipboardList, count: 'homework' },
  { href: '/calendar', label: 'nav.calendar', icon: CalendarDays },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function AppFrame(props: Parameters<typeof Frame>[0]) {
  return (
    <FeedbackModalProvider>
      <Frame {...props} />
    </FeedbackModalProvider>
  );
}

function Frame({
  user,
  counts,
  notifications,
  children,
}: {
  user: { name: string; role: 'student' | 'teacher'; isAdmin: boolean };
  counts: NavCounts;
  notifications: NotificationItem[];
  children: ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [opened, { toggle, close }] = useDisclosure();
  const openFeedback = useOpenFeedback();
  const items = user.role === 'teacher' ? TEACHER_NAV : STUDENT_NAV;
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));

  const navLink = (item: Item) => {
    const Icon = item.icon;
    const n = item.count ? counts[item.count] : 0;
    return (
      <NavLink
        key={item.href}
        component={Link}
        href={item.href}
        label={t(item.label)}
        active={isActive(item.href)}
        onClick={close}
        leftSection={<Icon size={20} strokeWidth={1.5} />}
        rightSection={n > 0 ? <Badge variant="light" className="tabular">{n}</Badge> : null}
        styles={{ label: { fontWeight: isActive(item.href) ? 600 : 400 } }}
      />
    );
  };

  const signOut = async () => {
    await authClient.signOut();
    router.replace('/sign-in');
    router.refresh();
  };

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: 'md', collapsed: { mobile: !opened } }}
      padding={{ base: 16, sm: 24, md: 32 }}
    >
      <AppShell.Header px={{ base: 12, sm: 16 }}>
        <Group h="100%" justify="space-between" wrap="nowrap">
          <Group gap={8} wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" aria-label={t('nav.menu')} />
            <UnstyledButton component={Link} href="/" aria-label="Bemki">
              <Logo />
            </UnstyledButton>
          </Group>
          <Group gap={8} wrap="nowrap">
            <NotificationBell unread={counts.unread} items={notifications} />
            <Menu position="bottom-end" shadow="md" width={200}>
              <Menu.Target>
                <UnstyledButton aria-label={t('nav.account')}>
                  <Avatar radius="xl" size={36} color="gray" styles={{ placeholder: { fontSize: 13, fontWeight: 600, color: 'var(--bemki-ink-muted)' } }}>
                    {initials(user.name)}
                  </Avatar>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user.name}</Menu.Label>
                <Menu.Item component={Link} href="/settings" leftSection={<Settings size={16} strokeWidth={1.5} />}>
                  {t('nav.settings')}
                </Menu.Item>
                <Menu.Item onClick={signOut} leftSection={<LogOut size={16} strokeWidth={1.5} />}>
                  {t('common.signOut')}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p={12}>
        <AppShell.Section grow>
          <Stack gap={4}>{items.map(navLink)}</Stack>
        </AppShell.Section>
        <AppShell.Section pt={12} style={{ borderTop: '1px solid var(--bemki-line)' }}>
          <Stack gap={4}>
            {/* Admins read feedback in the inbox; everyone else sends it from here. */}
            {user.isAdmin ? (
              navLink({ href: '/feedback', label: 'nav.feedback', icon: MessageSquare, count: 'feedback' })
            ) : (
              <NavLink
                component="button"
                label={t('nav.feedback')}
                leftSection={<MessageSquare size={20} strokeWidth={1.5} />}
                onClick={() => {
                  close();
                  openFeedback();
                }}
              />
            )}
            {navLink({ href: '/settings', label: 'nav.settings', icon: Settings })}
          </Stack>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <Box maw={1200} mx="auto">
          {children}
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}

