import 'server-only';
import { localStorage } from './local';
import { neonStorage } from './neon';
import type { Storage } from './types';

export * from './types';

export const usingLocalStorage = !process.env.NEON_STORAGE_BUCKET;

let instance: Storage | undefined;
export function storage(): Storage {
  if (instance) return instance;
  if (usingLocalStorage) {
    if (process.env.NODE_ENV === 'production') throw new Error('NEON_STORAGE_BUCKET is not set');
    instance = localStorage();
  } else instance = neonStorage();
  return instance;
}

export function storageKey(prefix: 'screenshots' | 'homework' | 'feedback', filename: string) {
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin';
  return `${prefix}/${crypto.randomUUID()}.${ext || 'bin'}`;
}
