# System Architecture — AI Quran Reels Creator

> **Status:** Initial Architecture Specification (Pre-Phase 0 / Feasibility)  
> **Source Blueprint:** [AI_Quran_Reels_Creator_Blueprint_AI_Developer_Instructions.md](../.doc/AI_Quran_Reels_Creator_Blueprint_AI_Developer_Instructions.md)  
> **Last Updated:** 2026-11-29

---

## 1. Architectural Principles & Non-Negotiable Constraints

1. **Canonical Quran Integrity (Zero LLM Mutation):**
   - Arabic Quranic text is strictly read-only and served exclusively from versioned, approved editions in MySQL (`quran_editions`, `quran_surahs`, `quran_ayahs`, `quran_words`).
   - AI/ML components may assist with search, recitation-to-verse identification, forced alignment, and layout suggestions, **never** with generating, paraphrasing, or autocorrecting Quranic Arabic.
   - Every render must pass a deterministic **Verification & Export Gate** before becoming downloadable.
2. **Modular Monolith First:**
   - Start with a single modular Node.js + TypeScript REST API (`/api/v1`) and a React + Vite + TypeScript SPA.
   - No microservices, Kubernetes, Kafka, or vector databases in MVP.
   - Maintain strict internal module boundaries so future Android/iOS apps (React Native + Expo) consume the exact same `/api/v1` contracts.
3. **Temporary-by-Default Media Lifecycle:**
   - Large user media (videos, images, audio) and rendered MP4s are **never** stored in MySQL BLOBs or proxied through Node.js memory.
   - Browser/mobile clients upload directly to private S3-compatible object storage (Cloudflare R2 primary candidate) via short-lived presigned URLs.
   - Automated, idempotent cleanup jobs enforce retention windows (24h default for unfinished uploads, source media post-render, and standard exports; 72h for failed job inputs).
4. **Compute Separation (API vs. Heavy Processing):**
   - Lightweight API and static frontend can start on cPanel (if Node.js App Manager is supported) or a small Node host.
   - CPU/memory-intensive FFmpeg video rendering and Python/ML audio forced alignment run on a **separate processing worker**, coordinated via a MySQL-backed job queue initially (upgradable to Redis/BullMQ in Stage B/C).

---

## 2. High-Level System Topology

```mermaid
flowchart TB
    subgraph Clients["Clients (Web & Future Mobile)"]
        Web["React + Vite + TypeScript SPA<br/>(Tailwind CSS, RTL/i18n)"]
        Mobile["Future: React Native + Expo<br/>(iOS & Android)"]
    end

    subgraph Edge["API & Auth Layer (Node.js + TypeScript)"]
        API["Modular Monolith REST API (/api/v1)<br/>Zod Validation · OpenAPI · Rate Limits"]
    end

    subgraph Data["Persistent State & Private Media"]
        DB[("MySQL 8.x (utf8mb4, InnoDB)<br/>Canonical Quran · Users · Projects<br/>Job Queues · Verification Reports")]
        R2[("Private Object Storage (Cloudflare R2)<br/>uploads/ · renders/ · quarantine/")]
    end

    subgraph Workers["Processing Workers (Separate Host / Local Dev)"]
        Worker["Render & Verification Worker<br/>(Node.js + FFmpeg + Arabic Shaping/ASS)"]
        Aligner["Audio Alignment Service<br/>(Python Worker / HTTP Contract)"]
    end

    Web -->|HTTPS JSON| API
    Mobile -.->|HTTPS JSON| API
    Web -->|Presigned PUT/GET| R2
    API -->|Prepared Statements / ORM| DB
    API -->|Presigned URLs| R2
    Worker -->|Poll / Claim Jobs| DB
    Worker -->|Download Source / Upload Render| R2
    Worker -->|Forced Alignment Request| Aligner
```

---

## 3. Monorepo / Workspace Layout

Recommended repository structure to satisfy both web MVP and future mobile/worker separation:

```text
quran-reels-app/
├── .doc/                          # Original product & engineering blueprint
├── docs/                          # Living technical documentation (Section 17.6)
├── apps/
│   ├── web/                       # React + Vite + TypeScript SPA
│   └── api/                       # Node.js + TypeScript modular monolith (/api/v1)
├── workers/
│   ├── render-worker/             # FFmpeg composition, Arabic text shaping, export gate
│   └── alignment-worker/          # Python audio preprocessing & forced alignment service
├── packages/
│   └── shared-types/              # Shared Zod schemas, API contracts, project JSON types
└── infrastructure/
    ├── migrations/                # Versioned MySQL migrations & Quran seed scripts
    └── cron/                      # Idempotent media expiry & cleanup scripts
```

---

## 4. Backend Modular Monolith (`apps/api/src`)

Following Blueprint Section 5.1, the backend is organized into isolated domain modules behind `/api/v1`:

| Module | Responsibilities | Key Tables |
| :--- | :--- | :--- |
| `auth` & `users` | Registration, email verification, Argon2id hashing, session/token rotation, RBAC, preferences | `users`, `user_preferences`, `roles`, `user_roles` |
| `quran` | Read-only canonical Surahs, Ayahs, word tokens, editions, search (normalized index separate from canonical text) | `quran_editions`, `quran_surahs`, `quran_ayahs`, `quran_words` |
| `translations` | Attributed translation catalogs and Ayah-level translations | `translations`, `ayah_translations` |
| `reciters` & `recitations` | Reciter profiles, Qira'at/reading metadata, licensed audio refs, user upload metadata | `reciters`, `recitations` |
| `media` | Presigned upload intents, file signature/MIME validation, quarantine status, expiry tracking | `media_assets` |
| `templates` | Versioned 9:16 templates (safe margins, Arabic/translation regions, highlight styles, fonts) | `templates` |
| `projects` | Project CRUD, autosave, ordered verse selection, non-canonical layout/timing edits | `projects`, `project_verses` |
| `alignment` | Job submission, Python alignment service contract, confidence thresholds, manual timing overrides | `alignment_jobs`, `word_timings` |
| `verification` | Deterministic Quran integrity checks & export gate reporting | `verification_reports` |
| `rendering` & `exports` | Render job queueing, progress tracking, signed download URLs, expiry enforcement | `render_jobs`, `exports` |
| `admin` | Edition/reciter/template governance, job monitoring, storage quotas, audit logs | `audit_logs` |

### Cross-Cutting Infrastructure
- **Providers (`providers/`):** `object-storage` (S3/R2 SDK), `email` (transactional verification/reset), `ai` (constrained assistant for search/template recommendations only).
- **Middleware (`middleware/`):** Auth guard, RBAC, resource ownership check (every project/media/export endpoint), Zod request/response validation, rate limiting, idempotency key handler.

---

## 5. Frontend Architecture (`apps/web/src`)

- **Stack:** React + Vite + TypeScript + Tailwind CSS.
- **Core Capabilities:**
  - Full **Arabic RTL** layout support and multilingual UI (`i18n`).
  - **Guided Creation Wizard:** Surah/Ayah selection → Recitation selection/upload → Media upload (direct-to-R2 with progress) → Translation → Template → Preview → Generate → Verify → Download.
  - **Word Timing Correction UI:** Allows adjusting word start/end timestamps (`word_timings`) while keeping canonical Arabic tokens strictly read-only.
  - **Transparent Lifecycle UX:** Displays upload expiry, render queue progress, plain-language verification failure explanations, and download deadlines.
- **State & API Layer:**
  - Typed API client in `services/api/` generated or validated against OpenAPI/Zod contracts.
  - Zero server secrets in `VITE_*` environment variables.

---

## 6. Core Data & Processing Flows

### 6.1 Direct-to-Storage Media Upload Flow

```mermaid
sequenceDiagram
    actor User
    participant Web as React SPA
    participant API as Node.js API (/api/v1)
    participant R2 as Cloudflare R2 (Private)
    participant DB as MySQL

    User->>Web: Selects video/image/audio
    Web->>API: POST /media/upload-intent (size, mime, type)
    API->>API: Validate limits & generate random objectKey
    API->>DB: Insert media_assets (status: pending_upload, expires_at)
    API-->>Web: 201 { mediaId, presignedPutUrl, expiresAt }
    Web->>R2: PUT presignedPutUrl (direct binary upload)
    R2-->>Web: 200 OK
    Web->>API: POST /media/:mediaId/complete (Idempotency-Key)
    API->>R2: HEAD object (verify size & existence)
    API->>DB: Update status -> uploaded / ready
    API-->>Web: 200 { mediaId, status }
```

### 6.2 Audio Alignment, Verification Gate & Video Rendering Flow

```mermaid
flowchart LR
    A["1. Project Ready<br/>(Canonical Tokens + Audio)"] --> B["2. Alignment Job<br/>(Python Worker)"]
    B --> C{"Confidence &<br/>Order Check"}
    C -->|Low confidence / gap| D["needs_review<br/>Manual Timing UI"]
    D --> E["Approved Timings"]
    C -->|Pass| E
    E --> F["3. Render Job<br/>(FFmpeg Worker)"]
    F --> G["4. Deterministic<br/>Verification Gate"]
    G -->|Fail| H["rejected / needs_review<br/>(Diagnostic Report)"]
    G -->|Pass| I["completed<br/>(Signed R2 Download, 24h TTL)"]
```

**Deterministic Verification Gate Checks (Section 9.1):**
1. Quran edition is active and approved.
2. Surah/Ayah references exist and match requested sequence.
3. Render input tokens match canonical `quran_words` character-for-character (no missing/duplicate tokens).
4. Reading/Qira'at metadata is compatible with selected recitation.
5. Word timestamps are monotonic, non-overlapping, and within `audioDurationMs`.
6. Translation attribution and font glyph/diacritic coverage are valid.
7. Output MP4 passes container/codec/duration (30–180s, 1080×1920, H.264/AAC) and frame checks.

---

## 7. Phased Deployment & Scaling Strategy

| Stage | Target | Frontend & API | Database & Queue | Storage | Heavy Workers |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Stage A** | Feasibility & PoC | React static on cPanel; Node API on cPanel (if supported) or local/small host | Existing MySQL 8.x; DB-backed job table | Cloudflare R2 free tier (10 GB) | Local developer workstation (FFmpeg + Python) |
| **Stage B** | Public MVP | cPanel (if stable) or small Node PaaS | MySQL 8.x; DB-backed queue (or Redis/BullMQ when worker host added) | Cloudflare R2 + cron cleanup | Dedicated small VPS for FFmpeg + Alignment |
| **Stage C** | Growth | Managed container / VPS behind CDN | Managed MySQL 8.x + Redis/BullMQ | Cloudflare R2 with lifecycle rules | Horizontally scaled render/alignment workers |

---

## 8. Immediate Next Step: Phase 0 (Feasibility Gate)

Per Blueprint Section 18, **no full-product coding begins** until Phase 0 validates:
1. cPanel hosting capabilities (Node.js App Manager, MySQL 8.x, SSH, cron, outbound HTTPS, limits).
2. Minimal React/Vite + Node.js `/api/v1/health` + MySQL connection proof.
3. Cloudflare R2 private bucket + presigned upload + completion callback + automated expiry cleanup.
4. FFmpeg Arabic text shaping/rendering test (e.g., `libass` / HarfBuzz / Pango) on a development worker, confirming full Quranic diacritic and ligature fidelity.
