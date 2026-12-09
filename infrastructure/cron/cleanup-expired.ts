/**
 * Idempotent Temporary Media & Export Expiry Cleanup Job
 * Designed for cPanel Cron or scheduled worker execution:
 *   npx tsx infrastructure/cron/cleanup-expired.ts
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function runCleanup() {
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'quran_reels',
    charset: 'utf8mb4',
    timezone: 'Z',
  });

  const hasR2 = Boolean(
    process.env.R2_ENDPOINT &&
      process.env.R2_BUCKET_NAME &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY,
  );

  const s3 = hasR2
    ? new S3Client({
        region: process.env.R2_REGION || 'auto',
        endpoint: process.env.R2_ENDPOINT,
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID!,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
        },
      })
    : null;

  try {
    // Never delete media_assets attached to an active rendering project
    const [expiredMedia] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT ma.id, ma.object_key
       FROM media_assets ma
       LEFT JOIN projects p ON p.background_media_id = ma.id AND p.status IN ('rendering', 'aligning')
       WHERE ma.expires_at <= CURRENT_TIMESTAMP(3)
         AND ma.status NOT IN ('deleted', 'expired')
         AND p.id IS NULL
       LIMIT 100`,
    );

    for (const row of expiredMedia) {
      if (process.env.STORAGE_DRIVER === 'local' && process.env.NODE_ENV !== 'production') {
        const p = path.resolve(process.cwd(), 'tmp/local-storage', String(row.object_key));
        await fs.rm(p, { force: true }).catch(() => undefined);
      } else if (s3) {
        await s3
          .send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: String(row.object_key) }))
          .catch(() => undefined);
      }
      await pool.query(`UPDATE media_assets SET status = 'expired' WHERE id = ?`, [row.id]);
    }

    const [expiredExports] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT e.id, e.object_key, e.render_job_id
       FROM exports e
       INNER JOIN render_jobs rj ON rj.id = e.render_job_id
       WHERE e.expires_at <= CURRENT_TIMESTAMP(3)
         AND rj.status != 'expired'
       LIMIT 100`,
    );

    for (const exp of expiredExports) {
      if (process.env.STORAGE_DRIVER === 'local' && process.env.NODE_ENV !== 'production') {
        const p = path.resolve(process.cwd(), 'tmp/local-storage', String(exp.object_key));
        await fs.rm(p, { force: true }).catch(() => undefined);
      } else if (s3) {
        await s3
          .send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: String(exp.object_key) }))
          .catch(() => undefined);
      }
      await pool.query(`UPDATE render_jobs SET status = 'expired' WHERE id = ?`, [exp.render_job_id]);
    }

    // Third-party content cache: keep expired rows 7 days as an outage fallback, then delete.
    let purgedCache = 0;
    try {
      const [res] = await pool.query<mysql.ResultSetHeader>(
        'DELETE FROM content_cache WHERE expires_at < (UTC_TIMESTAMP(3) - INTERVAL 7 DAY)',
      );
      purgedCache = res.affectedRows;
    } catch (err) {
      if ((err as { code?: string }).code !== 'ER_NO_SUCH_TABLE') throw err;
    }

    console.log(
      `Cleanup complete: ${expiredMedia.length} expired media_assets, ${expiredExports.length} expired exports, ${purgedCache} content_cache rows.`,
    );
  } finally {
    await pool.end();
  }
}

runCleanup().catch((err) => {
  console.error('Cleanup failed:', err);
  process.exit(1);
});
