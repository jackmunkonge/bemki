// Runs Drizzle migrations from ./drizzle against DATABASE_URL.
// Dev: run by hand against the Neon `dev` branch. Prod: runs in the Vercel build.
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { connect } from './db';

const { db, close } = connect();
await migrate(db, { migrationsFolder: './drizzle' });
await close();
console.log('Migrations applied');
