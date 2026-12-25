// End-to-end tests (npm run e2e). They run against a local Postgres that global-setup
// migrates and re-seeds, never against Neon. CI runs them only on main (see .github/workflows/ci.yml).
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
export const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL ?? 'postgres://localhost:5432/bemki_e2e';
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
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
    command: `npx next dev -p ${PORT}`,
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
