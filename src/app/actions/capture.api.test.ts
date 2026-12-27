import { asc } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, schema } from '@/db';
import { MAX_BATCH_SIZE } from '@/lib/batch/format';
import { MAX_UPLOAD_BYTES, storage } from '@/lib/storage';
import { makeLesson, makeScreenshot, makeWorld, notificationsFor, putFile, raceOnRow, signInAs } from '@/test/fixtures';
import { checkReadingResults, confirmScreenshotUploads, createReadingBatch, deleteScreenshot, importReadingResults, requestScreenshotUpload, screenshotUrl } from './capture';

let w: Awaited<ReturnType<typeof makeWorld>>;
beforeEach(async () => {
  w = await makeWorld();
  await signInAs(w.student);
});

const shots = () => db.select().from(schema.sourceArtifact).orderBy(asc(schema.sourceArtifact.createdAt));
const cards = () => db.select().from(schema.card);
const png = { filename: 'Slide 1.PNG', contentType: 'image/png' };

describe('uploading', () => {
  it('presigns an upload, then queues the file on the Bemba lesson of that date', async () => {
    const { key, url } = await requestScreenshotUpload({ ...png, size: 4 });
    expect(key).toMatch(/^screenshots\/[\w-]+\.png$/);
    expect(url).toContain('sig=');
    await putFile(key, 'data');
    expect(await confirmScreenshotUploads({ date: '2025-12-23', files: [{ key, ...png }] })).toEqual({ added: 1 });
    expect(await shots()).toMatchObject([{ storageKey: key, courseId: w.bemba.id, status: 'waiting', size: 4, uploadedBy: w.student.id }]);
    expect(await db.select().from(schema.lesson)).toMatchObject([{ courseId: w.bemba.id, date: '2025-12-23' }]);
  });

  it('refuses other file types, big files and teachers', async () => {
    await expect(requestScreenshotUpload({ filename: 'a.pdf', contentType: 'application/pdf', size: 4 })).rejects.toThrow('Unsupported');
    await expect(requestScreenshotUpload({ ...png, size: MAX_UPLOAD_BYTES.screenshot + 1 })).rejects.toThrow('too large');
    await signInAs(w.teacher);
    await expect(requestScreenshotUpload({ ...png, size: 4 })).rejects.toThrow('Students only');
  });

  it('skips files that never arrived or belong elsewhere, and removes ones over the cap', async () => {
    await putFile('homework/other.png');
    await putFile('screenshots/huge.png', new Uint8Array(MAX_UPLOAD_BYTES.screenshot + 1));
    const files = ['screenshots/missing.png', 'homework/other.png', 'screenshots/huge.png'].map((key) => ({ key, ...png }));
    expect(await confirmScreenshotUploads({ date: '2025-12-23', files })).toEqual({ added: 0 });
    expect(await shots()).toHaveLength(0);
    expect(await storage().head('screenshots/huge.png')).toBeNull();
    expect(await storage().head('homework/other.png')).not.toBeNull();
  });

  it('deletes a waiting screenshot with its file, but keeps one already read', async () => {
    const lesson = await makeLesson(w.bemba.id);
    const waiting = await makeScreenshot(w.bemba.id, lesson.id);
    const read = await makeScreenshot(w.bemba.id, lesson.id, { status: 'read' });
    await putFile(waiting.storageKey);
    await deleteScreenshot(waiting.id);
    await deleteScreenshot(read.id);
    expect((await shots()).map((s) => s.id)).toEqual([read.id]);
    expect(await storage().head(waiting.storageKey)).toBeNull();
    expect(await screenshotUrl(read.id)).toContain('op=get');
    expect(await screenshotUrl('nope')).toBeNull();
  });
});

describe('createReadingBatch', () => {
  it('takes the oldest unread screenshots, up to the cap', async () => {
    const lesson = await makeLesson(w.bemba.id);
    const made = [];
    for (let i = 0; i < MAX_BATCH_SIZE + 1; i++) made.push(await makeScreenshot(w.bemba.id, lesson.id, { createdAt: new Date(Date.UTC(2025, 0, 1 + i)) }));
    const batch = await createReadingBatch();
    expect(batch!.files.map((f) => f.name)).toEqual(made.slice(0, MAX_BATCH_SIZE).map((s) => `${s.id}.png`));
    expect(batch!.prompt).toContain(batch!.batchId);
    expect(JSON.parse(batch!.schema)).toMatchObject({ type: 'object' });
    const after = await shots();
    expect(after.filter((s) => s.status === 'in_batch' && s.batchId === batch!.batchId)).toHaveLength(MAX_BATCH_SIZE);
    expect(after.at(-1)!.status).toBe('waiting');
  });

  it('returns null when everything has been read', async () => {
    const lesson = await makeLesson(w.bemba.id);
    await makeScreenshot(w.bemba.id, lesson.id, { status: 'read' });
    expect(await createReadingBatch()).toBeNull();
    expect(await db.select().from(schema.readingBatch)).toHaveLength(0);
  });
});

describe('importReadingResults', () => {
  const result = (batchId: string, screenshots: unknown[], version = 1) => JSON.stringify({ format: 'bemki-batch-result', version, batchId, screenshots });
  const amenshi = { bemba: 'amenshi', english: 'water', notes: 'class 6' };

  it('makes suggested cards, requeues skipped screenshots and counts unknown IDs', async () => {
    const lesson = await makeLesson(w.bemba.id);
    const read = await makeScreenshot(w.bemba.id, lesson.id);
    const skipped = await makeScreenshot(w.bemba.id, lesson.id);
    await db.insert(schema.deckMapping).values({ courseId: w.bemba.id, contentType: 'phrase', deck: 'Slides' });
    const { batchId } = (await createReadingBatch())!;
    const raw = result(batchId, [
      { id: read.id, text: 'Amenshi', cards: [amenshi, { bemba: 'Mwashibukeni mukwai', english: 'Good morning', type: 'phrase' }] },
      { id: 'made-up', text: '', cards: [amenshi] },
    ]);
    expect(await importReadingResults(raw)).toEqual({ ok: true, summary: { screenshotsRead: 1, cardsCreated: 2, alreadyRead: 0, unknown: 1, leftInQueue: 1 } });

    const made = await cards();
    // Nothing from a screenshot is exported before the student approves it.
    expect(made.every((c) => c.status === 'suggested' && c.sourceArtifactId === read.id && c.lessonId === lesson.id)).toBe(true);
    expect(made.find((c) => c.contentType === 'vocab')).toMatchObject({ front: 'amenshi', back: 'water', notes: 'class 6', deck: 'Bemba::Vocab', noteType: 'basic-reversed' });
    expect(made.find((c) => c.contentType === 'phrase')?.deck).toBe('Slides');
    const byId = new Map((await shots()).map((s) => [s.id, s]));
    expect(byId.get(read.id)).toMatchObject({ status: 'read', extractedText: 'Amenshi' });
    expect(byId.get(skipped.id)).toMatchObject({ status: 'waiting', batchId: null });
    expect(await notificationsFor(w.student.id)).toMatchObject([{ kind: 'cards_imported', data: { count: 2 } }]);
  });

  it('says what an import would do, without saving anything', async () => {
    const lesson = await makeLesson(w.bemba.id);
    const read = await makeScreenshot(w.bemba.id, lesson.id);
    await makeScreenshot(w.bemba.id, lesson.id);
    const { batchId } = (await createReadingBatch())!;
    const raw = result(batchId, [
      { id: read.id, text: 'Amenshi', cards: [amenshi, amenshi] },
      { id: 'made-up', text: '', cards: [amenshi] },
    ]);
    expect(await checkReadingResults(raw)).toMatchObject({ ok: true, preview: { read: 1, total: 2, cards: 2, missing: 1, unknown: 1 } });
    expect(await cards()).toHaveLength(0);
    expect((await shots()).every((s) => s.status === 'in_batch')).toBe(true);

    await importReadingResults(raw);
    expect(await checkReadingResults(raw)).toMatchObject({ ok: true, preview: { read: 0, cards: 0 } });
    expect(await checkReadingResults(result('b', [], 99))).toMatchObject({ ok: false, error: 'unknown_version', version: '99' });
    await signInAs(w.teacher);
    await expect(checkReadingResults(raw)).rejects.toThrow('Students only');
  });

  it('changes nothing when the same file is imported twice, even at once', async () => {
    const lesson = await makeLesson(w.bemba.id);
    const shot = await makeScreenshot(w.bemba.id, lesson.id);
    const { batchId } = (await createReadingBatch())!;
    const raw = result(batchId, [{ id: shot.id, text: 'Amenshi', cards: [amenshi] }]);
    const results = await raceOnRow('source_artifact', shot.id, [() => importReadingResults(raw), () => importReadingResults(raw)]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled']);
    expect(await importReadingResults(raw)).toMatchObject({ summary: { alreadyRead: 1, cardsCreated: 0 } });
    expect(await cards()).toHaveLength(1);
  });

  it('explains files it cannot import, and creates nothing', async () => {
    expect(await importReadingResults('hello')).toMatchObject({ ok: false, error: 'not_json' });
    expect(await importReadingResults('{}')).toMatchObject({ ok: false, error: 'wrong_format' });
    expect(await importReadingResults(result('b', [], 99))).toMatchObject({ ok: false, error: 'unknown_version', version: '99' });
    expect(await importReadingResults(result('b', [{ id: 's' }]))).toMatchObject({ ok: false, error: 'invalid' });
    expect(await importReadingResults(' '.repeat(5_000_001))).toMatchObject({ ok: false, error: 'invalid' });
    expect(await cards()).toHaveLength(0);
  });
});
