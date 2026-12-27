'use client';
import { UnstyledButton } from '@mantine/core';
import { useI18n } from '@/lib/i18n/client';
import classes from './homework.module.css';

/** The ring at the start of a homework row: tick it off, or tap again to reopen. */
export function DoneRing({ title, status, onToggle }: { title: string; status: 'not_started' | 'in_progress' | 'done'; onToggle: () => void }) {
  const { t } = useI18n();
  const done = status === 'done';
  return (
    <UnstyledButton
      className={classes.ring}
      data-status={status}
      role="checkbox"
      aria-checked={done}
      aria-label={t(done ? 'homework.reopen' : 'homework.markDone', { title })}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden>
        <circle cx="12" cy="12" r="11.25" />
        <path d="M7.5 12.5l3 3 6-6.5" pathLength={1} />
      </svg>
    </UnstyledButton>
  );
}
