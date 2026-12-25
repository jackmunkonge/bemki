import type { ClassSchedule } from '@/db/schema';
import { addDays } from '@/lib/dates';
import { isoWeekday } from './zoned';

/** Dates from `from` (inclusive) for `days` days that fall on the schedule's weekdays. */
export function slotDates(schedule: ClassSchedule, from: string, days: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    if (schedule.days.includes(isoWeekday(d))) out.push(d);
  }
  return out;
}

/** How far ahead classes are generated, in days. The feed shows this far. */
export const SCHEDULE_HORIZON_DAYS = 56;
