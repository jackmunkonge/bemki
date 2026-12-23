import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PRESIGN_SECONDS, type Storage } from './types';

/** Neon Object Storage. Its bucket API speaks the S3 protocol, so the AWS SDK is used as a plain S3 client: no AWS account is involved. The bucket stays private. */
export function neonStorage(): Storage {
  const bucket = process.env.NEON_STORAGE_BUCKET!;
  const client = new S3Client({
    endpoint: process.env.NEON_STORAGE_ENDPOINT,
    region: process.env.NEON_STORAGE_REGION || 'auto',
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.NEON_STORAGE_ACCESS_KEY_ID!,
      secretAccessKey: process.env.NEON_STORAGE_SECRET_ACCESS_KEY!,
    },
  });
  return {
    presignPut: (key, contentType) =>
      getSignedUrl(client, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }), {
        expiresIn: PRESIGN_SECONDS,
      }),
    presignGet: (key, opts) =>
      getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
          ResponseContentDisposition: opts?.download
            ? `attachment; filename*=UTF-8''${encodeURIComponent(opts.filename ?? key.split('/').pop()!)}`
            : undefined,
        }),
        { expiresIn: PRESIGN_SECONDS },
      ),
    head: async (key) => {
      try {
        const r = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return { size: r.ContentLength ?? 0 };
      } catch {
        return null;
      }
    },
    remove: async (key) => {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}
