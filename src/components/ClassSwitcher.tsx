'use client';
import { Button, Menu, Text, UnstyledButton } from '@mantine/core';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useTransition } from 'react';
import { setCurrentClass } from '@/app/actions/classes';
import { toast } from '@/components/toast';
import type { CourseCode } from '@/db/schema';
import type { ClassOption } from '@/lib/classes';
import { COURSE_FLAG } from '@/lib/courses';
import { useI18n } from '@/lib/i18n/client';
import classes from './frame.module.css';

/** The class everything on screen belongs to. With one class it is a plain label. */
export function ClassSwitcher({ options, current, waiting }: { options: ClassOption[]; current: CourseCode; waiting: Record<string, number> }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const label = (c: ClassOption) => c.name ?? t(`courses.${c.code}`);
  const now = options.find((c) => c.code === current);
  if (!now) return null;

  const face = (
    <>
      <span aria-hidden>{COURSE_FLAG[now.code]}</span>
      <Text span fz="sm" lh="20px" fw={600} truncate>
        {label(now)}
      </Text>
    </>
  );
  if (options.length < 2) return <div className={classes.classLabel}>{face}</div>;

  const pick = (code: CourseCode) => {
    if (code === current) return;
    start(async () => {
      try {
        await setCurrentClass(code);
      } catch {
        toast(t('common.notSaved'), { label: t('common.tryAgain'), onClick: () => pick(code) });
      }
    });
  };

  return (
    <Menu position="bottom-start" offset={6} width={282} shadow="md" radius={12} transitionProps={{ transition: 'pop-top-left', duration: 150 }}>
      <Menu.Target>
        <UnstyledButton className={classes.classButton} aria-label={`${t('classes.switcher')}: ${label(now)}`} aria-busy={pending}>
          {face}
          <ChevronDown size={16} strokeWidth={1.5} className={classes.chevron} />
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown p={8}>
        {options.map((c) => (
          <Menu.Item
            key={c.code}
            className={classes.classItem}
            data-current={c.code === current || undefined}
            aria-current={c.code === current || undefined}
            leftSection={<span aria-hidden>{COURSE_FLAG[c.code]}</span>}
            rightSection={c.code === current ? <Check size={16} strokeWidth={1.5} /> : null}
            onClick={() => pick(c.code)}
          >
            <Text fz="sm" lh="20px" fw={600}>
              {label(c)}
            </Text>
            <Text fz="xs" lh="16px" c="dimmed">
              {t('classes.toCheck', { course: t(`courses.${c.code}`), count: waiting[c.id] ?? 0 })}
            </Text>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

/**
 * Put on a page that shows something from another class, reached by a link or
 * a notification: the app switches to that class, so the tint always matches.
 * It runs once the page is on screen, so prefetching a link never switches.
 */
export function SwitchToClass({ code, name }: { code: CourseCode; name: string }) {
  const { t } = useI18n();
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (done.current === code) return;
    done.current = code;
    void setCurrentClass(code).then(
      () => {
        toast(t('classes.switched', { name }));
      },
      () => undefined,
    );
  }, [code, name, t]);
  return null;
}

/** A button that switches class, for pages the current class has no use for. */
export function SwitchButton({ code, name }: { code: CourseCode; name: string }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="light"
      loading={pending}
      onClick={() =>
        start(async () => {
          await setCurrentClass(code);
        })
      }
    >
      {t('classes.switchTo', { name })}
    </Button>
  );
}
