import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { PRESIGN_SECONDS, type Storage } from './types';

/**
 * Dev-only stand-in for the bucket, used when NEON_STORAGE_* variables are empty.
 * Files live in .data/storage and are served by /api/dev-storage with
 * HMAC-signed, expiring URLs, so the browser code path matches production.
 */
export const LOCAL_ROOT = path.join(process.cwd(), '.data', 'storage');

function sign(op: string, key: string, exp: number) {
  return createHmac('sha256', process.env.BETTER_AUTH_SECRET || 'dev')
    .update(`${op}:${key}:${exp}`)
    .digest('hex');
}

export function verifyLocalSignature(op: string, key: string, exp: number, sig: string) {
  if (!Number.isFinite(exp) || Date.now() / 1000 > exp) return false;
  const expected = Buffer.from(sign(op, key, exp));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function localPath(key: string) {
  const p = path.join(LOCAL_ROOT, key);
  if (!p.startsWith(LOCAL_ROOT + path.sep)) throw new Error('Bad key');
  return p;
}

function url(op: string, key: string, extra = '') {
  const exp = Math.floor(Date.now() / 1000) + PRESIGN_SECONDS;
  const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
  return `${base}/api/dev-storage?op=${op}&key=${encodeURIComponent(key)}&exp=${exp}&sig=${sign(op, key, exp)}${extra}`;
}

export function localStorage(): Storage {
  return {
    presignPut: async (key) => url('put', key),
    presignGet: async (key, opts) =>
      url('get', key, opts?.download ? `&download=${encodeURIComponent(opts.filename ?? '')}` : ''),
    head: async (key) => {
      try {
        const s = await stat(localPath(key));
        return { size: s.size };
      } catch {
        return null;
      }
    },
    remove: async (key) => {
      await rm(localPath(key), { force: true });
    },
  };
}

export async function ensureDir(file: string) {
  await mkdir(path.dirname(file), { recursive: true });
}
