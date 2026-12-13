/**
 * R2 helper for the nightly server backup (/usr/local/sbin/quranstudio-backup on the VPS).
 *
 *   npx tsx infrastructure/cron/r2-backup.ts upload <file> <key>
 *   npx tsx infrastructure/cron/r2-backup.ts prune <prefix> <days>
 *
 * Files are encrypted on the server before upload; this script only moves bytes.
 * Env: R2_* (same as the API).
 */
import { createReadStream, statSync } from 'node:fs';
import { DeleteObjectsCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const { R2_ENDPOINT, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
if (!R2_ENDPOINT || !R2_BUCKET_NAME || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
  console.error('[r2-backup] R2_* variables are not set.');
  process.exit(1);
}
const s3 = new S3Client({
  region: process.env.R2_REGION || 'auto',
  endpoint: R2_ENDPOINT,
  forcePathStyle: true,
  credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
});

async function upload(file: string, key: string) {
  if (!key.startsWith('backups/')) throw new Error('Backup keys must start with backups/');
  const size = statSync(file).size;
  await s3.send(new PutObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key, Body: createReadStream(file), ContentLength: size }));
  console.log(`[r2-backup] uploaded ${key} (${(size / 1024 / 1024).toFixed(1)} MB)`);
}

async function prune(prefix: string, days: number) {
  if (!prefix.startsWith('backups/')) throw new Error('Only backups/ can be pruned');
  const cutoff = Date.now() - days * 86_400_000;
  const old: { Key: string }[] = [];
  let token: string | undefined;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: R2_BUCKET_NAME, Prefix: prefix, ContinuationToken: token }));
    for (const o of page.Contents ?? []) {
      if (o.Key && o.LastModified && o.LastModified.getTime() < cutoff) old.push({ Key: o.Key });
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  for (let i = 0; i < old.length; i += 1000) {
    await s3.send(new DeleteObjectsCommand({ Bucket: R2_BUCKET_NAME, Delete: { Objects: old.slice(i, i + 1000) } }));
  }
  console.log(`[r2-backup] pruned ${old.length} files older than ${days} days`);
}

const [cmd, a, b] = process.argv.slice(2);
const run = cmd === 'upload' ? upload(a, b) : cmd === 'prune' ? prune(a, Number(b)) : Promise.reject(new Error('usage: upload <file> <key> | prune <prefix> <days>'));
run.catch((err) => {
  console.error('[r2-backup] failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
