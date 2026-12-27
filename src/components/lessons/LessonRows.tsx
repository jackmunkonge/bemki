import { Text } from '@mantine/core';
import { ChevronRight } from 'lucide-react';
import { lessonMetaLine } from '@/components/lessonMeta';
import { Words } from '@/components/LessonTimeline';
import { LinkRow } from '@/components/links';
import classes from '@/components/list.module.css';
import { lessonStatusKind, StatusBadge } from '@/components/StatusBadge';
import type { Locale } from '@/db/schema';
import { formatShortDate } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';
import type { LessonSummary } from '@/lib/services/lessons';

/** Lessons as rows with their status. Teachers also see how many drafts are left; `preview` shows a few words under one lesson. */
export function LessonRows({ lessons, teacher, preview, t, locale }: { lessons: LessonSummary[]; teacher: boolean; preview?: { id: string; words: string[] }; t: T; locale: Locale }) {
  return (
    <div className={classes.rows}>
      {lessons.map((l) => (
        <LinkRow key={l.id} href={`/lessons/${l.id}`} className={classes.row}>
          <span className={classes.main}>
            <Text span className={classes.title} fw={600}>
              {formatShortDate(l.date, locale)}
            </Text>
            <span className={classes.sub}>
              {lessonMetaLine(l, t)}
              {teacher && l.drafts > 0 ? `. ${t('lessonMeta.drafts', { count: l.drafts })}` : ''}
            </span>
            {l.id === preview?.id && preview.words.length > 0 && <Words words={preview.words} t={t} />}
          </span>
          <StatusBadge kind={lessonStatusKind(l.reviewed)} label={t(l.reviewed ? 'status.reviewed' : 'status.unreviewed')} />
          <ChevronRight size={16} strokeWidth={1.5} className={classes.chevron} data-wide />
        </LinkRow>
      ))}
    </div>
  );
}
