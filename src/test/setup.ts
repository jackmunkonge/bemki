// Runs before each API test file. Only Next.js's request plumbing is mocked:
// auth, access checks, the database and local file storage are the real ones.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, vi } from 'vitest';
import { assertTestDatabase } from './database';
import { resetRequest } from './request';

assertTestDatabase(process.env.DATABASE_URL!);
// Local storage writes under the working directory, so keep it out of the dev .data folder.
process.chdir(mkdtempSync(path.join(tmpdir(), 'bemki-test-')));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', async () => {
  const { Redirect } = await import('./request');
  return {
    redirect: (url: string) => {
      throw new Redirect(url);
    },
  };
});
vi.mock('next/headers', async () => {
  const { request, requestHeaders } = await import('./request');
  return {
    headers: async () => requestHeaders(),
    cookies: async () => ({
      get: (name: string) => (request.cookies.has(name) ? { name, value: request.cookies.get(name)! } : undefined),
      set: (name: string, value: string) => void request.cookies.set(name, value),
    }),
  };
});

const { resetDatabase, closeDatabase } = await import('./fixtures');

beforeEach(async () => {
  resetRequest();
  await resetDatabase();
});
afterAll(closeDatabase);
