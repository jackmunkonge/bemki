'use client';
import { Button, Center, Paper, Text, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { SlideViewer, type Slide } from '@/components/SlideViewer';
import classes from '@/components/slides.module.css';
import { StatusBadge } from '@/components/StatusBadge';
import { useI18n } from '@/lib/i18n/client';

export type LessonSlide = Slide & { status: 'waiting' | 'in_batch' | 'read'; cards: string | null; text: string };

const SHOWN = 6;

/** A Chibemba lesson: its screenshots, what was read on them, and how many cards came out. */
export function LessonSlides({ slides }: { slides: LessonSlide[] }) {
  const { t } = useI18n();
  const [all, setAll] = useState(slides.length <= SHOWN + 1);
  const [open, setOpen] = useState<{ index: number; from: DOMRect | null } | null>(null);
  return (
    <>
      <div className={classes.grid}>
        {(all ? slides : slides.slice(0, SHOWN)).map((s, i) => (
          <Paper key={s.id} className={`${classes.card} ${i >= SHOWN ? 'bemki-fade' : ''}`}>
            <UnstyledButton
              className={classes.mat}
              aria-label={t('slides.open', { n: i + 1 })}
              onClick={(e) => setOpen({ index: i, from: e.currentTarget.querySelector('img')?.getBoundingClientRect() ?? null })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.url} alt="" loading="lazy" />
            </UnstyledButton>
            <div className={classes.foot}>
              <StatusBadge kind={s.status === 'read' ? 'finished' : 'pending'} label={t(`status.${s.status}`)} />
              <span>{s.status === 'read' ? s.cards : t('lessons.notReadYet')}</span>
            </div>
            {s.text && (
              <Text fz="sm" lh="20px" c="dimmed" style={{ whiteSpace: 'pre-line' }} lineClamp={6}>
                {s.text}
              </Text>
            )}
          </Paper>
        ))}
      </div>
      {!all && (
        <Center mt={20}>
          <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={() => setAll(true)}>
            {t('lessons.showMoreSlides', { count: slides.length - SHOWN })}
          </Button>
        </Center>
      )}
      <SlideViewer slides={slides} index={open?.index ?? null} origin={open?.from} onIndex={(index) => setOpen({ index, from: null })} onClose={() => setOpen(null)} />
    </>
  );
}
