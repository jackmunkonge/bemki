import { LinkAnchor, LinkButton } from '@/components/links';
import { Anchor, Box, Group, Text, Timeline, TimelineItem } from '@mantine/core';
import { ChevronRight } from 'lucide-react';
import type { Locale } from '@/db/schema';
import { formatShortDate } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';
import type { LessonSummary } from '@/lib/services/lessons';
import { CourseFlag } from './CourseFlag';
import { lessonMetaLine } from './lessonMeta';
import { StatusBadge } from './StatusBadge';

/** History by date: the newest bullet is filled accent, the rest surface with a line border. */
export function LessonTimeline({ lessons, t, locale, showStatus = false }: { lessons: LessonSummary[]; t: T; locale: Locale; showStatus?: boolean }) {
  return (
    <Timeline bulletSize={20} lineWidth={2} styles={{ itemBody: { paddingLeft: 4 } }} color="bemki" active={0}>
      {lessons.map((l, i) => (
        <TimelineItem
          key={l.id}
          bullet={<Box w={20} h={20} style={{ borderRadius: 99, background: i === 0 ? 'var(--bemki-accent)' : 'var(--bemki-surface)', border: i === 0 ? 'none' : '1.5px solid var(--bemki-line)' }} />}
          styles={{ itemBullet: { background: 'transparent', border: 'none' } }}
        >
          <LinkAnchor href={`/lessons/${l.id}`} underline="never" c="inherit" fw={400} fz="md" display="block">
            <Group justify="space-between" wrap="nowrap" gap={12}>
              <Box style={{ minWidth: 0 }}>
                <Group gap={8} wrap="nowrap">
                  <Text fz="sm" fw={600}>
                    {formatShortDate(l.date, locale)}
                  </Text>
                  <CourseFlag code={l.courseCode} title={t(`courses.${l.courseCode}`)} />
                  {showStatus && <StatusBadge kind={l.reviewed ? 'finished' : 'pending'} label={t(l.reviewed ? 'status.reviewed' : 'status.unreviewed')} />}
                </Group>
                <Text fz="sm" c="dimmed" mt={2}>
                  {lessonMetaLine(l, t)}
                </Text>
              </Box>
              <ChevronRight size={16} strokeWidth={1.5} color="var(--bemki-ink-subtle)" style={{ flexShrink: 0 }} />
            </Group>
          </LinkAnchor>
        </TimelineItem>
      ))}
    </Timeline>
  );
}
