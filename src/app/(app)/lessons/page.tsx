import { Box, Paper, Stack } from '@mantine/core';
import { EmptyState } from '@/components/EmptyState';
import { FilterControl } from '@/components/FilterControl';
import { LessonRows } from '@/components/lessons/LessonRows';
import { NewLessonButton } from '@/components/lessons/NewLesson';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { formatMonth } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import { newLessonDate } from '@/lib/services/calendar';
import { classScope } from '@/lib/services/classes';
import { lessonWords, listLessons, type LessonSummary } from '@/lib/services/lessons';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Lessons' };

export default async function LessonsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const tz = await timeZone();
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const { status = 'all' } = await searchParams;
  const { classes: courses, courseIds } = await classScope(user);
  const all = await listLessons(courseIds);
  const teacher = user.role === 'teacher';
  const canCreate = teacher && courses.some((c) => c.code === 'pt-br');
  const newLesson = canCreate ? await newLessonDate(courseIds, tz) : null;
  const lessons = all.filter((l) => (status === 'unreviewed' ? !l.reviewed : status === 'reviewed' ? l.reviewed : true));
  const toReview = all.filter((l) => !l.reviewed).length;

  const newest = all[0];
  const words = !teacher && newest?.entries ? await lessonWords(newest.id, 5) : [];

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
        action={newLesson ? <NewLessonButton {...newLesson} /> : undefined}
      />
      <Box mb="var(--page-gap)">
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
          />
        </Paper>
      ) : (
        <Stack gap="var(--page-gap)" className="bemki-fade" key={status}>
          {[...groups.entries()].map(([month, items]) => (
            <Section key={month} title={formatMonth(`${month}-01`, locale)} description={t('lessons.count', { count: items.length })}>
              <LessonRows lessons={items} teacher={teacher} preview={newest && { id: newest.id, words }} t={t} locale={locale} />
            </Section>
          ))}
        </Stack>
      )}
    </>
  );
}
