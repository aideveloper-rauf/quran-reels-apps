# Production Readiness Audit — AI Quran Reels Creator

**Date:** 2026-12-07  **Scope:** `apps/api`, `apps/web`, `packages/shared-types`, `workers/render-worker`, `workers/alignment-worker`, `infrastructure/`  **Baseline commit:** `50be8b8`

Status legend: ✅ Fixed in this audit · ⚠️ Open (recommendation) · ℹ️ Informational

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
| Token storage | Tokens are kept in `localStorage`, so any XSS can steal them. | ⚠️ Recommend moving the refresh token to an `HttpOnly; Secure; SameSite=Strict` cookie and keeping the access token in memory. |
| Email verification / password reset | Not implemented. SMTP is a connection test only and sends no mail. | ⚠️ **Required before a public launch**: forgot-password flow, email verification and real SMTP sending (for example nodemailer). |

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
- ⚠️ `use_ai_alignment` and `export_4k` are **not** enforced yet. The default `user` role (assigned at sign-up) does not include `use_ai_alignment`, so enforcing it today would block every new user. **Decision needed:** either assign new users the `creator` role (which matches the `users_access.defaultRole` setting) or add `use_ai_alignment` to `user`, then enforce it.
- ⚠️ The `users_access` settings `requireEmailVerification`, `maxProjectsPerUser`, `sessionTimeoutHours` and `defaultRole`, and `general.maintenanceMode`, are saved but not enforced.

### 3.4 Secrets & admin panel ("never show hardcoded keys")
- ✅ No hardcoded keys in source or git history (scanned for common key formats, `password=` and `apiKey=` literals).
- ✅ Keys are AES-256-GCM encrypted in `system_settings.encrypted_secrets_json`. The API only returns `hasApiKey` and `maskedKey` (last 4 characters), and the UI never receives a full key.
- ✅ Masked fragments are no longer written into the plain `value_json` column.
- ✅ A stored key is only sent to the **endpoint host saved with that provider** (`ENDPOINT_MISMATCH` otherwise). To test a new host, the admin has to re-enter the key.
- ⚠️ The encryption key is derived from `JWT_SECRET`, so rotating the JWT secret makes stored provider keys unreadable. Recommend a dedicated `SETTINGS_ENCRYPTION_KEY`.
- ⚠️ The root `.env` holds live `MISTRAL_API_KEY` (twice) and `GROQ_API_KEY` values that **no code reads**, because keys are managed in the Admin Panel. Remove them from `.env`, and rotate them if the file was ever shared.

### 3.5 Injection / file handling
- ✅ The overlay renderer now whitelists CSS colours (hex, rgb(a), hsl(a) and named colours), clamps every numeric style value, and only accepts `data:image/...;base64` or `https:` logo URLs.
- ✅ `resolveLocalObjectPath` normalises backslashes, drive letters, `..` and leading slashes, and throws if the result escapes the storage root (covered by tests).
- ✅ Admin folder import is restricted to `RECITATION_IMPORT_ROOT` (default `<repo>/.doc/quran`) and no longer echoes server paths.
- ✅ Malformed JSON returns `400 INVALID_JSON` and oversized bodies return `413`, instead of a 500.
- ℹ️ FFmpeg and ffprobe are invoked with `execFile`/`spawn` argument arrays (no shell). SQL is fully parameterised.
- ⚠️ The headless Chrome runs with `--no-sandbox`. Run the render worker in a locked-down container with no egress to the internal network.

### 3.6 Dependencies (`npm audit --omit=dev`)
- 41 advisories (1 critical, 6 high). **Almost all come from `apps/mobile` (Expo tooling: `tar`, `@xmldom/xmldom`, `cacache`, `image-size`)**, which is not part of the web or API deployment.
- ⚠️ `zod <4.6.6` (high, memory exhaustion on oversized collections) is a direct dependency. It is mitigated by the 15 MB body cap and `.max()` limits on arrays. Plan a migration to zod 4 (a breaking change).
- ⚠️ `postcss` advisory (build-time only).

### 3.7 Integrity / honesty
- ⚠️ **AI model training is simulated.** `POST /admin/settings/training/start` produces synthetic loss/F1/WER curves from stored word-timing confidence; no model is trained. ✅ The job log now says so explicitly. The Admin UI should label this feature "Calibration (simulated)" until a real training pipeline exists.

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
| Bundle size | A single 945 kB JS chunk (242 kB gzip). | ⚠️ Lazy-load Studio pages with `React.lazy` so the landing page loads faster. |
| Legal copy | The new legal pages are a sensible baseline. | ⚠️ **Have the owner or legal counsel review them** and add a contact address. |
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
- `npm test`: **30/30 pass**, including 6 new tests in `apps/api/tests/security.test.ts` covering permission/role guards, path traversal, forged and `alg=none` JWTs, a DB-revoked identity, and malformed JSON.
- `npm run build`: passes.
- Live smoke test against local MySQL: register, then `/me` (roles + permissions), user → `/admin/settings` = **403**, wrong password = 401, correct password = 200, PATCH a project with a foreign media id = **400 `RESOURCE_NOT_ACCESSIBLE`**, then delete the account and confirm its token is rejected. The throwaway account was deleted afterwards.
- ⚠️ Existing tests mostly assert 401s. Add DB-backed integration tests for the full create → align → verify → render path.

---

## 6. Go-live checklist

1. `NODE_ENV=production`, a 64-character random `JWT_SECRET`, `CORS_ORIGIN=https://your-domain`, `STORAGE_DRIVER=r2` with R2 credentials, and `TRUST_PROXY=true` behind a proxy.
2. `npm run build`, then run the migrations (`db:migrate`) and the seed.
3. Register your own account on the website, then run `npm --workspace=@quran-reels/api run db:create-admin -- you@domain.com`, then sign out and back in to see **Admin Panel**.
4. In Admin Panel → AI & LLM, enter provider keys (they are stored encrypted and shown masked). Remove the unused keys from `.env`.
5. Serve `apps/web/dist` with HTTPS, HSTS and a strict **Content-Security-Policy** at the web server, plus SPA fallback to `index.html`.
6. Run the render worker in an isolated container. Keep the alignment worker on localhost only.
7. Before opening to the public, implement **password reset and email verification** (§3.1), decide the default role / `use_ai_alignment` question (§3.3), and review the legal pages.

---

## 7. Files changed in this audit

**API:** `src/middleware/auth.ts`, `src/app.ts`, `src/config/env.ts`, `src/database/mysql.ts`, `src/database/create-admin.ts` (new), `src/providers/object-storage/r2.ts`, `src/modules/{auth,users,projects,alignment,reciters}/*.router.ts`, `src/modules/admin/admin{,-advanced}.router.ts`, `tests/security.test.ts` (new), `package.json`, `.env.example`.
**Shared:** `packages/shared-types/src/index.ts` (`UserProfile.permissions`).
**Worker:** `workers/render-worker/src/{worker,overlay-renderer}.ts`.
**Web:** `src/App.tsx`, `src/components/AuthPanel.tsx`, `src/components/studio/StudioSidebar.tsx`, `src/components/home/FinalCtaAndFooter.tsx`, `src/pages/LegalPage.tsx` (new), `src/pages/Studio*Page.tsx`, `src/services/api.ts`, `src/vite-env.d.ts`, `public/{robots.txt,sitemap.xml}`, `.env.example`.
