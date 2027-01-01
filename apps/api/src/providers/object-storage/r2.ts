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

/** The web server in front of the API accepts 80 MB in one upload (Cloudflare 100 MB). */
export const MAX_SITE_UPLOAD_BYTES = 75 * 1024 * 1024;

/** Signs one use of one file: reading it under a name, or writing it with a type. */
function signFileToken(use: 'get' | 'put', objectKey: string, extra: string, expiresAtMs: number): string {
  return crypto.createHmac('sha256', env.JWT_SECRET).update(JSON.stringify(['file', use, objectKey, extra, expiresAtMs])).digest('hex');
}
export function verifyFileToken(use: 'get' | 'put', objectKey: string, extra: string, expiresAtMs: number, token: string): boolean {
  if (!Number.isFinite(expiresAtMs) || Date.now() > expiresAtMs || !/^[0-9a-f]{64}$/.test(token)) return false;
  return crypto.timingSafeEqual(Buffer.from(signFileToken(use, objectKey, extra, expiresAtMs)), Buffer.from(token));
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

/** An address of our own site where the browser may upload this one file (see files.router.ts). */
export function createUploadUrl(params: { objectKey: string; mimeType: string; expiresInSeconds?: number }): { url: string; expiresAt: string } {
  const exp = Date.now() + (params.expiresInSeconds ?? 600) * 1000;
  const q = new URLSearchParams({ key: params.objectKey, type: params.mimeType, exp: String(exp), sig: signFileToken('put', params.objectKey, params.mimeType, exp) });
  return { url: `/api/v1/files/put?${q}`, expiresAt: new Date(exp).toISOString() };
}

/** An address of our own site where the browser may read this file, or save it under a name. */
export function createFileUrl(params: { objectKey: string; expiresInSeconds?: number; downloadFileName?: string }): { url: string; expiresAt: string } {
  const exp = Date.now() + (params.expiresInSeconds ?? 300) * 1000;
  const name = params.downloadFileName === undefined ? '' : params.downloadFileName.replace(/[^\w\- .]+/g, '').trim() || 'quran-video.mp4';
  const q = new URLSearchParams({ key: params.objectKey, exp: String(exp), sig: signFileToken('get', params.objectKey, name, exp), ...(name ? { name } : {}) });
  return { url: `/api/v1/files/get?${q}`, expiresAt: new Date(exp).toISOString() };
}

/** The store's own address, for this server only. */
export async function createStoreUrl(use: 'get' | 'put', objectKey: string, mimeType?: string): Promise<string> {
  const at = { Bucket: env.R2_BUCKET_NAME, Key: objectKey };
  return getSignedUrl(getS3Client(), use === 'get' ? new GetObjectCommand(at) : new PutObjectCommand({ ...at, ContentType: mimeType }), { expiresIn: 300 });
}

/** The store's own address. Browser pages need `createFileUrl`: the store refuses requests from our site. */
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
    return createFileUrl(params);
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
