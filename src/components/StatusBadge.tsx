import { Badge, Box } from '@mantine/core';
import { Check } from 'lucide-react';

export type StatusKind = 'pending' | 'finished' | 'notStarted';

/** One pill per status, never plain text (see design.md, Status). */
export function StatusBadge({ kind, label }: { kind: StatusKind; label: string }) {
  if (kind === 'pending') {
    return (
      <Badge
        variant="light"
        color="bemki"
        styles={{ root: { background: 'var(--bemki-accent-soft)', color: 'var(--bemki-accent-strong)', flexShrink: 0 } }}
        leftSection={<Box w={8} h={8} style={{ borderRadius: 99, background: 'var(--bemki-accent)' }} />}
      >
        {label}
      </Badge>
    );
  }
  if (kind === 'finished') {
    return (
      <Badge
        variant="light"
        styles={{ root: { background: 'var(--bemki-sunken)', color: 'var(--bemki-ink)', flexShrink: 0 } }}
        leftSection={<Check size={12} strokeWidth={2} color="var(--bemki-success)" />}
      >
        {label}
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      styles={{ root: { borderColor: 'var(--bemki-line)', color: 'var(--bemki-ink-muted)', background: 'transparent', flexShrink: 0 } }}
      leftSection={<Box w={8} h={8} style={{ borderRadius: 99, border: '1.5px solid var(--bemki-ink-subtle)' }} />}
    >
      {label}
    </Badge>
  );
}

export function lessonStatusKind(reviewed: boolean): StatusKind {
  return reviewed ? 'finished' : 'pending';
}

export function homeworkStatusKind(status: 'not_started' | 'in_progress' | 'done'): StatusKind {
  return status === 'done' ? 'finished' : status === 'in_progress' ? 'pending' : 'notStarted';
}
