import { expect, it } from 'vitest';
import { db, schema } from '@/db';
import { makeWorld, PASSWORD } from '@/test/fixtures';
import { GET, POST } from './route';

const post = (path: string, body: object) =>
  POST(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify(body),
    }),
  );

it('refuses public sign-up', async () => {
  const res = await post('/sign-up/email', { email: 'stranger@example.com', password: PASSWORD, name: 'Stranger' });
  expect(res.status).toBe(403);
  expect(await db.select().from(schema.user)).toHaveLength(0);
});

it('signs in with the right password and returns that session', async () => {
  const { student } = await makeWorld();
  const res = await post('/sign-in/email', { email: student.email, password: PASSWORD });
  expect(res.status).toBe(200);
  const setCookie = res.headers.get('set-cookie')!;
  expect(setCookie).toMatch(/HttpOnly/i);
  const session = await GET(new Request('http://localhost:3000/api/auth/get-session', { headers: { cookie: setCookie.split(';')[0] } }));
  expect((await session.json()).user).toMatchObject({ id: student.id, email: student.email });
});

it('refuses a wrong password', async () => {
  const { student } = await makeWorld();
  const res = await post('/sign-in/email', { email: student.email, password: 'not-the-password' });
  expect(res.status).toBe(401);
  expect(res.headers.get('set-cookie')).toBeNull();
});
