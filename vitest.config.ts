import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Tests sit next to the file they cover:
// - *.test.ts: unit tests, no database (npm test)
// - *.api.test.ts: server actions, services and routes against a local Postgres (npm run test:api)
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts', '_tools/**/*.test.ts', 'workflows/**/*.test.ts'],
          exclude: ['**/node_modules/**', '**/*.api.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'api',
          include: ['src/**/*.api.test.ts'],
          globalSetup: ['src/test/global-setup.ts'],
          setupFiles: ['src/test/setup.ts'],
          // Every file shares one database, and each test starts by emptying it.
          pool: 'forks',
          fileParallelism: false,
          // Set here so a Neon branch or bucket in the shell is never picked up.
          env: {
            DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://localhost:5432/bemki_test',
            BETTER_AUTH_URL: 'http://localhost:3000',
            BETTER_AUTH_SECRET: 'test-only-secret-not-used-anywhere-else',
            SETUP_TOKEN: 'test-setup-token',
            NEON_STORAGE_ENDPOINT: '',
            NEON_STORAGE_BUCKET: '',
            NEON_STORAGE_ACCESS_KEY_ID: '',
            NEON_STORAGE_SECRET_ACCESS_KEY: '',
          },
        },
      },
    ],
  },
});
