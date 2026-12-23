// Database connection for command-line scripts (outside Next.js).
import { config } from 'dotenv';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { Pool as NeonPool, neonConfig } from '@neondatabase/serverless';
import { Pool as PgPool } from 'pg';
import ws from 'ws';
import * as schema from '../src/db/schema';

config({ path: '.env.local', quiet: true });

export function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set (put it in .env.local)');
  const host = new URL(url).hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    const pool = new PgPool({ connectionString: url });
    return { db: drizzlePg(pool, { schema }), close: () => pool.end() };
  }
  neonConfig.webSocketConstructor = ws;
  const pool = new NeonPool({ connectionString: url });
  return { db: drizzleNeon(pool, { schema }) as unknown as ReturnType<typeof drizzlePg<typeof schema>>, close: () => pool.end() };
}
