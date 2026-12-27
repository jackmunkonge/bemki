import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { MAX_UPLOAD_BYTES } from '@/lib/storage';
import { makeWorld, notificationsFor, putFile, signInAs } from '@/test/fixtures';
import { confirmFeedbackAttachments, createFeedback, replyToFeedback, requestFeedbackUpload, setFeedbackStatus } from './feedback';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
  await signInAs(w.teacher);
});

const bug = { type: 'bug' as const, did: 'Opened a lesson', expected: 'The lesson', happened: `${'x'.repeat(100)}\nsecond line`, page: '/lessons' };
const feature = { type: 'feature' as const, description: 'Dark mode', rating: 4 };

it('saves a report and tells the admins with a one-line summary', async () => {
  const id = await createFeedback(bug);
  expect(await db.select().from(schema.feedback)).toMatchObject([{ id, type: 'bug', status: 'new', userId: w.teacher.id, page: '/lessons' }]);
  const [n] = await notificationsFor(w.student.id);
  expect(n).toMatchObject({ kind: 'feedback_new', href: `/feedback?id=${id}`, data: { name: 'Camila Rocha', summary: `${'x'.repeat(79)}…` } });
});

it('does not notify an admin about their own report', async () => {
  await signInAs(w.student);
  await createFeedback(feature);
  expect(await notificationsFor(w.student.id)).toHaveLength(0);
});

it('does not notify an admin who turned admin features off', async () => {
  await db.update(schema.user).set({ adminPaused: true });
  await createFeedback(bug);
  expect(await notificationsFor(w.student.id)).toHaveLength(0);
});

it('rejects incomplete reports and ratings off the scale', async () => {
  await expect(createFeedback({ ...bug, happened: ' ' })).rejects.toThrow();
  await expect(createFeedback({ ...feature, rating: 6 })).rejects.toThrow();
  expect(await db.select().from(schema.feedback)).toHaveLength(0);
});

it('attaches files only to your own report', async () => {
  const id = await createFeedback(feature);
  const { key } = await requestFeedbackUpload(id, { filename: 'screen.webm', contentType: 'video/webm', size: 4 });
  await putFile(key);
  const files = [{ key, filename: 'screen.webm', contentType: 'video/webm', kind: 'recording' }];
  await confirmFeedbackAttachments(id, [...files, { ...files[0], key: 'screenshots/x.png' }, { ...files[0], key: 'feedback/missing.webm' }]);
  expect(await db.select().from(schema.feedbackAttachment)).toMatchObject([{ storageKey: key, kind: 'recording', size: 4 }]);
  await expect(requestFeedbackUpload(id, { filename: 'a', contentType: '', size: MAX_UPLOAD_BYTES.feedback + 1 })).rejects.toThrow('too large');

  await signInAs(w.student);
  await expect(requestFeedbackUpload(id, { filename: 'a', contentType: '', size: 1 })).rejects.toThrow('Not found');
  await expect(confirmFeedbackAttachments(id, files)).rejects.toThrow('Not found');
});

it('tells the sender about a new status once, and about replies', async () => {
  const id = await createFeedback(feature);
  await signInAs(w.student);
  await setFeedbackStatus(id, 'planned');
  await setFeedbackStatus(id, 'planned');
  await replyToFeedback(id, ' On its way ');
  const sent = await notificationsFor(w.teacher.id);
  expect(sent.map((n) => n.kind).sort()).toEqual(['feedback_reply', 'feedback_status']);
  expect(sent.find((n) => n.kind === 'feedback_reply')?.data).toEqual({ name: 'Theo Banda', summary: 'Dark mode', reply: 'On its way', type: 'feature' });
  expect(await db.select().from(schema.feedbackReply)).toMatchObject([{ body: 'On its way', userId: w.student.id }]);
  await expect(setFeedbackStatus(id, 'nope')).rejects.toThrow();
});

it('keeps status and replies to admins', async () => {
  const id = await createFeedback(feature);
  await expect(setFeedbackStatus(id, 'done')).rejects.toThrow('Admins only');
  await expect(replyToFeedback(id, 'hi')).rejects.toThrow('Admins only');
});
