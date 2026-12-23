import { Box, Text } from '@mantine/core';
import type { CourseCode } from '@/db/schema';
import { COURSE_FLAG } from '@/lib/courses';

/**
 * The dashboard's one moment: a small stack of index cards. The top card has
 * the signature ruled header line, a 1.5 px accent rule under its header.
 */
export function IndexCardStack({ front, back, course, width = 168 }: { front: string; back: string; course: CourseCode; width?: number }) {
  const height = Math.round(width * 0.62);
  const card = {
    position: 'absolute' as const,
    width,
    height,
    borderRadius: 6,
    background: 'var(--bemki-surface)',
    border: '1px solid var(--bemki-line)',
  };
  return (
    <Box pos="relative" w={width + 12} h={height + 14} aria-hidden style={{ flexShrink: 0 }}>
      <Box style={{ ...card, top: 0, left: 10, transform: 'rotate(2.5deg)' }} />
      <Box style={{ ...card, top: 4, left: 5, transform: 'rotate(-1.5deg)' }} />
      <Box style={{ ...card, top: 8, left: 0, boxShadow: 'var(--bemki-float)', padding: '12px 14px', overflow: 'hidden' }}>
        <Box style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 6, borderBottom: '1.5px solid var(--bemki-accent)' }}>
          <Text fz={15} fw={600} truncate>
            {front}
          </Text>
          <Text fz={11}>{COURSE_FLAG[course]}</Text>
        </Box>
        <Text fz={12} c="dimmed" mt={8} lineClamp={2} lh="18px">
          {back}
        </Text>
        <Box mt={6} style={{ borderBottom: '1px solid var(--bemki-line)' }} />
      </Box>
    </Box>
  );
}
