'use client';
import { ActionIcon, Anchor, Button, Indicator, Popover, UnstyledButton } from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { Bell, BookOpen, CalendarDays, Check, ClipboardList, Inbox, MessageSquare } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition, type MouseEvent } from 'react';
import { setCurrentClass } from '@/app/actions/classes';
import { markNotificationsRead } from '@/app/actions/notifications';
import { SectionHead } from '@/components/Section';
import { toast } from '@/components/toast';
import type { CourseCode, Notification } from '@/db/schema';
import { COURSE_FLAG } from '@/lib/courses';
import { useI18n } from '@/lib/i18n/client';
import classes from './notifications.module.css';

export type NotificationItem = {
  id: string;
  kind: Notification['kind'];
  text: string;
  /** A second line with the detail that matters: when it is due, what is ready. */
  detail: string | null;
  when: string;
  href: string;
  unread: boolean;
  course: CourseCode | null;
  /** Set when it belongs to the class not on screen, so opening it switches first. */
  switchTo: { code: CourseCode; name: string } | null;
};

const ICONS: Record<Notification['kind'], typeof Bell> = {
  lesson_content: BookOpen,
  cards_imported: Inbox,
  homework_set: ClipboardList,
  homework_handed_in: ClipboardList,
  homework_due: ClipboardList,
  class_moved: CalendarDays,
  feedback_new: MessageSquare,
  feedback_status: MessageSquare,
  feedback_reply: MessageSquare,
};

/** A light button on the page, a plain link in the bell's popover. */
export function MarkAllRead({ link }: { link?: boolean }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const mark = () =>
    start(async () => {
      try {
        await markNotificationsRead();
      } catch {
        toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: mark });
      }
    });
  if (link)
    return (
      <Anchor component="button" onClick={mark} disabled={pending}>
        {t('notifications.markAllRead')}
      </Anchor>
    );
  return (
    <Button variant="light" loading={pending} leftSection={<Check size={16} strokeWidth={1.5} />} onClick={mark}>
      {t('notifications.markAllRead')}
    </Button>
  );
}

export function NotificationRows({ items, onOpen }: { items: NotificationItem[]; onOpen?: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [, start] = useTransition();
  const open = (e: MouseEvent, n: NotificationItem) => {
    // A new tab or window opens as any link does.
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onOpen?.();
    start(async () => {
      try {
        if (n.unread) await markNotificationsRead([n.id]);
        if (n.switchTo) {
          await setCurrentClass(n.switchTo.code);
          toast(t('classes.switched', { name: n.switchTo.name }));
        }
      } catch {
        // Opening it matters more than marking it read.
      }
      router.push(n.href);
    });
  };
  return (
    <div className={classes.rows}>
      {items.map((n) => {
        const Icon = ICONS[n.kind];
        return (
          <UnstyledButton key={n.id} component={Link} href={n.href} prefetch={false} className={classes.row} data-unread={n.unread || undefined} onClick={(e: MouseEvent) => open(e, n)}>
            <span className={classes.icon}>
              <Icon size={18} strokeWidth={1.5} />
            </span>
            <span className={classes.body}>
              <span className={classes.text}>{n.text}</span>
              {(n.course || n.detail) && (
                <span className={classes.detail}>
                  {n.course && (
                    <span role="img" aria-label={t(`courses.${n.course}`)} className={classes.flag}>
                      {COURSE_FLAG[n.course]}
                    </span>
                  )}
                  {n.detail}
                </span>
              )}
            </span>
            <span className={classes.when}>
              {n.when}
              {n.unread && <span className={classes.dot} role="img" aria-label={t('notifications.unread')} />}
            </span>
          </UnstyledButton>
        );
      })}
    </div>
  );
}

/** The header bell. It opens the latest few over the page; on a phone it goes to the notifications page. */
export function NotificationBell({ unread, items }: { unread: number; items: NotificationItem[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const phone = useMediaQuery('(max-width: 47.99em)');
  const [opened, { toggle, close }] = useDisclosure();
  return (
    <Popover opened={opened} onChange={(o) => !o && close()} position="bottom-end" width={420} radius={16} offset={8} trapFocus returnFocus transitionProps={{ transition: 'pop-top-right', duration: 150 }}>
      <Indicator
        label={unread}
        disabled={unread === 0}
        size={16}
        offset={6}
        styles={{ indicator: { background: 'var(--bemki-accent)', color: 'var(--bemki-ink)', fontSize: 11, fontWeight: 600 } }}
      >
        <Popover.Target>
          <ActionIcon
            onClick={() => (phone ? router.push('/notifications') : toggle())}
            aria-label={t('nav.notifications')}
            aria-expanded={opened}
            variant="subtle"
            color="gray"
            c="var(--bemki-ink-muted)"
            radius="xl"
          >
            <Bell size={18} strokeWidth={1.5} />
          </ActionIcon>
        </Popover.Target>
      </Indicator>
      <Popover.Dropdown className={classes.popover}>
        <SectionHead
          title={t('notifications.title')}
          description={unread ? t('notifications.subtitle', { count: unread }) : items.length ? t('notifications.subtitleClear') : t('notifications.empty')}
          right={unread > 0 && <MarkAllRead link />}
        />
        {items.length > 0 && (
          <>
            <NotificationRows items={items} onOpen={close} />
            <div>
              <Anchor component={Link} href="/notifications" onClick={close}>
                {t('notifications.seeAll')}
              </Anchor>
            </div>
          </>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}
