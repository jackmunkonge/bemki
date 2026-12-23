import { Box, Group, Text, ThemeIcon } from '@mantine/core';
import type { ReactNode } from 'react';

/** Card header row: ThemeIcon, title over description, optional link on the right. */
export function CardHead({ icon, title, description, right }: { icon: ReactNode; title: ReactNode; description?: ReactNode; right?: ReactNode }) {
  return (
    <Group justify="space-between" align="flex-start" wrap="nowrap" gap={12}>
      <Group gap={12} wrap="nowrap" align="flex-start">
        <ThemeIcon c="var(--bemki-ink-muted)" bg="var(--bemki-sunken)">
          {icon}
        </ThemeIcon>
        <Box>
          <Text fz={17} lh="24px" fw={600}>
            {title}
          </Text>
          {description && (
            <Text fz="sm" c="dimmed">
              {description}
            </Text>
          )}
        </Box>
      </Group>
      {right && <Box pt={4} style={{ flexShrink: 0 }}>{right}</Box>}
    </Group>
  );
}
