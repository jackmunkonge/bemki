import { Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

/** Calm and helpful: one line of text and the action to take. */
export function EmptyState({ text, action }: { text: ReactNode; action?: ReactNode }) {
  return (
    <Stack align="center" gap={16} py={48} px={16}>
      <Text c="dimmed" ta="center" fz="sm" maw={360}>
        {text}
      </Text>
      {action}
    </Stack>
  );
}
