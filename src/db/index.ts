import 'server-only';
import { Pool as NeonPool, neonConfig } from '@neondatabase/serverless';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool as PgPool } from 'pg';
import ws from 'ws';
import * as schema from './schema';

export type Db = NodePgDatabase<typeof schema>;

function isLocal(url: string) {
  const host = new URL(url).hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

function create(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  if (isLocal(url)) {
    return drizzlePg(new PgPool({ connectionString: url }), { schema });
  }
  // Neon's serverless driver over WebSockets: supports transactions on Vercel.
  neonConfig.webSocketConstructor = ws;
  return drizzleNeon(new NeonPool({ connectionString: url }), { schema }) as unknown as Db;
}

const globalForDb = globalThis as unknown as { __bemkiDb?: Db };
export const db: Db = globalForDb.__bemkiDb ?? create();
if (process.env.NODE_ENV !== 'production') globalForDb.__bemkiDb = db;

export { schema };
