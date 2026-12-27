'use client';
import { Section } from '@/components/Section';
import { LinkAnchor } from '@/components/links';
import { DoneRing } from '@/components/homework/DoneRing';
import rowClasses from '@/components/homework/homework.module.css';
import { useHomeworkStatus } from '@/components/homework/useHomeworkStatus';
import { homeworkStatusKind, StatusBadge } from '@/components/StatusBadge';
import type { Homework } from '@/db/schema';
import { formatShortDate } from '@/lib/dates';
import { useI18n } from '@/lib/i18n/client';
import classes from './dashboard.module.css';

const SHOWN = 2;

/** The next two pieces of homework. Ticking one off keeps it in place until the page is left. */
export function HomeworkDue({ items, open, today }: { items: Homework[]; open: number; today: string }) {
  const { t, locale } = useI18n();
  const { rows, toggle } = useHomeworkStatus(items);
  const known = new Set(items.map((h) => h.id));
  // The server's count, corrected for what was ticked or reopened since.
  const left =
    open - rows.filter((r) => known.has(r.id) && r.status === 'done').length + rows.filter((r) => !known.has(r.id) && r.status !== 'done').length;
  const next = rows.find((r) => r.status !== 'done');
  const shown = rows.slice(0, Math.max(SHOWN, rows.filter((r) => r.status === 'done').length + 1));

  return (
    <Section
      className={classes.homework}
      gap={4}
      title={t('dashboard.homeworkDue')}
      description={left > 0 && next ? t('dashboard.toHandIn', { count: left, date: formatShortDate(next.dueDate, locale) }) : t('dashboard.nothingDue')}
      right={<LinkAnchor href="/homework">{t('dashboard.allHomework')}</LinkAnchor>}
    >
      <div className={rowClasses.rows}>
        {shown.map((h) => (
          <div key={h.id} className={rowClasses.row}>
            <DoneRing title={h.title} status={h.status} onToggle={() => toggle(h)} />
            <div className={rowClasses.main}>
              <LinkAnchor href={`/homework/${h.id}`} c="inherit" fz={16} fw={400} className={rowClasses.title} data-done={h.status === 'done' || undefined}>
                {h.title}
              </LinkAnchor>
              <span className={rowClasses.meta} data-overdue={(h.status !== 'done' && h.dueDate < today) || undefined}>
                {t('homework.due', { date: formatShortDate(h.dueDate, locale) })}
              </span>
              <span className={rowClasses.badge}>
                <StatusBadge kind={homeworkStatusKind(h.status)} label={t(`status.${h.status}`)} />
              </span>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
