import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, daysBetween, formatDateTime, formatLongDate, formatMonth, formatShortDate, isoDateOf, isValidTimeZone, todayISO } from './dates';

afterEach(() => void vi.useRealTimers());

describe('date arithmetic', () => {
  it('crosses months, years and leap days', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2025-03-01', -1)).toBe('2025-02-28');
    expect(daysBetween('2025-12-23', '2026-01-02')).toBe(10);
    expect(daysBetween('2025-12-23', '2025-12-22')).toBe(-1);
  });
});

describe('time zones', () => {
  it("gives today's date where the user is", () => {
    vi.useFakeTimers({ now: new Date('2025-12-31T23:30:00Z') });
    expect(todayISO('UTC')).toBe('2025-12-31');
    expect(todayISO('Africa/Lusaka')).toBe('2026-01-01');
  });

  it('dates an instant in a zone', () => {
    expect(isoDateOf(new Date('2025-12-31T01:00:00Z'), 'America/Sao_Paulo')).toBe('2025-12-30');
  });

  it('knows real zones from made-up ones', () => {
    expect(isValidTimeZone('Africa/Lusaka')).toBe(true);
    expect(isValidTimeZone('Mars/Base')).toBe(false);
  });
});

describe('formatting', () => {
  it('writes dates in English and Portuguese', () => {
    expect(formatLongDate('2025-12-23', 'en')).toBe('Tuesday, 23 December');
    expect(formatLongDate('2025-12-23', 'pt-BR')).toBe('Terça-feira, 23 de dezembro');
    expect(formatShortDate('2025-12-23', 'en')).toBe('Tue 23 Dec');
    expect(formatShortDate('2025-12-23', 'en', true)).toBe('Tue 23 Dec 2025');
    expect(formatShortDate('2025-12-23', 'pt-BR')).not.toContain('.');
    expect(formatMonth('2025-12-23', 'en')).toBe('December 2025');
    expect(formatMonth('2025-12-23', 'pt-BR')).toBe('Dezembro de 2025');
  });

  it('writes times in the given zone', () => {
    expect(formatDateTime(new Date('2025-12-23T18:00:00Z'), 'en', 'America/Sao_Paulo')).toContain('15:00');
  });
});
