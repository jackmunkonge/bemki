import { beforeEach, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { MAX_UPLOAD_BYTES, storage } from '@/lib/storage';
import { makeWorld, notificationsFor, putFile, signInAs } from '@/test/fixtures';
import { confirmAttachments, deleteAttachment, deleteHomework, handIn, requestAttachmentUpload, saveHomework, setHomeworkStatus } from './homework';

let w: Awaited<ReturnType<typeof makeWorld>>;
let id: string;
const input = () => ({ courseId: w.pt.id, title: 'Write a diary', instructions: 'Ten lines', dueDate: '2025-12-30' });
const homework = () => db.select().from(schema.homework);
const attachments = () => db.select().from(schema.homeworkAttachment);

beforeEach(async () => {
  w = await makeWorld();
  await signInAs(w.teacher);
  id = await saveHomework(input());
});

it('sets homework and tells the student', async () => {
  expect(await homework()).toMatchObject([{ id, title: 'Write a diary', status: 'not_started', createdBy: w.teacher.id }]);
  expect(await notificationsFor(w.student.id)).toMatchObject([{ kind: 'homework_set', href: `/homework/${id}` }]);
  expect(await notificationsFor(w.teacher.id)).toHaveLength(0);
});

it('edits homework without a second notification or a change of course', async () => {
  await signInAs(w.student);
  expect(await saveHomework({ ...input(), id, courseId: w.bemba.id, title: 'Write a letter' })).toBe(id);
  expect(await homework()).toMatchObject([{ title: 'Write a letter', courseId: w.pt.id }]);
  expect(await notificationsFor(w.student.id)).toHaveLength(1);
});

it('rejects an empty title and a bad date', async () => {
  await expect(saveHomework({ ...input(), title: ' ' })).rejects.toThrow();
  await expect(saveHomework({ ...input(), dueDate: '30/12/2025' })).rejects.toThrow();
});

it('handing in marks it done and tells the teacher', async () => {
  await signInAs(w.student);
  await setHomeworkStatus(id, 'in_progress');
  expect((await homework())[0].status).toBe('in_progress');
  const submission = await handIn(id, ' Here it is ');
  expect((await homework())[0].status).toBe('done');
  expect(await db.select().from(schema.submission)).toMatchObject([{ id: submission, note: 'Here it is', userId: w.student.id }]);
  expect(await notificationsFor(w.teacher.id)).toMatchObject([{ kind: 'homework_handed_in' }]);
});

it('attaches files, and deleting removes them from storage', async () => {
  const upload = async (name: string) => {
    const { key } = await requestAttachmentUpload(id, { filename: name, contentType: 'application/pdf', size: 4 });
    await putFile(key);
    return { key, filename: name, contentType: 'application/pdf' };
  };
  const [a, b] = [await upload('a.pdf'), await upload('b.pdf')];
  await confirmAttachments(id, 'brief', null, [a, b, { ...a, key: 'feedback/x.pdf' }, { ...a, key: 'homework/missing.pdf' }]);
  const saved = await attachments();
  expect(saved.map((f) => f.filename).sort()).toEqual(['a.pdf', 'b.pdf']);

  await deleteAttachment(saved.find((f) => f.storageKey === a.key)!.id);
  expect(await storage().head(a.key)).toBeNull();
  expect(await storage().head(b.key)).not.toBeNull();
  await deleteHomework(id);
  expect(await homework()).toHaveLength(0);
  expect(await attachments()).toHaveLength(0);
  expect(await storage().head(b.key)).toBeNull();
});

it('refuses files over the cap, whatever size the browser claimed', async () => {
  await expect(requestAttachmentUpload(id, { filename: 'a.pdf', contentType: '', size: MAX_UPLOAD_BYTES.attachment + 1 })).rejects.toThrow('too large');
  await putFile('homework/huge.pdf', new Uint8Array(MAX_UPLOAD_BYTES.attachment + 1));
  await confirmAttachments(id, 'brief', null, [{ key: 'homework/huge.pdf', filename: 'huge.pdf', contentType: '' }]);
  expect(await attachments()).toHaveLength(0);
  expect(await storage().head('homework/huge.pdf')).toBeNull();
});

it('keeps people outside the course out of every action', async () => {
  await putFile('homework/kept.pdf');
  await confirmAttachments(id, 'brief', null, [{ key: 'homework/kept.pdf', filename: 'kept.pdf', contentType: '' }]);
  const [file] = await attachments();
  await signInAs(w.outsider);
  for (const attempt of [
    () => saveHomework(input()),
    () => saveHomework({ ...input(), id }),
    () => setHomeworkStatus(id, 'done'),
    () => handIn(id, ''),
    () => deleteHomework(id),
    () => requestAttachmentUpload(id, { filename: 'a', contentType: '', size: 1 }),
    () => confirmAttachments(id, 'brief', null, []),
    () => deleteAttachment(file.id),
  ])
    await expect(attempt()).rejects.toThrow('No access to this course');
  expect((await homework())[0]).toMatchObject({ title: 'Write a diary', status: 'not_started' });
  expect(await attachments()).toHaveLength(1);
});
