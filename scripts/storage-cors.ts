// Lets the browser upload to and download from the bucket directly (presigned
// URLs). Run once per bucket: npm run storage:cors -- https://bemki.vercel.app
// If Neon's bucket API doesn't support PutBucketCors, set the same rules in the Neon console.
import { GetBucketCorsCommand, PutBucketCorsCommand, S3Client } from '@aws-sdk/client-s3';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });
const origins = process.argv.slice(2);
if (!origins.length) {
  console.error('Usage: npm run storage:cors -- https://bemki.vercel.app http://localhost:3000');
  process.exit(1);
}
const client = new S3Client({
  endpoint: process.env.NEON_STORAGE_ENDPOINT,
  region: process.env.NEON_STORAGE_REGION || 'auto',
  forcePathStyle: true,
  credentials: { accessKeyId: process.env.NEON_STORAGE_ACCESS_KEY_ID!, secretAccessKey: process.env.NEON_STORAGE_SECRET_ACCESS_KEY! },
});
await client.send(
  new PutBucketCorsCommand({
    Bucket: process.env.NEON_STORAGE_BUCKET,
    CORSConfiguration: {
      CORSRules: [{ AllowedOrigins: origins, AllowedMethods: ['GET', 'PUT', 'HEAD'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3600 }],
    },
  }),
);
const now = await client.send(new GetBucketCorsCommand({ Bucket: process.env.NEON_STORAGE_BUCKET }));
console.log('CORS rules set:', JSON.stringify(now.CORSRules, null, 2));
