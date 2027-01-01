import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { generateQuranAssScript, type AssOverlayItem } from './ass-generator.js';
import { buildScene, gradeCube, isPlain, ISTIADHA_TEXT, outputSize, unitPx, type Scene } from '@quran-reels/scene';
import { fileMs, filterPath, FOR_READING, Graph, layOver, mixAudio, renderPanes, type SoundTrack, type SourceFile } from './background.js';
import { renderSceneOverlayWithBrowser } from './overlay-renderer.js';

/** alignment_jobs.repeats_json: [[wordId, startMs, endMs], ...], phrases the reciter says again. */
function parseRepeats(value: unknown): Array<{ wordId: number; startMs: number; endMs: number }> {
  let v = value;
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  return v.filter((r) => Array.isArray(r) && r.length === 3).map((r) => ({ wordId: Number(r[0]), startMs: Number(r[1]), endMs: Number(r[2]) }));
}

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  dark_luxury: '/images/tpl-night-moon.jpg',
  classic: '/images/hero-arch-mosque.jpg',
  modern: '/images/phone-sunrise.jpg',
  cinematic_nature: '/images/tpl-waterfall.jpg',
  nature: '/images/tpl-waterfall.jpg',
  mosque_architecture: '/images/hero-mosque.jpg',
  masjid: '/images/tpl-kaaba.jpg',
  minimal_arabic: '/images/tpl-desert.jpg',
  minimal: '/images/tpl-desert.jpg',
  reflection_inspiration: '/images/tpl-blossom.jpg',
};

const FALLBACK_TEMPLATE_IMAGES = [
  '/images/tpl-night-moon.jpg',
  '/images/hero-arch-mosque.jpg',
  '/images/tpl-desert.jpg',
  '/images/tpl-waterfall.jpg',
  '/images/tpl-kaaba.jpg',
  '/images/tpl-blossom.jpg',
  '/images/phone-sunrise.jpg',
  '/images/hero-mosque.jpg',
];

function getTemplatePreviewImage(templateId: string | null | undefined, category?: string | null): string {
  if (category) {
    const key = category.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (CATEGORY_IMAGE_MAP[key]) return CATEGORY_IMAGE_MAP[key];
  }
  if (!templateId) return '/images/tpl-night-moon.jpg';
  let hash = 0;
  for (let i = 0; i < templateId.length; i++) {
    hash = (hash * 31 + templateId.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_TEMPLATE_IMAGES[hash % FALLBACK_TEMPLATE_IMAGES.length];
}

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

function hexToAssColor(hex: string | undefined, fallbackAss: string): string {
  if (!hex) return fallbackAss;
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallbackAss;
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H00${b}${g}${r}`.toUpperCase();
}

function createR2Client(): S3Client | null {
  const r2Endpoint = process.env.R2_ENDPOINT;
  const r2KeyId = process.env.R2_ACCESS_KEY_ID;
  const r2Secret = process.env.R2_SECRET_ACCESS_KEY;
  if (!r2Endpoint || !r2KeyId || !r2Secret) return null;
  return new S3Client({
    region: process.env.R2_REGION || 'auto',
    endpoint: r2Endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId: r2KeyId, secretAccessKey: r2Secret },
  });
}

async function resolveAssetToLocalFile(
  objectKey: string | null,
  externalUrl: string | null,
  destPath: string,
): Promise<boolean> {
  const storageDriver = process.env.STORAGE_DRIVER || 'r2';
  if (objectKey) {
    if (storageDriver === 'local' && process.env.NODE_ENV !== 'production') {
      const localSrc = path.resolve(REPO_ROOT, 'tmp/local-storage', objectKey);
      try {
        await fs.copyFile(localSrc, destPath);
        return true;
      } catch {
        // fallback below
      }
    }
    const s3 = createR2Client();
    const r2Bucket = process.env.R2_BUCKET_NAME;
    if (s3 && r2Bucket) {
      try {
        const resp = await s3.send(new GetObjectCommand({ Bucket: r2Bucket, Key: objectKey }));
        if (resp.Body) {
          const bytes = await resp.Body.transformToByteArray();
          await fs.writeFile(destPath, bytes);
          return true;
        }
      } catch {
        // fallback below
      }
    }
  }
  if (externalUrl) {
    // Our background videos live on this server: copy the file instead of downloading it.
    if (isOwnBackgroundVideo(externalUrl)) {
      const local = path.join(BG_LOCAL_DIR, path.basename(new URL(externalUrl).pathname));
      try {
        await fs.copyFile(local, destPath);
        return true;
      } catch {
        // not on this machine: download it below
      }
    }
    if (externalUrl.startsWith('http://') || externalUrl.startsWith('https://')) {
      try {
        const res = await fetch(externalUrl);
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          await fs.writeFile(destPath, buf);
          return true;
        }
      } catch {
        // ignore
      }
    } else if (externalUrl.startsWith('/')) {
      const publicPath = publicFile(externalUrl);
      try {
        if (!publicPath) return false;
        await fs.copyFile(publicPath, destPath);
        return true;
      } catch {
        // ignore
      }
    }
  }
  return false;
}

const PUBLIC_DIR = path.resolve(REPO_ROOT, 'apps/web/public');
/** A file of our own site, by its address ("/studio/…"); never anything outside the site's folder. */
function publicFile(url: string): string | null {
  const file = path.resolve(PUBLIC_DIR, url.replace(/^\/+/, ''));
  return url.startsWith('/') && file.startsWith(PUBLIC_DIR + path.sep) ? file : null;
}

/** The colour table of a look, kept by its content (the same look is used again and again). */
async function cubeFile(scene: Scene): Promise<string | null> {
  if (isPlain(scene.filter)) return null;
  const text = gradeCube(scene.filter);
  const file = path.join(BG_CACHE_DIR, `grade-${crypto.createHash('sha1').update(text).digest('hex').slice(0, 16)}.cube`);
  await fs.mkdir(BG_CACHE_DIR, { recursive: true });
  await fs.access(file).catch(async () => {
    const part = `${file}.${process.pid}.${crypto.randomUUID()}`;
    await fs.writeFile(part, text);
    await fs.rename(part, file);
  });
  return file;
}

type MediaRow = { objectKey: string; type: string; mime: string };
/** The uploaded files a video uses. Only files of the video's owner are ever read. */
async function ownMedia(pool: mysql.Pool, userId: string, ids: string[]): Promise<Map<string, MediaRow>> {
  if (!ids.length) return new Map();
  const [rows] = await pool.query<mysql.RowDataPacket[]>(`SELECT id, object_key, asset_type, mime_type FROM media_assets WHERE user_id = ? AND status = 'ready' AND id IN (?)`, [userId, [...new Set(ids)]]);
  return new Map(rows.map((r) => [String(r.id), { objectKey: String(r.object_key), type: String(r.asset_type), mime: String(r.mime_type) }]));
}

const BG_LOCAL_DIR = process.env.RENDER_BG_LOCAL_DIR || '/srv/recitations/backgrounds';
const BG_CACHE_DIR = process.env.RENDER_BG_CACHE_DIR || path.join(os.tmpdir(), 'qs-bg-cache');
const BG_CACHE_MB = Number(process.env.RENDER_BG_CACHE_MB) || 3000;

/**
 * One of our background videos, cropped, coloured, scaled (and blurred) for this video's shape and
 * look, ONCE per loop (at most 15 s) and kept in a cache. Grading every frame of the whole video
 * instead was the slowest part of a moving-background render. Returns null to grade per frame.
 */
async function prepareOwnVideoBackground(ffmpegBin: string, url: string, srcPath: string, vf: string[], fps: number, shade: string | null): Promise<string | null> {
  try {
    const st = await fs.stat(srcPath);
    const dark = shade ? crypto.createHash('sha1').update(await fs.readFile(shade)).digest('hex') : '';
    const key = crypto.createHash('sha1').update(`2|${url}|${st.size}|${vf.join(',')}|${fps}|${dark}`).digest('hex').slice(0, 24);
    await fs.mkdir(BG_CACHE_DIR, { recursive: true });
    const out = path.join(BG_CACHE_DIR, `${key}.mp4`);
    try {
      await fs.access(out);
      const now = new Date();
      await fs.utimes(out, now, now).catch(() => undefined);
      return out;
    } catch {
      // not prepared yet
    }
    const tmp = `${out}.${process.pid}.${Date.now()}.part.mp4`;
    await execFileAsync(ffmpegBin, ['-y', '-i', srcPath, ...(shade ? ['-i', shade, '-filter_complex', `[0:v]${[...vf, `fps=${fps}`, 'format=yuv420p'].join(',')}[a];[1:v]format=yuva420p[b];[a][b]overlay=0:0:format=yuv420:eof_action=repeat`] : ['-vf', [...vf, `fps=${fps}`].join(',')]), '-an', '-c:v', 'libx264', ...FOR_READING, '-pix_fmt', 'yuv420p', '-g', String(fps), tmp]);
    await fs.rename(tmp, out);
    void pruneBgCache();
    return out;
  } catch (err) {
    console.warn('[render] Background video preparation failed; grading every frame instead:', err);
    return null;
  }
}

/** Keeps the prepared-background cache under RENDER_BG_CACHE_MB (least recently used go first). */
async function pruneBgCache(): Promise<void> {
  try {
    const names = (await fs.readdir(BG_CACHE_DIR)).filter((n) => n.endsWith('.mp4') && !n.includes('.part.'));
    const files = await Promise.all(names.map(async (n) => ({ p: path.join(BG_CACHE_DIR, n), st: await fs.stat(path.join(BG_CACHE_DIR, n)) })));
    files.sort((a, b) => b.st.mtimeMs - a.st.mtimeMs);
    let total = 0;
    for (const f of files) {
      total += f.st.size;
      if (total > BG_CACHE_MB * 1024 * 1024) await fs.rm(f.p, { force: true });
    }
  } catch {
    // best effort
  }
}

/** Background videos come only from our own server (template and stock backgrounds). */
function isOwnBackgroundVideo(url: string): boolean {
  return /^https:\/\/audio\.quranstudio\.org\/backgrounds\/[a-z0-9-]+\.mp4$/.test(url);
}

function getDimensions(
  aspectRatio: string | undefined,
  resolution: string | undefined,
): { width: number; height: number } {
  return outputSize(aspectRatio ?? '9:16', resolution ?? '1080p');
}

/** Found once; asking again for every video can fail on a busy machine. */
let knownFfmpeg: string | null = null;
async function resolveFfmpegBin(): Promise<string | null> {
  if (knownFfmpeg) return knownFfmpeg;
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
      knownFfmpeg = bin;
      return bin;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

async function processNextRenderJob(pool: mysql.Pool): Promise<boolean> {
  const [jobs] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT rj.id, rj.project_id, p.edition_id, p.template_id, p.translation_id, p.target_duration_sec,
            p.user_id, p.background_media_id, p.recitation_id, p.settings_json,
            tpl.category AS template_category, tpl.spec_json AS template_spec,
            r.object_key AS recitation_object_key, r.external_stream_url AS recitation_external_url,
            r.duration_ms AS recitation_duration_ms,
            ma.object_key AS bg_object_key, ma.asset_type AS bg_asset_type, ma.mime_type AS bg_mime_type
     FROM render_jobs rj
     INNER JOIN projects p ON p.id = rj.project_id
     LEFT JOIN templates tpl ON tpl.id = p.template_id
     LEFT JOIN recitations r ON r.id = p.recitation_id
       AND (r.uploaded_by_user_id IS NULL OR r.uploaded_by_user_id = p.user_id)
     LEFT JOIN media_assets ma ON ma.id = p.background_media_id AND ma.user_id = p.user_id
     WHERE rj.status = 'queued'
     ORDER BY rj.created_at ASC
     LIMIT 1`,
  );

  if (jobs.length === 0) return false;
  const job = jobs[0];
  const jobId = String(job.id);
  const projectId = String(job.project_id);

  const [claim] = await pool.query<mysql.ResultSetHeader>(
    `UPDATE render_jobs SET status = 'processing', progress_pct = 10, attempts = attempts + 1 WHERE id = ? AND status = 'queued'`,
    [jobId],
  );
  // Atomic claim: another worker instance may have picked the same job first.
  if (claim.affectedRows === 0) return true;

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), `quran-reel-${jobId}-`));
  // Stage timings (logged when the job finishes) to keep an eye on render speed.
  const tJob = Date.now();
  let tMark = tJob;
  const stages: string[] = [];
  const mark = (label: string) => {
    const now = Date.now();
    stages.push(`${label} ${((now - tMark) / 1000).toFixed(1)}s`);
    tMark = now;
  };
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

    // Load latest approved alignment job only (prevent duplicate/repeating Ayahs)
    const [latestAjRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, repeats_json FROM alignment_jobs
       WHERE project_id = ? AND status = 'approved'
       ORDER BY created_at DESC LIMIT 1`,
      [projectId],
    );
    if (latestAjRows.length === 0) {
      throw new Error('No approved alignment job found for project.');
    }
    const latestAlignmentJobId = String(latestAjRows[0].id);

    // Load canonical words + approved timings + translations for that single job
    const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT qw.id AS word_id, qa.surah_number, qa.ayah_number, qw.word_position, qw.token_canonical,
              wt.start_ms, wt.end_ms, ta.text_translated AS translated_text
       FROM word_timings wt
       INNER JOIN quran_words qw ON qw.id = wt.word_id
       INNER JOIN quran_ayahs qa ON qa.id = qw.ayah_id
       LEFT JOIN ayah_translations ta
         ON ta.translation_id = ? AND ta.surah_number = qa.surah_number AND ta.ayah_number = qa.ayah_number
       WHERE wt.alignment_job_id = ?
       ORDER BY wt.id ASC`,
      [job.translation_id || 'en-sahih', latestAlignmentJobId],
    );
    if (wordRows.length === 0) {
      throw new Error('No approved word timings found for project.');
    }

    // Load custom text/element clips from timeline
    const [clipRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT c.id, c.label, c.start_ms, c.end_ms, c.properties_json, t.track_type, t.is_visible
       FROM video_timeline_clips c
       INNER JOIN video_timeline_tracks t ON t.id = c.track_id
       WHERE c.project_id = ?`,
      [projectId],
    );

    // Load track states (visibility / mute)
    const [trackRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT track_type, is_visible, is_muted FROM video_timeline_tracks WHERE project_id = ?`,
      [projectId],
    );
    const trackMap = new Map<string, { visible: boolean; muted: boolean }>();
    for (const tr of trackRows) {
      trackMap.set(String(tr.track_type), {
        visible: Boolean(tr.is_visible),
        muted: Boolean(tr.is_muted),
      });
    }

    // Parse project settings & design
    let settings: Record<string, unknown> = {};
    if (typeof job.settings_json === 'string') {
      try {
        settings = JSON.parse(job.settings_json) as Record<string, unknown>;
      } catch {
        settings = {};
      }
    } else if (job.settings_json && typeof job.settings_json === 'object') {
      settings = job.settings_json as Record<string, unknown>;
    }

    const design = (settings.design ?? {}) as {
      themeColor?: string;
      quranTextStyle?: string;
      showAyahNumber?: boolean;
      typography?: {
        arabicFontFamily?: string;
        arabicFontSize?: number;
        arabicColor?: string;
        highlightColor?: string;
        translationFontSize?: number;
        translationColor?: string;
      };
      layout?: {
        arabicX?: number;
        arabicY?: number;
        translationX?: number;
        translationY?: number;
        ayahBadgeX?: number;
        ayahBadgeY?: number;
        backgroundBlur?: number;
        vignetteIntensity?: number;
        frameBorder?: string;
      };
      elements?: Array<{
        type: string;
        label: string;
        enabled: boolean;
        xPct: number;
        yPct: number;
        color?: string;
      }>;
      presetBackgroundUrl?: string;
    };

    const { width, height } = getDimensions(
      typeof settings.aspectRatio === 'string' ? settings.aspectRatio : '9:16',
      typeof settings.resolution === 'string' ? settings.resolution : '1080p',
    );
    const fps =
      settings.fps === 24 || settings.fps === 30 || settings.fps === 60 ? settings.fps : 30;

    const typo = design.typography ?? {};
    const layoutCfg = design.layout ?? {};
    const scaleFactor = height / 1920;
    const widthScale = width / 1080;
    const rawFontSize = typeof typo.arabicFontSize === 'number' ? typo.arabicFontSize : 28;
    const assFontSize = Math.max(64, Math.round(rawFontSize * 5.2 * widthScale));

    const lastWordEndMs = wordRows.reduce((max, w) => Math.max(max, Number(w.end_ms) || 0), 0);
    const recDurationMs = Number(job.recitation_duration_ms ?? 0);
    const durationMs =
      recDurationMs > 0
        ? recDurationMs
        : lastWordEndMs > 0
          ? lastWordEndMs
          : (Number(job.target_duration_sec) || 30) * 1000;
    const durationSec = Math.max(1, Math.min(300, Math.round((durationMs / 1000) * 100) / 100));

    // Build overlays: Translation, Ayah Number Badge, Enabled Elements, and Custom Text Clips
    const overlays: AssOverlayItem[] = [];
    const transVisible =
      (trackMap.get('translation_text')?.visible ?? true) && settings.showTranslation !== false;
    const ayahBadgeVisible =
      (trackMap.get('ayah_numbers')?.visible ?? true) && design.showAyahNumber !== false;
    const elementsVisible = trackMap.get('decorative_elements')?.visible ?? true;

    const ayahBounds = new Map<number, { startMs: number; endMs: number; trans: string | null }>();
    for (const w of wordRows) {
      const aNum = Number(w.ayah_number);
      const s = Number(w.start_ms);
      const e = Number(w.end_ms);
      const cur = ayahBounds.get(aNum);
      if (!cur) {
        ayahBounds.set(aNum, {
          startMs: s,
          endMs: e,
          trans: w.translated_text ? String(w.translated_text) : null,
        });
      } else {
        cur.startMs = Math.min(cur.startMs, s);
        cur.endMs = Math.max(cur.endMs, e);
      }
    }

    for (const [, info] of ayahBounds) {
      if (transVisible && info.trans) {
        overlays.push({
          startMs: info.startMs,
          endMs: info.endMs,
          text: info.trans,
          xPct: layoutCfg.translationX ?? 50,
          yPct: layoutCfg.translationY ?? 70,
          fontSizePx: Math.max(30, Math.round((typo.translationFontSize ?? 13) * 3.6 * widthScale)),
          colorAss: hexToAssColor(typo.translationColor, '&H00E6DCD5'),
        });
      }
    }

    if (elementsVisible) {
      for (const el of design.elements ?? []) {
        if (!el.enabled) continue;
        if (el.type === 'bismillah_banner') {
          overlays.push({
            startMs: 0,
            endMs: durationMs,
            text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
            xPct: el.xPct,
            yPct: el.yPct,
            fontSizePx: Math.max(28, Math.round(40 * scaleFactor)),
            colorAss: hexToAssColor(el.color, '&H006AAFD4'),
            isArabic: true,
          });
        } else if (el.type === 'reciter_badge') {
          overlays.push({
            startMs: 0,
            endMs: durationMs,
            text: 'Verified Quran Recitation',
            xPct: el.xPct,
            yPct: el.yPct,
            fontSizePx: Math.max(20, Math.round(28 * scaleFactor)),
            colorAss: hexToAssColor(el.color, '&H006AAFD4'),
          });
        }
      }
    }

    for (const c of clipRows) {
      if (!c.is_visible) continue;
      let props: Record<string, unknown> = {};
      if (typeof c.properties_json === 'string') {
        try {
          props = JSON.parse(c.properties_json) as Record<string, unknown>;
        } catch {
          props = {};
        }
      } else if (c.properties_json && typeof c.properties_json === 'object') {
        props = c.properties_json as Record<string, unknown>;
      }
      if (typeof props.customText === 'string' && props.customText.trim()) {
        overlays.push({
          startMs: Number(c.start_ms) || 0,
          endMs: Number(c.end_ms) || durationMs,
          text: props.customText.trim(),
          xPct: typeof props.xPct === 'number' ? props.xPct : 50,
          yPct: typeof props.yPct === 'number' ? props.yPct : 82,
          fontSizePx: Math.max(24, Math.round((typeof props.fontSize === 'number' ? props.fontSize : 16) * 2.2 * scaleFactor)),
          colorAss: hexToAssColor(typeof props.color === 'string' ? props.color : undefined, '&H00F8F1F5'),
        });
      }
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
        arabicFont: typo.arabicFontFamily || 'Amiri',
        arabicFontSize: assFontSize,
        arabicColorAss: hexToAssColor(typo.arabicColor, '&H00FCFAF8'),
        highlightColorAss: hexToAssColor(typo.highlightColor, '&H006AAFD4'),
        safeMarginPx: Math.round(80 * (width / 1080)),
        playResX: width,
        playResY: height,
        marginV: Math.round(140 * scaleFactor),
        arabicXPct: layoutCfg.arabicX ?? 50,
        arabicYPct: layoutCfg.arabicY ?? 46,
        arabicBold: design.quranTextStyle === 'uthmani-bold',
        karaokeMode: 'word-by-word',
        frameBorder: layoutCfg.frameBorder ?? 'none',
        frameColorAss: hexToAssColor(typo.highlightColor, '&H006AAFD4'),
        ayahBadge: ayahBadgeVisible
          ? {
              xPct: layoutCfg.ayahBadgeX ?? 50,
              yPct: layoutCfg.ayahBadgeY ?? 20,
              colorAss: hexToAssColor(typo.highlightColor, '&H006AAFD4'),
              ayahNumber: Number(wordRows[0]?.ayah_number ?? 1),
            }
          : undefined,
        overlays,
      },
    );

    const assPath = path.join(workDir, 'subtitles.ass');
    const outputPath = path.join(workDir, 'output.mp4');
    await fs.writeFile(assPath, assContent, 'utf8');

    // Resolve background media (uploaded video/image or preset/template image)
    const bgVisible =
      (trackMap.get('background_video')?.visible ?? true) &&
      (trackMap.get('background_image')?.visible ?? true);
    const bgAssetType = job.bg_asset_type ? String(job.bg_asset_type) : null;
    const isVisualBgAsset = bgAssetType === 'video' || bgAssetType === 'image';
    // The template's own picture (spec.thumbnailUrl) and, for a video template, its video (spec.videoUrl).
    let templateThumb: string | null = null;
    let templateVideo: string | null = null;
    try {
      const spec = typeof job.template_spec === 'string' ? JSON.parse(job.template_spec) : job.template_spec;
      if (spec && typeof spec.thumbnailUrl === 'string' && spec.thumbnailUrl.startsWith('/')) {
        templateThumb = spec.thumbnailUrl;
      }
      if (spec && typeof spec.videoUrl === 'string' && isOwnBackgroundVideo(spec.videoUrl)) {
        templateVideo = spec.videoUrl;
      }
    } catch {
      // malformed spec: use the category image
    }
    const fallbackTemplateImg =
      templateThumb ??
      getTemplatePreviewImage(
        job.template_id ? String(job.template_id) : null,
        job.template_category ? String(job.template_category) : null,
      );
    // A chosen background (picture or one of our videos) wins; else the template's video, else its picture.
    const chosen = design.presetBackgroundUrl && !design.presetBackgroundUrl.includes('gradient(') ? design.presetBackgroundUrl : null;
    const chosenIsVideo = Boolean(chosen && /\.mp4(\?|$)/i.test(chosen));
    const presetOrTemplateImg = chosen && (!chosenIsVideo || isOwnBackgroundVideo(chosen)) ? chosen : (templateVideo ?? fallbackTemplateImg);
    const usesAsset = isVisualBgAsset && Boolean(job.bg_object_key);
    const bgIsVideo = usesAsset ? bgAssetType === 'video' : /\.mp4(\?|$)/i.test(presetOrTemplateImg);
    const bgLocalPath = path.join(workDir, `bg${bgIsVideo ? '.mp4' : '.jpg'}`);

    let hasBgFile = false;
    // With clips of its own the video needs no other background.
    const hasClips = Boolean((design as { clips?: { items?: unknown[] } | null }).clips?.items?.length);
    if (bgVisible && !hasClips) {
      hasBgFile = await resolveAssetToLocalFile(
        isVisualBgAsset && job.bg_object_key ? String(job.bg_object_key) : null,
        presetOrTemplateImg,
        bgLocalPath,
      );
    }

    // Resolve recitation audio
    const audioMuted = trackMap.get('recitation_audio')?.muted ?? false;
    const audioLocalPath = path.join(workDir, 'recitation.mp3');
    const hasAudioFile =
      !audioMuted &&
      (await resolveAssetToLocalFile(
        job.recitation_object_key ? String(job.recitation_object_key) : null,
        job.recitation_external_url ? String(job.recitation_external_url) : null,
        audioLocalPath,
      ));

    const fontsDir = path.resolve(REPO_ROOT, 'workers/render-worker/fonts');
    const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:');
    const escapedFontsDir = fontsDir.replace(/\\/g, '/').replace(/:/g, '\\:');

    const blurPx = Math.max(0, Math.min(16, Number(design.layout?.backgroundBlur ?? 0)));
    const arabicVisible = trackMap.get('arabic_text')?.visible ?? true;

    // Background: cover-crop, then the same blur and colour grade the editor previews with CSS.
    // (Vignette, frame, text and elements are drawn by the scene overlay, identical to the editor.)
    const sceneUnit = unitPx(width, height);
    const baseVfParts: string[] = [
      `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos`,
      `crop=${width}:${height}`,
      'setsar=1',
    ];
    if (blurPx > 0) {
      baseVfParts.push(`gblur=sigma=${(blurPx * sceneUnit).toFixed(2)}`);
    }

    // Try pixel-perfect Chromium/Edge HTML+CSS overlay rendering first
    const translationsByAyah = new Map<number, string>();
    for (const [aNum, info] of ayahBounds) {
      if (info.trans) translationsByAyah.set(aNum, info.trans);
    }
    const customTextClips: Array<{
      startMs: number;
      endMs: number;
      text: string;
      xPct: number;
      yPct: number;
      fontSize: number;
      color: string;
    }> = [];
    for (const c of clipRows) {
      if (!c.is_visible) continue;
      let props: Record<string, unknown> = {};
      if (typeof c.properties_json === 'string') {
        try {
          props = JSON.parse(c.properties_json) as Record<string, unknown>;
        } catch {
          props = {};
        }
      } else if (c.properties_json && typeof c.properties_json === 'object') {
        props = c.properties_json as Record<string, unknown>;
      }
      if (typeof props.customText === 'string' && props.customText.trim()) {
        customTextClips.push({
          startMs: Number(c.start_ms) || 0,
          endMs: Number(c.end_ms) || durationMs,
          text: props.customText.trim(),
          xPct: typeof props.xPct === 'number' ? props.xPct : 50,
          yPct: typeof props.yPct === 'number' ? props.yPct : 82,
          fontSize: typeof props.fontSize === 'number' ? props.fontSize : 16,
          color: typeof props.color === 'string' ? props.color : '#F5F1E8',
        });
      }
    }

    // Shared scene: exactly what the Studio editor renders, at output resolution.
    const firstSurah = Number(wordRows[0]?.surah_number ?? 0);
    const [surahMetaRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT name_transliteration FROM quran_surahs WHERE surah_number = ?',
      [firstSurah],
    );
    const [reciterMetaRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT rc.name FROM recitations r LEFT JOIN reciters rc ON rc.id = r.reciter_id WHERE r.id = ?`,
      [job.recitation_id ?? ''],
    );
    // Uploaded files used in the video, and the pictures on it under short addresses.
    const designJson = design as unknown as { elements?: Array<Record<string, unknown>>; clips?: { items?: Array<Record<string, unknown>> }; audio?: { recitationVolume?: number; tracks?: Array<Record<string, unknown>> } };
    const idOf = (x: Record<string, unknown>) => (typeof x.mediaId === 'string' ? [x.mediaId] : []);
    const media = await ownMedia(pool, String(job.user_id), [...(designJson.elements ?? []), ...(designJson.clips?.items ?? []), ...(designJson.audio?.tracks ?? [])].flatMap(idOf));
    const mediaUrls: Record<string, string> = {};
    for (const e of designJson.elements ?? []) {
      if (e.type !== 'media' || e.enabled === false) continue;
      const key = typeof e.mediaId === 'string' ? e.mediaId : typeof e.url === 'string' ? e.url : '';
      if (key) mediaUrls[key] = `https://qs-media.invalid/${crypto.createHash('sha1').update(key).digest('hex').slice(0, 20)}`;
    }
    const scene = buildScene({
      mediaUrls,
      intro: settings.istiadhaIntro === true ? { text: ISTIADHA_TEXT } : null,
      design: design as Record<string, unknown>,
      words: wordRows.map((w) => ({
        wordId: Number(w.word_id),
        ayahNumber: Number(w.ayah_number),
        token: String(w.token_canonical),
        startMs: Number(w.start_ms),
        endMs: Number(w.end_ms),
      })),
      repeats: parseRepeats(latestAjRows[0].repeats_json),
      translations: translationsByAyah,
      customTextClips: clipRows
        .filter((c) => c.is_visible)
        .map((c) => {
          let props: Record<string, unknown> = {};
          if (typeof c.properties_json === 'string') {
            try {
              props = JSON.parse(c.properties_json) as Record<string, unknown>;
            } catch {
              props = {};
            }
          } else if (c.properties_json && typeof c.properties_json === 'object') {
            props = c.properties_json as Record<string, unknown>;
          }
          return { id: String(c.id), startMs: Number(c.start_ms) || 0, endMs: Number(c.end_ms) || durationMs, properties: props };
        }),
      visibility: {
        arabic: arabicVisible,
        translation: transVisible,
        ayahBadge: ayahBadgeVisible,
        elements: elementsVisible,
      },
      durationMs,
      meta: {
        surahName: surahMetaRows[0]?.name_transliteration ? String(surahMetaRows[0].name_transliteration) : '',
        surahNumber: firstSurah,
        reciterName: reciterMetaRows[0]?.name ? String(reciterMetaRows[0].name) : '',
      },
    });
    const cube = await cubeFile(scene);
    const colourParts = cube ? [`lut3d=file='${filterPath(cube)}':interp=tetrahedral`] : [];

    const files = new Map<string, SourceFile>();
    /** Fetches a file once, by media id or by an address of our site. */
    const fetchFile = async (x: { mediaId?: string; url?: string }): Promise<SourceFile | null> => {
      const key = x.mediaId ?? x.url ?? '';
      const known = files.get(key);
      if (known) return known;
      const row = x.mediaId ? media.get(x.mediaId) : undefined;
      if (x.mediaId ? !row : !x.url || (/^https?:/.test(x.url) && !isOwnBackgroundVideo(x.url))) return null;
      const name = row ? row.objectKey : x.url!;
      const dest = path.join(workDir, `m${files.size}-${crypto.randomUUID().slice(0, 8)}${/\.[a-z0-9]{2,5}$/i.exec(name)?.[0] ?? '.bin'}`);
      if (!(await resolveAssetToLocalFile(row ? row.objectKey : null, row ? null : x.url!, dest))) return null;
      const video = row ? row.type === 'video' : /\.mp4$/i.test(name);
      const f: SourceFile = { path: dest, video, ms: video ? await fileMs(ffmpegBin, dest) : 0 };
      files.set(key, f);
      return f;
    };
    for (const c of scene.stage?.items ?? []) {
      // A clip whose file is gone shows the template's picture instead of a hole.
      const f = (await fetchFile(c)) ?? (await fetchFile({ url: templateThumb ?? fallbackTemplateImg }));
      if (f) files.set(c.mediaId ?? c.url ?? '', f);
    }
    const images: Record<string, string> = {};
    for (const e of scene.elements) {
      if (!e.media) continue;
      const f = await fetchFile(e.media);
      if (!f) continue;
      if (e.media.kind === 'image' && e.media.src) {
        let file = f.path;
        const svg = /\.svg$/i.test(file);
        if (!svg && (await fs.stat(file)).size > 1_500_000) {
          const small = `${file}.png`;
          await execFileAsync(ffmpegBin, ['-y', '-i', file, '-vf', "scale='min(iw,1440)':-2", '-frames:v', '1', small]).then(() => (file = small), () => undefined);
        }
        const mime = svg ? 'image/svg+xml' : /\.png$/i.test(file) ? 'image/png' : /\.webp$/i.test(file) ? 'image/webp' : 'image/jpeg';
        images[e.media.src] = `data:${mime};base64,${(await fs.readFile(file)).toString('base64')}`;
      }
    }
    // What could not be read is left out, never shown as an empty box.
    scene.elements = scene.elements.filter((e) => !e.media || files.has(e.media.mediaId ?? e.media.url ?? ''));
    scene.videoOverlays = scene.videoOverlays.filter((e) => scene.elements.includes(e));
    const fxFile = scene.fx ? publicFile(scene.fx.url) : null;
    const sounds: SoundTrack[] = [];
    for (const t of designJson.audio?.tracks ?? []) {
      const f = await fetchFile({ mediaId: typeof t.mediaId === 'string' ? t.mediaId : undefined, url: typeof t.url === 'string' ? t.url : undefined });
      const n = (v: unknown, or: number) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
      if (f) sounds.push({ file: f.path, startMs: n(t.startMs, 0), endMs: n(t.endMs, durationMs), trimMs: n(t.trimMs, 0), volume: Math.max(0, Math.min(2, n(t.volume, 1))), fadeInMs: n(t.fadeInMs, 0), fadeOutMs: n(t.fadeOutMs, 0), loop: t.loop === true });
    }
    const voiceVolume = typeof designJson.audio?.recitationVolume === 'number' ? Math.max(0, Math.min(2, designJson.audio.recitationVolume)) : 1;
    /** Something moves between the background and the texts: the texts are then drawn on glass. */
    const layered = Boolean(scene.stage) || Boolean(fxFile) || scene.videoOverlays.length > 0;
    baseVfParts.push(...colourParts);
    // Moving backgrounds are filtered on every frame: crop to the video's shape first, colour the
    // smaller picture, then scale (bicubic). About a third faster than scale-then-filter on 1080x1920.
    const videoVfParts = [
      `crop='min(iw,ih*${width}/${height})':'min(ih,iw*${height}/${width})'`,
      'format=yuv420p',
      ...colourParts,
      `scale=${width}:${height}:flags=bicubic`,
      'setsar=1',
      ...(blurPx > 0 ? [`gblur=sigma=${(blurPx * sceneUnit).toFixed(2)}`] : []),
    ];

    const setProgress = (pct: number) =>
      pool.query(`UPDATE render_jobs SET progress_pct = ? WHERE id = ? AND status = 'processing'`, [pct, jobId]).catch(() => undefined);

    // Still backgrounds (template picture, preset image, uploaded image, or plain colour) are
    // prepared ONCE with the same scale/crop/blur/grade, then drawn inside the frame page: frames
    // come out finished (fast JPEG capture) and FFmpeg only encodes. Video backgrounds change every
    // frame, so they keep the transparent overlay blended by FFmpeg.
    const isVideoBg = !scene.stage && hasBgFile && bgIsVideo;
    let preparedBgDataUrl: string | null = null;
    let preparedStill: string | null = null;
    if (!isVideoBg && !scene.stage) {
      const preparedPath = path.join(workDir, 'bg-prepared.jpg');
      const bgInput = hasBgFile ? ['-i', bgLocalPath] : ['-f', 'lavfi', '-i', `color=c=0x091624:s=${width}x${height}`];
      try {
        await execFileAsync(ffmpegBin, ['-y', ...bgInput, '-vf', baseVfParts.join(','), '-frames:v', '1', '-q:v', '2', preparedPath]);
        preparedStill = preparedPath;
        if (!layered) preparedBgDataUrl = `data:image/jpeg;base64,${(await fs.readFile(preparedPath)).toString('base64')}`;
      } catch (prepErr) {
        console.warn('Background preparation failed; blending per frame instead:', prepErr);
      }
    }
    // Our own moving backgrounds: grade one loop (cached) while the text frames are drawn.
    const ownVideoBg = isVideoBg && !usesAsset && isOwnBackgroundVideo(presetOrTemplateImg);
    // The dark edges are drawn into the background, unless a moving effect lies between the two.
    let shadeKnown: (file: string | null) => void = () => undefined;
    let shadeFile: string | null = null;
    const shadeReady = new Promise<string | null>((r) => (shadeKnown = r));
    const shadeInside = !fxFile && (ownVideoBg || Boolean(scene.stage));
    const videoBgPrep = ownVideoBg ? shadeReady.then((f) => prepareOwnVideoBackground(ffmpegBin, presetOrTemplateImg, bgLocalPath, videoVfParts, fps, shadeInside ? f : null)) : Promise.resolve(null);
    const panesReady = scene.stage
      ? shadeReady.then((f) => renderPanes({ shade: shadeInside ? f : null, bin: ffmpegBin, dir: workDir, stage: scene.stage!, files, width, height, fps, durationMs: durationSec * 1000, look: [...colourParts, ...(blurPx > 0 ? [`gblur=sigma=${(blurPx * sceneUnit).toFixed(2)}`] : [])] }))
      : null;
    // A failure is reported where the result is awaited, not as a crash while the texts are drawn.
    panesReady?.catch(() => undefined);
    mark('prepare');
    await setProgress(20);

    let sceneOverlay: Awaited<ReturnType<typeof renderSceneOverlayWithBrowser>> = null;
    try {
      sceneOverlay = await renderSceneOverlayWithBrowser(workDir, {
        scene,
        width,
        height,
        fps,
        backgroundDataUrl: sounds.length || voiceVolume !== 1 ? null : preparedBgDataUrl,
        images,
        onShade: (f) => shadeKnown((shadeFile = f)),
        onProgress: (done, total) => void setProgress(20 + Math.round((done / total) * 50)),
      });
    } catch (browserErr) {
      console.warn('Scene overlay renderer failed, falling back to ASS subtitles:', browserErr);
      sceneOverlay = null;
    }
    shadeKnown(shadeFile);
    if (!sceneOverlay && process.env.NODE_ENV === 'production') {
      console.warn('[render] No headless Chrome found (set CHROME_PATH). Output will use the simplified ASS fallback.');
    }
    mark(`frames(${sceneOverlay?.frameCount ?? 0}${sceneOverlay?.opaque ? ' full' : ''})`);
    const preparedVideoBg = await videoBgPrep;
    if (ownVideoBg) mark(preparedVideoBg ? 'bg-video-ready' : 'bg-video-per-frame');
    await setProgress(70);

    const ffmpegArgs: string[] = ['-y'];
    let layeredCall = false;
    if (sceneOverlay && !sceneOverlay.opaque) {
      // The full picture: background (or clips), effect, videos on top, texts, and all sounds.
      const g = new Graph();
      let v: string;
      const panes = await panesReady;
      if (panes) {
        mark(`clips(${scene.stage!.items.length})`);
        await setProgress(76);
        const ids = panes.map((p) => g.input('-reinit_filter', '0', '-i', p.path));
        if (panes.length === 1) v = g.add([`${ids[0]}:v`], 'setsar=1');
        else {
          v = g.input('-f', 'lavfi', '-i', `color=c=black:s=${width}x${height}:r=${fps}:d=${durationSec}`) + ':v';
          panes.forEach((p, i) => (v = g.add([v, `${ids[i]}:v`], `overlay=${p.x}:${p.y}:format=yuv420`)));
        }
      } else if (isVideoBg) {
        const i = g.input('-stream_loop', '-1', '-i', preparedVideoBg ?? bgLocalPath);
        v = g.add([`${i}:v`], `${(preparedVideoBg ? ['setsar=1'] : videoVfParts).join(',')},fps=${fps},format=yuv420p`);
      } else {
        const i = preparedStill ? g.input('-i', preparedStill) : g.input('-f', 'lavfi', '-i', `color=c=0x091624:s=${width}x${height}:r=${fps}:d=1`);
        v = g.add([`${i}:v`], `format=yuv420p,setsar=1,loop=loop=-1:size=1:start=0,fps=${fps},setpts=N/${fps}/TB`);
      }
      v = await layOver(g, v, { bin: ffmpegBin, dir: workDir, scene, width, height, fps, durationMs, fxFile, shadeFile: shadeInside && (panes || preparedVideoBg) ? null : shadeFile, files });
      if (sceneOverlay.still) {
        const fixed = g.input('-i', sceneOverlay.still.path);
        v = g.add([v, g.add([`${fixed}:v`], 'format=yuva420p')], `overlay=${sceneOverlay.still.x}:${sceneOverlay.still.y}:format=yuv420:eof_action=repeat`);
      }
      const text = g.input('-f', 'concat', '-safe', '0', '-i', sceneOverlay.concatPath);
      v = g.add([v, g.add([`${text}:v`], 'format=yuva420p')], `overlay=${sceneOverlay.x}:${sceneOverlay.y}:format=yuv420:eof_action=repeat`);
      const voice = hasAudioFile ? g.input('-i', audioLocalPath) : g.input('-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo:d=${durationSec}`);
      const a = mixAudio(g, `${voice}:a`, voiceVolume, sounds, durationMs);
      ffmpegArgs.push(...g.inputs, '-filter_complex', g.steps.join(';'), '-map', `[${v}]`, '-map', `[${a}]`);
      layeredCall = true;
    } else if (sceneOverlay?.opaque) {
      // Finished frames: just encode them.
      ffmpegArgs.push('-f', 'concat', '-safe', '0', '-i', sceneOverlay.concatPath);
    } else if (isVideoBg) {
      ffmpegArgs.push('-stream_loop', '-1', '-i', preparedVideoBg ?? bgLocalPath);
    } else if (hasBgFile) {
      // Decode the picture once and repeat it (a looped image input re-decodes every frame).
      ffmpegArgs.push('-i', bgLocalPath);
    } else {
      ffmpegArgs.push('-f', 'lavfi', '-i', `color=c=0x091624:s=${width}x${height}:r=${fps}:d=${durationSec}`);
    }

    if (layeredCall) {
      // All inputs are in the call already.
    } else if (hasAudioFile) {
      ffmpegArgs.push('-i', audioLocalPath);
    } else {
      ffmpegArgs.push('-f', 'lavfi', '-i', `anullsrc=r=44100:cl=stereo:d=${durationSec}`);
    }

    const stillLoop = !isVideoBg && hasBgFile ? `,loop=loop=-1:size=1:start=0,fps=${fps}` : '';
    if (layeredCall) {
      // The filters are in the call already.
    } else if (sceneOverlay?.opaque) {
      // Each distinct picture is encoded once and held until the next one (variable frame rate,
      // like phone recordings): about 3x faster than repeating it 30 times a second, same quality.
      ffmpegArgs.push('-vf', 'format=yuv420p', '-fps_mode', 'vfr', '-g', '50', '-map', '0:v:0', '-map', '1:a:0');
    } else {
      const vfParts = [...baseVfParts];
      if (stillLoop) vfParts.push('format=yuv420p', stillLoop.slice(1));
      if (arabicVisible) {
        vfParts.push(`ass='${escapedAss}':fontsdir='${escapedFontsDir}'`);
      }
      ffmpegArgs.push(
        '-vf',
        vfParts.join(','),
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
      );
    }

    const moving = isVideoBg || layeredCall;
    // Far above what any app keeps of an uploaded video, but no needlessly huge files.
    const peak = Math.max(6, Math.round(((14 * width * height) / (1080 * 1920)) * (fps > 30 ? 1.5 : 1)));
    // veryfast: ~3x quicker than medium; for these mostly-still frames the quality is the same
    // (SSIM 0.99 against the old settings at a similar file size).
    ffmpegArgs.push(
      '-t',
      String(durationSec),
      ...(sceneOverlay?.opaque ? [] : ['-r', String(fps)]),
      '-c:v',
      'libx264',
      '-preset',
      // A moving background is encoded at every frame. Measured on our server (10 s, 1080x1920): superfast
      // 17.5 s, ultrafast with CABAC and deblocking 11.8 s at the same size and hardly any difference to see.
      moving ? process.env.RENDER_X264_PRESET_VIDEO || 'ultrafast' : process.env.RENDER_X264_PRESET || 'veryfast',
      '-crf',
      moving ? '22' : width * height > 1920 * 1080 ? '18' : '20',
      ...(moving ? ['-x264-params', 'cabac=1:deblock=0,0', '-maxrate', `${peak}M`, '-bufsize', `${peak * 2}M`] : []),
      '-profile:v',
      'high',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      // Repeating backgrounds and sounds have no end of their own: -t ends the video.
      ...(layeredCall ? [] : ['-shortest']),
      outputPath,
    );

    await execFileAsync(ffmpegBin, ffmpegArgs);
    mark(`encode(${width}x${height}@${fps}, ${durationSec}s)`);
    await setProgress(95);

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
    mark('store');
    console.log(`Render job ${jobId} completed in ${((Date.now() - tJob) / 1000).toFixed(1)}s [${stages.join(', ')}] -> ${objectKey}`);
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

  // Heartbeat: lets the API see that a worker is alive (it starts one itself otherwise).
  // Runs on its own timer so it keeps beating during long renders.
  const beat = () =>
    pool
      .query(
        `INSERT INTO system_settings (setting_key, value_json) VALUES ('render_worker_heartbeat', ?)
         ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
        [JSON.stringify({ at: new Date().toISOString(), pid: process.pid, host: os.hostname() })],
      )
      .catch(() => undefined);
  await beat();
  const heartbeat = setInterval(() => void beat(), 5000);
  heartbeat.unref();

  // Several renders at once, so one long video never makes the next user wait for it.
  const envJobs = Number(process.env.RENDER_JOB_CONCURRENCY);
  const jobSlots = Number.isInteger(envJobs) && envJobs > 0 ? envJobs : Math.max(1, Math.min(3, Math.floor(os.cpus().length / 6)));
  const runOnce = process.argv.includes('--once');
  console.log(`Render worker polling for queued jobs (${runOnce ? 'once' : `${jobSlots} at a time`})...`);
  if (runOnce) {
    await processNextRenderJob(pool);
  } else {
    await Promise.all(
      Array.from({ length: jobSlots }, async () => {
        for (;;) {
          // Straight on to the next job after one finishes; poll every 2 s when idle.
          const worked = await processNextRenderJob(pool).catch((err) => {
            console.error('Render loop error:', err);
            return false;
          });
          if (!worked) await new Promise((r) => setTimeout(r, 2000));
        }
      }),
    );
  }

  clearInterval(heartbeat);
  await pool.end();
}

if (process.argv[1]?.endsWith('worker.ts')) {
  main().catch((err) => {
    console.error('Render worker crashed:', err);
    process.exit(1);
  });
}
