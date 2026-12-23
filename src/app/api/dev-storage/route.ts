import { createReadStream } from 'node:fs';
import { stat, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { ensureDir, localPath, verifyLocalSignature } from '@/lib/storage/local';
import { usingLocalStorage } from '@/lib/storage';

// Dev-only file server for the local storage stand-in. Disabled in production.
function check(req: Request, op: string) {
  if (process.env.NODE_ENV === 'production' || !usingLocalStorage) return null;
  const u = new URL(req.url);
  const key = u.searchParams.get('key') ?? '';
  const ok = verifyLocalSignature(op, key, Number(u.searchParams.get('exp')), u.searchParams.get('sig') ?? '');
  return ok ? { key, download: u.searchParams.get('download') } : null;
}

export async function PUT(req: Request) {
  const c = check(req, 'put');
  if (!c) return new Response('Forbidden', { status: 403 });
  const file = localPath(c.key);
  await ensureDir(file);
  await writeFile(file, Buffer.from(await req.arrayBuffer()));
  return new Response(null, { status: 200 });
}

export async function GET(req: Request) {
  const c = check(req, 'get');
  if (!c) return new Response('Forbidden', { status: 403 });
  const file = localPath(c.key);
  try {
    await stat(file);
  } catch {
    return new Response('Not found', { status: 404 });
  }
  const ext = c.key.split('.').pop() ?? '';
  const types: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', gif: 'image/gif', heic: 'image/heic' };
  const headers: Record<string, string> = { 'content-type': types[ext] ?? 'application/octet-stream' };
  if (c.download !== null) headers['content-disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(c.download || c.key.split('/').pop()!)}`;
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers });
}
