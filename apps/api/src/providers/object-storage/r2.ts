import crypto from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env, isObjectStorageConfigured } from '../../config/env.js';

let s3Client: S3Client | null = null;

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
  const client = getS3Client();
  const expiresIn = params.expiresInSeconds ?? 600;
  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.objectKey,
    ContentType: params.mimeType,
  });

  const url = await getSignedUrl(client, command, { expiresIn });
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
  return { url, expiresAt };
}

export async function createPresignedDownloadUrl(params: {
  objectKey: string;
  expiresInSeconds?: number;
}): Promise<{ url: string; expiresAt: string }> {
  const client = getS3Client();
  const expiresIn = params.expiresInSeconds ?? 300;
  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.objectKey,
  });

  const url = await getSignedUrl(client, command, { expiresIn });
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
  return { url, expiresAt };
}

export async function deleteStoredObject(objectKey: string): Promise<void> {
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
