/**
 * Private files through our own address. The file store answers only its own domain, so a page of
 * quranstudio.org can neither read from it nor upload to it directly (the browser refuses). The
 * links made in r2.ts carry a signature for one file and a short time; no sign-in header is needed,
 * because a <video> or a download link cannot send one.
 */
import fs from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import https from 'node:https';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Router, type Request } from 'express';
import { isObjectStorageConfigured } from '../../config/env.js';
import { createStoreUrl, isLocalStorageDriver, MAX_SITE_UPLOAD_BYTES, resolveLocalObjectPath, verifyFileToken } from '../../providers/object-storage/r2.js';

export const filesRouter = Router();

/** By the ending of the stored file, never by what the uploader claimed: nothing here may run as a page. */
const TYPES: Record<string, string> = {
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg',
};
const typeOf = (key: string) => TYPES[/\.([a-z0-9]+)$/i.exec(key)?.[1]?.toLowerCase() ?? ''] ?? 'application/octet-stream';
const text = (v: unknown) => (typeof v === 'string' ? v : '');

function signedKey(req: Request, use: 'get' | 'put', extra: string): string | null {
  const key = text(req.query.key);
  return key && verifyFileToken(use, key, extra, Number(req.query.exp), text(req.query.sig)) ? key : null;
}
const DENIED = { error: { code: 'INVALID_SIGNATURE', message: 'This link has expired. Please try again.' } };

filesRouter.get('/get', async (req, res, next) => {
  try {
    const name = text(req.query.name);
    const key = signedKey(req, 'get', name);
    if (!key) {
      res.status(403).json(DENIED);
      return;
    }
    res.setHeader('Content-Type', typeOf(key));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, max-age=600');
    if (name) res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    if (isLocalStorageDriver()) {
      res.sendFile(resolveLocalObjectPath(key), { cacheControl: false }, (err) => {
        if (err && !res.headersSent) res.status(404).json({ error: { code: 'NOT_FOUND', message: 'File not found.' } });
      });
      return;
    }
    if (!isObjectStorageConfigured()) {
      res.status(503).json({ error: { code: 'STORAGE_UNCONFIGURED', message: 'Object storage is not configured.' } });
      return;
    }
    const url = await createStoreUrl('get', key);
    const range = text(req.headers.range);
    const ask = https.get(url, { headers: range ? { Range: range } : {} }, (up) => {
      const ok = up.statusCode === 200 || up.statusCode === 206 || up.statusCode === 416;
      if (!ok) {
        up.resume();
        res.removeHeader('Content-Disposition');
        res.status(up.statusCode === 404 ? 404 : 502).json({ error: { code: 'FILE_UNAVAILABLE', message: 'The file could not be read.' } });
        return;
      }
      res.status(up.statusCode!);
      for (const h of ['content-length', 'content-range', 'etag', 'last-modified'] as const) if (up.headers[h]) res.setHeader(h, up.headers[h]!);
      res.setHeader('Accept-Ranges', 'bytes');
      // A player that stops early closes the connection: normal, not an error.
      pipeline(up, res).catch(() => undefined);
    });
    res.on('close', () => ask.destroy());
    ask.on('error', () => {
      if (!res.headersSent) res.status(502).json({ error: { code: 'FILE_UNAVAILABLE', message: 'The file could not be read.' } });
      else res.destroy();
    });
  } catch (err) {
    next(err);
  }
});

filesRouter.put('/put', async (req, res, next) => {
  try {
    const mime = text(req.query.type);
    const key = signedKey(req, 'put', mime);
    if (!key) {
      res.status(403).json(DENIED);
      return;
    }
    const size = Number(req.headers['content-length']);
    if (!Number.isInteger(size) || size <= 0 || size > MAX_SITE_UPLOAD_BYTES) {
      res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: `Files can be up to ${MAX_SITE_UPLOAD_BYTES / 1024 / 1024} MB.` } });
      return;
    }
    if (isLocalStorageDriver()) {
      const file = resolveLocalObjectPath(key);
      await mkdir(path.dirname(file), { recursive: true });
      let got = 0;
      const count = new Transform({
        transform(chunk: Buffer, _enc, done) {
          got += chunk.length;
          done(got > size ? new Error('Too many bytes') : null, chunk);
        },
      });
      const part = `${file}.part`;
      try {
        await pipeline(req, count, fs.createWriteStream(part));
        await rename(part, file);
      } catch (err) {
        await rm(part, { force: true });
        throw err;
      }
      res.status(200).end();
      return;
    }
    const url = await createStoreUrl('put', key, mime);
    await new Promise<void>((resolve, reject) => {
      const out = https.request(url, { method: 'PUT', headers: { 'Content-Type': mime, 'Content-Length': size } }, (up) => {
        up.resume();
        if (up.statusCode && up.statusCode < 300) resolve();
        else reject(new Error(`Store answered ${up.statusCode}`));
      });
      out.on('error', reject);
      pipeline(req, out).catch((err) => {
        out.destroy();
        reject(err);
      });
    });
    res.status(200).end();
  } catch (err) {
    if (req.destroyed && !req.complete) return;
    next(err);
  }
});
