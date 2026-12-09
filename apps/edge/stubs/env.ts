/** Edge replacement for apps/api/src/config/env.ts: only the settings the Qurani.ai code reads. */
export const env = {
  NODE_ENV: 'production',
  QURANI_ENABLED: 'true',
  // Free, non-commercial app: Qurani.ai is on in production (product decision, 8 Dec 2026).
  QURANI_ALLOW_PRODUCTION: 'true',
  QURANI_API_BASE_URL: 'https://api.qurani.ai/gw/qh/v1',
  QURANI_TIMEOUT_MS: 8000,
  QURANI_CACHE_MAX_MB: 16,
} as const;
