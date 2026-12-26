import { afterEach, expect, it, vi } from 'vitest';
import { storage } from '@/lib/storage';
import { GET, PUT } from './route';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const put = (url: string, body = 'hello') => PUT(new Request(url, { method: 'PUT', body }));

it('stores a file with one signed URL and serves it with another', async () => {
  expect((await put(await storage().presignPut('homework/a.pdf', 'application/pdf'))).status).toBe(200);
  const res = await GET(new Request(await storage().presignGet('homework/a.pdf', { download: true, filename: 'lição.pdf' })));
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toBe('application/pdf');
  expect(res.headers.get('content-disposition')).toBe(`attachment; filename*=UTF-8''${encodeURIComponent('lição.pdf')}`);
  expect(await res.text()).toBe('hello');
});

it('refuses a URL signed for another file or operation, or past its expiry', async () => {
  const url = await storage().presignPut('homework/b.pdf', 'application/pdf');
  expect((await put(url.replace('b.pdf', 'c.pdf'))).status).toBe(403);
  expect((await GET(new Request(url))).status).toBe(403);
  vi.useFakeTimers({ now: Date.now() + 11 * 60_000, toFake: ['Date'] });
  expect((await put(url)).status).toBe(403);
  expect(await storage().head('homework/b.pdf')).toBeNull();
});

it('answers 404 for a missing file, and is off in production', async () => {
  const url = await storage().presignGet('homework/missing.pdf');
  expect((await GET(new Request(url))).status).toBe(404);
  vi.stubEnv('NODE_ENV', 'production');
  expect((await GET(new Request(url))).status).toBe(403);
});
