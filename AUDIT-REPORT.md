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

## 1b. Round 3: Studio bugs, WYSIWYG editor and 4K rendering

| # | Area | Problem found | Fix |
|---|------|---------------|-----|
| R1 | Recitation step | Selecting a library recording always failed with "Incompatible or incomplete coverage". **Root cause:** full-Surah library files were stored with the Ayah range 1–1. The upload forms take a manual range, and neither the forms nor the API checked it against the Surah's real Ayah count. 11 seeded catalogue entries also have **no audio file** at all. | Migration `009` repairs the stored ranges (for example 112 → 1–4, 1 → 1–7, 114 → 1–6). All 3 upload paths now validate the range against `quran_surahs.ayah_count` and accept `fullSurah`. The admin upload has a "Full Surah recording" toggle (on by default). The list shows a coverage badge on every recording ("Covers your verses" / "Partial" / "Different verses" / "No audio file") and sorts matches first. A new `AUDIO_FILE_AVAILABLE` check was added, and the message now names the problem, e.g. *"This recording covers Surah 1:1–7, but your project needs Surah 112:1–4…"* |
| R2 | Render ≠ editor | The editor preview was 248 px wide and scaled fonts by hand-tuned factors (×0.88, ×0.8, ×0.75). The renderer used `width/288` and forced a 24 px minimum on translations. Text sizes and positions therefore never matched. | New shared package **`@quran-reels/scene`**: one deterministic HTML/CSS renderer used by the editor, the Design preview and the render worker. All geometry is in canvas-relative units, so 248 px, 1080p and 4K are exact proportional copies (tested). |
| R3 | Missing in MP4 | Decorative elements (Bismillah banner, Surah header, dividers, progress bar, reciter badge, arch, waveform) and particles showed in the editor but were **never drawn** by the browser renderer. | Rendered by the shared scene engine. |
| R4 | Fonts | The editor loaded fonts from Google; the renderer embedded 6 TTFs, so the two used different font files. | 24 families are self-hosted via `@fontsource` (Arabic, Urdu, Hindi, Tamil, Latin), and editor and renderer load **the same files**. The Google Fonts request is gone, and the CSP is updated. |
| R5 | Undo | Undo/redo restored only timeline tracks/clips, never design changes. | History now includes the design (50 steps), with Ctrl/Cmd+Z and Shift+Z/Y. Slider bursts are coalesced into one undo step. |
| R6 | API | Creating or patching a project with an unknown translation or template → 500 (foreign-key error). Invalid design JSON on save → 500. | Translation and template IDs are validated (400). Foreign-key and zod errors are mapped to 400 responses globally. |
| R7 | Login | The form was top-aligned. | Centred horizontally and vertically (also the recovery pages). |
| R8 | `.env` | Concern that secrets could reach the browser. | Vite is pinned to `envDir=apps/web` and the `VITE_` prefix only. The production bundle was scanned for every root `.env` value: **none present**. |

**New editor capabilities (CapCut/Canva-style):**
- **Canvas editing:**
  - Select a layer by clicking it, then drag to move.
  - **Corner handles** resize text and elements; for Arabic and translation they change the real font size.
  - **Side handles** set the text-box width, and the **rotate handle** snaps to 45° (Shift = 15°).
  - The layer snaps to the centre lines, with guides shown.
  - **Shortcuts:** arrow keys nudge, Delete, Ctrl+D duplicate.
  - A floating toolbar offers duplicate, forward, backward and delete.
  - You can drag-and-drop elements from the library onto the canvas.
  - The canvas resizes to fill the available space.
- **Layer inspector:**
  - Font family (24 fonts), size (with "≈px @1080" hint), bold, italic and alignment.
  - Line height, letter spacing and text-box width.
  - Colour, gradient fill, outline, shadow, glow and background panel.
  - 10 text-style presets, rotation and opacity.
  - Word-highlight effect (6 effects) and its colour.
  - Badge size and colours; element colour, size, rotation, flip, entrance animation and appear/disappear times.
  - Custom text content plus in/out animations.
  - The Quran text itself stays locked.
- **Asset library:** 22 vector shapes, Islamic ornaments, frames, dividers and stickers (all recolourable); 6 text presets; 7 one-click looks; 7 Ayah transitions with adjustable duration; 8 colour filters (previewed on your background); vignette, blur, particles and safe-zone guides.
- **Animations and transitions** are computed from the timestamp, so the MP4 matches the preview frame-for-frame. Frame 0 always shows the first Ayah fully, because it is the social thumbnail.

**Renderer: HD → 4K.**
- **Output sizes:** 720p, 1080p, 1440p (2K) and **2160p (4K, 2160×3840)**. 2K/4K requires the `export_4k` permission (the default `creator` role has it; enforced in the API).
- **How it works:** the overlay is one PNG per changed frame (animation windows sampled at the output fps). FFmpeg composites it as a single concat stream instead of N chained overlays.
- **Encoding:** x264 CRF 18–19, High profile, `+faststart`, Lanczos scaling; background blur and colour grade match the editor.
- **Verified:** real 1080×1920 and 2160×3840 MP4s rendered locally. A sample 4K frame (calligraphy, word highlight, elements, frame) checked visually.
- **Linux:** Chrome/Chromium paths added for servers.
- ⚠️ **Speed:** about 0.6 s per changed frame at 1080p and 1.1 s at 4K. A typical 60 s reel takes about 3 min at 1080p and 6 min at 4K, as a background job; parallel tabs can speed this up later.
- ⚠️ **Background parity:** the background video/image is composited by FFmpeg, so its blur and colour filter are a close match to the editor's CSS rather than pixel-identical. Text, elements, frames, vignette and particles are pixel-identical.

## 1c. Round 4: Step navigation, editor bugs, Layers, Design step, library pages

| # | Reported problem | Root cause | Fix |
|---|---|---|---|
| R9 | Back / Continue buttons move around between steps 1–6 | Each step rendered its own bar at the end of a scrolling page | One shared `StepActionBar` pinned to the bottom of the screen on all six steps (Back · step progress · Save Draft · Continue); completed steps in the stepper are clickable and save first |
| R10 | "Previous" buttons lose work | Back from Quran / Audio / Design / Editor navigated without saving | Back now saves the current step first (Editor, Design, Quran, Audio) |
| R11 | Editor "full view" opened the Render dialog | The Maximize button was wired to the export modal | Real full-screen preview (browser Fullscreen API) with play / seek; Esc exits |
| R12 | Quran Ayah text overlapping | Text is centred at a fixed point, so long Ayahs grew into the badge / translation | Deterministic auto-fit in the shared scene engine (same result in editor and MP4); can be turned off per project (`layout.autoFitText`) |
| R13 | Added elements "hidden", cannot find delete | Elements were always drawn *below* the Quran text, and the toolbar was clipped at the canvas edge | One layer stack for every layer (`layout.layerOrder`); new elements go on top; selection UI is no longer clipped; Delete in the Properties panel and in Layers |
| R14 | Delete key does nothing | Shortcuts only worked while the canvas had keyboard focus | Global editor shortcuts: Delete/Backspace, Ctrl+D, Ctrl+Z/Y, Esc, arrows |
| R15 | Space does not always play; arrows do not move the playhead | No Space handler (Space "clicked" the last focused button); playback required an audio file | Space toggles play anywhere; ←/→ = 1 frame (Shift = 1 s), ↑/↓ = previous / next Ayah, Home/End; smooth playback clock that also works before audio is attached |
| R16 | No canvas zoom | — | Zoom out / Fit / 50–300 % / zoom in, plus Ctrl + wheel |
| R17 | Shapes have only 4 resize handles | Only corner (uniform) scaling existed | 8 handles on shapes: corners scale, sides stretch width / height (`stretchX/Y`), rotate handle |
| R18 | No layer organisation | — | Layers panel (Editor and Design step): drag-and-drop restacking, front / back, show / hide, lock (click-through), duplicate, delete |
| R19 | Tool-rail buttons "not working" | They switched a tab that was hidden behind the Layer inspector | Each tool opens the panel it controls; Shape / Sticker add a new element every click |
| R20 | Canvas empty before sync | No word timings until Auto Sync | Preview spreads the canonical words over the duration so the real text is visible and stylable |
| R21 | 2K / 4K lost when reopening a project | Editor only accepted 720p / 1080p from saved settings | Accepts 1440p / 2160p |
| R22 | Templates, Media Library, My Exports pages | Legacy wizard / workspace screens | New pages built from the reference designs, on real data (see below) |

**New pages (real data, no placeholder numbers):**
- **Templates:** category tiles with counts, search, aspect filter, sort, grid / list, favourites, custom templates saved from the Design step, a live animated preview drawn by the scene engine, and "Use This Template".
- **Media Library:** uploads (multi-file, drag-and-drop, progress), built-in backgrounds, category tiles, search / sort, grid / list, preview panel (image / video / audio), rename, favourite, download, delete, and "Use in Project".
- **My Exports:** stat cards, status tabs, project / Surah / reciter / time filters, a table or grid, live progress polling, an inline player, download, share (native share sheet or copied private link), retry / cancel, favourites and bulk actions.

**API / DB:** migration `010_media_library_and_exports.sql` (media original name + favourite, export favourite); `GET /render-jobs` (render history with Surah range, reciter, format and export); `PATCH /media/:id` (rename / favourite, owner only); `PATCH /exports/:id` (favourite, owner only).

## 1d. Round 5: Step navigation reliability (full re-check)

| # | Reported / found | Root cause | Fix |
|---|---|---|---|
| R23 | Step 3 does not appear until a hard refresh | No error boundary: when a code-split page fails to download (app rebuilt / redeployed / hot-updated while the tab is open), React unmounted everything → blank screen | `lazyPage()` retries the download, then reloads once for the new build; `vite:preloadError` handled; an app-wide error boundary shows "Reload / Studio home" instead of a blank page |
| R24 | Continue "does nothing" right after arriving on a step | While a step was still loading its saved data, Continue counted as blocked; the warning was cleared a moment later | Step bar has a `loading` state ("Loading your project…"); a click during loading is queued and carried out when the data is ready |
| R25 | Back during loading could wipe data | Back saves first, and saving before the step loaded wrote an empty Ayah selection / empty recitation / default design over the project | Every step's save is skipped until its data has loaded |
| R26 | Elements added right after opening the editor disappeared | Edits made before the saved project finished loading were overwritten by the load | Editor and Design workspaces are covered by a loading screen until loaded (with Reload on failure) |
| R27 | Security headers missing on the HTML page and assets (nginx) | nginx drops server-level `add_header` in any `location` with its own `add_header` | Headers moved to `infrastructure/deploy/security-headers.conf`, included in every location; `index.html` sent `no-store` so new deploys are picked up |
| R28 | Auto Sync: "Alignment Failed – fetch failed" | The API sent audio to a separate Python alignment worker (`ALIGNMENT_WORKER_URL`, port 5050) that nothing starts; when it is not running the request fails | The same algorithm now also runs inside the API (`modules/alignment/local-aligner.ts`, a port of `workers/alignment-worker/server.py`). The worker is used when reachable, otherwise the built-in aligner (down worker remembered for 60 s). Object-storage audio is analysed through a signed URL. FFmpeg is located the same way everywhere (`lib/media-bin.ts`). Tested with generated speech audio and end-to-end in the browser |
| R37 | Render never starts (stays at 0%) | Rendering is done by `workers/render-worker`, which nothing started in development, so jobs waited forever | The worker writes a heartbeat; the API starts a worker itself when jobs are queued and none is alive (`lib/render-supervisor.ts`, on by default outside production, `RENDER_WORKER_AUTOSTART=true/false`). `npm run dev:worker` added. The Render dialog shows elapsed time and what is happening. Verified: job picked up in 2 s, 1080×1920 H.264/AAC MP4 with the new elements |
| R38 | Recitation shown as 0:30 while the audio is 0:52; editor cut at 30 s | Lengths were only measured for some upload paths (local files only, and the admin form value was trusted), otherwise 30 s was stored | One measuring helper (`lib/audio-probe.ts`, ffprobe on local files, R2 signed URLs or external URLs) used by every upload path; migration 011 + a one-time startup repair re-measured all recordings (6 of 11 corrected, e.g. Al-Fatihah 30.0 → 52.0 s); syncs made against a wrong length are flagged for re-sync; the editor stretches full-length clips to the real length; missing audio files are reported |
| R39 | Slow step-to-step loading | Every step re-downloaded unchanging data (Surahs, editions, translations, reciters, templates, full Surah text) and downloaded its page code on first visit | 10-minute in-memory cache for catalogue data (cleared on admin changes) and background preloading of all step pages: production build steps ready in 0.3–0.8 s (was 1–2.2 s), revisits ≈ 0.3 s |
| R40 | Al-Fātiḥah recitation starts with the Isti'ādha; its audio was assigned to Bismillāh | The Isti'ādha is not an Ayah (not in the Mushaf), so it was not in the text to align | Project setting "Recitation starts with the Isti'ādha" (Step 4): Auto Sync aligns it as placeholder words that are never stored, and the video shows it as an intro before Ayah 1 (no Ayah badge). Ayah boundaries now snap to real pauses: Al-Fātiḥah Ayah starts within ~0.1 s of the audio's pauses (Bismillāh 0.10 → 6.42 s) |
| R41 | Editor selection handles showed through the Render window | Selection UI was raised above dialogs | Canvas creates its own stacking context; dialogs on top; the Render window preview shows the real composed frame; duration label fixed for > 60 s |

**End-to-end test** (`npm run test:e2e -- <baseUrl> <email> <password> <projectId>`, `scripts/e2e-smoke.mts`): drives real Chrome through the landing page, login, every studio section, steps 1→6 with Continue, 6→1 with Back, step-number jumps, and editor actions (add / delete with keyboard, Space playback, full view, Layers, export dialog), without page reloads, and fails on any JavaScript error or failed request. Result: **31/31 passed, 0 errors, 0 failed requests.** The stale-build case was reproduced against a production build by deleting a page chunk: the app reloaded once and then showed the recovery screen instead of a blank page.

## 1e. Round 6: Design step, asset library, AI design, logo

| # | Reported / found | Root cause | Fix |
|---|---|---|---|
| R29 | Step 5 → 6 blocked; logo upload gave "Invalid project update payload" | The logo was stored as raw image data (often > 500 KB), so every design save, and therefore Continue, failed | Logos are resized to ≤ 512 px and re-encoded in the browser; save errors now name the field |
| R30 | Logo size not adjustable | No size / shape options | Logo size (0.3–6×), shape (circle / rounded / square / original), opacity; watermark opacity and 6 positions; rendered identically in the MP4 |
| R31 | Quick Actions: Shape always added one rectangle | Each action inserted one fixed element | Asset picker (Shapes 34, Islamic 21, Frames 7, Dividers 7, Stickers 8, Icons 132 from Lucide (ISC), text presets & styles, 20 Qur'anic du'as + dhikr, 5 timers, image / video backgrounds) |
| R32 | Du'a text accuracy | – | Qur'anic du'as are stored as references (Surah:Ayah + word range) and inserted from the canonical database text with the reference |
| R33 | Adding a du'a + meaning kept only one | Design-page "add element" used a stale snapshot | Functional state update |
| R34 | "Generate with AI" did nothing useful (and overwrote the layout) | It applied one fixed preset | `POST /projects/:id/design/ai` uses the admin-configured AI providers (OpenAI / Anthropic / Gemini / Groq / OpenAI-compatible, priority fallback); the model may only choose real option ids, every value is re-validated; a built-in designer answers when no provider works. Suggestions merge into the design (positions, layers, logo kept) with one undo step |
| R35 | AI alignment silently disabled | The Whisper aligner decrypted provider keys with the old JWT-derived key | Uses the dedicated secrets key |
| R36 | Design page columns misaligned; thin configuration | – | Equal-height columns down to the Template Library; Design Configuration rebuilt: 8 layout presets, all 22 frames drawn by the engine, frame colour / width / radius / inset, canvas tint, positions and widths, full Quran / translation text styling (fonts, size, weight, colour, gradient, stroke, glow, panel, presets), highlight effects + timing offset, badge styling, font pairings, 10 colour palettes, looks, transitions, filters, platform presets, 720p–4K, fps, lock-all, copy / paste design |

New engine features (identical in editor and MP4): text, timer (elapsed / countdown / ring / bar / Ayah counter) and icon elements; frame overrides; colour tint; logo options; word-highlight offset. Tests: 14 scene-engine tests (3 new).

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
- `npm test`: **49/49 pass** (34 API + 15 scene-engine tests for size parity, determinism, verbatim Quran tokens, injection safety, frame timing, elements, thumbnail frame, Ayah auto-fit, layer order, lock / stretch), including:
  - `security.test.ts`: guards, path traversal, forged and `alg=none` JWTs, a DB-revoked identity, malformed JSON.
  - `account-flows.test.ts` (DB-backed): HttpOnly cookie, rotation and multi-tab grace, settings PATCH preservation, no enumeration, single-use reset that revokes sessions, email verification, change password.
- Cookie session verified end to end through the Vite proxy.
- `npm run build`: passes.
- Live smoke test against local MySQL: register, then `/me` (roles + permissions), user → `/admin/settings` = **403**, wrong password = 401, correct password = 200, PATCH a project with a foreign media id = **400 `RESOURCE_NOT_ACCESSIBLE`**, then delete the account and confirm its token is rejected. The throwaway account was deleted afterwards.
- ⚠️ Add DB-backed tests for the align → verify → render path. These need the alignment worker and FFmpeg in CI.

---

## 6. Go-live checklist

1. `NODE_ENV=production`, a 64-character random `JWT_SECRET`, a separate random `SETTINGS_ENCRYPTION_KEY`, `APP_PUBLIC_URL=https://your-domain`, `CORS_ORIGIN=https://your-domain`, `STORAGE_DRIVER=r2` with R2 credentials, and `TRUST_PROXY=true` behind a proxy. Serve the web app and `/api` from the **same site** so the SameSite=Strict cookie works (see `infrastructure/deploy/nginx.conf.example`).
2. `npm run build`, then run the migrations (`db:migrate`) and the seed. Run the render worker as a service (`infrastructure/deploy/quran-reels-render-worker.service.example`) or set `RENDER_WORKER_AUTOSTART=true` so the API starts it. Copy `infrastructure/deploy/security-headers.conf` to `/etc/nginx/snippets/quran-reels-security-headers.conf` before reloading nginx.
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
