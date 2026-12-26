import { expect, it } from 'vitest';
import { setSchedule } from '@/app/actions/calendar';
import { db, schema } from '@/db';
import { makeWorld, signInAs } from '@/test/fixtures';
import { resetRequest } from '@/test/request';
import { GET } from './route';

const get = (id: string) => GET(new Request(`http://localhost:3000/api/calendar/${id}`), { params: Promise.resolve({ id }) });

it('downloads one class for course members only', async () => {
  const w = await makeWorld();
  await signInAs(w.teacher);
  await setSchedule({ courseId: w.pt.id, days: [2], start: '15:00', end: '16:00', timeZone: 'UTC' });
  const [s] = await db.select().from(schema.classSession).limit(1);

  await signInAs(w.student);
  const res = await get(s.id);
  expect(res.status).toBe(200);
  expect(res.headers.get('content-disposition')).toContain(`bemki-class-${s.slotDate}.ics`);
  const ics = await res.text();
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(ics).toContain(`UID:${s.uid}`);
  expect((await get('nope')).status).toBe(404);

  await signInAs(w.outsider);
  expect((await get(s.id)).status).toBe(404);
  resetRequest();
  expect((await get(s.id)).status).toBe(401);
});
