import type { Locale } from '@/db/schema';
import { formatShortDate } from '@/lib/dates';
import { dateInZone, timeInZone } from './zoned';

const intl = (locale: Locale) => (locale === 'pt-BR' ? 'pt-BR' : 'en-GB');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Everything a screen shows about a class's time, in the viewer's zone. */
export function classTime(startsAt: Date, endsAt: Date, timeZone: string, locale: Locale) {
  const date = dateInZone(startsAt, timeZone);
  const part = (opts: Intl.DateTimeFormatOptions) => cap(new Intl.DateTimeFormat(intl(locale), { ...opts, timeZone }).format(startsAt));
  const long = new Intl.DateTimeFormat(intl(locale), { weekday: 'long', day: 'numeric', month: 'long', timeZone }).format(startsAt);
  return {
    date,
    /** "Tuesday 30 December" / "Terça-feira, 30 de dezembro" */
    long: cap(locale === 'pt-BR' ? long : long.replace(',', '')),
    /** "Tue 30 Dec", with the year when it isn't this year's */
    short: formatShortDate(date, locale, date.slice(0, 4) !== dateInZone(new Date(), timeZone).slice(0, 4)),
    start: timeInZone(startsAt, timeZone),
    end: timeInZone(endsAt, timeZone),
    month: part({ month: 'long' }),
    day: part({ day: 'numeric' }),
    weekday: part({ weekday: 'long' }),
  };
}

export const firstName = (name: string) => name.split(/\s+/)[0] ?? name;
