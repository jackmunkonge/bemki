// Makes a single-use password reset link straight from the database, for when
// no other admin can make one (e.g. the only admin forgot their password).
// Usage: npm run reset-link -- someone@example.com
import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import * as schema from '../src/db/schema';
import { connect } from './db';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run reset-link -- someone@example.com');
  process.exit(1);
}
const { db, close } = connect();
const [user] = await db.select().from(schema.user).where(eq(schema.user.email, email));
if (!user) {
  console.error(`No account with the email ${email}`);
  await close();
  process.exit(1);
}
const token = randomBytes(18).toString('base64url');
await db.insert(schema.passwordResetLink).values({ userId: user.id, token, expiresAt: new Date(Date.now() + 24 * 3600_000) });
await close();
const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
console.log(`Reset link for ${user.name} (valid once, for 24 hours):\n${base}/reset/${token}`);
