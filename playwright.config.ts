// End-to-end tests (npm run e2e). They run against a local Postgres that the web server
// command migrates and re-seeds before starting, never against Neon. CI runs them only on main (see .github/workflows/ci.yml).
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL ?? 'postgres://localhost:5432/bemki_e2e';
const E2E_HOST = new URL(E2E_DATABASE_URL).hostname;
if (E2E_HOST !== 'localhost' && E2E_HOST !== '127.0.0.1') {
  throw new Error(`E2E_DATABASE_URL must be a local Postgres, not ${E2E_HOST}: the seed wipes it`);
}
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // Dev mode compiles each route on its first visit, so allow for that.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: { baseURL: BASE_URL, trace: 'retain-on-failure', navigationTimeout: 60_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /pages\.spec\.ts/ },
  ],
  webServer: {
    // A dev server: it stores files on local disk and has no sign-in rate limit, so no
    // production guard is loosened for tests. CI's checks job covers the production build.
    // Migrate and seed first: Playwright waits for /sign-in, which reads the user table,
    // and it starts the web server before any globalSetup would run.
    command: `npx tsx scripts/migrate.ts && npx tsx scripts/seed.ts && npx next dev -p ${PORT}`,
    url: `${BASE_URL}/sign-in`,
    reuseExistingServer: false,
    timeout: 120_000,
    // Set here so .env.local (the Neon dev branch and its bucket) is never picked up.
    env: {
      NEXT_DIST_DIR: '.next-e2e',
      DATABASE_URL: E2E_DATABASE_URL,
      BETTER_AUTH_URL: BASE_URL,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? 'e2e-only-secret-not-used-anywhere-else',
      SETUP_TOKEN: 'e2e-setup-token',
      NEON_STORAGE_ENDPOINT: '',
      NEON_STORAGE_BUCKET: '',
      NEON_STORAGE_ACCESS_KEY_ID: '',
      NEON_STORAGE_SECRET_ACCESS_KEY: '',
    },
  },
});
