import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/auth/[...all]/route';
import { db, schema } from '@/db';
import { createResetLink, ensureOpenInvite, openInvite } from '@/lib/services/accounts';
import { makeWorld, PASSWORD, raceOnRow, signInAs } from '@/test/fixtures';
import { resetRequest } from '@/test/request';
import { removeTeacher } from './admin';
import { resetPasswordWithLink, setupFirstAccount, signUpWithInvite } from './auth';

const canSignIn = async (email: string, password: string) =>
  (
    await POST(
      new Request('http://localhost:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ email, password }),
      }),
    )
  ).status === 200;
const users = () => db.select().from(schema.user);

describe('setupFirstAccount', () => {
  const input = { token: 'test-setup-token', name: ' Theo Banda ', email: 'first@example.com', password: PASSWORD };

  it('makes the student-admin, joins both courses and opens their invites', async () => {
    await expect(setupFirstAccount(input)).rejects.toMatchObject({ url: '/' });
    expect(await users()).toMatchObject([{ name: 'Theo Banda', email: 'first@example.com', role: 'student', isAdmin: true, onboardingCompleted: true }]);
    expect(await db.select().from(schema.courseMembership)).toHaveLength(2);
    expect(await db.select().from(schema.invite)).toHaveLength(2);
    expect(await canSignIn(input.email, PASSWORD)).toBe(true);
  });

  it('refuses a wrong token, a missing SETUP_TOKEN, a short password and no name', async () => {
    expect(await setupFirstAccount({ ...input, token: 'wrong' })).toEqual({ error: 'badToken' });
    expect(await setupFirstAccount({ ...input, password: 'short' })).toEqual({ error: 'invalid' });
    expect(await setupFirstAccount({ ...input, name: ' ' })).toEqual({ error: 'invalid' });
    vi.stubEnv('SETUP_TOKEN', '');
    expect(await setupFirstAccount({ ...input, token: '' })).toEqual({ error: 'badToken' });
    vi.unstubAllEnvs();
    expect(await users()).toHaveLength(0);
  });

  it('is closed once anyone has an account', async () => {
    await makeWorld();
    expect(await setupFirstAccount(input)).toEqual({ error: 'alreadySetUp' });
  });
});

describe('signUpWithInvite', () => {
  let w: Awaited<ReturnType<typeof makeWorld>>;
  let token: string;
  beforeEach(async () => {
    w = await makeWorld();
    token = (await ensureOpenInvite(w.bemba.id, w.student.id)).token;
  });

  it('makes a teacher of that course, never an admin, and uses up the invite', async () => {
    await expect(signUpWithInvite({ token, email: 'New@Example.com', password: PASSWORD })).rejects.toMatchObject({ url: '/onboarding' });
    const [user] = await db.select().from(schema.user).where(eq(schema.user.email, 'new@example.com'));
    expect(user).toMatchObject({ role: 'teacher', isAdmin: false });
    expect(await db.select().from(schema.courseMembership).where(eq(schema.courseMembership.userId, user.id))).toMatchObject([{ courseId: w.bemba.id, role: 'teacher' }]);
    expect(await openInvite(w.bemba.id)).toBeNull();
    expect(await signUpWithInvite({ token, email: 'second@example.com', password: PASSWORD })).toEqual({ error: 'inviteInvalid' });
  });

  it('lets only one of two people using the link at once through', async () => {
    const { id } = (await openInvite(w.bemba.id))!;
    const results = await raceOnRow('invite', id, ['a', 'b'].map((n) => () => signUpWithInvite({ token, email: `${n}@example.com`, password: PASSWORD })));
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1); // the redirect
    expect(results.filter((r) => r.status === 'fulfilled')).toMatchObject([{ value: { error: 'inviteInvalid' } }]);
    expect(await users()).toHaveLength(4);
  });

  it('gives a removed teacher their old account back, with the password they choose now', async () => {
    await signInAs(w.teacher); // an old session, which must end
    await signInAs(w.student);
    await removeTeacher(w.pt.id);
    resetRequest();
    const invite = (await openInvite(w.pt.id))!;
    await expect(signUpWithInvite({ token: invite.token, email: w.teacher.email, password: 'a-new-password' })).rejects.toMatchObject({ url: '/' });
    expect(await db.select().from(schema.session).where(eq(schema.session.userId, w.teacher.id))).toHaveLength(1);
    expect(await canSignIn(w.teacher.email, PASSWORD)).toBe(false);
    expect(await canSignIn(w.teacher.email, 'a-new-password')).toBe(true);
    expect((await users()).find((u) => u.id === w.teacher.id)).toMatchObject({ name: 'Camila Rocha', role: 'teacher' });
    expect(await db.select().from(schema.courseMembership).where(eq(schema.courseMembership.userId, w.teacher.id))).toMatchObject([{ courseId: w.pt.id, role: 'teacher' }]);
    expect(await users()).toHaveLength(3);
    expect(await openInvite(w.pt.id)).toBeNull();
  });

  it('sends an existing teacher who never finished onboarding back to it', async () => {
    await db.update(schema.user).set({ onboardingCompleted: false }).where(eq(schema.user.id, w.outsider.id));
    await expect(signUpWithInvite({ token, email: w.outsider.email, password: PASSWORD })).rejects.toMatchObject({ url: '/onboarding' });
  });

  it('adds a second course to a teacher who still has one, if they know their password', async () => {
    await expect(signUpWithInvite({ token, email: w.teacher.email, password: PASSWORD })).rejects.toMatchObject({ url: '/' });
    expect(await db.select().from(schema.courseMembership).where(eq(schema.courseMembership.userId, w.teacher.id))).toHaveLength(2);
  });

  it('keeps the invite usable after a wrong password for an account in use, a student email or a short password', async () => {
    expect(await signUpWithInvite({ token, email: w.teacher.email, password: 'not-the-password' })).toEqual({ error: 'wrongPassword' });
    expect(await canSignIn(w.teacher.email, PASSWORD)).toBe(true);
    await db.delete(schema.session);
    expect(await signUpWithInvite({ token, email: w.student.email, password: PASSWORD })).toEqual({ error: 'emailTaken' });
    expect(await db.select().from(schema.session)).toHaveLength(0);
    expect(await db.select().from(schema.courseMembership).where(eq(schema.courseMembership.courseId, w.bemba.id))).toHaveLength(1);
    expect(await signUpWithInvite({ token, email: 'new@example.com', password: 'short' })).toEqual({ error: 'invalid' });
    expect((await openInvite(w.bemba.id))?.token).toBe(token);
  });

  it('refuses unknown and revoked invites', async () => {
    expect(await signUpWithInvite({ token: 'nope', email: 'new@example.com', password: PASSWORD })).toEqual({ error: 'inviteInvalid' });
    await db.update(schema.invite).set({ revokedAt: new Date() }).where(eq(schema.invite.token, token));
    expect(await signUpWithInvite({ token, email: 'new@example.com', password: PASSWORD })).toEqual({ error: 'inviteInvalid' });
  });
});

describe('resetPasswordWithLink', () => {
  it('changes the password once and signs the person out everywhere', async () => {
    const { teacher } = await makeWorld();
    await signInAs(teacher);
    const { token } = await createResetLink(teacher.id, null);
    expect(await resetPasswordWithLink({ token, password: 'short' })).toEqual({ error: 'invalid' });
    await expect(resetPasswordWithLink({ token, password: 'a-new-password' })).rejects.toMatchObject({ url: '/sign-in?reset=1' });
    expect(await db.select().from(schema.session)).toHaveLength(0);
    expect(await canSignIn(teacher.email, PASSWORD)).toBe(false);
    expect(await canSignIn(teacher.email, 'a-new-password')).toBe(true);
    expect(await resetPasswordWithLink({ token, password: 'another-password' })).toEqual({ error: 'resetInvalid' });
  });

  it('refuses an expired link', async () => {
    const { teacher } = await makeWorld();
    const { token } = await createResetLink(teacher.id, null);
    await db.update(schema.passwordResetLink).set({ expiresAt: new Date(Date.now() - 1000) });
    expect(await resetPasswordWithLink({ token, password: 'a-new-password' })).toEqual({ error: 'resetInvalid' });
    expect(await canSignIn(teacher.email, PASSWORD)).toBe(true);
  });
});
