'use server';
import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { BATCH_FORMAT_VERSION, batchJsonSchema, batchPrompt, MAX_BATCH_SIZE, parseBatchResult } from '@/lib/batch/format';
import { getOrCreateLesson } from '@/lib/services/lessons';
import { importBatchResult, previewBatchResult, type ImportPreview, type ImportSummary } from '@/lib/services/batches';
import { MAX_UPLOAD_BYTES, storage, storageKey } from '@/lib/storage';
import { actionStudent, courseByCode } from '@/lib/session';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Step 1 of an upload: a presigned URL the browser PUTs the file to directly. */
export async function requestScreenshotUpload(input: { filename: string; contentType: string; size: number }) {
  await actionStudent();
  if (!IMAGE_TYPES.includes(input.contentType)) throw new Error('Unsupported file type');
  if (input.size > MAX_UPLOAD_BYTES.screenshot) throw new Error('File too large');
  const key = storageKey('screenshots', input.filename);
  const url = await storage().presignPut(key, input.contentType);
  return { key, url };
}

/** Step 2: after the browser's upload succeeds, record the screenshot in the reading queue. */
export async function confirmScreenshotUploads(input: { date: string; files: { key: string; filename: string; contentType: string }[] }) {
  const user = await actionStudent();
  const date = z.iso.date().parse(input.date);
  const bemba = await courseByCode('bemba');
  const lesson = await getOrCreateLesson(bemba.id, date, user.id);
  let added = 0;
  for (const f of input.files) {
    if (!f.key.startsWith('screenshots/')) continue;
    const head = await storage().head(f.key);
    if (!head) continue;
    if (head.size > MAX_UPLOAD_BYTES.screenshot) {
      await storage().remove(f.key);
      continue;
    }
    await db
      .insert(schema.sourceArtifact)
      .values({ courseId: bemba.id, lessonId: lesson.id, storageKey: f.key, filename: f.filename.slice(0, 200), contentType: f.contentType, size: head.size, uploadedBy: user.id })
      .onConflictDoNothing();
    added++;
  }
  revalidatePath('/', 'layout');
  return { added };
}

export async function deleteScreenshot(id: string) {
  await actionStudent();
  const [a] = await db.select().from(schema.sourceArtifact).where(and(eq(schema.sourceArtifact.id, id), ne(schema.sourceArtifact.status, 'read')));
  if (!a) return;
  await db.delete(schema.sourceArtifact).where(eq(schema.sourceArtifact.id, id));
  await storage().remove(a.storageKey);
  revalidatePath('/', 'layout');
}

export type BatchDownload = {
  batchId: string;
  files: { name: string; url: string }[];
  prompt: string;
  schema: string;
};

/**
 * Builds a reading batch: up to 20 screenshots not yet read, oldest first.
 * The browser downloads them by presigned URL and zips them with PROMPT.md
 * and schema.json (the zip is built in the browser, not on the server).
 */
export async function createReadingBatch(): Promise<BatchDownload | null> {
  const user = await actionStudent();
  const shots = await db
    .select()
    .from(schema.sourceArtifact)
    .where(ne(schema.sourceArtifact.status, 'read'))
    .orderBy(asc(schema.sourceArtifact.createdAt))
    .limit(MAX_BATCH_SIZE);
  if (shots.length === 0) return null;
  const [batch] = await db.insert(schema.readingBatch).values({ formatVersion: BATCH_FORMAT_VERSION, createdBy: user.id }).returning();
  await db
    .update(schema.sourceArtifact)
    .set({ status: 'in_batch', batchId: batch.id })
    .where(inArray(schema.sourceArtifact.id, shots.map((s) => s.id)));
  const files = await Promise.all(
    shots.map(async (s) => ({ name: `${s.id}.${s.storageKey.split('.').pop()}`, url: await storage().presignGet(s.storageKey) })),
  );
  revalidatePath('/', 'layout');
  return {
    batchId: batch.id,
    files,
    prompt: batchPrompt(batch.id, shots.map((s) => s.id)),
    schema: JSON.stringify(batchJsonSchema(), null, 2),
  };
}

export type ImportProblem = { ok: false; error: 'not_json' | 'wrong_format' | 'unknown_version' | 'invalid'; detail?: string; version?: string };
export type ImportOutcome = { ok: true; summary: ImportSummary } | ImportProblem;

function readResult(raw: string) {
  if (raw.length > 5_000_000) return { ok: false as const, error: 'invalid' as const, detail: 'file too large' };
  const parsed = parseBatchResult(raw);
  return parsed.ok ? parsed : { ok: false as const, error: parsed.error, detail: parsed.detail, version: String(parsed.version ?? '') };
}

/** Checks a results file and says what importing it would do. Saves nothing. */
export async function checkReadingResults(raw: string): Promise<{ ok: true; preview: ImportPreview; version: number } | ImportProblem> {
  await actionStudent();
  const parsed = readResult(raw);
  if (!parsed.ok) return parsed;
  return { ok: true, preview: await previewBatchResult(parsed.result), version: BATCH_FORMAT_VERSION };
}

export async function importReadingResults(raw: string): Promise<ImportOutcome> {
  const user = await actionStudent();
  const parsed = readResult(raw);
  if (!parsed.ok) return parsed;
  const summary = await importBatchResult(parsed.result, user.id);
  revalidatePath('/', 'layout');
  return { ok: true, summary };
}

export async function screenshotUrl(id: string) {
  await actionStudent();
  const [a] = await db.select().from(schema.sourceArtifact).where(eq(schema.sourceArtifact.id, id));
  if (!a) return null;
  return storage().presignGet(a.storageKey);
}
