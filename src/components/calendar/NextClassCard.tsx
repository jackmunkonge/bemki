import { Stack, Text } from '@mantine/core';
import classes from '@/components/dashboard/dashboard.module.css';
import { LinkAnchor } from '@/components/links';
import { Section } from '@/components/Section';
import type { Locale, User } from '@/db/schema';
import { classTime } from '@/lib/calendar/format';
import { daysBetween } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';
import { nextClass, otherMembers } from '@/lib/services/calendar';
import { DeskCalendar } from './DeskCalendar';

/** The dashboard's next class, on a tear-off calendar page. */
export async function NextClassCard({ user, courseIds, today, t, locale, tz }: { user: User; courseIds: string[]; today: string; t: T; locale: Locale; tz: string }) {
  const next = await nextClass(courseIds);
  const time = next && classTime(next.startsAt, next.endsAt, tz, locale);
  const names = next ? (await otherMembers(next.courseId, user.id)).map((m) => m.name).join(', ') : '';
  const days = time ? daysBetween(today, time.date) : 0;
  return (
    <Section title={t('dashboard.nextClass')} right={<LinkAnchor href="/calendar">{t('dashboard.openCalendar')}</LinkAnchor>} className={classes.next}>
      {time ? (
        <div className={classes.nextBody}>
          <DeskCalendar size="sm" month={time.month} day={time.day} weekday={time.weekday} />
          <Stack gap={4}>
            <Text lh="24px" fw={600} className="tabular">
              {t('dashboard.timeRange', { start: time.start, end: time.end })}
            </Text>
            {names && (
              <Text fz="sm" lh="20px" c="dimmed">
                {t('dashboard.withNames', { names })}
              </Text>
            )}
            <Text fz="sm" lh="20px" c="dimmed">
              {days <= 0 ? t('dashboard.classToday') : days === 1 ? t('dashboard.classTomorrow') : t('dashboard.classInDays', { count: days })}
            </Text>
          </Stack>
        </div>
      ) : (
        <Text fz="sm" c="dimmed">
          {t('dashboard.noNextClass')}
        </Text>
      )}
    </Section>
  );
}
