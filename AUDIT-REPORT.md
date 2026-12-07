# Production Readiness Audit — AI Quran Reels Creator

**Date:** 2026-12-07  **Scope:** `apps/api`, `apps/web`, `packages/shared-types`, `workers/render-worker`, `workers/alignment-worker`, `infrastructure/`  **Baseline commit:** `50be8b8`

Status legend: ✅ Fixed · ⚠️ Open (recommendation) · ℹ️ Informational

> **Round 2 update:** the open items from the first pass are now resolved: password reset, email verification, HttpOnly cookie sessions, enforcement of the access settings and the AI-alignment permission, a dedicated encryption key, the zod 4 upgrade, code-splitting, the simulated-training label, legal contact details, and deployment configs. The only remaining items are operational: §3.4 (clean up `.env`) and §6 (deploy steps).

---

## 1. Executive summary

The codebase was already in reasonable shape. Every API route that should require sign-in does. Passwords are hashed with Argon2id. Refresh tokens are rotated and only their hashes are stored. SQL is fully parameterised. Admin routes sit behind `requireAuth + requireRole('admin')`. Provider API keys are AES-256-GCM encrypted at rest and only ever returned masked (`••••••abcd`). No secrets are committed: `.env` is git-ignored and never appeared in history, and the source contains no hardcoded keys.

The audit still found **several issues that block a production launch**. The most serious:

| # | Severity | Issue | Status |
|---|----------|-------|--------|
| S1 | **High** | Cross-user IDOR: a user could attach **another user's private recitation or media** to their own project, and the render worker would then burn it into a video. | ✅ |
| S2 | **High** | Suspended users and revoked admins kept their access until the JWT expired (up to 1 h), because roles were read from the token. Refresh sessions were not revoked either. | ✅ |
| S3 | **High** | Admin "Test LLM" and "Fetch models" sent the **stored decrypted API key to any `endpointUrl`** in the request, so an admin session or an XSS on one could exfiltrate every provider key. | ✅ |
| S4 | **High** | Overlay HTML/CSS for the headless browser (running with `--no-sandbox`) interpolated user-controlled colours, positions and `logoUrl` without sanitising them, which allowed HTML/CSS injection. | ✅ |
| S5 | Medium | The role **permissions** matrix in the Admin Panel was cosmetic: it was stored but never enforced. | ✅ (enforcement framework + `upload_custom_audio`; see §3.3) |
| S6 | Medium | No dedicated brute-force protection on login/register (shared 120 req/15 min limiter). | ✅ |
| S7 | Medium | The admin "allow self-registration" switch had no effect. | ✅ |
| S8 | Medium | Admin "import local folder" could read **any directory on the server**. | ✅ |
| S9 | Medium | Local storage path resolver could resolve outside its root (for example `../../x` became `//x`, an absolute path). | ✅ |
| S10 | Medium | Render jobs were not claimed atomically, so two workers could render the same job. | ✅ |
| S11 | Low | Public `/health` leaked raw MySQL driver errors (host and user names). | ✅ (generic in production) |
| S12 | Low | 50 MB JSON body limit on every route (DoS surface). | ✅ (15 MB global, 75 MB admin only) |
| S13 | Low | No way to create the first admin except raw SQL. | ✅ (`db:create-admin` CLI) |
| S14 | Low | Masked key fragments and `hasApiKey` flags were persisted into the plain `value_json` column. | ✅ |
| S15 | Low | User suspension and permission changes were not audit-logged. | ✅ |

On the **UI/UX** side, the main defect was that **refreshing any Studio page logged the user out**: the router redirected to `/login` before the saved session finished loading, and deep links were lost. The footer also had fake Terms, Privacy and social links. Both are fixed (see §4).

---

## 2. Architecture reviewed

- **API**: Express 4 modular monolith at `/api/v1` with 14 routers, MySQL 8 (`mysql2`), Cloudflare R2 (S3 presigned URLs), and a local-disk driver for development only.
- **Web**: React 19 + Vite + Tailwind 4 + React Router 7. The public landing page lives at `/`, auth at `/login` and `/register`, and the authenticated Studio at `/app/studio/*`.
- **Workers**: FFmpeg + headless Chrome render worker, and a Python alignment worker bound to `127.0.0.1`.
- **Auth model**: short-lived HS256 access JWT (Bearer) plus a rotating opaque refresh token (SHA-256 hashed in the DB). Roles are `admin`, `moderator`, `editor`, `creator` and `user`, with per-role permissions in `role_permissions`.

---

## 3. Security findings and fixes

### 3.1 Authentication & sessions
| Item | Finding | Action |
|---|---|---|
| Role freshness | `requireAuth` trusted the `roles` claim in the JWT. | ✅ `apps/api/src/middleware/auth.ts` now resolves `is_active`, roles and permissions **from the DB** on every request, with a 15 s cache. Role edits, suspensions and deletions invalidate the cache immediately. |
| Suspension | `PATCH /admin/users/:id/status` only flipped `is_active`. | ✅ It now revokes all refresh tokens, invalidates the cache, writes an audit log entry and returns 404 for unknown users. |
| JWT algorithm | Not pinned. | ✅ Sign and verify use `HS256` only (`alg=none` and foreign-secret tokens are rejected; covered by tests). |
| Brute force | Login shared the general auth limiter. | ✅ New per-IP limiter of **10 failed attempts per 15 min** on `/auth/login` and `/auth/register` (`skipSuccessfulRequests`). |
| Proxy IPs | Behind Nginx or Cloudflare all users share one IP, which breaks rate limiting and audit logs. | ✅ New `TRUST_PROXY` env var. |
| Production config | Only the `dev-only` JWT prefix was checked. | ✅ Production now also requires 32+ characters and warns on a localhost `CORS_ORIGIN` or the local storage driver. |
| Self-registration toggle | Ignored. | ✅ `POST /auth/register` returns `403 REGISTRATION_CLOSED` when an admin disables it. |
| Last admin | An admin could delete their own account and leave no admin. | ✅ Blocked (`LAST_ADMIN`). |
| Token storage | Tokens were kept in `localStorage`, so any XSS could steal them. | ✅ The refresh token is now an `HttpOnly; SameSite=Strict; Secure` (in production) cookie scoped to `/api/v1/auth`, and the access token lives only in memory. Browsers opt in with `X-Auth-Transport: cookie`; mobile/API clients still get the token in the body. Old `localStorage` sessions are migrated once, then deleted. Refreshes are serialized across tabs with the Web Locks API. Reusing a token more than 60 s after rotation revokes the whole session (theft detection). |
| Email verification / password reset | Not implemented, and SMTP sent no mail. | ✅ Real SMTP sending via nodemailer, using the Admin Panel SMTP settings and logging every send to `smtp_delivery_logs`. New endpoints: `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`, `/auth/resend-verification` and `/auth/change-password`, with pages `/forgot-password`, `/reset-password` and `/verify-email`. Tokens are single-use, stored hashed, and expire (1 h reset / 48 h verify). Forgot-password returns the same response whether or not the account exists (no user enumeration). A reset signs out every session; a password change signs out all other sessions. Email endpoints are rate-limited to 5 per hour per IP. Without SMTP in development, email links are printed to the API console. |

### 3.2 Authorization / IDOR
- ✅ `POST /projects` and `PATCH /projects/:id` now verify that `recitationId` is a public library recitation or the caller's own upload, and that `backgroundMediaId` is owned by the caller and not deleted (`RESOURCE_NOT_ACCESSIBLE`).
- ✅ `POST /projects/:id/alignment` and `/alignment/start` apply the same recitation-ownership rule.
- ✅ The render worker query joins media and recitations only when they belong to the project owner (defence in depth).
- ℹ️ Verified that projects, editor, verification, rendering, exports, media and reciter stream URLs all scope queries by `user_id`.

### 3.3 Privileges (RBAC)
- ✅ New `requirePermission(perm)` middleware, with permissions resolved from `role_permissions` and falling back to `DEFAULT_ROLE_PERMISSIONS`. There is now one shared definition.
- ✅ `upload_custom_audio` is enforced on `POST /recitations/upload-intent` and `/recitations/extract-from-video`.
- ✅ `/me` and the login response now include `permissions` for UI gating.
- ✅ Role and permission writes are validated against the known permission list and audit-logged.
- ✅ `use_ai_alignment` is enforced on alignment start, run and retry. New sign-ups get the configurable `users_access.defaultRole` (default `creator`; `admin` is never allowed). Migration `008` upgrades existing accounts that only had `user` to `creator`, so nobody loses access they had before.
- ℹ️ `export_4k` stays reserved: the renderer only outputs 720p/1080p, so there is no 4K feature to gate yet.
- ✅ Every `users_access` / `general` setting is now enforced, with a 15 s cache that is cleared on save:
  - `allowSelfRegistration`
  - `requireEmailVerification`: login returns `403 EMAIL_NOT_VERIFIED` with a resend option. Existing accounts are grandfathered as verified.
  - `maxProjectsPerUser`: project create and duplicate return `403 PROJECT_LIMIT_REACHED`.
  - `sessionTimeoutHours`: a sliding idle timeout on refresh tokens.
  - `defaultRole`
  - `maintenanceMode`: non-admin API calls get `503 MAINTENANCE_MODE` and registration is paused; admins keep full access.

### 3.4 Secrets & admin panel ("never show hardcoded keys")
- ✅ No hardcoded keys in source or git history (scanned for common key formats, `password=` and `apiKey=` literals).
- ✅ Keys are AES-256-GCM encrypted in `system_settings.encrypted_secrets_json`. The API only returns `hasApiKey` and `maskedKey` (last 4 characters), and the UI never receives a full key.
- ✅ Masked fragments are no longer written into the plain `value_json` column.
- ✅ A stored key is only sent to the **endpoint host saved with that provider** (`ENDPOINT_MISMATCH` otherwise). To test a new host, the admin has to re-enter the key.
- ✅ New `SETTINGS_ENCRYPTION_KEY` (shared module `src/lib/secrets.ts`). Decryption falls back to the legacy `JWT_SECRET`-derived key, so existing stored keys keep working and are re-encrypted with the new key on the next save.
- ⚠️ The root `.env` holds live `MISTRAL_API_KEY` (twice) and `GROQ_API_KEY` values that **no code reads**, because keys are managed in the Admin Panel. Remove them from `.env`, and rotate them if the file was ever shared.

### 3.5 Injection / file handling
- ✅ The overlay renderer now whitelists CSS colours (hex, rgb(a), hsl(a) and named colours), clamps every numeric style value, and only accepts `data:image/...;base64` or `https:` logo URLs.
- ✅ `resolveLocalObjectPath` normalises backslashes, drive letters, `..` and leading slashes, and throws if the result escapes the storage root (covered by tests).
- ✅ Admin folder import is restricted to `RECITATION_IMPORT_ROOT` (default `<repo>/.doc/quran`) and no longer echoes server paths.
- ✅ Malformed JSON returns `400 INVALID_JSON` and oversized bodies return `413`, instead of a 500.
- ℹ️ FFmpeg and ffprobe are invoked with `execFile`/`spawn` argument arrays (no shell). SQL is fully parameterised.
- ✅ / ⚠️ The headless Chrome runs with `--no-sandbox`. `infrastructure/deploy/quran-reels-render-worker.service.example` runs it as a dedicated user with `ProtectSystem=strict`, `PrivateTmp`, `PrivateDevices` and CPU/memory limits. Also block its access to your internal network at the firewall.

### 3.6 Dependencies (`npm audit --omit=dev`)
- 41 advisories (1 critical, 6 high). **Almost all come from `apps/mobile` (Expo tooling: `tar`, `@xmldom/xmldom`, `cacache`, `image-size`)**, which is not part of the web or API deployment.
- ✅ Upgraded to **zod 4.6.7**. This caught a real regression: zod 4 applies `.default()` inside `.partial()`, which would have reset every project setting on a one-field PATCH. It is fixed with a defaults-free `ProjectSetupSettingsPatchSchema` and covered by an integration test.
- ✅ `nodemailer` is on **10.6.4** (patched).
- ℹ️ After round 2, every remaining high/critical advisory (`tar`, `@xmldom/xmldom`, `cacache`, `image-size`, `@expo/cli`, and the `postcss` copy under `@expo/metro-config`) is inside the **Expo mobile tooling only**. The web build uses a patched `postcss@8.5.34`. Upgrade Expo when the mobile app is revived.

### 3.7 Integrity / honesty
- ℹ️ **AI model training is simulated.** `POST /admin/settings/training/start` produces synthetic loss/F1/WER curves from stored word-timing confidence; no model is trained. ✅ Both the job log and the Admin UI now say so, with a "Simulated calibration — no real model training" badge.

---

## 4. UI/UX findings and fixes

| Area | Finding | Status |
|---|---|---|
| Session restore | A page refresh on any `/app/studio/*` route redirected to `/login` before `/me` resolved, then back to `/app/studio`, losing the page and `?projectId=`. | ✅ `authReady` gate with a "Restoring your session…" loader. |
| Return-to after login | Users always landed on the Studio home. | ✅ `/login` returns to the originally requested `/app/...` URL (only in-app paths are allowed, so there is no open redirect). |
| Sign-in / Sign-up form | No `<label for>`, no autocomplete hints, no password confirmation, generic network errors, and styling that didn't match the brand. | ✅ Rebuilt `AuthPanel`: accessible labels, `autocomplete`, show/hide password, strength meter, confirm password, `role="alert"` errors, and the brand palette. |
| Account self-service | No way to export data or delete the account from the UI, although the API supports both. | ✅ "Download my data" and "Delete account" (requires typing `DELETE`). |
| Admin panel discoverability | Every user saw "Settings" containing an "Admin Access Required" lock. | ✅ "Account & Settings" for everyone, plus an **"Admin Panel"** nav item **only for admins** (the server-side RBAC still guards every admin API). |
| Footer | Terms, Privacy and Content Policy pointed to `#about`, social icons to `#top`, and links used the obsolete `/studio?tab=`. | ✅ New `/privacy`, `/terms` and `/content-policy` pages. Social icons render only when `VITE_SOCIAL_*` URLs are configured, and links now target `/app/studio?section=...`. |
| SEO | The sitemap listed auth-only `/studio`, and `robots.txt` allowed crawling of private app routes. | ✅ `robots.txt` disallows `/app/` and the sitemap lists the public pages. |
| Dead code | About 230 lines of the legacy `StudioShell` in `App.tsx` were never routed. | ✅ Removed. `src/i18n/translations.ts` is now unused (kept for future i18n). |
| Bundle size | A single 945 kB JS chunk (242 kB gzip). | ✅ Studio pages are code-split with `React.lazy`. The landing-page bundle is now **354 kB (108 kB gzip)**. |
| Password recovery UX | There was no "Forgot password?" flow. | ✅ Forgot / reset / verify pages, a "Forgot password?" link, resend verification, and change password in Account & Settings. |
| Legal copy | The new legal pages are a sensible baseline. | ✅ A contact address comes from `VITE_CONTACT_EMAIL`. ⚠️ Have the owner or legal counsel review the wording. |
| i18n / RTL | The Studio UI is English-only. | ⚠️ Future work. |

---

## 5. API functional review

All routes were read and checked for auth, ownership, validation and error handling:

| Module | Routes | Notes |
|---|---|---|
| auth | register, login, refresh, logout | ✅ hardened (see §3.1) |
| users | `/me`, preferences, export, delete, abuse report, studio summary | ✅ permissions in `/me`, last-admin guard |
| quran / translations / templates | public read-only | ℹ️ OK, rate-limited |
| projects | CRUD and duplicate | ✅ IDOR fix |
| reciters / recitations | list, upload-intent, complete, stream, delete, extract-from-video | ✅ permission enforced; owner checks verified |
| alignment | start, get, corrections, retry-ayah, latest | ✅ recitation ownership fix |
| verification | verify, validate-verses / recitation / design | ℹ️ owner-scoped |
| editor | get, save, export-validate | ℹ️ owner-scoped |
| rendering | render, job status, cancel, retry, exports, download | ℹ️ owner-scoped. ✅ atomic worker claim |
| media | list, upload-intent, complete, delete, stream-url, local dev endpoints | ✅ path containment. Local endpoints are disabled in production |
| admin | editions, jobs, audit logs, health, settings, SMTP test, training, LLM test/models, sync test, imports, recitations, users, roles | ✅ see §3.3–3.5 |

**Verification performed**
- `npm run typecheck`: passes (shared-types, api, web).
- `npm test`: **31/31 pass**, including:
  - `security.test.ts`: guards, path traversal, forged and `alg=none` JWTs, a DB-revoked identity, malformed JSON.
  - `account-flows.test.ts` (DB-backed): HttpOnly cookie, rotation and multi-tab grace, settings PATCH preservation, no enumeration, single-use reset that revokes sessions, email verification, change password.
- Cookie session verified end to end through the Vite proxy.
- `npm run build`: passes.
- Live smoke test against local MySQL: register, then `/me` (roles + permissions), user → `/admin/settings` = **403**, wrong password = 401, correct password = 200, PATCH a project with a foreign media id = **400 `RESOURCE_NOT_ACCESSIBLE`**, then delete the account and confirm its token is rejected. The throwaway account was deleted afterwards.
- ⚠️ Add DB-backed tests for the align → verify → render path. These need the alignment worker and FFmpeg in CI.

---

## 6. Go-live checklist

1. `NODE_ENV=production`, a 64-character random `JWT_SECRET`, a separate random `SETTINGS_ENCRYPTION_KEY`, `APP_PUBLIC_URL=https://your-domain`, `CORS_ORIGIN=https://your-domain`, `STORAGE_DRIVER=r2` with R2 credentials, and `TRUST_PROXY=true` behind a proxy. Serve the web app and `/api` from the **same site** so the SameSite=Strict cookie works (see `infrastructure/deploy/nginx.conf.example`).
2. `npm run build`, then run the migrations (`db:migrate`) and the seed.
3. Register your own account on the website, then run `npm --workspace=@quran-reels/api run db:create-admin -- you@domain.com`, then sign out and back in to see **Admin Panel**.
4. In Admin Panel → AI & LLM, enter provider keys (they are stored encrypted and shown masked). Remove the unused keys from `.env`.
4b. In Admin Panel → SMTP, configure and enable SMTP so password-reset and verification emails are delivered. Optionally turn on "Require email verification".
5. Use `infrastructure/deploy/nginx.conf.example` for HTTPS, HSTS, CSP (add your R2 host), immutable asset caching and SPA fallback, and the systemd unit examples for the API and render worker.
6. Run the render worker in an isolated container. Keep the alignment worker on localhost only.
7. Set `VITE_CONTACT_EMAIL` (and optionally `VITE_SOCIAL_*`) before `npm run build`, and have the legal pages reviewed.

---

## 7. Files changed in this audit

**API:** `src/middleware/auth.ts`, `src/app.ts`, `src/config/env.ts`, `src/database/mysql.ts`, `src/database/create-admin.ts` (new), `src/providers/object-storage/r2.ts`, `src/modules/{auth,users,projects,alignment,reciters}/*.router.ts`, `src/modules/admin/admin{,-advanced}.router.ts`, `tests/security.test.ts` (new), `package.json`, `.env.example`.
**Shared:** `packages/shared-types/src/index.ts` (`UserProfile.permissions`).
**Worker:** `workers/render-worker/src/{worker,overlay-renderer}.ts`.
**Web:** `src/App.tsx`, `src/components/AuthPanel.tsx`, `src/components/studio/StudioSidebar.tsx`, `src/components/home/FinalCtaAndFooter.tsx`, `src/pages/LegalPage.tsx` (new), `src/pages/Studio*Page.tsx`, `src/services/api.ts`, `src/vite-env.d.ts`, `public/{robots.txt,sitemap.xml}`, `.env.example`.

**Round 2:** `apps/api/src/lib/{secrets,settings,mailer}.ts` (new), `src/modules/auth/auth.router.ts` (rewritten), `src/middleware/auth.ts` (maintenance mode), `src/modules/{alignment,projects,users,admin}/*`, `tests/account-flows.test.ts` (new), `infrastructure/migrations/008_account_security.sql` (new), `infrastructure/deploy/*` (new), `packages/shared-types` (zod 4, `ProjectSetupSettingsPatchSchema`), `apps/web/src/pages/AccountRecoveryPages.tsx` (new), `src/services/api.ts` (cookie sessions), `src/App.tsx` (lazy routes, session restore), `src/components/AuthPanel.tsx`, `src/pages/LegalPage.tsx`, `src/components/studio/settings/ModelTrainingSettingsTab.tsx`.
