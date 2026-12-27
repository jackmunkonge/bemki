import { Paper, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import classes from './section.module.css';

/** A card on the desk: title over a line of description, an optional link on the right, then the content. */
export function Section({ title, description, right, children, className, gap = 20 }: { title: ReactNode; description?: ReactNode; right?: ReactNode; children?: ReactNode; className?: string; gap?: number }) {
  return (
    <Paper component="section" className={`${classes.section} ${className ?? ''}`} style={{ gap }}>
      <SectionHead title={title} description={description} right={right} />
      {children}
    </Paper>
  );
}

export function SectionHead({ title, description, right }: { title: ReactNode; description?: ReactNode; right?: ReactNode }) {
  return (
    <div className={classes.head}>
      <div className={classes.text}>
        <Text component="h2" fz={17} lh="24px" fw={600} m={0}>
          {title}
        </Text>
        {description && (
          <Text component="div" fz="sm" lh="20px" c="dimmed">
            {description}
          </Text>
        )}
      </div>
      {right && <div className={classes.right}>{right}</div>}
    </div>
  );
}
