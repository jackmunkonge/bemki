import { Box, Group, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';

/** The title is the context, never a greeting. One muted line under it says what needs attention. */
export function PageHeader({ title, subtitle, action, back }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; back?: ReactNode }) {
  return (
    <Box mb={{ base: 16, sm: 20 }} px={{ base: 8, sm: 0 }} pt={{ base: 8, sm: 0 }}>
      {back && <Box mb={{ base: 4, sm: 0 }} lh="20px">{back}</Box>}
      <Group justify="space-between" align="center" gap={16}>
        <Box style={{ minWidth: 0 }}>
          <Title order={1} fz={{ base: 20, sm: 28 }} lh={{ base: '28px', sm: '36px' }}>
            {title}
          </Title>
          {subtitle && (
            <Text c="dimmed" fz="sm" mt={4}>
              {subtitle}
            </Text>
          )}
        </Box>
        {action}
      </Group>
    </Box>
  );
}
