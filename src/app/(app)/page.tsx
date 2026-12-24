import { LinkAnchor, LinkButton } from '@/components/links';
import { Anchor, Box, Button, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { ArrowRight, BookOpen, ClipboardList, Clock, Download, Images } from 'lucide-react';
import { BatchActions } from '@/components/capture/BatchActions';
import { CardHead } from '@/components/CardHead';
import { NextClassCard } from '@/components/calendar/NextClassCard';
import { CourseFlag } from '@/components/CourseFlag';
import { HomeworkRow } from '@/components/HomeworkRow';
import { IndexCardStack } from '@/components/IndexCard';
import { LessonTimeline } from '@/components/LessonTimeline';
import { PageHeader } from '@/components/PageHeader';
import { MoreThumb, SlideThumb } from '@/components/SlideThumb';
import type { Locale, User } from '@/db/schema';
import { daysBetween, formatLongDate, formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import { timeZone } from '@/lib/time-zone';
import { getI18n } from '@/lib/i18n/server';
import type { T } from '@/lib/i18n/core';
import { cardCountsByCourse, homeworkDue, lastExport, latestSuggestedCard, readingQueue, teacherHomework } from '@/lib/services/dashboard';
import { listLessons } from '@/lib/services/lessons';
import { requireUser, userCourses } from '@/lib/session';

export const metadata = { title: 'Dashboard' };

const cardPadding = { base: 16, sm: 20 };

export default async function DashboardPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  return user.role === 'teacher' ? <TeacherDashboard user={user} t={t} locale={locale} /> : <StudentDashboard user={user} t={t} locale={locale} />;
}

async function StudentDashboard({ user, t, locale }: { user: User; t: T; locale: Locale }) {
  const tz = await timeZone();
  const courseIds = (await userCourses(user.id)).map((c) => c.id);
  const today = todayISO(tz);
  const [suggested, sample, homework, queue, backlog, exported, lessons] = await Promise.all([
    cardCountsByCourse(courseIds, 'suggested'),
    latestSuggestedCard(courseIds),
    homeworkDue(courseIds, today),
    readingQueue(),
    cardCountsByCourse(courseIds, 'approved'),
    lastExport(),
    listLessons(courseIds, 4),
  ]);
  const attention = [suggested.total > 0, homework.dueThisWeek > 0, queue.count > 0].filter(Boolean).length;
  const oldestDays = queue.oldest ? daysBetween(isoDateOf(queue.oldest, tz), today) : 0;

  const hero = (
    <Paper p={cardPadding} h="100%">
      <Group justify="space-between" align="center" gap={24} h="100%" wrap="wrap-reverse">
        <Stack gap={12} style={{ flex: '1 1 260px' }}>
          <Text fz="sm" c="dimmed">
            {t('dashboard.waitingForApproval')}
          </Text>
          {suggested.total > 0 ? (
            <>
              <Group gap={12} align="baseline" wrap="nowrap">
                <Text fz={44} lh="48px" fw={600} style={{ letterSpacing: '-0.02em' }} className="tabular">
                  {suggested.total}
                </Text>
                <Text c="dimmed">{t('dashboard.cardsToCheck', { count: suggested.total })}</Text>
              </Group>
              <Group gap={8}>
                {suggested.byCourse.map((c) => (
                  <CourseFlag key={c.code} code={c.code} count={c.n} title={t(`courses.${c.code}`)} />
                ))}
              </Group>
              <Box mt={8}>
                <LinkButton href="/inbox" rightSection={<ArrowRight size={16} strokeWidth={1.5} />}>
                  {t('dashboard.reviewCards')}
                </LinkButton>
              </Box>
            </>
          ) : (
            <Text c="dimmed">{t('dashboard.noCardsWaiting')}</Text>
          )}
        </Stack>
        {sample && <IndexCardStack front={sample.front} back={sample.back} course={sample.code} />}
      </Group>
    </Paper>
  );

  const homeworkCard = (
    <Paper p={cardPadding} h="100%">
      <Stack gap={20}>
        <CardHead
          icon={<ClipboardList size={18} strokeWidth={1.5} />}
          title={t('dashboard.homeworkDue')}
          description={homework.dueThisWeek ? t('dashboard.dueThisWeek', { count: homework.dueThisWeek }) : t('dashboard.nothingDue')}
          right={
            <LinkAnchor href="/homework">
              {t('dashboard.allHomework')}
            </LinkAnchor>
          }
        />
        <Stack gap={16}>
          {homework.items.slice(0, 2).map(({ hw, code }) => (
            <HomeworkRow key={hw.id} hw={hw} code={code} t={t} locale={locale} today={today} />
          ))}
        </Stack>
      </Stack>
    </Paper>
  );

  const queueCard = (
    <Paper p={cardPadding} h="100%">
      <Stack gap={20} h="100%" justify="space-between">
        <Stack gap={20}>
          <CardHead icon={<Images size={18} strokeWidth={1.5} />} title={t('dashboard.readingQueue')} description={t('dashboard.readingQueueDesc')} />
          {queue.count > 0 ? (
            <Stack gap={12}>
              <Group gap={8} align="baseline">
                <Text fz={20} lh="28px" fw={600} className="tabular">
                  {queue.count}
                </Text>
                <Text fz="sm" c="dimmed">
                  {t('dashboard.screenshotsWaiting', { count: queue.count })}
                </Text>
              </Group>
              {[3, 5].map((shown) => (
                <Group key={shown} gap={8} wrap="nowrap" hiddenFrom={shown === 3 ? "sm" : undefined} visibleFrom={shown === 5 ? "sm" : undefined}>
                  {queue.previews.slice(0, shown).map((p) => (
                    <SlideThumb key={p.id} url={p.url} />
                  ))}
                  {queue.count > Math.min(shown, queue.previews.length) && <MoreThumb n={queue.count - Math.min(shown, queue.previews.length)} />}
                </Group>
              ))}
              {oldestDays > 0 && (
                <Text fz="sm" c="dimmed">
                  {t('dashboard.oldestWaiting', { count: oldestDays })}
                </Text>
              )}
            </Stack>
          ) : (
            <Text fz="sm" c="dimmed">
              {t('dashboard.queueEmpty')}
            </Text>
          )}
        </Stack>
        <BatchActions waiting={queue.count} />
      </Stack>
    </Paper>
  );

  const backlogCard = (
    <Paper p={cardPadding} h="100%">
      <Stack gap={20} h="100%" justify="space-between">
        <Stack gap={20}>
          <CardHead icon={<Download size={18} strokeWidth={1.5} />} title={t('dashboard.exportBacklog')} description={t('dashboard.exportBacklogDesc')} />
          <Stack gap={12}>
            <Group gap={8} align="baseline">
              <Text fz={20} lh="28px" fw={600} className="tabular">
                {backlog.total}
              </Text>
              <Text fz="sm" c="dimmed">
                {t('dashboard.cards', { count: backlog.total })}
              </Text>
              {backlog.byCourse.map((c) => (
                <CourseFlag key={c.code} code={c.code} count={c.n} title={t(`courses.${c.code}`)} />
              ))}
            </Group>
            <Group gap={8} c="dimmed">
              <Clock size={16} strokeWidth={1.5} />
              <Text fz="sm">{exported ? t('dashboard.lastExported', { date: formatShortDate(isoDateOf(exported.createdAt, tz), locale) }) : t('dashboard.neverExported')}</Text>
            </Group>
          </Stack>
        </Stack>
        <Box>
          <LinkButton href="/export" variant="light" leftSection={<Download size={16} strokeWidth={1.5} />} disabled={backlog.total === 0}>
            {t('export.exportCsv')}
          </LinkButton>
        </Box>
      </Stack>
    </Paper>
  );

  const lessonsCard = (
    <Paper p={cardPadding}>
      <Stack gap={20}>
        <CardHead
          icon={<BookOpen size={18} strokeWidth={1.5} />}
          title={t('dashboard.recentLessons')}
          description={t('dashboard.byClassDate')}
          right={
            <LinkAnchor href="/lessons">
              {t('dashboard.allLessons')}
            </LinkAnchor>
          }
        />
        {lessons.length ? <LessonTimeline lessons={lessons} t={t} locale={locale} /> : <Text fz="sm" c="dimmed">{t('dashboard.noLessons')}</Text>}
      </Stack>
    </Paper>
  );

  return (
    <>
      <PageHeader title={formatLongDate(today, locale)} subtitle={attention ? t('dashboard.attention', { count: attention }) : t('dashboard.allClear')} />
      <Stack gap="var(--page-gap)">
        {/* Desktop: the hero at about 62% next to homework. Tablet and phone: the hero spans the width. */}
        <Box style={{ display: 'grid', gap: 'var(--page-gap)' }} className="dash-row-1">
          {hero}
          {homeworkCard}
        </Box>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="var(--page-gap)">
          {queueCard}
          {backlogCard}
        </SimpleGrid>
        <NextClassCard user={user} t={t} locale={locale} tz={tz} />
        {lessonsCard}
      </Stack>
      <style>{`
        .dash-row-1 { grid-template-columns: 1fr; }
        @media (min-width: 75em) { .dash-row-1 { grid-template-columns: 62fr 38fr; } }
      `}</style>
    </>
  );
}

async function TeacherDashboard({ user, t, locale }: { user: User; t: T; locale: Locale }) {
  const tz = await timeZone();
  const courses = await userCourses(user.id);
  const courseIds = courses.map((c) => c.id);
  const teachesPortuguese = courses.some((c) => c.code === 'pt-br');
  const today = todayISO(tz);
  const [lessons, homework] = await Promise.all([listLessons(courseIds, 5), teacherHomework(courseIds, today)]);
  const withDrafts = lessons.filter((l) => l.drafts > 0).length;
  return (
    <>
      <PageHeader
        title={formatLongDate(today, locale)}
        subtitle={withDrafts ? t('dashboard.teacherAttention', { count: withDrafts }) : t('dashboard.teacherAllClear')}
        action={
          teachesPortuguese ? (
            <LinkButton href={`/lessons/new?date=${today}`}>
              {t('lessons.newLesson')}
            </LinkButton>
          ) : undefined
        }
      />
      <Box mb={24}>
        <NextClassCard user={user} t={t} locale={locale} tz={tz} />
      </Box>
      <Box className="teacher-grid" style={{ display: 'grid', gap: 24 }}>
        <Paper p={cardPadding}>
          <Stack gap={20}>
            <CardHead
              icon={<BookOpen size={18} strokeWidth={1.5} />}
              title={t('dashboard.recentLessons')}
              description={t('dashboard.byClassDate')}
              right={
                <LinkAnchor href="/lessons">
                  {t('dashboard.allLessons')}
                </LinkAnchor>
              }
            />
            {lessons.length ? <LessonTimeline lessons={lessons} t={t} locale={locale} showStatus /> : <Text fz="sm" c="dimmed">{t('lessons.emptyTeacher')}</Text>}
          </Stack>
        </Paper>
        <Paper p={cardPadding}>
          <Stack gap={20}>
            <CardHead
              icon={<ClipboardList size={18} strokeWidth={1.5} />}
              title={t('dashboard.yourHomework')}
              description={t('dashboard.yourHomeworkDesc')}
              right={
                <LinkAnchor href="/homework">
                  {t('dashboard.allHomework')}
                </LinkAnchor>
              }
            />
            {homework.length ? (
              <Stack gap={16}>
                {homework.map(({ hw, code }) => (
                  <HomeworkRow key={hw.id} hw={hw} code={code} t={t} locale={locale} today={today} />
                ))}
              </Stack>
            ) : (
              <Text fz="sm" c="dimmed">
                {t('dashboard.noHomework')}
              </Text>
            )}
          </Stack>
        </Paper>
      </Box>
      <style>{`
        .teacher-grid { grid-template-columns: 1fr; }
        @media (min-width: 75em) { .teacher-grid { grid-template-columns: 3fr 2fr; } }
      `}</style>
    </>
  );
}
