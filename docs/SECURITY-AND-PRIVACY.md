# Security & Privacy Controls — AI Quran Reels Creator

## 1. Authentication & Session Security
- Passwords hashed with **Argon2id** (`argon2`).
- Short-lived JWT access tokens (`JWT_ACCESS_EXPIRES_SECONDS=900` default) paired with **SHA-256 hashed refresh-token rotation** (`refresh_tokens` table).
- `helmet` HTTP security headers and strict `CORS_ORIGIN` allowlist.
- Rate limiting: `60 req / 15 min` on `/api/v1/auth/*`, `300 req / 15 min` on `/api/v1/*`.
- Account data export (`GET /api/v1/me/export`) and account deletion (`DELETE /api/v1/me`).

## 2. Resource Ownership & RBAC
- Every project, media asset, alignment job, verification report, render job, and export endpoint enforces `user_id = req.authUser.userId`.
- Administrative endpoints (`/api/v1/admin/*`) require the `admin` role and record actions in `audit_logs`.

## 3. Temporary Media & Storage Security
- Private Cloudflare R2 bucket only; zero permanent public URLs stored in MySQL.
- Short-lived presigned PUT (10 min) and GET (5 min) URLs with random UUID object keys.
- No secrets in `VITE_*` frontend variables or git commits (`.env` is git-ignored).
- Automated expiry cleanup via [cleanup-expired.ts](../infrastructure/cron/cleanup-expired.ts).

## 4. Fair-Use Controls (Free Tier)
- Maximum `250 MB` upload size (`UploadIntentRequestSchema`).
- Duration bounded to `30–180` seconds.
- Maximum `2` concurrent active render jobs per user (`CONCURRENT_RENDER_LIMIT`).
