import { LinkAnchor } from '@/components/links';
import { Text } from '@mantine/core';
import { ChevronRight } from 'lucide-react';
import type { Locale } from '@/db/schema';
import { formatShortDate } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';
import type { LessonSummary } from '@/lib/services/lessons';
import { lessonMetaLine } from './lessonMeta';
import classes from './timeline.module.css';

/** Lessons by date. The newest bullet is filled, and can preview a few of the lesson's words. */
export function LessonTimeline({ lessons, words = [], t, locale }: { lessons: LessonSummary[]; words?: string[]; t: T; locale: Locale }) {
  return (
    <ol className={classes.list}>
      {lessons.map((l, i) => (
        <li key={l.id} className={classes.item}>
          <LinkAnchor href={`/lessons/${l.id}`} underline="never" c="inherit" fw={400} className={classes.link}>
            <span className={classes.body}>
              <span className={classes.head}>
                <Text span fz="sm" lh="20px" fw={600}>
                  {formatShortDate(l.date, locale)}
                </Text>
              </span>
              <Text span display="block" fz="sm" lh="20px" c="dimmed">
                {lessonMetaLine(l, t)}
              </Text>
              {i === 0 && words.length > 0 && <Words words={words} total={l.entries} t={t} />}
            </span>
            <ChevronRight size={16} strokeWidth={1.5} color="var(--bemki-ink-muted)" />
          </LinkAnchor>
        </li>
      ))}
    </ol>
  );
}

/** Up to four words, two on phone, then how many more there are. */
export function Words({ words, total = 0, t }: { words: string[]; total?: number; t: T }) {
  const more = (shown: number) => (total > shown ? t('dashboard.moreWords', { count: total - shown }) : '');
  return (
    <span className={classes.words}>
      {words.map((w, i) => (
        <span key={i} className={classes.word}>
          {w}
        </span>
      ))}
      {total > 0 && (
        <>
          <span className={classes.moreWide}>{more(words.length)}</span>
          <span className={classes.morePhone}>{more(Math.min(2, words.length))}</span>
        </>
      )}
    </span>
  );
}
