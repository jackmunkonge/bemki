import { Text } from '@mantine/core';
import { FileText, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import classes from './file.module.css';

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** One file: its name and size, with an action on the right. */
export function FileRow({ name, info, action, error, icon: Icon = FileText }: { name: string; info: ReactNode; action?: ReactNode; error?: boolean; icon?: LucideIcon }) {
  return (
    <div className={classes.file}>
      <Icon size={20} strokeWidth={1.5} color="var(--bemki-ink-muted)" style={{ flexShrink: 0 }} />
      <div className={classes.text}>
        <Text fz="sm" lh="20px" fw={600} style={{ overflowWrap: 'anywhere' }}>
          {name}
        </Text>
        <Text fz="sm" lh="20px" c={error ? 'var(--bemki-error)' : 'dimmed'}>
          {info}
        </Text>
      </div>
      {action}
    </div>
  );
}
