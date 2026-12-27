import { Text } from '@mantine/core';
import type { ReactNode } from 'react';
import classes from './steps.module.css';

/** A short numbered how-to. */
export function Steps({ steps }: { steps: { title: ReactNode; hint?: ReactNode }[] }) {
  return (
    <ol className={classes.steps}>
      {steps.map((s, i) => (
        <li key={i}>
          <span className={classes.number} aria-hidden>
            {i + 1}
          </span>
          <div>
            <Text lh="24px">{s.title}</Text>
            {s.hint && (
              <Text fz="sm" lh="20px" c="dimmed">
                {s.hint}
              </Text>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
