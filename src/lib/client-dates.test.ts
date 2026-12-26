import { afterEach, expect, it, vi } from 'vitest';
import { todayLocalISO } from './client-dates';

afterEach(() => void vi.useRealTimers());

it("pads the device's local date", () => {
  vi.useFakeTimers({ now: new Date(2026, 0, 5, 23, 59) });
  expect(todayLocalISO()).toBe('2026-01-05');
});
