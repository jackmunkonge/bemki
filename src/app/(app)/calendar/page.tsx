import { Badge, Box, Group, Paper, Stack, Text, Timeline, TimelineItem } from '@mantine/core';
import { and, eq, inArray } from 'drizzle-orm';
import { CalendarDays, Clock, Link2 } from 'lucide-react';
import { CardHead } from '@/components/CardHead';
import { AddToCalendarButton, ChangeTimeButton, FeedLink, ScheduleButton, ScheduleForm } from '@/components/calendar/CalendarClient';
import { DeskCalendar } from '@/components/calendar/DeskCalendar';
import { CourseFlag } from '@/components/CourseFlag';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { db, schema } from '@/db';
import type { ClassSession, CourseCode } from '@/db/schema';
import { classTime, firstName } from '@/lib/calendar/format';
import { daysBetween, formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { calendarCourses, canEditClasses, ensureCalendarToken, feedUrl, nextClass, otherMembers, pastClasses } from '@/lib/services/calendar';
import { summarise } from '@/lib/services/lessons';
import { requireUser } from '@/lib/session';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Calendar' };

const pad = { base: 16, sm: 20 };

export default async function CalendarPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const tz = await timeZone();
  const today = todayISO(tz);
  const courses = await calendarCourses(user.id);
  const enabled = courses.filter((c) => c.calendarEnabled);
  const preply = courses.some((c) => c.code === 'bemba' && !c.calendarEnabled);
  const ids = enabled.map((c) => c.id);
  const codeOf = new Map(enabled.map((c) => [c.id, c.code as CourseCode]));

  const [next, past, token] = await Promise.all([nextClass(ids), pastClasses(ids, 3), ensureCalendarToken(user)]);
  const people = new Map<string, { id: string; name: string }[]>();
  for (const c of enabled) people.set(c.id, await otherMembers(c.id, user.id));
  const names = (courseId: string) => (people.get(courseId) ?? []).map((p) => p.name).join(', ');

  // Who moved a class, by first name ("by Camila"), or "by you".
  const movers = new Map<string, string>();
  const moverIds = [...new Set([next, ...past].map((s) => s?.movedBy).filter(Boolean))] as string[];
  if (moverIds.length) {
    for (const u of await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, moverIds))) movers.set(u.id, firstName(u.name));
  }
  const movedLine = (s: ClassSession, short: boolean) => {
    if (!s.movedFrom || !s.movedAt) return null;
    const from = formatShortDate(isoDateOf(s.movedFrom, tz), locale);
    const on = formatShortDate(isoDateOf(s.movedAt, tz), locale);
    if (s.movedBy === user.id) {
      return short
        ? t('calendar.movedShortYou', { from, on })
        : t('calendar.movedByYou', { from, on, names: (people.get(s.courseId) ?? []).map((p) => firstName(p.name)).join(', ') });
    }
    const name = (s.movedBy && movers.get(s.movedBy)) || t('feedback.someone');
    return t(short ? 'calendar.movedShort' : 'calendar.movedBy', { from, name, on });
  };

  // "14 items added": what came of each past class, from the lesson on its date.
  const lessonRows = past.length
    ? await db
        .select({ id: schema.lesson.id, date: schema.lesson.date, courseId: schema.lesson.courseId, courseCode: schema.course.code })
        .from(schema.lesson)
        .innerJoin(schema.course, eq(schema.course.id, schema.lesson.courseId))
        .where(and(inArray(schema.lesson.courseId, ids), inArray(schema.lesson.date, past.map((s) => isoDateOf(s.startsAt, tz)))))
    : [];
  const lessons = await summarise(lessonRows);
  const itemsFor = (s: ClassSession) => lessons.find((l) => l.courseId === s.courseId && l.date === isoDateOf(s.startsAt, tz))?.entries ?? 0;

  const nextCourse = next ? codeOf.get(next.courseId)! : null;
  const nextTime = next ? classTime(next.startsAt, next.endsAt, tz, locale) : null;
  const editable = next ? await canEditClasses(user, next.courseId) : false;
  const inDays = nextTime ? daysBetween(today, nextTime.date) : 0;
  const courseName = nextCourse ? t(`courses.${nextCourse}`) : '';
  const subtitle = [
    next ? (inDays <= 0 ? t('calendar.nextToday', { course: courseName }) : t('calendar.nextIn', { count: inDays, course: courseName })) : enabled.length ? t('calendar.noneBooked') : null,
    preply ? t('calendar.preplyNote') : null,
  ]
    .filter(Boolean)
    .join(' · ');

  if (enabled.length === 0) {
    return (
      <>
        <PageHeader title={t('calendar.title')} subtitle={preply ? t('calendar.preplyNote') : undefined} />
        <Paper>
          <EmptyState text={t('calendar.off')} />
        </Paper>
      </>
    );
  }

  // A course with a calendar but no weekly pattern yet: the teacher sets it here.
  const unscheduled = enabled.find((c) => !c.schedule);
  const canSetUp = unscheduled ? await canEditClasses(user, unscheduled.id) : false;
  const firstScheduled = enabled.find((c) => c.schedule);
  const canEditSchedule = firstScheduled ? await canEditClasses(user, firstScheduled.id) : false;

  const nextCard = next && nextTime && nextCourse ? (
    <Paper p={pad}>
      <Box className="next-class">
        <DeskCalendar month={nextTime.month} day={nextTime.day} weekday={nextTime.weekday} />
        <Stack gap={20} style={{ flex: 1, minWidth: 0 }}>
          <Stack gap={4}>
            <Group gap={8}>
              <Text fz="sm" c="dimmed">
                {t('calendar.nextClass')}
              </Text>
              <CourseFlag code={nextCourse} title={courseName} />
            </Group>
            <Text fz={20} lh="28px" fw={600}>
              {nextTime.long}
            </Text>
            <Text c="dimmed">
              {names(next.courseId)
                ? t('calendar.timeWith', { start: nextTime.start, end: nextTime.end, names: names(next.courseId) })
                : t('calendar.time', { start: nextTime.start, end: nextTime.end })}
            </Text>
          </Stack>
          {movedLine(next, false) && (
            <Group gap={8} wrap="nowrap" align="flex-start" c="dimmed">
              <Clock size={16} strokeWidth={1.5} style={{ marginTop: 2, flexShrink: 0 }} />
              <Text fz="sm">{movedLine(next, false)}</Text>
            </Group>
          )}
          <Box className="next-actions">
            <AddToCalendarButton sessionId={next.id} />
            {editable && (
              <ChangeTimeButton
                session={{ id: next.id, startsAt: next.startsAt.toISOString(), endsAt: next.endsAt.toISOString() }}
                subtitle={t('calendar.changeSubtitle', { when: `${nextTime.short}, ${nextTime.start}–${nextTime.end}`, course: courseName, names: names(next.courseId) })}
                notifyNames={(people.get(next.courseId) ?? []).map((p) => firstName(p.name)).join(', ')}
              />
            )}
          </Box>
        </Stack>
      </Box>
    </Paper>
  ) : unscheduled && canSetUp ? (
    <Paper p={pad}>
      <Stack gap={20}>
        <CardHead icon={<CalendarDays size={18} strokeWidth={1.5} />} title={t('calendar.setupTitle')} description={t('calendar.setupDesc')} />
        <ScheduleForm courseId={unscheduled.id} initial={null} />
      </Stack>
    </Paper>
  ) : (
    <Paper>
      <EmptyState text={unscheduled ? t('calendar.noScheduleStudent') : t('calendar.noneBooked')} />
    </Paper>
  );

  const feedCard = (
    <Paper p={pad}>
      <Stack gap={20}>
        <CardHead icon={<Link2 size={18} strokeWidth={1.5} />} title={t('calendar.feedTitle')} description={t('calendar.feedDesc')} />
        <FeedLink url={feedUrl(token)} />
      </Stack>
    </Paper>
  );

  const rows = [...(next ? [next] : []), ...past];
  const classesCard = rows.length ? (
    <Paper p={pad}>
      <Stack gap={20}>
        <CardHead
          icon={<CalendarDays size={18} strokeWidth={1.5} />}
          title={t('calendar.classes')}
          description={t('calendar.classesDesc', { course: enabled.map((c) => t(`courses.${c.code}`)).join(', ') })}
          right={
            firstScheduled && canEditSchedule ? (
              <ScheduleButton courseId={firstScheduled.id} initial={firstScheduled.schedule} label={t('calendar.setupTitle')} />
            ) : undefined
          }
        />
        <Timeline bulletSize={20} lineWidth={2} styles={{ itemBody: { paddingLeft: 4 } }}>
          {rows.map((s, i) => {
            const time = classTime(s.startsAt, s.endsAt, tz, locale);
            const isNext = s.id === next?.id;
            const meta = [t('calendar.time', { start: time.start, end: time.end }), isNext ? movedLine(s, true) : itemsFor(s) ? t('calendar.itemsAdded', { count: itemsFor(s) }) : null]
              .filter(Boolean)
              .join(' · ');
            return (
              <TimelineItem
                key={s.id}
                bullet={<Box w={20} h={20} style={{ borderRadius: 99, background: i === 0 ? 'var(--bemki-accent)' : 'var(--bemki-surface)', border: i === 0 ? 'none' : '1.5px solid var(--bemki-line)' }} />}
                styles={{ itemBullet: { background: 'transparent', border: 'none' } }}
              >
                <Group gap={8}>
                  <Text fz="sm" fw={600}>
                    {time.short}
                  </Text>
                  {enabled.length > 1 && <CourseFlag code={codeOf.get(s.courseId)!} />}
                  {isNext ? <Badge variant="light">{t('calendar.next')}</Badge> : <Badge variant="outline">{t('calendar.done')}</Badge>}
                </Group>
                <Text fz="sm" c="dimmed" mt={4}>
                  {meta}
                </Text>
              </TimelineItem>
            );
          })}
        </Timeline>
      </Stack>
    </Paper>
  ) : null;

  return (
    <>
      <PageHeader title={t('calendar.title')} subtitle={subtitle} />
      <Box className="calendar-grid">
        <Box style={{ gridArea: 'next' }}>{nextCard}</Box>
        <Box style={{ gridArea: 'feed' }}>{feedCard}</Box>
        {classesCard && <Box style={{ gridArea: 'classes' }}>{classesCard}</Box>}
      </Box>
      <style>{`
        .calendar-grid { display: grid; gap: var(--page-gap); align-items: start; grid-template-columns: minmax(0, 1fr); grid-template-areas: "next" "feed" "classes"; }
        @media (min-width: 75em) {
          .calendar-grid { grid-template-columns: minmax(0, 62fr) minmax(0, 38fr); grid-template-areas: "next feed" "classes feed"; }
          .calendar-grid > :nth-child(2) { grid-row: 1 / span 2; }
        }
        .next-class { display: flex; flex-direction: column; gap: 20px; }
        .next-actions { display: flex; flex-direction: column; gap: 8px; }
        @media (min-width: 48em) {
          .next-class { flex-direction: row; align-items: center; gap: 32px; }
          .next-actions { flex-direction: row; }
        }
      `}</style>
    </>
  );
}
