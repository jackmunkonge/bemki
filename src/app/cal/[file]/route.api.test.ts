import { eq } from 'drizzle-orm';
import { beforeEach, expect, it } from 'vitest';
import { resetCalendarToken, setSchedule } from '@/app/actions/calendar';
import { db, schema } from '@/db';
import { ensureCalendarToken } from '@/lib/services/calendar';
import { makeWorld, signInAs } from '@/test/fixtures';
import { resetRequest } from '@/test/request';
import { GET } from './route';

let w: Awaited<ReturnType<typeof makeWorld>>;
let token: string;
const feed = (file: string) => GET(new Request(`http://localhost:3000/cal/${file}`), { params: Promise.resolve({ file }) });

beforeEach(async () => {
  w = await makeWorld();
  await signInAs(w.teacher);
  await setSchedule({ courseId: w.pt.id, days: [2], start: '15:00', end: '16:00', timeZone: 'America/Sao_Paulo' });
  token = await ensureCalendarToken(w.student);
  resetRequest(); // calendar apps have no session
});

it('serves the classes to anyone with the token', async () => {
  const res = await feed(`${token}.ics`);
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toContain('text/calendar');
  expect(res.headers.get('x-robots-tag')).toBe('noindex');
  const ics = await res.text();
  const sessions = await db.select().from(schema.classSession);
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(sessions.length);
  for (const s of sessions) expect(ics).toContain(`UID:${s.uid}`);
  expect(ics).toContain('Camila Rocha');
  expect(ics).not.toContain('@example.com');
});

it('shows a cancelled class as cancelled, with the same UID', async () => {
  const [s] = await db.select().from(schema.classSession).limit(1);
  await db.update(schema.classSession).set({ cancelledAt: new Date() }).where(eq(schema.classSession.id, s.id));
  const events = (await (await feed(`${token}.ics`)).text()).split('BEGIN:VEVENT');
  expect(events.find((e) => e.includes(s.uid))).toContain('STATUS:CANCELLED');
});

it('answers 404 for bad, unknown and replaced tokens', async () => {
  expect((await feed('no.ics')).status).toBe(404);
  expect((await feed("'; drop table.ics")).status).toBe(404);
  expect((await feed('abcdefgh12345678.ics')).status).toBe(404);
  await signInAs(w.student);
  await resetCalendarToken();
  expect((await feed(`${token}.ics`)).status).toBe(404);
});
