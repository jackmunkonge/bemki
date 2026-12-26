// Data builders for the API tests.
import { createHmac } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { hashPassword } from 'better-auth/crypto';
import { eq, sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import { db, schema } from '@/db';
import type { Card, User } from '@/db/schema';
import { auth } from '@/lib/auth';
import { ensureCourses } from '@/lib/courses';
import { newGuid } from '@/lib/ids';
import { ensureDir, localPath } from '@/lib/storage/local';
import { request, resetRequest } from './request';

export const PASSWORD = 'correct-horse-battery';
let passwordHash: Promise<string> | undefined;

export async function resetDatabase() {
  const { rows } = await db.execute<{ name: string }>(sql`select quote_ident(tablename) as name from pg_tables where schemaname = 'public'`);
  await db.execute(sql.raw(`truncate ${rows.map((r) => r.name).join(', ')} cascade`));
}

export async function closeDatabase() {
  await (db as unknown as { $client: Pool }).$client.end();
}

export async function makeUser(id: string, values: Partial<typeof schema.user.$inferInsert> = {}): Promise<User> {
  const [user] = await db
    .insert(schema.user)
    .values({ id, name: id, email: `${id}@example.com`, onboardingCompleted: true, locale: 'en', ...values })
    .returning();
  passwordHash ??= hashPassword(PASSWORD);
  await db.insert(schema.account).values({ id: `acc-${id}`, accountId: id, providerId: 'credential', userId: id, password: await passwordHash });
  return user;
}

/** Makes `user` the signed-in user of the next calls, with a real session row and signed cookie. */
export async function signInAs(user: Pick<User, 'id'>) {
  resetRequest();
  const token = crypto.randomUUID();
  await db.insert(schema.session).values({ id: token, token, userId: user.id, expiresAt: new Date(Date.now() + 3600_000) });
  const { authCookies, secret } = await auth.$context;
  request.cookies.set(authCookies.sessionToken.name, `${token}.${createHmac('sha256', secret).update(token).digest('base64')}`);
}

/**
 * Both courses and three people: the student-admin in both, the teacher in
 * Portuguese only (so Bemba has no teacher), and a teacher in no course.
 */
export async function makeWorld() {
  const courses = await ensureCourses(db);
  const pt = courses.find((c) => c.code === 'pt-br')!;
  const bemba = courses.find((c) => c.code === 'bemba')!;
  const student = await makeUser('theo', { name: 'Theo Banda', role: 'student', isAdmin: true });
  const teacher = await makeUser('camila', { name: 'Camila Rocha', role: 'teacher', locale: 'pt-BR' });
  const outsider = await makeUser('nina', { name: 'Nina Outside', role: 'teacher' });
  await db.insert(schema.courseMembership).values([
    { courseId: pt.id, userId: student.id, role: 'student' },
    { courseId: bemba.id, userId: student.id, role: 'student' },
    { courseId: pt.id, userId: teacher.id, role: 'teacher' },
  ]);
  return { pt, bemba, student, teacher, outsider };
}

export async function makeCard(courseId: string, values: Partial<typeof schema.card.$inferInsert> = {}): Promise<Card> {
  const [card] = await db
    .insert(schema.card)
    .values({ guid: newGuid(), courseId, noteType: 'basic', front: 'a geladeira', back: 'the fridge', deck: 'PT-BR::Vocab', contentType: 'vocab', ...values })
    .returning();
  return card;
}

export async function cardById(id: string): Promise<Card | undefined> {
  const [card] = await db.select().from(schema.card).where(eq(schema.card.id, id));
  return card;
}

export async function makeLesson(courseId: string, date = '2025-12-23') {
  const [lesson] = await db.insert(schema.lesson).values({ courseId, date }).returning();
  return lesson;
}

export async function makeScreenshot(courseId: string, lessonId: string, values: Partial<typeof schema.sourceArtifact.$inferInsert> = {}) {
  const [shot] = await db
    .insert(schema.sourceArtifact)
    .values({ courseId, lessonId, storageKey: `screenshots/${crypto.randomUUID()}.png`, filename: 'slide.png', contentType: 'image/png', size: 4, ...values })
    .returning();
  return shot;
}

export async function notificationsFor(userId: string) {
  return db.select().from(schema.notification).where(eq(schema.notification.userId, userId));
}

/** Puts a file in local storage, as the browser's presigned upload would. */
export async function putFile(key: string, body: string | Uint8Array = 'data') {
  await ensureDir(localPath(key));
  await writeFile(localPath(key), body);
}

/**
 * Runs calls that really overlap: the row is locked until every call is waiting
 * on it, so each has done its first checks before any of them can write.
 */
export async function raceOnRow<T>(table: 'invite' | 'source_artifact', id: string, calls: (() => Promise<T>)[]) {
  let results: Promise<PromiseSettledResult<T>[]>;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select 1 from ${sql.identifier(table)} where id = ${id} for update`);
    results = Promise.allSettled(calls.map((call) => call()));
    const deadline = Date.now() + 5000;
    for (;;) {
      const { rows } = await db.execute<{ n: number }>(sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`);
      if (rows[0].n >= calls.length) break;
      if (Date.now() > deadline) throw new Error(`Only ${rows[0].n} of ${calls.length} calls reached the locked row`);
      await new Promise((r) => setTimeout(r, 10));
    }
  });
  return results!;
}
