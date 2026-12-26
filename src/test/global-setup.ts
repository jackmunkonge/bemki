// Creates the API tests' database if it doesn't exist, and migrates it.
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, Pool } from 'pg';
import type { TestProject } from 'vitest/node';
import { assertTestDatabase } from './database';

export default async function setup(project: TestProject) {
  const url = project.config.env.DATABASE_URL!;
  assertTestDatabase(url);
  const admin = new URL(url);
  const name = admin.pathname.slice(1);
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.href });
  try {
    await client.connect();
  } catch (cause) {
    throw new Error(`The API tests need a Postgres at ${admin.host}. Start it, or set TEST_DATABASE_URL.`, { cause });
  }
  const { rowCount } = await client.query('select 1 from pg_database where datname = $1', [name]);
  if (!rowCount) await client.query(`create database ${client.escapeIdentifier(name)}`);
  await client.end();

  const pool = new Pool({ connectionString: url });
  await migrate(drizzle(pool), { migrationsFolder: './drizzle' });
  await pool.end();
}
