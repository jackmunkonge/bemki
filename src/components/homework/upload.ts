'use client';
import { confirmAttachments, requestAttachmentUpload } from '@/app/actions/homework';

/** Uploads files straight to storage by presigned URL, then records them on the homework. */
export async function uploadAttachments(homeworkId: string, files: File[], kind: 'brief' | 'submission', submissionId: string | null = null) {
  const done: { key: string; filename: string; contentType: string }[] = [];
  for (const file of files) {
    const { key, url } = await requestAttachmentUpload(homeworkId, { filename: file.name, contentType: file.type, size: file.size });
    const r = await fetch(url, { method: 'PUT', body: file, headers: { 'content-type': file.type || 'application/octet-stream' } });
    if (r.ok) done.push({ key, filename: file.name, contentType: file.type });
  }
  if (done.length) await confirmAttachments(homeworkId, kind, submissionId, done);
  return done.length;
}

export const MAX_ATTACHMENT = 25 * 1024 * 1024;
