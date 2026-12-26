import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { neonStorage } from './neon';
import { PRESIGN_SECONDS } from './types';

beforeEach(() => {
  vi.stubEnv('NEON_STORAGE_ENDPOINT', 'https://storage.example.com');
  vi.stubEnv('NEON_STORAGE_BUCKET', 'files');
  vi.stubEnv('NEON_STORAGE_ACCESS_KEY_ID', 'key-id');
  vi.stubEnv('NEON_STORAGE_SECRET_ACCESS_KEY', 'the-secret');
});
afterEach(() => void vi.unstubAllEnvs());

it('presigns short-lived URLs that never contain the secret', async () => {
  const put = new URL(await neonStorage().presignPut('homework/a.pdf', 'application/pdf'));
  expect(put.origin + put.pathname).toBe('https://storage.example.com/files/homework/a.pdf');
  expect(put.searchParams.get('X-Amz-Expires')).toBe(String(PRESIGN_SECONDS));
  expect(put.href).not.toContain('the-secret');
});

it('asks for a download under the original file name', async () => {
  const get = async (opts?: { filename?: string; download?: boolean }) => new URL(await neonStorage().presignGet('homework/a.pdf', opts)).searchParams.get('response-content-disposition');
  expect(await get({ download: true, filename: 'lição.pdf' })).toBe("attachment; filename*=UTF-8''li%C3%A7%C3%A3o.pdf");
  expect(await get({ download: true })).toContain('a.pdf');
  expect(await get()).toBeNull();
});
