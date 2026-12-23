import { Box, Group, Paper, Stack, Text } from '@mantine/core';
import { ChevronRight } from 'lucide-react';
import { CourseFlag } from '@/components/CourseFlag';
import { EmptyState } from '@/components/EmptyState';
import { FilterControl } from '@/components/FilterControl';
import { lessonMetaLine } from '@/components/lessonMeta';
import { LinkButton, LinkRow } from '@/components/links';
import { PageHeader } from '@/components/PageHeader';
import { lessonStatusKind, StatusBadge } from '@/components/StatusBadge';
import { formatMonth, formatShortDate, todayISO } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import { listLessons, type LessonSummary } from '@/lib/services/lessons';
import { requireUser, userCourses } from '@/lib/session';

export const metadata = { title: 'Lessons' };

export default async function LessonsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const tz = await timeZone();
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const { status = 'all' } = await searchParams;
  const courses = await userCourses(user.id);
  const all = await listLessons(courses.map((c) => c.id));
  const teacher = user.role === 'teacher';
  const canCreate = teacher && courses.some((c) => c.code === 'pt-br');
  const lessons = all.filter((l) => (status === 'unreviewed' ? !l.reviewed : status === 'reviewed' ? l.reviewed : true));
  const toReview = all.filter((l) => !l.reviewed).length;

  const groups = new Map<string, LessonSummary[]>();
  for (const l of lessons) {
    const key = l.date.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }

  return (
    <>
      <PageHeader
        title={t('lessons.title')}
        subtitle={teacher ? t('lessons.teacherSubtitle') : toReview ? t('lessons.subtitle', { count: toReview }) : t('lessons.subtitleClear')}
        action={canCreate ? <LinkButton href={`/lessons/new?date=${todayISO(tz)}`}>{t('lessons.newLesson')}</LinkButton> : undefined}
      />
      <Box mb={24}>
        <FilterControl
          param="status"
          value={status}
          options={[
            { value: 'all', label: t('common.all') },
            { value: 'unreviewed', label: t('status.unreviewed') },
            { value: 'reviewed', label: t('status.reviewed') },
          ]}
        />
      </Box>
      {lessons.length === 0 ? (
        <Paper>
          <EmptyState
            text={all.length === 0 ? (teacher ? t('lessons.emptyTeacher') : t('lessons.empty')) : t('lessons.emptyFilter')}
            action={canCreate && all.length === 0 ? <LinkButton href={`/lessons/new?date=${todayISO(tz)}`}>{t('lessons.newLesson')}</LinkButton> : undefined}
          />
        </Paper>
      ) : (
        <Stack gap={32}>
          {[...groups.entries()].map(([month, items]) => (
            <Box key={month}>
              <Text fz="sm" fw={600} c="dimmed" mb={8}>
                {formatMonth(`${month}-01`, locale)}
              </Text>
              <Paper p={0} style={{ overflow: 'hidden' }}>
                {items.map((l, i) => (
                  <LinkRow
                    key={l.id}
                    href={`/lessons/${l.id}`}
                    display="block"
                    px={{ base: 16, sm: 20 }}
                    py={16}
                    style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined }}
                    className="row-hover"
                  >
                    <Group justify="space-between" wrap="nowrap" gap={12}>
                      <Box style={{ minWidth: 0 }}>
                        <Group gap={8} wrap="nowrap">
                          <Text fw={600} fz="md">
                            {formatShortDate(l.date, locale)}
                          </Text>
                          {!teacher && <CourseFlag code={l.courseCode} title={t(`courses.${l.courseCode}`)} />}
                        </Group>
                        <Text fz="sm" c="dimmed" mt={2}>
                          {lessonMetaLine(l, t)}
                          {teacher && l.drafts > 0 ? ` · ${t('lessonMeta.drafts', { count: l.drafts })}` : ''}
                        </Text>
                      </Box>
                      <Group gap={12} wrap="nowrap">
                        <StatusBadge kind={lessonStatusKind(l.reviewed)} label={t(l.reviewed ? 'status.reviewed' : 'status.unreviewed')} />
                        <ChevronRight size={16} strokeWidth={1.5} color="var(--bemki-ink-subtle)" />
                      </Group>
                    </Group>
                  </LinkRow>
                ))}
              </Paper>
            </Box>
          ))}
        </Stack>
      )}
    </>
  );
}
