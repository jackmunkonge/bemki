import { describe, expect, it } from 'vitest';
import { buildIcs, escapeText, fold } from './ics';
import { slotDates } from './schedule';
import { dateInZone, isoWeekday, timeInZone, zonedToUtc } from './zoned';

describe('zoned times', () => {
  it('turns a wall-clock time into the right instant', () => {
    expect(zonedToUtc('2025-12-30', '15:00', 'America/Sao_Paulo').toISOString()).toBe('2025-12-30T18:00:00.000Z');
    expect(zonedToUtc('2025-12-30', '15:00', 'Europe/London').toISOString()).toBe('2025-12-30T15:00:00.000Z');
    // Summer time
    expect(zonedToUtc('2025-07-01', '15:00', 'Europe/London').toISOString()).toBe('2025-07-01T14:00:00.000Z');
  });

  it('reads an instant back in a zone', () => {
    const d = new Date('2025-12-30T18:00:00Z');
    expect(timeInZone(d, 'America/Sao_Paulo')).toBe('15:00');
    expect(dateInZone(d, 'America/Sao_Paulo')).toBe('2025-12-30');
    expect(dateInZone(new Date('2025-12-31T01:00:00Z'), 'America/Sao_Paulo')).toBe('2025-12-30');
  });

  it('knows ISO weekdays', () => {
    expect(isoWeekday('2025-12-30')).toBe(2); // Tuesday
    expect(isoWeekday('2025-12-28')).toBe(7); // Sunday
  });
});

describe('weekly schedule', () => {
  it('lists the class dates in a window', () => {
    expect(slotDates({ days: [2, 4], start: '15:00', end: '16:00', timeZone: 'UTC' }, '2025-12-22', 10)).toEqual([
      '2025-12-23',
      '2025-12-25',
      '2025-12-30',
    ]);
  });
});

describe('ics', () => {
  it('escapes text', () => {
    expect(escapeText('a, b; c\\d\nnext')).toBe('a\\, b\\; c\\\\d\\nnext');
  });

  it('folds long lines at 75 octets without splitting characters', () => {
    const line = `SUMMARY:${'ç'.repeat(60)}`;
    const folded = fold(line);
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(line);
  });

  it('keeps the UID and bumps the sequence', () => {
    const ics = buildIcs({
      name: 'Bemki classes',
      now: new Date('2025-12-22T10:00:00Z'),
      events: [
        {
          uid: 'c-123@bemki',
          start: new Date('2025-12-30T18:00:00Z'),
          end: new Date('2025-12-30T19:00:00Z'),
          summary: 'Portuguese class, with Camila Rocha',
          sequence: 1,
          lastModified: new Date('2025-12-22T10:00:00Z'),
        },
      ],
    });
    expect(ics).toContain('UID:c-123@bemki\r\n');
    expect(ics).toContain('DTSTART:20251230T180000Z\r\n');
    expect(ics).toContain('SEQUENCE:1\r\n');
    expect(ics).toContain('SUMMARY:Portuguese class\\, with Camila Rocha\r\n');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});
