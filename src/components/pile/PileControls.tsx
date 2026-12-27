'use client';
import { Button } from '@mantine/core';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import classes from './pile.module.css';

type Props = { onAccept: () => void; onSkip: () => void; acceptLabel?: string; canAccept?: boolean; canSkip?: boolean };

/** Skip and accept with their arrow keys, for inside the tray from tablet up. */
export function PileControls({ onAccept, onSkip, acceptLabel, canAccept = true, canSkip = true }: Props) {
  const { t } = useI18n();
  return (
    <div className={classes.controls}>
      <div>
        <span className={classes.key} aria-hidden>
          <ArrowLeft size={12} strokeWidth={2} />
        </span>
        <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onSkip} disabled={!canSkip}>
          {t('tray.skip')}
        </Button>
      </div>
      <div>
        <Button leftSection={<Check size={16} strokeWidth={1.5} />} onClick={onAccept} disabled={!canAccept}>
          {acceptLabel ?? t('tray.approve')}
        </Button>
        <span className={classes.key} aria-hidden>
          <ArrowRight size={12} strokeWidth={2} />
        </span>
      </div>
    </div>
  );
}

/** The same two buttons at touch size, under the tray on phone. */
export function PileTouchControls({ onAccept, onSkip, acceptLabel, canAccept = true, canSkip = true }: Props) {
  const { t } = useI18n();
  return (
    <div className={classes.touch}>
      <Button size="lg" variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onSkip} disabled={!canSkip}>
        {t('tray.skip')}
      </Button>
      <Button size="lg" leftSection={<Check size={16} strokeWidth={1.5} />} onClick={onAccept} disabled={!canAccept}>
        {acceptLabel ?? t('tray.approve')}
      </Button>
    </div>
  );
}
