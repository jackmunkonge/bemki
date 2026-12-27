import { Text } from '@mantine/core';
import { ChevronRight } from 'lucide-react';
import { NextClassCard } from '@/components/calendar/NextClassCard';
import { BatchActions } from '@/components/capture/BatchActions';
import classes from '@/components/dashboard/dashboard.module.css';
import { DraftTray } from '@/components/dashboard/DraftTray';
import { ExportBacklog } from '@/components/dashboard/ExportBacklog';
import { HomeworkDue } from '@/components/dashboard/HomeworkDue';
import { ReviewTray } from '@/components/dashboard/ReviewTray';
import { dueLine } from '@/components/homework/due';
import { LessonRows } from '@/components/lessons/LessonRows';
import { LessonTimeline } from '@/components/LessonTimeline';
import { LinkAnchor, LinkRow } from '@/components/links';
import list from '@/components/list.module.css';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { SlideThumb } from '@/components/SlideThumb';
import { homeworkStatusKind, StatusBadge } from '@/components/StatusBadge';
import type { Locale, User } from '@/db/schema';
import { classTime } from '@/lib/calendar/format';
import { formatLongDate, formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';
import { getI18n } from '@/lib/i18n/server';
import { calendarCourses, newLessonDate, nextClass } from '@/lib/services/calendar';
import { classScope } from '@/lib/services/classes';
import { cardCountsByCourse, draftQueue, homeworkDue, lastExport, monthItems, readingQueue, suggestedQueue, teacherHomework } from '@/lib/services/dashboard';
import { memberNames } from '@/lib/services/homework';
import { lessonWords, listLessons } from '@/lib/services/lessons';
import { requireUser } from '@/lib/session';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  return user.role === 'teacher' ? <TeacherDashboard user={user} t={t} locale={locale} /> : <StudentDashboard user={user} t={t} locale={locale} />;
}

async function StudentDashboard({ user, t, locale }: { user: User; t: T; locale: Locale }) {
  const tz = await timeZone();
  const { current, courseIds } = await classScope(user);
  const today = todayISO(tz);
  if (!current) return <PageHeader title={formatLongDate(today, locale)} />;

  const [calendar, suggested, cards, homework, queue, backlog, exported, lessons] = await Promise.all([
    calendarCourses(user.id),
    cardCountsByCourse(courseIds, 'suggested'),
    suggestedQueue(courseIds),
    homeworkDue(courseIds),
    readingQueue(courseIds),
    cardCountsByCourse(courseIds, 'approved'),
    lastExport(current.code),
    listLessons(courseIds, 4),
  ]);
  const words = lessons[0]?.entries ? await lessonWords(lessons[0].id) : [];

  const waiting = [
    suggested.total && t('dashboard.summaryCards', { count: suggested.total }),
    queue.count && t('dashboard.summaryScreenshots', { count: queue.count }),
    homework.open && t('dashboard.summaryHomework', { count: homework.open }),
  ].filter((x): x is string => !!x);
  const summary = waiting.length ? new Intl.ListFormat(locale === 'en' ? 'en-GB' : locale).format(waiting) : t('dashboard.allClear');

  // Portuguese classes are booked here; Chibemba slides are read here.
  const hasQueue = current.code === 'bemba';
  const hasCalendar = !!calendar.find((c) => c.id === current.id)?.calendarEnabled;

  return (
    <>
      <PageHeader title={formatLongDate(today, locale)} subtitle={summary} />
      <div className={classes.grid} data-side={hasQueue || hasCalendar ? undefined : 'none'}>
        <ReviewTray cards={cards} total={suggested.total} canExport={backlog.total > 0} />
        <HomeworkDue items={homework.items} open={homework.open} today={today} />
        {hasQueue && (
          <Section
            title={t('dashboard.readingQueue')}
            description={queue.count ? t('dashboard.screenshotsWaiting', { count: queue.count }) : t('dashboard.queueEmpty')}
            className={classes.queue}
          >
            {queue.previews.length > 0 && (
              <div className={classes.slides} aria-hidden>
                {queue.previews.map((p) => (
                  <div key={p.id} className={classes.slide}>
                    <SlideThumb url={p.url} />
                  </div>
                ))}
              </div>
            )}
            <BatchActions waiting={queue.count} />
          </Section>
        )}
        {hasCalendar && !hasQueue && <NextClassCard user={user} courseIds={courseIds} today={today} t={t} locale={locale} tz={tz} />}
        {/* Nothing to say about exports until there has been a card to export */}
        {(backlog.total > 0 || exported) && (
          <ExportBacklog
            count={backlog.total}
            code={current.code}
            lastExported={exported ? t('dashboard.lastExported', { date: formatShortDate(isoDateOf(exported.createdAt, tz), locale) }) : t('dashboard.neverExported')}
          />
        )}
        <Section
          title={t('dashboard.recentLessons')}
          description={t('dashboard.byClassDate')}
          right={<LinkAnchor href="/lessons">{t('dashboard.allLessons')}</LinkAnchor>}
          className={classes.lessons}
        >
          {lessons.length ? <LessonTimeline lessons={lessons} words={words} t={t} locale={locale} /> : <Text fz="sm" c="dimmed">{current.name && !hasQueue ? t('dashboard.noLessons', { name: current.name }) : t('dashboard.noLessonsYet')}</Text>}
        </Section>
      </div>
    </>
  );
}

async function TeacherDashboard({ user, t, locale }: { user: User; t: T; locale: Locale }) {
  const tz = await timeZone();
  const today = todayISO(tz);
  const { classes: courses, courseIds } = await classScope(user);
  const portuguese = courses.find((c) => c.code === 'pt-br');
  const [lessons, homework, drafts, month, next, students, newLesson] = await Promise.all([
    listLessons(courseIds, 4),
    teacherHomework(courseIds, today),
    draftQueue(courseIds),
    monthItems(courseIds, today.slice(0, 7)),
    nextClass(courseIds),
    courses[0] ? memberNames(courses[0].id, 'student') : [],
    newLessonDate(courseIds, tz),
  ]);
  const student = students.join(', ') || null;
  const name = student ?? t('dashboard.theStudent');
  const time = next && classTime(next.startsAt, next.endsAt, tz, locale);
  const subtitle = [
    drafts.total ? t('dashboard.draftsCount', { count: drafts.total }) : t('dashboard.teacherAllClear'),
    time && t('dashboard.nextClassAt', { date: time.short, time: time.start }),
  ]
    .filter(Boolean)
    .join(', ');
  const figures = [
    { n: month.approved, label: t('dashboard.monthApproved') },
    { n: month.waiting, label: t('dashboard.monthWaiting', { name }) },
    { n: month.drafts, label: t('dashboard.monthDrafts', { count: month.drafts }) },
  ];
  return (
    <>
      <PageHeader title={formatLongDate(today, locale)} subtitle={lessons.length ? subtitle : undefined} />
      <div className={classes.grid} data-teacher>
        <DraftTray drafts={drafts.items} total={drafts.total} student={student} newLesson={portuguese ? newLesson : null} firstDay={!lessons.length} />
        <Section title={t('dashboard.yourHomework')} description={t('dashboard.yourHomeworkDesc')} right={<LinkAnchor href="/homework">{t('dashboard.allHomework')}</LinkAnchor>} className={classes.homework}>
          {homework.length ? (
            <div className={list.rows}>
              {homework.map(({ hw }) => (
                <LinkRow key={hw.id} href={`/homework/${hw.id}`} className={list.row}>
                  <span className={list.main}>
                    <span className={list.title}>{hw.title}</span>
                    <span className={list.sub}>{dueLine(hw.dueDate, today, t, locale)}</span>
                  </span>
                  <StatusBadge kind={homeworkStatusKind(hw.status)} label={t(`status.${hw.status}`)} />
                  <ChevronRight size={16} strokeWidth={1.5} className={list.chevron} data-wide />
                </LinkRow>
              ))}
            </div>
          ) : (
            <Text fz="sm" c="dimmed">
              {t('dashboard.noHomework')}
            </Text>
          )}
        </Section>
        <NextClassCard user={user} courseIds={courseIds} today={today} t={t} locale={locale} tz={tz} />
        {figures.some((f) => f.n > 0) && (
          <Section title={t('dashboard.monthItems', { month: new Intl.DateTimeFormat(locale, { month: 'long', timeZone: tz }).format(new Date()) })} description={t('dashboard.monthItemsDesc', { name })}>
            <div className={classes.figures}>
              {figures.map((f) => (
                <div key={f.label}>
                  <b className="tabular">{f.n}</b>
                  <span>{f.label}</span>
                </div>
              ))}
            </div>
          </Section>
        )}
        {lessons.length > 0 && (
          <Section title={t('dashboard.recentLessons')} description={t('dashboard.byClassDate')} right={<LinkAnchor href="/lessons">{t('dashboard.allLessons')}</LinkAnchor>}>
            <LessonRows lessons={lessons} teacher t={t} locale={locale} />
          </Section>
        )}
      </div>
    </>
  );
}
