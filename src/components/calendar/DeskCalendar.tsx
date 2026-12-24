import { Box, Text } from '@mantine/core';

/**
 * The calendar page's one rich element: a desk calendar page for the next
 * class, with the index card's accent rule under its month band.
 */
export function DeskCalendar({ month, day, weekday }: { month: string; day: string; weekday: string }) {
  return (
    <Box
      w={136}
      style={{
        flexShrink: 0,
        background: 'var(--bemki-surface)',
        border: '1px solid var(--bemki-line)',
        borderRadius: 6,
        boxShadow: 'var(--bemki-float)',
        overflow: 'hidden',
        textAlign: 'center',
      }}
      aria-hidden
    >
      <Box py={8} bg="var(--bemki-accent-soft)" style={{ borderBottom: '1.5px solid var(--bemki-accent)' }}>
        <Text fz="sm" fw={600} c="var(--bemki-accent-strong)">
          {month}
        </Text>
      </Box>
      <Box pt={16} pb={20}>
        <Text fz={44} lh="48px" fw={600} className="tabular" style={{ letterSpacing: '-0.02em' }}>
          {day}
        </Text>
        <Text fz="sm" c="dimmed" mt={4}>
          {weekday}
        </Text>
      </Box>
    </Box>
  );
}
