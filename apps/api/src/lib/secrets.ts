import crypto from 'node:crypto';
import { env } from '../config/env.js';

/**
 * AES-256-GCM encryption for secrets stored in `system_settings.encrypted_secrets_json`
 * (LLM provider API keys, SMTP password).
 *
 * New data is encrypted with SETTINGS_ENCRYPTION_KEY when configured. Decryption also
 * tries the legacy JWT_SECRET-derived key, so existing stored keys keep working and are
 * transparently re-encrypted with the dedicated key on the next save.
 */
function deriveKey(material: string): Buffer {
  return crypto.createHash('sha256').update(material).digest();
}

function primaryKey(): Buffer {
  return deriveKey(env.SETTINGS_ENCRYPTION_KEY || env.JWT_SECRET);
}

function candidateKeys(): Buffer[] {
  const keys = [primaryKey()];
  if (env.SETTINGS_ENCRYPTION_KEY) keys.push(deriveKey(env.JWT_SECRET));
  return keys;
}

export function encryptJsonSecrets(secrets: Record<string, string>): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', primaryKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(secrets), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptJsonSecrets(payload: string | null): Record<string, string> {
  if (!payload) return {};
  const [ivHex, tagHex, dataHex] = payload.split(':');
  if (!ivHex || !tagHex || !dataHex) return {};
  for (const key of candidateKeys()) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
      return JSON.parse(plain.toString('utf8')) as Record<string, string>;
    } catch {
      // try next key
    }
  }
  return {};
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}
