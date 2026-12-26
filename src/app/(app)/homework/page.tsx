import { Box, Paper, Stack, Text } from '@mantine/core';
import { and, asc, desc, eq, gte, inArray, ne } from 'drizzle-orm';
import { EmptyState } from '@/components/EmptyState';
import { NewHomeworkButton } from '@/components/homework/HomeworkForm';
import { HomeworkRow } from '@/components/HomeworkRow';
import { PageHeader } from '@/components/PageHeader';
import { db, schema } from '@/db';
import { addDays, todayISO } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import type { MessageKey } from '@/lib/i18n/core';
import { canManageHomework, requireUser, userCourses } from '@/lib/session';

export const metadata = { title: 'Homework' };

export default async function HomeworkPage() {
  const tz = await timeZone();
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const courses = await userCourses(user.id);
  const courseIds = courses.map((c) => c.id);
  const today = todayISO(tz);
  const weekEnd = addDays(today, 6);
  const select = { hw: schema.homework, code: schema.course.code };
  const [open, done] = courseIds.length
    ? await Promise.all([
        db
          .select(select)
          .from(schema.homework)
          .innerJoin(schema.course, eq(schema.course.id, schema.homework.courseId))
          .where(and(inArray(schema.homework.courseId, courseIds), ne(schema.homework.status, 'done')))
          .orderBy(asc(schema.homework.dueDate)),
        db
          .select(select)
          .from(schema.homework)
          .innerJoin(schema.course, eq(schema.course.id, schema.homework.courseId))
          .where(and(inArray(schema.homework.courseId, courseIds), eq(schema.homework.status, 'done'), gte(schema.homework.updatedAt, new Date(Date.now() - 30 * 86_400_000))))
          .orderBy(desc(schema.homework.updatedAt))
          .limit(10),
      ])
    : [[], []];

  const groups: { label: MessageKey; items: typeof open }[] = [
    { label: 'homework.overdue', items: open.filter((h) => h.hw.dueDate < today) },
    { label: 'homework.thisWeek', items: open.filter((h) => h.hw.dueDate >= today && h.hw.dueDate <= weekEnd) },
    { label: 'homework.later', items: open.filter((h) => h.hw.dueDate > weekEnd) },
    { label: 'homework.doneRecently', items: done },
  ];
  const dueThisWeek = groups[0].items.length + groups[1].items.length;
  const teacher = user.role === 'teacher';

  return (
    <>
      <PageHeader
        title={t('homework.title')}
        subtitle={teacher ? t('homework.teacherSubtitle') : dueThisWeek ? t('homework.subtitle', { count: dueThisWeek }) : t('homework.subtitleClear')}
        action={canManageHomework(user) && <NewHomeworkButton courses={courses.map(({ id, code }) => ({ id, code }))} defaultDue={addDays(today, 7)} />}
      />
      {open.length + done.length === 0 ? (
        <Paper>
          <EmptyState text={t('homework.empty')} />
        </Paper>
      ) : (
        <Stack gap={32} maw={760}>
          {groups
            .filter((g) => g.items.length)
            .map((g) => (
              <Box key={g.label}>
                <Text fz="sm" fw={600} c="dimmed" mb={8}>
                  {t(g.label)}
                </Text>
                <Paper p={0}>
                  {g.items.map(({ hw, code }, i) => (
                    <Box key={hw.id} px={{ base: 16, sm: 20 }} py={16} style={{ borderTop: i ? '1px solid var(--bemki-line)' : undefined }}>
                      <HomeworkRow hw={hw} code={code} t={t} locale={locale} today={today} />
                    </Box>
                  ))}
                </Paper>
              </Box>
            ))}
        </Stack>
      )}
    </>
  );
}
