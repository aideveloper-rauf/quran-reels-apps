import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { generateQuranAssScript } from './ass-generator.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const execFileAsync = promisify(execFile);

async function resolveFfmpegBin(): Promise<string | null> {
  const candidates = [
    process.env.FFMPEG_PATH,
    'ffmpeg',
    path.join(
      process.env.LOCALAPPDATA || '',
      'Microsoft',
      'WinGet',
      'Packages',
      'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe',
      'ffmpeg-9.1-full_build',
      'bin',
      'ffmpeg.exe',
    ),
  ].filter((x): x is string => Boolean(x));

  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ['-version']);
      return bin;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

async function processNextRenderJob(pool: mysql.Pool): Promise<boolean> {
  const [jobs] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT rj.id, rj.project_id, p.edition_id, p.template_id, p.target_duration_sec
     FROM render_jobs rj
     INNER JOIN projects p ON p.id = rj.project_id
     WHERE rj.status = 'queued'
     ORDER BY rj.created_at ASC
     LIMIT 1`,
  );

  if (jobs.length === 0) return false;
  const job = jobs[0];
  const jobId = String(job.id);
  const projectId = String(job.project_id);

  await pool.query(
    `UPDATE render_jobs SET status = 'processing', progress_pct = 10, attempts = attempts + 1 WHERE id = ?`,
    [jobId],
  );

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), `quran-reel-${jobId}-`));
  try {
    const ffmpegBin = await resolveFfmpegBin();
    if (!ffmpegBin) {
      throw new Error('FFmpeg binary is not installed or not on PATH on this worker host.');
    }

    // Export Gate re-check: must have passing verification report
    const [verifyRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, passed FROM verification_reports
       WHERE project_id = ? ORDER BY created_at DESC LIMIT 1`,
      [projectId],
    );
    if (verifyRows.length === 0 || !verifyRows[0].passed) {
      throw new Error('Verification gate not passed; render aborted.');
    }
    const verificationReportId = String(verifyRows[0].id);

    // Load canonical words + approved timings
    const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT qa.ayah_number, qw.word_position, qw.token_canonical, wt.start_ms, wt.end_ms
       FROM alignment_jobs aj
       INNER JOIN word_timings wt ON wt.alignment_job_id = aj.id
       INNER JOIN quran_words qw ON qw.id = wt.word_id
       INNER JOIN quran_ayahs qa ON qa.id = qw.ayah_id
       WHERE aj.project_id = ? AND aj.status = 'approved'
       ORDER BY aj.created_at DESC, wt.id ASC`,
      [projectId],
    );
    if (wordRows.length === 0) {
      throw new Error('No approved word timings found for project.');
    }

    const assContent = generateQuranAssScript(
      wordRows.map((w) => ({
        ayahNumber: Number(w.ayah_number),
        wordPosition: Number(w.word_position),
        tokenCanonical: String(w.token_canonical),
        startMs: Number(w.start_ms),
        endMs: Number(w.end_ms),
      })),
      {
        arabicFont: 'Amiri',
        arabicFontSize: 68,
        arabicColorAss: '&H00FCFAF8',
        highlightColorAss: '&H0024BFFB',
        safeMarginPx: 96,
      },
    );

    const assPath = path.join(workDir, 'subtitles.ass');
    const outputPath = path.join(workDir, 'output.mp4');
    await fs.writeFile(assPath, assContent, 'utf8');

    const durationSec = Math.min(180, Math.max(30, Number(job.target_duration_sec) || 30));
    const fontsDir = path.resolve(process.cwd(), 'workers/render-worker/fonts');
    const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:');
    const escapedFontsDir = fontsDir.replace(/\\/g, '/').replace(/:/g, '\\:');

    // Deterministic 1080x1920 9:16 H.264/AAC composition
    await execFileAsync(ffmpegBin, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `color=c=0x090D16:s=1080x1920:r=30:d=${durationSec}`,
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=44100:cl=stereo:d=${durationSec}`,
      '-vf',
      `ass='${escapedAss}':fontsdir='${escapedFontsDir}'`,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-shortest',
      outputPath,
    ]);

    const stat = await fs.stat(outputPath);
    const objectKey = `renders/${crypto.randomUUID()}.mp4`;
    const storageDriver = process.env.STORAGE_DRIVER || 'r2';

    if (storageDriver === 'local' && process.env.NODE_ENV !== 'production') {
      const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
      const localDest = path.resolve(repoRoot, 'tmp/local-storage', objectKey);
      await fs.mkdir(path.dirname(localDest), { recursive: true });
      await fs.copyFile(outputPath, localDest);
    } else {
      const r2Endpoint = process.env.R2_ENDPOINT;
      const r2Bucket = process.env.R2_BUCKET_NAME;
      const r2KeyId = process.env.R2_ACCESS_KEY_ID;
      const r2Secret = process.env.R2_SECRET_ACCESS_KEY;

      if (!r2Endpoint || !r2Bucket || !r2KeyId || !r2Secret) {
        throw new Error('R2 object storage credentials are required to store rendered output.');
      }

      const s3 = new S3Client({
        region: process.env.R2_REGION || 'auto',
        endpoint: r2Endpoint,
        forcePathStyle: true,
        credentials: { accessKeyId: r2KeyId, secretAccessKey: r2Secret },
      });

      const fileBuffer = await fs.readFile(outputPath);
      await s3.send(
        new PutObjectCommand({
          Bucket: r2Bucket,
          Key: objectKey,
          Body: fileBuffer,
          ContentType: 'video/mp4',
        }),
      );
    }

    const exportId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO exports (id, project_id, render_job_id, verification_report_id, object_key, size_bytes, duration_ms, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [exportId, projectId, jobId, verificationReportId, objectKey, stat.size, durationSec * 1000, expiresAt],
    );

    await pool.query(
      `UPDATE render_jobs SET status = 'completed', progress_pct = 100 WHERE id = ?`,
      [jobId],
    );
    await pool.query(`UPDATE projects SET status = 'completed' WHERE id = ?`, [projectId]);
    console.log(`Render job ${jobId} completed -> ${objectKey}`);
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown render error';
    await pool.query(
      `UPDATE render_jobs SET status = 'failed', error_message = ? WHERE id = ?`,
      [message, jobId],
    );
    await pool.query(`UPDATE projects SET status = 'failed' WHERE id = ?`, [projectId]);
    console.error(`Render job ${jobId} failed:`, message);
    return true;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function main() {
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'quran_reels',
    charset: 'utf8mb4',
    timezone: 'Z',
  });

  console.log('Render worker polling for queued jobs...');
  // Run single pass if --once is passed, otherwise poll every 5s
  const runOnce = process.argv.includes('--once');
  do {
    await processNextRenderJob(pool);
    if (!runOnce) {
      await new Promise((r) => setTimeout(r, 5000));
    }
  } while (!runOnce);

  await pool.end();
}

if (process.argv[1]?.endsWith('worker.ts')) {
  main().catch((err) => {
    console.error('Render worker crashed:', err);
    process.exit(1);
  });
}
