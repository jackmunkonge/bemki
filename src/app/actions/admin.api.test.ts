import { eq } from 'drizzle-orm';
import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { findUsableResetLink, openInvite } from '@/lib/services/accounts';
import { makeWorld, signInAs } from '@/test/fixtures';
import { currentUser } from '@/lib/session';
import { classOptions } from '@/lib/services/classes';
import { canEditClasses } from '@/lib/services/calendar';
import { makeResetLink, removeTeacher, setAdminPaused, setTeacherName } from './admin';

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

it('names a class with no teacher account in the class menu', async () => {
  const nameOf = async () => (await classOptions(w.student.id)).find((c) => c.id === w.bemba.id)?.name;
  await signInAs(w.student);
  await setTeacherName(w.bemba.id, '  Mwila Phiri ');
  expect(await nameOf()).toBe('Mwila');
  await setTeacherName(w.bemba.id, ' ');
  expect(await nameOf()).toBeNull();
  await signInAs(w.teacher);
  await expect(setTeacherName(w.pt.id, 'x')).rejects.toThrow('Admins only');
});

it('refuses everyone but admins', async () => {
  await signInAs(w.teacher);
  await expect(removeTeacher(w.pt.id)).rejects.toThrow('Admins only');
  await expect(makeResetLink(w.student.id)).rejects.toThrow('Admins only');
  expect(await db.select().from(schema.passwordResetLink)).toHaveLength(0);
});

it('turns every admin feature off except turning them back on', async () => {
  await signInAs(w.student);
  expect(await canEditClasses((await currentUser())!, w.bemba.id)).toBe(true);
  await setAdminPaused(true);
  expect(await currentUser()).toMatchObject({ isAdmin: false, adminPaused: true });
  await expect(removeTeacher(w.pt.id)).rejects.toThrow('Admins only');
  await expect(makeResetLink(w.teacher.id)).rejects.toThrow('Admins only');
  expect(await canEditClasses((await currentUser())!, w.bemba.id)).toBe(false);
  await setAdminPaused(false);
  expect(await currentUser()).toMatchObject({ isAdmin: true, adminPaused: false });
  await expect(makeResetLink(w.teacher.id)).resolves.toContain('/reset/');
});

it('does not let anyone else touch the admin switch', async () => {
  await db.update(schema.user).set({ adminPaused: true }).where(eq(schema.user.id, w.teacher.id));
  await signInAs(w.teacher);
  await expect(setAdminPaused(false)).rejects.toThrow('Admins only');
  expect(await currentUser()).toMatchObject({ isAdmin: false, adminPaused: false });
});
