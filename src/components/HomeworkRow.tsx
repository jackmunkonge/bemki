import { LinkAnchor, LinkButton } from '@/components/links';
import { Anchor, Box, Group, Text } from '@mantine/core';
import { Calendar } from 'lucide-react';
import type { CourseCode, Homework, Locale } from '@/db/schema';
import { formatShortDate } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';
import { CourseFlag } from './CourseFlag';
import { homeworkStatusKind, StatusBadge } from './StatusBadge';

/** `today` is the viewer's date (YYYY-MM-DD), used to mark overdue homework. */
export function HomeworkRow({ hw, code, t, locale, today }: { hw: Homework; code: CourseCode; t: T; locale: Locale; today: string }) {
  const overdue = hw.status !== 'done' && hw.dueDate < today;
  return (
    <Box>
      <LinkAnchor href={`/homework/${hw.id}`} c="var(--bemki-ink)" fw={400} fz="md" underline="hover" lh="24px">
        {hw.title}
      </LinkAnchor>
      <Group justify="space-between" mt={4} gap={8} wrap="nowrap">
        <Group gap={8} wrap="nowrap">
          <CourseFlag code={code} title={t(`courses.${code}`)} />
          <Group gap={4} wrap="nowrap" c={overdue ? 'var(--bemki-error)' : 'dimmed'}>
            <Calendar size={16} strokeWidth={1.5} />
            <Text fz="sm">{t('homework.due', { date: formatShortDate(hw.dueDate, locale) })}</Text>
          </Group>
        </Group>
        <StatusBadge kind={homeworkStatusKind(hw.status)} label={t(`status.${hw.status}`)} />
      </Group>
    </Box>
  );
}
