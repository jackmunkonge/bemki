import { afterEach, expect, it, vi } from 'vitest';
import { LOCAL_ROOT, localPath, localStorage, verifyLocalSignature } from './local';
import { PRESIGN_SECONDS } from './types';

afterEach(() => void vi.useRealTimers());

it('signs a URL for one operation on one key, for a short time', async () => {
  vi.useFakeTimers({ now: new Date('2025-12-23T12:00:00Z') });
  const q = new URL(await localStorage().presignPut('homework/a.pdf', 'application/pdf')).searchParams;
  const [exp, sig] = [Number(q.get('exp')), q.get('sig')!];
  expect(verifyLocalSignature('put', 'homework/a.pdf', exp, sig)).toBe(true);
  expect(verifyLocalSignature('get', 'homework/a.pdf', exp, sig)).toBe(false);
  expect(verifyLocalSignature('put', 'homework/b.pdf', exp, sig)).toBe(false);
  expect(verifyLocalSignature('put', 'homework/a.pdf', exp + 1, sig)).toBe(false);
  expect(verifyLocalSignature('put', 'homework/a.pdf', NaN, sig)).toBe(false);
  vi.advanceTimersByTime((PRESIGN_SECONDS + 1) * 1000);
  expect(verifyLocalSignature('put', 'homework/a.pdf', exp, sig)).toBe(false);
});

it('keeps paths inside the storage folder', () => {
  expect(localPath('homework/a.pdf').startsWith(LOCAL_ROOT)).toBe(true);
  expect(() => localPath('../../.env.local')).toThrow('Bad key');
});
