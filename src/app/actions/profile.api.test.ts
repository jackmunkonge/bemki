import { eq } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { db, schema } from '@/db';
import { auth } from '@/lib/auth';
import { makeUser, PASSWORD, signInAs } from '@/test/fixtures';
import { changePassword, completeOnboarding, updateProfile } from './profile';

const userById = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0];

it('onboarding saves the language and name, then opens the app', async () => {
  const user = await makeUser('new', { onboardingCompleted: false, locale: null });
  await signInAs(user);
  await expect(updateProfile({ locale: 'en', name: 'Too early' })).rejects.toThrow('Not signed in');
  await expect(completeOnboarding({ locale: 'fr', name: 'Ana' })).rejects.not.toHaveProperty('url');
  await expect(completeOnboarding({ locale: 'pt-BR', name: ' Ana Lima ' })).rejects.toMatchObject({ url: '/' });
  expect(await userById(user.id)).toMatchObject({ locale: 'pt-BR', name: 'Ana Lima', onboardingCompleted: true });
});

it('onboarding sends signed-out visitors to sign in', async () => {
  await expect(completeOnboarding({ locale: 'en', name: 'Ana' })).rejects.toMatchObject({ url: '/sign-in' });
});

it('updates only your own profile', async () => {
  const [me, other] = [await makeUser('me'), await makeUser('other')];
  await signInAs(me);
  await updateProfile({ locale: 'pt-BR', name: 'Me Again' });
  expect(await userById(me.id)).toMatchObject({ name: 'Me Again', locale: 'pt-BR' });
  expect(await userById(other.id)).toEqual(other);
});

it('changes the password only with the current one, and ends other sessions', async () => {
  const me = await makeUser('me');
  await signInAs(me);
  await signInAs(me); // a second device: only this session is current
  expect(await changePassword({ current: PASSWORD, next: 'short' })).toEqual({ error: 'short' });
  expect(await changePassword({ current: 'wrong-password', next: 'a-new-password' })).toEqual({ error: 'wrong' });
  expect(await db.select().from(schema.session)).toHaveLength(2);
  expect(await changePassword({ current: PASSWORD, next: 'a-new-password' })).toEqual({});
  expect(await db.select().from(schema.session)).toHaveLength(1);
  await expect(auth.api.signInEmail({ body: { email: me.email, password: PASSWORD } })).rejects.toThrow();
  expect((await auth.api.signInEmail({ body: { email: me.email, password: 'a-new-password' } })).user.id).toBe(me.id);
});
