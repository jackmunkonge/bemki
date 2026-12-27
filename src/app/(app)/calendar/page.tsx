import { Paper, Text } from '@mantine/core';
import { and, eq, inArray } from 'drizzle-orm';
import { ChevronRight } from 'lucide-react';
import { AddToCalendarButton, ChangeTimeButton, FeedLink, ScheduleButton } from '@/components/calendar/CalendarClient';
import classes from '@/components/calendar/calendar.module.css';
import { BlankDeskCalendar, DeskCalendar } from '@/components/calendar/DeskCalendar';
import { SwitchButton } from '@/components/ClassSwitcher';
import columns from '@/components/columns.module.css';
import { EmptyState } from '@/components/EmptyState';
import { LinkRow } from '@/components/links';
import list from '@/components/list.module.css';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { StatusBadge } from '@/components/StatusBadge';
import { db, schema } from '@/db';
import type { ClassSession } from '@/db/schema';
import { classTime, firstName } from '@/lib/calendar/format';
import { daysBetween, formatShortDate, isoDateOf, todayISO } from '@/lib/dates';
import { getI18n } from '@/lib/i18n/server';
import { calendarCourses, canEditClasses, ensureCalendarToken, feedUrl, nextClass, otherMembers, pastClasses } from '@/lib/services/calendar';
import { classScope } from '@/lib/services/classes';
import { summarise } from '@/lib/services/lessons';
import { requireUser } from '@/lib/session';
import { timeZone } from '@/lib/time-zone';

export const metadata = { title: 'Calendar' };

const PAST = 5;

export default async function CalendarPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n(user.locale);
  const tz = await timeZone();
  const today = todayISO(tz);
  const { classes: options, current, courseIds } = await classScope(user);
  const all = await calendarCourses(user.id);
  const enabled = all.filter((c) => c.calendarEnabled && courseIds.includes(c.id));
  const teacher = user.role === 'teacher';

  if (enabled.length === 0) {
    const other = current && options.find((o) => all.some((c) => c.id === o.id && c.calendarEnabled));
    return (
      <>
        <PageHeader title={t('calendar.title')} />
        <Paper>
          <EmptyState
            text={current?.code === 'bemba' ? t('calendar.preplyNote') : t('calendar.off')}
            action={other && <SwitchButton code={other.code} name={other.name ?? t(`courses.${other.code}`)} />}
          />
        </Paper>
      </>
    );
  }

  const ids = enabled.map((c) => c.id);
  const [next, past, token] = await Promise.all([nextClass(ids), pastClasses(ids, PAST), ensureCalendarToken(user)]);
  // The course the page speaks for: the next class's, or one still waiting for its weekly pattern.
  const course = enabled.find((c) => c.id === next?.courseId) ?? enabled.find((c) => !c.schedule) ?? enabled[0];
  const [people, editable] = await Promise.all([otherMembers(course.id, user.id), canEditClasses(user, course.id)]);
  const names = people.map((p) => p.name).join(', ');
  const firstNames = people.map((p) => firstName(p.name)).join(', ');
  const courseName = t(`courses.${course.code}`);
  const time = next && classTime(next.startsAt, next.endsAt, tz, locale);
  const inDays = time ? daysBetween(today, time.date) : 0;

  const moved = async (s: ClassSession) => {
    if (!s.movedFrom || !s.movedAt) return null;
    const from = formatShortDate(isoDateOf(s.movedFrom, tz), locale);
    const on = formatShortDate(isoDateOf(s.movedAt, tz), locale);
    if (s.movedBy === user.id) return t('calendar.movedByYou', { from, on, names: firstNames });
    const [mover] = s.movedBy ? await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, s.movedBy)) : [];
    return t('calendar.movedBy', { from, name: mover ? firstName(mover.name) : t('feedback.someone'), on });
  };
  const movedLine = next && (await moved(next));

  // "14 items added": what came of each past class, from the lesson on its date.
  const lessons = past.length
    ? await summarise(
        await db
          .select({ id: schema.lesson.id, date: schema.lesson.date, courseId: schema.lesson.courseId, courseCode: schema.course.code })
          .from(schema.lesson)
          .innerJoin(schema.course, eq(schema.course.id, schema.lesson.courseId))
          .where(and(inArray(schema.lesson.courseId, ids), inArray(schema.lesson.date, past.map((s) => isoDateOf(s.startsAt, tz))))),
      )
    : [];

  const row = (s: ClassSession) => {
    const when = classTime(s.startsAt, s.endsAt, tz, locale);
    const isNext = s.id === next?.id;
    const lesson = isNext ? undefined : lessons.find((l) => l.courseId === s.courseId && l.date === isoDateOf(s.startsAt, tz));
    const body = (
      <>
        <span className={list.main}>
          <span className={list.title}>{when.short}</span>
          <span className={list.sub}>{lesson?.entries ? t('calendar.itemsAdded', { count: lesson.entries }) : t('calendar.time', { start: when.start, end: when.end })}</span>
        </span>
        <StatusBadge kind={isNext ? 'pending' : 'finished'} label={t(isNext ? 'calendar.next' : 'calendar.done')} />
        {lesson && <ChevronRight size={16} strokeWidth={1.5} className={list.chevron} data-wide />}
      </>
    );
    return lesson ? (
      <LinkRow key={s.id} href={`/lessons/${lesson.id}`} className={list.row}>
        {body}
      </LinkRow>
    ) : (
      <div key={s.id} className={list.row}>
        {body}
      </div>
    );
  };
  const rows = [...(next ? [next] : []), ...past];
  const needsPattern = !course.schedule;

  return (
    <>
      <PageHeader
        title={t('calendar.title')}
        subtitle={!time ? t('calendar.noneBooked') : inDays <= 0 ? t('calendar.nextToday', { course: courseName }) : t('calendar.nextIn', { count: inDays, course: courseName })}
        action={editable && !needsPattern && <ScheduleButton courseId={course.id} initial={course.schedule} />}
      />
      <div className={columns.columns}>
        <div className={columns.stack}>
          <Paper p={{ base: 16, sm: 24 }}>
            <div className={classes.tray}>{time ? <DeskCalendar month={time.month} day={time.day} weekday={time.weekday} /> : <BlankDeskCalendar />}</div>
            {next && time ? (
              <>
                <Text component="h2" m={0} mt={20} fz={20} lh="28px" fw={600}>
                  {time.long}
                </Text>
                <Text lh="24px" mt={4}>
                  {names ? t('calendar.timeWith', { start: time.start, end: time.end, names }) : t('calendar.time', { start: time.start, end: time.end })}
                </Text>
                {movedLine && (
                  <Text fz="sm" lh="20px" mt={4} c="dimmed">
                    {movedLine}
                  </Text>
                )}
                <div className={classes.actions} style={{ marginTop: 20 }}>
                  {editable && (
                    <ChangeTimeButton
                      session={{ id: next.id, startsAt: next.startsAt.toISOString(), endsAt: next.endsAt.toISOString() }}
                      subtitle={`${time.short}, ${names ? t('calendar.timeWith', { start: time.start, end: time.end, names }) : t('calendar.time', { start: time.start, end: time.end })}`}
                      notifyNames={firstNames}
                    />
                  )}
                  <AddToCalendarButton sessionId={next.id} light={editable} />
                </div>
              </>
            ) : (
              <>
                <Text lh="24px" mt={20} c="dimmed">
                  {needsPattern ? t(editable ? 'calendar.noSchedule' : 'calendar.noScheduleStudent') : t('calendar.noneBooked')}
                </Text>
                {editable && needsPattern && (
                  <div className={classes.actions} style={{ marginTop: 20 }}>
                    <ScheduleButton courseId={course.id} initial={null} main />
                  </div>
                )}
              </>
            )}
          </Paper>
          <Section title={t('calendar.feedTitle')} description={t('calendar.feedDesc')}>
            <FeedLink url={feedUrl(token)} />
          </Section>
        </div>
        {rows.length > 0 && (
          <Section title={t('calendar.classes')} description={teacher ? t('calendar.classesDescTeacher') : t('calendar.classesDesc', { course: courseName })}>
            <div className={list.rows}>{rows.map(row)}</div>
          </Section>
        )}
      </div>
    </>
  );
}
