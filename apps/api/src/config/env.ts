import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  // Listen address. Empty = all interfaces (dev). On a server behind nginx use 127.0.0.1.
  HOST: z.string().optional().default(''),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  JWT_SECRET: z.string().default('dev-only-change-me-before-production-32chars'),
  JWT_ACCESS_EXPIRES_SECONDS: z.coerce.number().int().positive().default(3600),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(14),
  /** 32 random bytes, base64: encrypts two-factor secrets. Only in the server's environment file. */
  MFA_ENC_KEY: z.string().optional().default(''),
  /** Limited login to the mail server's account database (admin email management). */
  MAILDB_USER: z.string().optional().default(''),
  MAILDB_PASSWORD: z.string().optional().default(''),

  MYSQL_HOST: z.string().optional().default(''),
  MYSQL_PORT: z.coerce.number().int().positive().default(3306),
  MYSQL_USER: z.string().optional().default(''),
  MYSQL_PASSWORD: z.string().optional().default(''),
  MYSQL_DATABASE: z.string().optional().default(''),

  STORAGE_DRIVER: z.enum(['r2', 'local']).default('r2'),
  R2_ENDPOINT: z.string().optional().default(''),
  R2_REGION: z.string().optional().default('auto'),
  R2_BUCKET_NAME: z.string().optional().default(''),
  R2_ACCESS_KEY_ID: z.string().optional().default(''),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(''),

  ALIGNMENT_WORKER_URL: z.string().default('http://127.0.0.1:5050'),
  /**
   * Start the render worker automatically when jobs are queued and no worker is alive.
   * Defaults to on outside production (where a systemd service runs the worker).
   */
  RENDER_WORKER_AUTOSTART: z.enum(['true', 'false']).optional(),

  // 'true' (one hop), a hop count, or a comma-separated list of trusted proxy IPs/CIDRs.
  TRUST_PROXY: z.string().optional().default(''),

  // Dedicated key for encrypting admin-stored secrets (LLM keys, SMTP password).
  // Falls back to JWT_SECRET for backwards compatibility.
  SETTINGS_ENCRYPTION_KEY: z.string().optional().default(''),

  // Public URL of the web app, used in password-reset / verification email links.
  APP_PUBLIC_URL: z.string().default('http://localhost:5173'),

  // Qurani.ai (QuranHub by Misraj AI) free General APIs — server-to-server only.
  QURANI_ENABLED: z.enum(['true', 'false']).default('true'),
  QURANI_API_BASE_URL: z.string().url().default('https://api.qurani.ai/gw/qh/v1'),
  QURANI_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  QURANI_CACHE_MAX_MB: z.coerce.number().int().positive().default(64),
  /**
   * Production switch. Qurani.ai's terms allow free personal and non-commercial use; the product
   * owner decided on 2026-12-08 that this free app uses the free General APIs in production
   * (docs/Quran_Reels_Creator_Phase_1_Qurani_AI_Integration.md §14). Set 'false' to turn the
   * integration off in production, e.g. if the app ever becomes a paid/for-profit service before
   * written permission from Misraj AI is obtained.
   */
  QURANI_ALLOW_PRODUCTION: z.enum(['true', 'false']).default('true'),
});

export const env = EnvSchema.parse(process.env);

if (env.NODE_ENV === 'production') {
  if (env.JWT_SECRET.startsWith('dev-only') || env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to a strong secret (32+ random characters) in production.');
  }
  if (!env.SETTINGS_ENCRYPTION_KEY) {
    console.warn('[config] SETTINGS_ENCRYPTION_KEY is not set; admin secrets are encrypted with a JWT_SECRET-derived key.');
  }
  if (/localhost|127\.0\.0\.1/.test(env.APP_PUBLIC_URL)) {
    console.warn('[config] APP_PUBLIC_URL still points at localhost; email links will be broken.');
  }
  if (/localhost|127\.0\.0\.1/.test(env.CORS_ORIGIN)) {
    console.warn('[config] CORS_ORIGIN still points at localhost in production.');
  }
  if (env.STORAGE_DRIVER === 'local') {
    console.warn('[config] STORAGE_DRIVER=local is disabled in production; configure Cloudflare R2.');
  }
}

export function isMysqlConfigured(): boolean {
  return Boolean(env.MYSQL_HOST && env.MYSQL_USER && env.MYSQL_DATABASE);
}

export function isObjectStorageConfigured(): boolean {
  if (env.STORAGE_DRIVER === 'local') {
    return env.NODE_ENV !== 'production';
  }
  return Boolean(
    env.R2_ENDPOINT &&
      env.R2_BUCKET_NAME &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY,
  );
}
