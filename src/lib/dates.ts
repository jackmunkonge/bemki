import type { Locale } from '@/db/schema';

/**
 * The time zone of the machine running this code. On the server it is only the
 * fallback until the browser reports the user's own (see src/lib/time-zone.ts).
 */
export const ENVIRONMENT_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Today's date (YYYY-MM-DD) in the given time zone. */
export function todayISO(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
}

/** Parse YYYY-MM-DD as a UTC date at noon, so formatting never slips a day. */
export function parseISODate(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((parseISODate(toISO).getTime() - parseISODate(fromISO).getTime()) / 86_400_000);
}

const intlLocale = (locale: Locale) => (locale === 'pt-BR' ? 'pt-BR' : 'en-GB');

/** "Tuesday, 23 December" / "terça-feira, 23 de dezembro" */
export function formatLongDate(iso: string, locale: Locale): string {
  const s = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(parseISODate(iso));
  if (locale === 'pt-BR') return s.charAt(0).toUpperCase() + s.slice(1);
  return s.replace(/^(\w+) /, '$1, ');
}

/** "Tue 23 Dec" / "ter. 23 dez." */
export function formatShortDate(iso: string, locale: Locale, withYear = false): string {
  const parts = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).formatToParts(parseISODate(iso));
  const s = parts
    .filter((p) => p.type !== 'literal')
    .map((p) => p.value.replace(/\.$/, ''))
    .join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "December 2025" style group labels */
export function formatMonth(iso: string, locale: Locale): string {
  const s = new Intl.DateTimeFormat(intlLocale(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    parseISODate(iso),
  );
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatDateTime(d: Date, locale: Locale, timeZone: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(d);
}

/** "Thu 18 Dec, 14:10" */
export function formatStamp(d: Date, locale: Locale, timeZone: string): string {
  const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: '2-digit', minute: '2-digit', timeZone }).format(d);
  return `${formatShortDate(isoDateOf(d, timeZone), locale)}, ${time}`;
}

/** The date a timestamp falls on, in the given time zone. */
export function isoDateOf(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(d);
}
