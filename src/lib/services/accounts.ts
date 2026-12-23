import 'server-only';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { token } from '@/lib/ids';

export async function userCount() {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.user);
  return r.n;
}

/** The course's open teacher invite, if any (unused and not revoked). */
export async function openInvite(courseId: string) {
  const [inv] = await db
    .select()
    .from(schema.invite)
    .where(and(eq(schema.invite.courseId, courseId), isNull(schema.invite.usedAt), isNull(schema.invite.revokedAt)));
  return inv ?? null;
}

/** Makes sure a course without a teacher has exactly one open invite. */
export async function ensureOpenInvite(courseId: string, createdBy: string | null) {
  const existing = await openInvite(courseId);
  if (existing) return existing;
  const [inv] = await db.insert(schema.invite).values({ courseId, token: token(10), createdBy }).returning();
  return inv;
}

export async function findUsableInvite(t: string) {
  const [row] = await db
    .select({ invite: schema.invite, course: schema.course })
    .from(schema.invite)
    .innerJoin(schema.course, eq(schema.course.id, schema.invite.courseId))
    .where(and(eq(schema.invite.token, t), isNull(schema.invite.usedAt), isNull(schema.invite.revokedAt)));
  return row ?? null;
}

export async function findUsableResetLink(t: string) {
  const [row] = await db
    .select({ link: schema.passwordResetLink, email: schema.user.email })
    .from(schema.passwordResetLink)
    .innerJoin(schema.user, eq(schema.user.id, schema.passwordResetLink.userId))
    .where(and(eq(schema.passwordResetLink.token, t), isNull(schema.passwordResetLink.usedAt)));
  if (!row || row.link.expiresAt < new Date()) return null;
  return row;
}

export const RESET_LINK_HOURS = 24;

export async function createResetLink(userId: string, createdBy: string | null) {
  const [link] = await db
    .insert(schema.passwordResetLink)
    .values({ userId, createdBy, token: token(24), expiresAt: new Date(Date.now() + RESET_LINK_HOURS * 3600_000) })
    .returning();
  return link;
}
