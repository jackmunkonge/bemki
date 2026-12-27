import { eq } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { db, schema } from '@/db';
import { CLASS_COOKIE } from '@/lib/classes';
import { classScope } from '@/lib/services/classes';
import { makeWorld, signInAs } from '@/test/fixtures';
import { request } from '@/test/request';
import { setCurrentClass } from './classes';

it('switches a student between their own classes', async () => {
  const { pt, bemba, student } = await makeWorld();
  await signInAs(student);
  expect((await classScope(student)).courseIds).toEqual([pt.id]);
  await setCurrentClass('bemba');
  expect(request.cookies.get(CLASS_COOKIE)).toBe('bemba');
  expect((await classScope(student)).courseIds).toEqual([bemba.id]);
});

it('refuses a class the student is not in, and teachers', async () => {
  const { bemba, student, teacher } = await makeWorld();
  await db.delete(schema.courseMembership).where(eq(schema.courseMembership.courseId, bemba.id));
  await signInAs(student);
  await expect(setCurrentClass('bemba')).rejects.toThrow('No access to this course');
  // A cookie from before the student left the class is ignored too.
  request.cookies.set(CLASS_COOKIE, 'bemba');
  expect((await classScope(student)).current?.code).toBe('pt-br');
  await signInAs(teacher);
  await expect(setCurrentClass('pt-br')).rejects.toThrow('Students only');
});

it('names a class after its teacher, then the stored name, then nothing', async () => {
  const { bemba, student, teacher } = await makeWorld();
  expect((await classScope(student)).classes.map((c) => c.name)).toEqual(['Camila', null]);
  await db.update(schema.course).set({ teacherName: 'Mwila' }).where(eq(schema.course.id, bemba.id));
  expect((await classScope(student)).classes.map((c) => c.name)).toEqual(['Camila', 'Mwila']);
  expect(await classScope(teacher)).toMatchObject({ current: null, classes: [{ code: 'pt-br' }] });
});
