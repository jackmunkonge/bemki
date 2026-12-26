import { beforeEach, describe, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeUser, makeWorld, signInAs } from '@/test/fixtures';
import { request } from '@/test/request';
import { actionAdmin, actionStudent, actionTeacher, actionUser, assertCourseAccess, currentUser, requireAdmin, requireStudent, requireUser, userCourses } from './session';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
});

describe('currentUser', () => {
  it('reads the user from a signed session cookie', async () => {
    expect(await currentUser()).toBeNull();
    await signInAs(w.teacher);
    expect((await currentUser())?.id).toBe(w.teacher.id);
  });

  it('refuses a tampered cookie and an expired session', async () => {
    await signInAs(w.teacher);
    const [name, value] = [...request.cookies][0];
    request.cookies.set(name, `${value.split('.')[0]}.${'A'.repeat(43)}=`);
    expect(await currentUser()).toBeNull();
    request.cookies.set(name, value);
    await db.update(schema.session).set({ expiresAt: new Date(Date.now() - 1000) });
    expect(await currentUser()).toBeNull();
  });
});

describe('guards', () => {
  it('sends signed-out visitors and new users to the right page', async () => {
    await expect(requireUser()).rejects.toMatchObject({ url: '/sign-in' });
    await expect(actionUser()).rejects.toThrow('Not signed in');
    await signInAs(await makeUser('new', { onboardingCompleted: false }));
    await expect(requireUser()).rejects.toMatchObject({ url: '/onboarding' });
    await expect(actionUser()).rejects.toThrow('Not signed in');
  });

  it('checks the role', async () => {
    await signInAs(w.student);
    expect((await requireAdmin()).id).toBe(w.student.id);
    expect((await requireStudent()).id).toBe(w.student.id);
    await expect(actionTeacher()).rejects.toThrow('Teachers only');
    await signInAs(w.teacher);
    expect((await actionTeacher()).id).toBe(w.teacher.id);
    await expect(requireAdmin()).rejects.toMatchObject({ url: '/' });
    await expect(requireStudent()).rejects.toMatchObject({ url: '/' });
    await expect(actionAdmin()).rejects.toThrow('Admins only');
    await expect(actionStudent()).rejects.toThrow('Students only');
  });
});

it('knows who belongs to which course', async () => {
  expect((await userCourses(w.teacher.id)).map((c) => c.code)).toEqual(['pt-br']);
  await expect(assertCourseAccess(w.teacher.id, w.pt.id)).resolves.toBeUndefined();
  await expect(assertCourseAccess(w.teacher.id, w.bemba.id)).rejects.toThrow('No access');
});
