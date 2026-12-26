import { afterEach, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it('makes a random key that keeps only a safe extension', async () => {
  const { storageKey } = await import('./index');
  expect(storageKey('homework', 'My Essay.PDF')).toMatch(/^homework\/[0-9a-f-]{36}\.pdf$/);
  expect(storageKey('feedback', 'noextension')).toMatch(/\.bin$/);
  expect(storageKey('feedback', 'x.')).toMatch(/\.bin$/);
  expect(storageKey('feedback', 'x.p/../g')).toMatch(/^feedback\/[0-9a-f-]{36}\.g$/);
  expect(storageKey('homework', 'a.pdf')).not.toBe(storageKey('homework', 'a.pdf'));
});

it('refuses to fall back to local disk in production', async () => {
  vi.stubEnv('NEON_STORAGE_BUCKET', '');
  vi.stubEnv('NODE_ENV', 'production');
  const { storage } = await import('./index');
  expect(() => storage()).toThrow('NEON_STORAGE_BUCKET');
});
