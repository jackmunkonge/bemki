'use server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { CLASS_COOKIE } from '@/lib/classes';
import { actionStudent, userCourses } from '@/lib/session';

/** Switches the class the whole app shows. Only to a class the student is in. */
export async function setCurrentClass(code: string) {
  const user = await actionStudent();
  const course = (await userCourses(user.id)).find((c) => c.code === code);
  if (!course) throw new Error('No access to this course');
  (await cookies()).set(CLASS_COOKIE, course.code, { path: '/', maxAge: 31_536_000, sameSite: 'lax', httpOnly: true });
  revalidatePath('/', 'layout');
}
