import { Paper, Text } from '@mantine/core';
import { CalendarDays } from 'lucide-react';
import { CardHead } from '@/components/CardHead';
import { CourseFlag } from '@/components/CourseFlag';
import { LinkAnchor } from '@/components/links';
import type { Locale, User } from '@/db/schema';
import { classTime } from '@/lib/calendar/format';
import type { T } from '@/lib/i18n/core';
import { calendarCourses, nextClass, otherMembers } from '@/lib/services/calendar';

/** The dashboard's next class, once a course has the calendar on. */
export async function NextClassCard({ user, t, locale, tz }: { user: User; t: T; locale: Locale; tz: string }) {
  const courses = (await calendarCourses(user.id)).filter((c) => c.calendarEnabled);
  if (courses.length === 0) return null;
  const next = await nextClass(courses.map((c) => c.id));
  const code = next ? courses.find((c) => c.id === next.courseId)!.code : null;
  let description = t('dashboard.noNextClass');
  if (next) {
    const time = classTime(next.startsAt, next.endsAt, tz, locale);
    const names = (await otherMembers(next.courseId, user.id)).map((m) => m.name).join(', ');
    description = `${time.short} · ${names ? t('calendar.timeWith', { start: time.start, end: time.end, names }) : t('calendar.time', { start: time.start, end: time.end })}`;
  }
  return (
    <Paper p={{ base: 16, sm: 20 }}>
      <CardHead
        icon={<CalendarDays size={18} strokeWidth={1.5} />}
        title={
          <>
            {t('dashboard.nextClass')} {code && <CourseFlag code={code} title={t(`courses.${code}`)} />}
          </>
        }
        description={<Text span fz="sm" c="dimmed">{description}</Text>}
        right={<LinkAnchor href="/calendar">{t('dashboard.openCalendar')}</LinkAnchor>}
      />
    </Paper>
  );
}
