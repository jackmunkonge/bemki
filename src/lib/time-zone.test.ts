import { expect, it, vi } from 'vitest';
import { TIME_ZONE_COOKIE } from './client-dates';
import { ENVIRONMENT_TIME_ZONE } from './dates';

const jar = vi.hoisted(() => new Map<string, { value: string }>());
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => jar }));
const { timeZone } = await import('./time-zone');

it("uses the browser's zone, and the server's when it is missing or invalid", async () => {
  expect(await timeZone()).toBe(ENVIRONMENT_TIME_ZONE);
  jar.set(TIME_ZONE_COOKIE, { value: 'Africa/Lusaka' });
  expect(await timeZone()).toBe('Africa/Lusaka');
  jar.set(TIME_ZONE_COOKIE, { value: 'Mars/Base' });
  expect(await timeZone()).toBe(ENVIRONMENT_TIME_ZONE);
});
