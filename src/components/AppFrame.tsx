'use client';
import { ActionIcon, AppShell, Avatar, Box, Drawer, Menu, NavLink, Stack, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { BookOpen, CalendarDays, ClipboardList, Download, House, Images, Inbox, LogOut, Menu as MenuIcon, MessageSquare, Settings2, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useRef, type ReactNode, type TouchEvent } from 'react';
import type { CourseCode } from '@/db/schema';
import { authClient } from '@/lib/auth-client';
import type { ClassOption } from '@/lib/classes';
import { useI18n } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n/core';
import type { NavCounts } from '@/lib/services/counts';
import { ClassSwitcher } from './ClassSwitcher';
import { FeedbackModalProvider, useOpenFeedback } from './feedback/FeedbackModal';
import classes from './frame.module.css';
import { Logo } from './Logo';
import { NotificationBell, type NotificationItem } from './NotificationList';
import { Search } from './Search';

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
  classMenu,
  children,
}: {
  user: { name: string; role: 'student' | 'teacher'; isAdmin: boolean };
  counts: NavCounts;
  notifications: NotificationItem[];
  /** Students only: the class on screen and the ones to switch to. */
  classMenu: { options: ClassOption[]; current: CourseCode; waiting: Record<string, number> } | null;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [opened, { open, close }] = useDisclosure();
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
        rightSection={n > 0 ? <span className={`${classes.count} tabular`}>{n}</span> : null}
        styles={{ label: { fontWeight: isActive(item.href) ? 600 : 400 } }}
      />
    );
  };

  const signOut = async () => {
    await authClient.signOut();
    router.replace('/sign-in');
    router.refresh();
  };

  const nav = (
    <nav className={classes.nav}>
      <Stack gap={4}>{items.map(navLink)}</Stack>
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
        {navLink({ href: '/settings', label: 'nav.settings', icon: Settings2 })}
      </Stack>
    </nav>
  );

  // Swiping the drawer left closes it, as tapping outside does.
  const swipe = useRef<number | null>(null);
  const swipeHandlers = {
    onTouchStart: (e: TouchEvent) => void (swipe.current = e.touches[0].clientX),
    onTouchEnd: (e: TouchEvent) => {
      if (swipe.current !== null && swipe.current - e.changedTouches[0].clientX > 60) close();
      swipe.current = null;
    },
  };

  return (
    <AppShell
      header={{ height: { base: 56, md: 60 } }}
      navbar={{ width: 248, breakpoint: 'md', collapsed: { mobile: true } }}
      padding={{ base: 12, sm: 24, md: 32 }}
    >
      <AppShell.Header px={{ base: 12, sm: 20 }}>
        <div className={classes.header}>
          <UnstyledButton onClick={open} hiddenFrom="md" className={classes.menuButton} aria-label={t('nav.menu')} aria-expanded={opened}>
            <MenuIcon size={20} strokeWidth={1.5} />
          </UnstyledButton>
          <UnstyledButton component={Link} href="/" aria-label="Bemki" className={classes.logo}>
            <Logo />
          </UnstyledButton>
          {classMenu && <ClassSwitcher {...classMenu} />}
          <div className={classes.end}>
            <Search />
            <NotificationBell unread={counts.unread} items={notifications} />
            <Menu position="bottom-end" shadow="md" width={200} radius={12}>
              <Menu.Target>
                <UnstyledButton aria-label={t('nav.account')}>
                  <Avatar radius="xl" size={36} color="gray" styles={{ placeholder: { fontSize: 14, fontWeight: 600, background: 'var(--bemki-sunken)', color: 'var(--bemki-ink-muted)' } }}>
                    {user.name.trim().charAt(0).toUpperCase()}
                  </Avatar>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user.name}</Menu.Label>
                <Menu.Item component={Link} href="/settings" leftSection={<Settings2 size={16} strokeWidth={1.5} />}>
                  {t('nav.settings')}
                </Menu.Item>
                <Menu.Item onClick={signOut} leftSection={<LogOut size={16} strokeWidth={1.5} />}>
                  {t('common.signOut')}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </div>
        </div>
      </AppShell.Header>

      <AppShell.Navbar p={16}>{nav}</AppShell.Navbar>
      <Drawer
        opened={opened}
        onClose={close}
        size={248}
        withCloseButton={false}
        transitionProps={{ duration: 240 }}
        overlayProps={{ backgroundOpacity: 0.25, color: '#2B2622' }}
        styles={{ content: { background: 'var(--bemki-surface)' }, body: { height: '100%', padding: '0 16px 16px', display: 'flex', flexDirection: 'column' } }}
        aria-label={t('nav.menu')}
        {...swipeHandlers}
      >
        <Box h={56} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <Logo />
          <ActionIcon onClick={close} aria-label={t('common.close')} c="var(--bemki-ink-muted)">
            <X size={20} strokeWidth={1.5} />
          </ActionIcon>
        </Box>
        <Box style={{ flex: 1, minHeight: 0 }}>{nav}</Box>
      </Drawer>

      <AppShell.Main>
        {/* A new class swaps the content in place; the header stays still. */}
        <Box maw={1200} mx="auto" key={classMenu?.current} className="bemki-fade">
          {children}
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}
