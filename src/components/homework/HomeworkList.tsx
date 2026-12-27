'use client';
import { ChevronRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { LinkAnchor } from '@/components/links';
import { Section } from '@/components/Section';
import { homeworkStatusKind, StatusBadge } from '@/components/StatusBadge';
import type { Homework } from '@/db/schema';
import { addDays, formatShortDate } from '@/lib/dates';
import { useI18n } from '@/lib/i18n/client';
import { SPRING_MS } from '@/lib/motion';
import { DoneRing } from './DoneRing';
import { dueLine } from './due';
import classes from './homework.module.css';
import { useHomeworkStatus } from './useHomeworkStatus';

/** `doneDate` is when it was handed in, or when it was ticked off if nothing was. */
export type ListedHomework = Pick<Homework, 'id' | 'title' | 'status' | 'dueDate'> & { doneDate: string | null; handedIn: boolean; doneAt: number };

const SETTLE_MS = 1200;

/** Homework by when it is due. Ticking a row off leaves it a moment to be undone, then it moves to Done recently. */
export function HomeworkList({ items, doneCount, today, teacher, teacherName }: { items: ListedHomework[]; doneCount: number; today: string; teacher: boolean; teacherName: string | null }) {
  const { t, locale } = useI18n();
  const { rows, toggle } = useHomeworkStatus(items);
  // Rows just ticked or reopened, held where they were.
  const [held, setHeld] = useState<Record<string, boolean>>({});
  const box = useRef<HTMLDivElement>(null);
  const tops = useRef(new Map<string, number>());

  const onToggle = (h: (typeof rows)[number]) => {
    setHeld((s) => ({ ...s, [h.id]: s[h.id] ?? h.status === 'done' }));
    toggle(h);
    setTimeout(() => setHeld(({ [h.id]: _, ...rest }) => rest), SETTLE_MS);
  };

  const inDone = (h: (typeof rows)[number]) => held[h.id] ?? h.status === 'done';
  const open = rows.filter((h) => !inDone(h));
  const weekEnd = addDays(today, 6);
  const groups = [
    { key: 'overdue', items: open.filter((h) => h.dueDate < today) },
    { key: 'thisWeek', items: open.filter((h) => h.dueDate >= today && h.dueDate <= weekEnd) },
    { key: 'later', items: open.filter((h) => h.dueDate > weekEnd) },
    // Ticked off just now: the server's date for it hasn't arrived yet, so it goes first.
    { key: 'doneRecently', items: rows.filter(inDone).sort((a, b) => (b.doneAt || Infinity) - (a.doneAt || Infinity) || 0) },
  ] as const;
  const order = groups.map((g) => `${g.key}:${g.items.map((h) => h.id).join()}`).join('|');

  // Rows slide from where they were to where they are now.
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const easing = getComputedStyle(document.documentElement).getPropertyValue('--bemki-spring').trim() || 'ease-out';
    box.current?.querySelectorAll<HTMLElement>('[data-row]').forEach((el) => {
      const id = el.dataset.row!;
      const top = el.getBoundingClientRect().top + window.scrollY;
      next.set(id, top);
      const from = tops.current.get(id);
      if (from === undefined || Math.abs(from - top) < 1) return;
      if (still) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
      else el.animate([{ transform: `translateY(${from - top}px)` }, { transform: 'none' }], { duration: SPRING_MS, easing });
    });
    tops.current = next;
  }, [order]);

  // The server's total, corrected for what was ticked or reopened since.
  const server = new Map(items.map((h) => [h.id, h.status === 'done']));
  const finished = doneCount + rows.filter((h) => inDone(h) && !server.get(h.id)).length - rows.filter((h) => !inDone(h) && server.get(h.id)).length;
  const describe = (key: (typeof groups)[number]['key'], count: number) => {
    if (key !== 'doneRecently') return t(teacher ? 'homework.countDue' : 'homework.toHandIn', { count });
    return teacher || !teacherName ? t('homework.finished', { count: finished }) : t('homework.finishedWith', { count: finished, name: teacherName });
  };
  const meta = (h: (typeof rows)[number]) => {
    if (h.status !== 'done') return dueLine(h.dueDate, today, t, locale);
    const date = formatShortDate(h.doneDate ?? today, locale);
    if (!h.handedIn) return t('homework.doneOn', { date });
    return t(teacher && h.doneDate! <= h.dueDate ? 'homework.handedInOnTime' : 'homework.handedIn', { date });
  };

  return (
    <div ref={box} className={classes.groups}>
      {groups
        .filter((g) => g.items.length)
        .map((g) => (
          <Section key={g.key} title={t(`homework.${g.key}`)} description={describe(g.key, g.items.length)}>
            <div className={classes.rows}>
              {g.items.map((h) => (
                <div key={h.id} data-row={h.id} className={`${classes.row} ${classes.tappable}`} data-plain={teacher || undefined}>
                  {!teacher && <DoneRing title={h.title} status={h.status} onToggle={() => onToggle(h)} />}
                  <div className={classes.main}>
                    <LinkAnchor href={`/homework/${h.id}`} c="inherit" fz={16} fw={400} className={classes.title} data-done={(!teacher && h.status === 'done') || undefined}>
                      {h.title}
                    </LinkAnchor>
                    <span className={classes.meta} data-overdue={(h.status !== 'done' && h.dueDate < today) || undefined}>
                      {meta(h)}
                    </span>
                    <span className={classes.badge}>
                      <StatusBadge kind={homeworkStatusKind(h.status)} label={t(`status.${h.status}`)} />
                    </span>
                  </div>
                  <ChevronRight size={16} strokeWidth={1.5} className={classes.chevron} />
                </div>
              ))}
            </div>
          </Section>
        ))}
    </div>
  );
}
