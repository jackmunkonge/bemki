import { expect, it } from 'vitest';
import { createT } from '@/lib/i18n/core';
import { en } from '@/lib/i18n/en';
import { dueLine } from './due';

it('counts down only over the coming week', () => {
  const line = (due: string) => dueLine(due, '2025-12-23', createT(en, 'en'), 'en');
  expect(line('2025-12-22')).toBe('Due Mon 22 Dec');
  expect(line('2025-12-23')).toBe('Due Tue 23 Dec, today');
  expect(line('2025-12-24')).toBe('Due Wed 24 Dec, tomorrow');
  expect(line('2025-12-26')).toBe('Due Fri 26 Dec, in 3 days');
  expect(line('2025-12-30')).toBe('Due Tue 30 Dec');
});
