import { Paper, Text } from '@mantine/core';
import type { ReactNode } from 'react';

/** A page that can't be shown: what happened, and the one thing to do about it. */
export function PageMessage({ title, text, action }: { title: ReactNode; text?: ReactNode; action: ReactNode }) {
  return (
    <Paper py={40} px={16} ta="center">
      <Text component="h1" fz={17} lh="24px" fw={600} m={0}>
        {title}
      </Text>
      {text && (
        <Text fz="sm" lh="20px" c="dimmed" mt={12}>
          {text}
        </Text>
      )}
      <div style={{ marginTop: 16 }}>{action}</div>
    </Paper>
  );
}
