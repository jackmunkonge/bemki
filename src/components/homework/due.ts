import type { Locale } from '@/db/schema';
import { daysBetween, formatShortDate } from '@/lib/dates';
import type { T } from '@/lib/i18n/core';

/** "Due Fri 26 Dec, in 3 days". The countdown is only there for the coming week. */
export function dueLine(dueDate: string, today: string, t: T, locale: Locale) {
  const date = formatShortDate(dueDate, locale);
  const days = daysBetween(today, dueDate);
  if (days === 0) return t('homework.dueToday', { date });
  if (days === 1) return t('homework.dueTomorrow', { date });
  if (days > 1 && days < 7) return t('homework.dueIn', { date, count: days });
  return t('homework.due', { date });
}
