/**
 * File storage behind a small interface, because Neon's bucket API is in beta
 * and may need replacing. Files never pass through the server: the browser
 * uploads and downloads with short-lived presigned URLs.
 */
export interface Storage {
  presignPut(key: string, contentType: string): Promise<string>;
  presignGet(key: string, opts?: { filename?: string; download?: boolean }): Promise<string>;
  head(key: string): Promise<{ size: number } | null>;
  remove(key: string): Promise<void>;
}

export const PRESIGN_SECONDS = 10 * 60;

/** Upload caps keep Neon's free transfer allowance safe. */
export const MAX_UPLOAD_BYTES = {
  screenshot: 15 * 1024 * 1024,
  attachment: 25 * 1024 * 1024,
  /** Feedback files, screenshots and screen recordings. Recordings are the likeliest to be big. */
  feedback: 50 * 1024 * 1024,
} as const;
export type UploadKind = keyof typeof MAX_UPLOAD_BYTES;
