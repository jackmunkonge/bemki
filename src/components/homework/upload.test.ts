import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { confirmAttachments, requestAttachmentUpload } from '@/app/actions/homework';
import { MAX_UPLOAD_BYTES } from '@/lib/storage/types';
import { MAX_ATTACHMENT, uploadAttachments } from './upload';

vi.mock('@/app/actions/homework', () => ({
  confirmAttachments: vi.fn(),
  requestAttachmentUpload: vi.fn(async (_id: string, f: { filename: string }) => ({ key: `homework/${f.filename}`, url: `https://storage.example.com/${f.filename}` })),
}));

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(null, { status: url.includes('fail') ? 500 : 200 })));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('uploads straight to storage and records only the files that arrived', async () => {
  const files = [new File(['x'], 'a.pdf', { type: 'application/pdf' }), new File(['x'], 'fail.pdf')];
  expect(await uploadAttachments('hw', files, 'submission', 'sub')).toBe(1);
  expect(requestAttachmentUpload).toHaveBeenCalledTimes(2);
  expect(fetch).toHaveBeenCalledWith('https://storage.example.com/a.pdf', { method: 'PUT', body: files[0], headers: { 'content-type': 'application/pdf' } });
  expect(confirmAttachments).toHaveBeenCalledExactlyOnceWith('hw', 'submission', 'sub', [{ key: 'homework/a.pdf', filename: 'a.pdf', contentType: 'application/pdf' }]);
});

it('records nothing when every upload fails', async () => {
  expect(await uploadAttachments('hw', [new File(['x'], 'fail.pdf')], 'brief')).toBe(0);
  expect(confirmAttachments).not.toHaveBeenCalled();
});

it('has the same size cap as the server', () => {
  expect(MAX_ATTACHMENT).toBe(MAX_UPLOAD_BYTES.attachment);
});
