import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env, isObjectStorageConfigured } from '../../config/env.js';

let s3Client: S3Client | null = null;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_STORAGE_ROOT = path.resolve(__dirname, '../../../../../tmp/local-storage');

export function isLocalStorageDriver(): boolean {
  return env.STORAGE_DRIVER === 'local' && env.NODE_ENV !== 'production';
}

export function resolveLocalObjectPath(objectKey: string): string {
  const safeRel = objectKey
    .replace(/\\/g, '/')
    .replace(/\.\./g, '')
    .replace(/^[a-zA-Z]:/, '')
    .replace(/^\/+/, '');
  const resolved = path.resolve(LOCAL_STORAGE_ROOT, safeRel);
  if (resolved !== LOCAL_STORAGE_ROOT && !resolved.startsWith(LOCAL_STORAGE_ROOT + path.sep)) {
    throw new Error('Object key resolves outside local storage root.');
  }
  return resolved;
}

export function signLocalObjectToken(objectKey: string, expiresAtMs: number): string {
  return crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(`${objectKey}:${expiresAtMs}`)
    .digest('hex');
}

export function verifyLocalObjectToken(objectKey: string, expiresAtMs: number, token: string): boolean {
  if (Date.now() > expiresAtMs) return false;
  const expected = signLocalObjectToken(objectKey, expiresAtMs);
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token.padEnd(expected.length).slice(0, expected.length))) &&
    token.length === expected.length;
}

function getS3Client(): S3Client {
  if (!isObjectStorageConfigured()) {
    throw new Error('Object storage is not configured.');
  }

  if (!s3Client) {
    s3Client = new S3Client({
      region: env.R2_REGION,
      endpoint: env.R2_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  return s3Client;
}

export function generateSafeObjectKey(assetType: 'video' | 'image' | 'audio', fileName: string): string {
  const extMatch = /\.([a-zA-Z0-9]{1,8})$/.exec(fileName);
  const safeExt = extMatch ? extMatch[1].toLowerCase() : 'bin';
  const randomId = crypto.randomUUID();
  return `uploads/${assetType}/${randomId}.${safeExt}`;
}

export async function createPresignedUploadUrl(params: {
  objectKey: string;
  mimeType: string;
  expiresInSeconds?: number;
}): Promise<{ url: string; expiresAt: string }> {
  const expiresIn = params.expiresInSeconds ?? 600;
  const expiresAtMs = Date.now() + expiresIn * 1000;
  const expiresAt = new Date(expiresAtMs).toISOString();

  if (isLocalStorageDriver()) {
    const token = signLocalObjectToken(params.objectKey, expiresAtMs);
    const url = `/api/v1/media/local-upload?key=${encodeURIComponent(params.objectKey)}&exp=${expiresAtMs}&sig=${token}`;
    return { url, expiresAt };
  }

  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.objectKey,
    ContentType: params.mimeType,
  });

  const url = await getSignedUrl(client, command, { expiresIn });
  return { url, expiresAt };
}

export async function createPresignedDownloadUrl(params: {
  objectKey: string;
  expiresInSeconds?: number;
  /** When set, the browser saves the file under this name instead of playing it. */
  downloadFileName?: string;
}): Promise<{ url: string; expiresAt: string }> {
  const expiresIn = params.expiresInSeconds ?? 300;
  const expiresAtMs = Date.now() + expiresIn * 1000;
  const expiresAt = new Date(expiresAtMs).toISOString();

  if (isLocalStorageDriver()) {
    const token = signLocalObjectToken(params.objectKey, expiresAtMs);
    const url = `/api/v1/media/local-download?key=${encodeURIComponent(params.objectKey)}&exp=${expiresAtMs}&sig=${token}`;
    return { url, expiresAt };
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.objectKey,
    ...(params.downloadFileName
      ? { ResponseContentDisposition: `attachment; filename="${params.downloadFileName.replace(/[^\w\- .]+/g, '').trim() || 'quran-video.mp4'}"` }
      : {}),
  });

  const url = await getSignedUrl(client, command, { expiresIn });
  return { url, expiresAt };
}

export async function deleteStoredObject(objectKey: string): Promise<void> {
  if (isLocalStorageDriver()) {
    await fs.rm(resolveLocalObjectPath(objectKey), { force: true }).catch(() => undefined);
    return;
  }

  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: objectKey,
    }),
  );
}

export async function verifyUploadedObject(objectKey: string): Promise<{
  exists: boolean;
  contentLength: number | null;
  contentType: string | null;
}> {
  if (isLocalStorageDriver()) {
    try {
      const stat = await fs.stat(resolveLocalObjectPath(objectKey));
      return {
        exists: stat.isFile(),
        contentLength: stat.size,
        contentType: null,
      };
    } catch {
      return { exists: false, contentLength: null, contentType: null };
    }
  }

  const client = getS3Client();
  try {
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: objectKey,
      }),
    );
    return {
      exists: true,
      contentLength: res.ContentLength ?? null,
      contentType: res.ContentType ?? null,
    };
  } catch {
    return {
      exists: false,
      contentLength: null,
      contentType: null,
    };
  }
}

export async function putStoredObjectBuffer(
  objectKey: string,
  body: Buffer,
  contentType: string,
): Promise<void> {
  if (isLocalStorageDriver()) {
    const filePath = resolveLocalObjectPath(objectKey);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, body);
    return;
  }

  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: objectKey,
      Body: body,
      ContentType: contentType,
    }),
  );
}

/** Lists stored objects under a prefix (read-only; used by the admin Backup screen). */
export async function listStoredObjects(prefix: string, max = 2000): Promise<{ key: string; size: number; lastModified: string | null }[]> {
  if (!isObjectStorageConfigured()) return [];
  const out: { key: string; size: number; lastModified: string | null }[] = [];
  let token: string | undefined;
  do {
    const page = await getS3Client().send(new ListObjectsV2Command({ Bucket: env.R2_BUCKET_NAME, Prefix: prefix, ContinuationToken: token }));
    for (const o of page.Contents ?? []) if (o.Key) out.push({ key: o.Key, size: Number(o.Size ?? 0), lastModified: o.LastModified ? o.LastModified.toISOString() : null });
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token && out.length < max);
  return out;
}
