import { eq } from 'drizzle-orm';
import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { findUsableResetLink, openInvite } from '@/lib/services/accounts';
import { makeWorld, signInAs } from '@/test/fixtures';
import { makeResetLink, removeTeacher } from './admin';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
});

it('removing a teacher ends their membership, keeps their account and reopens the invite', async () => {
  await signInAs(w.student);
  await removeTeacher(w.pt.id);
  expect(await db.select().from(schema.courseMembership).where(eq(schema.courseMembership.courseId, w.pt.id))).toMatchObject([{ userId: w.student.id }]);
  expect(await db.select().from(schema.user).where(eq(schema.user.id, w.teacher.id))).toHaveLength(1);
  expect(await openInvite(w.pt.id)).toMatchObject({ createdBy: w.student.id });
});

it('makes a reset link that works for that person', async () => {
  await signInAs(w.student);
  const url = await makeResetLink(w.teacher.id);
  expect(url).toMatch(/^http:\/\/localhost:3000\/reset\/\w{24}$/);
  expect(await findUsableResetLink(url.split('/').pop()!)).toMatchObject({ email: w.teacher.email });
});

it('refuses everyone but admins', async () => {
  await signInAs(w.teacher);
  await expect(removeTeacher(w.pt.id)).rejects.toThrow('Admins only');
  await expect(makeResetLink(w.student.id)).rejects.toThrow('Admins only');
  expect(await db.select().from(schema.passwordResetLink)).toHaveLength(0);
});
