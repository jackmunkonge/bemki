import { afterEach, expect, it, vi } from 'vitest';
import { classTime, firstName } from './format';

afterEach(() => void vi.useRealTimers());
const [start, end] = [new Date('2025-12-30T18:00:00Z'), new Date('2025-12-30T19:00:00Z')];

it("shows a class in the viewer's zone and language", () => {
  vi.useFakeTimers({ now: new Date('2025-12-23T12:00:00Z') });
  expect(classTime(start, end, 'America/Sao_Paulo', 'en')).toEqual({
    date: '2025-12-30',
    long: 'Tuesday 30 December',
    short: 'Tue 30 Dec',
    start: '15:00',
    end: '16:00',
    month: 'December',
    day: '30',
    weekday: 'Tuesday',
  });
  expect(classTime(start, end, 'Asia/Tokyo', 'pt-BR')).toMatchObject({ date: '2025-12-31', long: 'Quarta-feira, 31 de dezembro', start: '03:00' });
});

it("adds the year when it isn't this year's", () => {
  vi.useFakeTimers({ now: new Date('2026-01-05T12:00:00Z') });
  expect(classTime(start, end, 'UTC', 'en').short).toBe('Tue 30 Dec 2025');
});

it('takes the first name', () => {
  expect(firstName('Camila Rocha')).toBe('Camila');
  expect(firstName('Theo')).toBe('Theo');
});
