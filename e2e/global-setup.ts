// Migrates and re-seeds the e2e database before every run. Refuses anything but a local Postgres,
// because seeding wipes every table.
import { execSync } from 'node:child_process';
import { E2E_DATABASE_URL } from '../playwright.config';

export default function globalSetup() {
  const host = new URL(E2E_DATABASE_URL).hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(`E2E_DATABASE_URL must be a local Postgres, not ${host}: the seed wipes it`);
  }
  const env = { ...process.env, DATABASE_URL: E2E_DATABASE_URL, NEON_STORAGE_BUCKET: '' };
  execSync('npx tsx scripts/migrate.ts', { env, stdio: 'inherit' });
  execSync('npx tsx scripts/seed.ts', { env, stdio: 'inherit' });
}
