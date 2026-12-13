/**
 * R2 free-tier guard: totals the bucket's stored bytes by top-level prefix and warns before the
 * Cloudflare R2 free tier (10 GB-month storage) is reached.
 *
 *   npx tsx infrastructure/cron/r2-usage-check.ts
 *
 * Env: R2_* (same as the API), R2_WARN_GB (default 8). Exit code 0 = under the limit,
 * 2 = over R2_WARN_GB (cron/journal shows it), 1 = error. Read-only: never deletes anything.
 */
import { ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';

const GB = 1024 ** 3;

async function main() {
  const { R2_ENDPOINT, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!R2_ENDPOINT || !R2_BUCKET_NAME || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error('R2_* variables are not set.');
  }
  const warnGb = Number(process.env.R2_WARN_GB || 8);
  const s3 = new S3Client({
    region: process.env.R2_REGION || 'auto',
    endpoint: R2_ENDPOINT,
    forcePathStyle: true,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });

  const byPrefix = new Map<string, { count: number; bytes: number }>();
  let total = 0;
  let objects = 0;
  let token: string | undefined;
  do {
    const page = await s3.send(
      new ListObjectsV2Command({ Bucket: R2_BUCKET_NAME, ContinuationToken: token, MaxKeys: 1000 }),
    );
    for (const o of page.Contents ?? []) {
      const prefix = (o.Key ?? '').split('/')[0] || '(root)';
      const entry = byPrefix.get(prefix) ?? { count: 0, bytes: 0 };
      entry.count += 1;
      entry.bytes += o.Size ?? 0;
      byPrefix.set(prefix, entry);
      total += o.Size ?? 0;
      objects += 1;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);

  const parts = [...byPrefix.entries()]
    .sort((a, b) => b[1].bytes - a[1].bytes)
    .map(([p, v]) => `${p}=${(v.bytes / GB).toFixed(2)}GB/${v.count}`);
  const line = `[r2-usage] ${new Date().toISOString()} total=${(total / GB).toFixed(2)}GB objects=${objects} warnAt=${warnGb}GB ${parts.join(' ')}`;

  if (total >= warnGb * GB) {
    console.error(`${line} WARNING: R2 storage is near the 10 GB free tier.`);
    process.exit(2);
  }
  console.log(line);
}

main().catch((err) => {
  console.error('[r2-usage] failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
