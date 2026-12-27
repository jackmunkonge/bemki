'use client';
import { Button, Paper, Text } from '@mantine/core';
import { Check, Pencil } from 'lucide-react';
import { setEntriesStatus, undoReady } from '@/app/actions/lessons';
import { NewLessonButton } from '@/components/lessons/NewLesson';
import { LinkButton } from '@/components/links';
import { CardPile } from '@/components/pile/CardPile';
import { PileCard } from '@/components/pile/PileCard';
import pileClasses from '@/components/pile/pile.module.css';
import { usePile } from '@/components/pile/usePile';
import { Roll } from '@/components/Roll';
import type { ContentEntry, CourseCode } from '@/db/schema';
import { cardFace, cardFieldsFromEntry, DEFAULT_NOTE_TYPE } from '@/lib/anki/cards';
import { formatShortDate } from '@/lib/dates';
import { useI18n } from '@/lib/i18n/client';
import classes from './dashboard.module.css';

export type Draft = Pick<ContentEntry, 'id' | 'type' | 'text' | 'translation' | 'explanation' | 'example'> & { lessonId: string; date: string; code: CourseCode };

/** The teacher's review tray: drafts as the cards they will be, to mark ready on the spot. */
export function DraftTray({ drafts, total, student, newLesson, firstDay }: { drafts: Draft[]; total: number; student: string | null; newLesson: { date: string; nextClass: string | null } | null; firstDay: boolean }) {
  const { t, locale } = useI18n();
  const name = student ?? t('dashboard.theStudent');
  const pile = usePile({
    cards: drafts,
    total,
    accept: async (d: Draft) => void (await setEntriesStatus(d.lessonId, [d.id], 'ready')),
    undo: async (d) => ((await undoReady(d.lessonId, [d.id])).restored ? undefined : t('studio.tooLate')),
    acceptedMessage: (d) => t('dashboard.markedReady', { front: cardFace(cardFieldsFromEntry(d)).front }),
  });

  if (!pile.count && !pile.exits.length) {
    return (
      <Paper component="section" className={classes.hero} data-empty>
        <div className={pileClasses.tray}>
          <div className={`${classes.trayEmpty} bemki-fade`} style={{ gap: 16 }}>
            <Text c="dimmed">{t(firstDay ? 'lessons.emptyTeacher' : 'dashboard.teacherAllClear')}</Text>
            {newLesson && <NewLessonButton {...newLesson} />}
          </div>
        </div>
      </Paper>
    );
  }

  const top = pile.top;
  // One date only when every draft is from that lesson.
  const oneLesson = drafts.length === total && drafts.every((d) => d.lessonId === drafts[0].lessonId);
  const buttons = (size?: 'lg') => (
    <>
      <LinkButton size={size} variant="subtle" color="gray" c="var(--bemki-ink)" leftSection={<Pencil size={16} strokeWidth={1.5} />} href={top ? `/lessons/${top.lessonId}?edit=${top.id}` : '/lessons'}>
        {t('common.edit')}
      </LinkButton>
      <Button size={size} leftSection={<Check size={16} strokeWidth={1.5} />} onClick={pile.accept} disabled={!top}>
        {t('studio.markReady')}
      </Button>
    </>
  );
  return (
    <Paper component="section" className={classes.hero}>
      <div className={classes.heroText}>
        <Text fz="sm" lh="20px" c="dimmed">
          {t('dashboard.draftsToFinish')}
        </Text>
        <div className={classes.heroCount}>
          <span className={classes.figure}>
            <Roll value={pile.count} />
          </span>
          <Text lh="24px" c="dimmed">
            {oneLesson ? t('dashboard.draftItemsFrom', { count: pile.count, date: formatShortDate(drafts[0].date, locale), name }) : t('dashboard.draftItems', { count: pile.count, name })}
          </Text>
        </div>
        {top && (
          <LinkButton href={`/lessons/${top.lessonId}`} variant="light" visibleFrom="sm">
            {t('dashboard.openLesson')}
          </LinkButton>
        )}
      </div>
      <div className={pileClasses.tray}>
        <CardPile pile={pile} keys={false} label={t('dashboard.draftPile')} render={(d) => <PileCard {...cardFieldsFromEntry(d)} noteType={DEFAULT_NOTE_TYPE[d.type]} code={d.code} />} />
        <div className={classes.inTray}>
          <div className={pileClasses.controls} style={{ gap: 8 }}>
            {buttons()}
          </div>
        </div>
      </div>
      <div className={classes.underTray}>
        <div className={pileClasses.touch}>{buttons('lg')}</div>
      </div>
    </Paper>
  );
}
