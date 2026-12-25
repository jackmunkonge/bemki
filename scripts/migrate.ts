// Runs Drizzle migrations from ./drizzle against DATABASE_URL.
// Dev: run by hand against the Neon `dev` branch (or a local Postgres). Prod: runs in the Vercel build.
// Drizzle applies every pending migration in one transaction, so a failure leaves the database as it was.
import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { describe, findDestructive } from '../_tools/migration-guard';
import { connect } from './db';

// Refuse unmarked data-deleting SQL everywhere, so it fails the Vercel build before touching prod.
const findings = findDestructive();
if (findings.length) {
  console.error(describe(findings));
  process.exit(1);
}

const { db, close } = connect();
const journal: { entries: { tag: string; when: number }[] } = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8'));
let last = 0;
try {
  const rows = await db.execute(sql`select max(created_at) as last from drizzle.__drizzle_migrations`);
  last = Number(rows.rows[0]?.last ?? 0);
} catch {
  // No migrations table yet: everything is pending.
}
const pending = journal.entries.filter((e) => e.when > last).map((e) => e.tag);
console.log(pending.length ? `Pending: ${pending.join(', ')}` : 'Nothing pending');

await migrate(db, { migrationsFolder: './drizzle' });
await close();
console.log('Migrations applied');
