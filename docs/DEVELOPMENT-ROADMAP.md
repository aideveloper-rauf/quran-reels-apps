# Development Roadmap & Task Checklist — AI Quran Reels Creator

> **Source Blueprint:** [AI_Quran_Reels_Creator_Blueprint_AI_Developer_Instructions.md](../.doc/AI_Quran_Reels_Creator_Blueprint_AI_Developer_Instructions.md)  
> **Architecture:** [SYSTEM-ARCHITECTURE.md](./SYSTEM-ARCHITECTURE.md)

---

## Phase 0 — Environment & Feasibility (Skeleton Complete)
- [x] Monorepo workspace (`apps/web`, `apps/api`, `packages/shared-types`)
- [x] `GET /api/v1/health` (API, MySQL 8.x, Object Storage R2 check)
- [x] `GET /api/v1/openapi.json` initial contract
- [x] `POST /api/v1/media/upload-intent` & `POST /api/v1/media/:mediaId/complete` R2 presigned flow
- [x] React + Vite + Tailwind Phase 0 status UI with RTL toggle
- [ ] Manual: Push to GitHub remote (`git push -u origin main`)
- [ ] Manual: Verify cPanel Node.js/MySQL/cron limits & configure Cloudflare R2 bucket

---

## Phase 1 — Core Foundation (Complete)
- [x] **1.1** MySQL 8.x (`utf8mb4`, InnoDB, UTC) migration runner & initial schema (`001_initial_schema.sql`):
  - `users`, `user_preferences`, `roles`, `user_roles`
  - `quran_editions`, `quran_surahs`, `quran_ayahs`, `quran_words` (immutable/versioned canonical records)
  - `translations`, `ayah_translations`, `reciters`, `recitations`
  - `projects`, `project_verses`, `media_assets`, `templates`
  - `alignment_jobs`, `word_timings`, `verification_reports`, `render_jobs`, `exports`, `audit_logs`
- [x] **1.2** Canonical Quran seed & validation script (114 Surahs metadata + sample verified edition/verses for dev, strictly labeled)
- [x] **1.3** Authentication & User module (`/api/v1/auth/register`, `login`, `logout`, `refresh`, `GET /api/v1/me`, `PATCH /api/v1/me/preferences`) with Argon2id + short-lived JWT + refresh rotation + ownership/RBAC middleware
- [x] **1.4** Read-only Quran Library API (`/api/v1/quran/editions`, `surahs`, `surahs/:surahNumber/ayahs`, `search`) + Admin edition management (`/api/v1/admin/editions`) with audit logging
- [x] **1.5** Frontend Auth (Register/Login), Navigation Shell, Quran Library Explorer (RTL Arabic + search), and Admin Edition Status view
- [x] **1.6** Typechecks, build, and automated API tests for Auth & Quran integrity

---

## Phase 2 — Audio & Word-Level Alignment PoC (Complete)
- [x] **2.1** Reciters & Recitations API (`/api/v1/reciters`, `/api/v1/recitations`, `/api/v1/recitations/upload-intent`)
- [x] **2.2** Python `workers/alignment-worker` HTTP contract (`/align`) with confidence scoring & token order validation
- [x] **2.3** Alignment job endpoints (`POST /api/v1/projects/:projectId/alignment`, `GET /api/v1/alignment/:jobId`, `POST /api/v1/alignment/:jobId/corrections`)
- [x] **2.4** Frontend Word Timing Correction & Confidence Review UI (canonical Arabic tokens strictly read-only)

---

## Phase 3 — Video Rendering PoC & Cleanup (Complete)
- [x] **3.1** `workers/render-worker` using FFmpeg + Arabic shaping (`libass`/HarfBuzz) for 1080×1920 9:16 MP4 (30–180s)
- [x] **3.2** Deterministic Verification & Export Gate (`verification_reports`)
- [x] **3.3** Render job queue polling (`POST /api/v1/projects/:projectId/render`, `GET /api/v1/render-jobs/:jobId`, `GET /api/v1/exports/:exportId/download`)
- [x] **3.4** Idempotent media expiry & cleanup cron job (`infrastructure/cron/`)

---

## Phase 4 — MVP Studio (Complete)
- [x] **4.1** Template library (`GET /api/v1/templates`, `GET /api/v1/templates/:templateId`) with safe margins & highlight presets
- [x] **4.2** Translation catalog & attribution checks (`GET /api/v1/translations`)
- [x] **4.3** Guided 9-step Reel Creation Wizard + Project / Temporary Media / Exports management (`GET /api/v1/media`, `DELETE /api/v1/media/:mediaId`, `GET /api/v1/exports`)

---

## Phase 5 — Beta Readiness & Hardening (Complete)
- [x] **5.1** Multiple reciters & multilingual UI (`i18n` EN/AR RTL dictionary in `apps/web/src/i18n/translations.ts`)
- [x] **5.2** Global API rate limiting, concurrent render fair-use limits, account export/delete (`GET /api/v1/me/export`, `DELETE /api/v1/me`), and admin job/audit monitoring
- [x] **5.3** Security & backup/restore runbooks (`docs/SECURITY-AND-PRIVACY.md`, `docs/HOSTING-AND-DEPLOYMENT.md`)

---

## Phase 6 — Public Launch & Operations
- [ ] **6.1** Production monitoring, fair-use quotas, and abuse reporting
- [ ] **6.2** Complete OpenAPI documentation & operational runbooks

---

## Phase 7 — Mobile Apps (React Native + Expo)
- [ ] **7.1** Shared `/api/v1` client & auth flow for iOS and Android
- [ ] **7.2** Native media picker, resumable uploads, push notifications, and mobile preview
