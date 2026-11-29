# AI Quran Reels Creator

## Technical Blueprint & AI Developer Implementation Instructions

**Document type:** Product + Engineering Blueprint\
**Version:** 1.0\
**Date:** 29 November 2026\
**Status:** Initial implementation specification\
**Product model:** Free-to-use public service\
**Initial platforms:** Responsive web application\
**Future platforms:** Android and iOS using the same backend APIs

------------------------------------------------------------------------

# 1. Product vision

Build a free, worldwide, AI-assisted Islamic content creation platform
focused initially on Quran recitation videos and Reels.

The application enables a user to select authentic Quranic verses,
choose a verified recitation or upload audio, upload their own
video/images, select a template, and generate a professionally composed
vertical video. Arabic Quranic text must appear from an approved source
and highlight word-by-word in synchronization with the recitation.

The product's non-negotiable principle is:

> AI may assist with search, recognition, alignment, recommendations and
> editing. AI must never generate, rewrite, autocorrect or silently
> alter canonical Quranic Arabic text.

The system must not claim that AI can guarantee 100% correctness.
Instead, it must implement deterministic source control, verification
gates, calibrated confidence thresholds, exception handling and human
review where needed.

## 1.1 Confirmed product decisions

  -----------------------------------------------------------------------
  Decision                            Requirement
  ----------------------------------- -----------------------------------
  Audience                            Everyone worldwide

  Synchronization                     Word-by-word

  Recitation                          Built-in library and user uploads

  Languages                           Multilingual

  Business model                      Free service

  Video duration                      30 seconds to 3 minutes

  User media                          Video, images and audio

  Initial web stack                   React, Vite, Node.js and MySQL

  Hosting starting point              Existing cPanel hosting, subject to
                                      capability checks

  Future apps                         Android and iOS

  Future mobile strategy              Reuse the same documented backend
                                      APIs
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 2. Critical architecture and budget decisions

The application must be designed around a low-cost, incremental
deployment.

## 2.1 Recommended initial stack

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Frontend                            React + Vite + TypeScript

  UI                                  Tailwind CSS

  Backend                             Node.js

  API                                 REST, versioned under `/api/v1`

  Database                            MySQL 8.x or compatible managed
                                      MySQL

  Database access                     Prisma or Drizzle; choose one and
                                      standardize

  Authentication                      Secure server sessions or
                                      short-lived access tokens with
                                      refresh-token rotation

  Media storage                       S3-compatible object storage;
                                      Cloudflare R2 is the first
                                      candidate

  Video processing                    FFmpeg on a separate worker or
                                      controlled client-side prototype

  Job processing                      Database-backed queue initially;
                                      Redis/BullMQ when a suitable worker
                                      host is available

  Validation                          Zod or equivalent schema validation

  API documentation                   OpenAPI

  Deployment                          cPanel for frontend/API if
                                      supported; separate worker host for
                                      rendering

  Future mobile                       React Native + Expo, consuming the
                                      same API
  -----------------------------------------------------------------------

Do not introduce microservices, Kubernetes, Kafka, a vector database or
a paid AI orchestration framework in the MVP. Keep a modular monolith
for the first release, with clear service boundaries in the code.

## 2.2 What cPanel can and cannot do

Use cPanel initially for: - React static build hosting. - Node.js API,
only if the hosting provider enables Node.js Application Manager / Setup
Node.js App. - MySQL database. - Domain, SSL and basic logs. -
Lightweight project and account operations.

Do not assume shared cPanel can reliably perform: - Long-running FFmpeg
jobs. - GPU-based AI inference. - Large audio alignment jobs. -
Persistent Redis workers. - High-volume concurrent video rendering. -
Large temporary uploads or large output files.

Shared hosting commonly has CPU, RAM, process, execution-time and disk
I/O limits. Confirm these limits with the provider before deployment. Do
not try to bypass provider restrictions.

**Mandatory hosting checks before development deployment:** 1. Is
Node.js application hosting enabled? 2. Which Node.js versions are
available? 3. Is SSH/Terminal access available? 4. Is outbound HTTPS
access allowed? 5. Can the Node.js process remain running under the
provider's supported process manager? 6. What are CPU, RAM, disk, inode,
process and monthly bandwidth limits? 7. Is FFmpeg installed, and is its
use permitted? 8. Are scheduled cron jobs available? 9. What are MySQL
version, database size and connection limits? 10. Are there restrictions
on uploads and long-running requests?

If Node.js application hosting is not enabled, host the React build on
cPanel and deploy the Node API to a small Node-compatible host. Do not
rewrite the backend in PHP merely to fit cPanel.

## 2.3 Recommended deployment stages

**Stage A --- Proof of concept, lowest cost** - React/Vite static
frontend on cPanel. - Node API on cPanel only if supported. - Existing
MySQL database. - Cloudflare R2 free allowance for temporary media, with
lifecycle cleanup. - Test rendering locally on the developer's
workstation. - No promise of unlimited or instant cloud video rendering.

**Stage B --- Public MVP** - Keep frontend and lightweight API on cPanel
if stable. - Add a small, separately hosted worker for FFmpeg and audio
processing. - Use direct-to-object-storage uploads. - Use a
database-backed job queue initially. - Add Redis/BullMQ only when a
persistent worker host is available and justified.

**Stage C --- Growth** - Move API and worker to a VPS or managed
container host when shared hosting limits are reached. - Keep MySQL
managed or migrate it to a suitable database host. - Keep object storage
independent of compute. - Add autoscaling workers only when real usage
requires it.

A small VPS is likely to be more predictable than shared cPanel for
continuous video processing, but it adds monthly cost and server
administration. Do not rent it before the synchronization and rendering
proof of concept demonstrates the need.

------------------------------------------------------------------------

# 3. File storage strategy --- temporary by default

## 3.1 Do not permanently store every user upload

The service is free, so storage and bandwidth must be controlled.

Recommended default lifecycle:

1.  User selects media.
2.  Browser requests a short-lived upload authorization from the Node
    API.
3.  Browser uploads directly to the object-storage bucket using a
    presigned URL.
4.  API stores only the object key, metadata, owner, size, MIME type and
    expiry in MySQL.
5.  Processing worker reads the object from storage.
6.  Worker creates the output video and uploads it to a temporary output
    location.
7.  User downloads the finished video.
8.  Raw uploads and rendered output are automatically deleted according
    to the retention policy.
9.  MySQL project metadata can remain, but deleted media must be marked
    unavailable.

Never proxy large media files through the Node API or store them in
MySQL BLOB columns.

## 3.2 Recommended retention policy

Suggested initial defaults; make them configurable:

  -----------------------------------------------------------------------
  Asset                               Default retention
  ----------------------------------- -----------------------------------
  Unfinished upload                   24 hours

  Uploaded source video/image/audio   Up to 24 hours after successful
                                      render

  Failed job input                    Up to 72 hours for troubleshooting,
                                      then delete

  Final rendered output               24 hours after successful export

  User-selected saved export          Optional, maximum 7 days in MVP

  Quran canonical text                Permanent, versioned and protected

  Project metadata                    Until user deletes project/account

  Security/audit metadata             According to published retention
                                      policy
  -----------------------------------------------------------------------

Show a clear notice before upload: user media and generated videos are
temporary and will be deleted after the stated period. Give the user a
download opportunity. Never delete a file while a render job is actively
using it.

Implement cleanup using a scheduled job. Cleanup must be idempotent,
logged, retryable and safe. If cPanel cron is used, do not rely on an
always-running process.

## 3.3 Object storage options

### First choice: Cloudflare R2

Official pricing: https://developers.cloudflare.com/r2/pricing/

At the time this document was prepared, Cloudflare's published Standard
storage free allowance includes: - 10 GB-month storage. - 1 million
Class A operations per month. - 10 million Class B operations per
month. - No internet egress charge for R2.

Usage beyond the free allowance is billed. This is a useful starter
allowance, not unlimited free storage. Check the live pricing and
account terms before launch.

Use: - Private bucket. - S3-compatible API. - Presigned upload/download
URLs. - Random object keys; never use original filenames as public
paths. - Lifecycle rules where supported, plus application cleanup
jobs. - Separate prefixes or buckets for `uploads/`, `renders/` and
`quarantine/`.

Official documentation: - https://developers.cloudflare.com/r2/ -
https://developers.cloudflare.com/r2/api/s3/presigned-urls/

### Other candidates

-   Backblaze B2: https://www.backblaze.com/cloud-storage/pricing ---
    compare current free allowance, egress and transaction pricing.
-   Supabase Storage: https://supabase.com/pricing --- convenient but
    its free storage and egress allowances are limited; it is not
    required if using MySQL.
-   Existing cPanel disk: only for small temporary files if provider
    limits and security controls permit; not the preferred media store.

Do not use Google Drive, personal Dropbox, GitHub repositories, public
file-sharing links or a free personal account as production media
storage. Their terms, quotas, access model and reliability are not
appropriate for an application media pipeline.

**Important:** No provider offers unlimited production video storage and
bandwidth for zero cost. The product can remain free to users, but the
operator must set quotas, retention periods, fair-use controls and a
funding plan.

## 3.4 Upload security

-   Validate extension, MIME type and actual file signature.
-   Enforce file size, duration, resolution and codec limits.
-   Generate random object keys.
-   Use short-lived presigned URLs.
-   Keep buckets private.
-   Scan or quarantine suspicious files.
-   Never trust browser-supplied MIME type.
-   Do not allow arbitrary URLs to be fetched by the rendering worker.
-   Protect against SSRF, path traversal and decompression bombs.
-   Process media in isolated worker directories/containers.
-   Delete temporary local files after processing.
-   Do not expose storage credentials in frontend code.
-   Do not put permanent public object URLs in MySQL if signed URLs can
    be generated on demand.

------------------------------------------------------------------------

# 4. Product modules

## 4.1 Authentication and user management

-   Registration and login.
-   Email verification.
-   Password reset.
-   Optional Google login.
-   Secure session management.
-   User preferences and language.
-   Project ownership.
-   Account deletion and data export.
-   Rate limits and abuse prevention.

## 4.2 Quran library

-   114 Surahs.
-   Approved Quran text edition(s).
-   Ayah selection and multi-Ayah ranges.
-   Surah/Ayah references.
-   Search by Surah, reference and approved text.
-   Juz and other metadata where licensed and validated.
-   Uthmani script support.
-   Edition and reading metadata.
-   Source attribution and edition version.
-   Read-only canonical records.

Do not assume one source file is sufficient. Validate the source
edition, text, numbering convention, Unicode representation, license and
permitted redistribution before importing.

## 4.3 Recitation library

-   Reciter profiles.
-   Approved recitation files or licensed streaming references.
-   Surah and Ayah coverage.
-   Reading/Qira'at metadata.
-   Audio preview.
-   User audio upload.
-   Audio validation and duration detection.
-   Recitation-to-verse identification.
-   License and attribution metadata.

Do not download, mirror or redistribute recitation recordings without
permission or a license that allows it.

## 4.4 Word-level alignment

-   Audio preprocessing.
-   Quran-aware recitation recognition.
-   Selected Surah/Ayah verification.
-   Forced alignment against canonical tokens.
-   Word start/end timestamps.
-   Pause handling.
-   Confidence per word and per Ayah.
-   Manual timing correction.
-   Alignment model/version tracking.
-   Reading/Qira'at compatibility.

Do not use generic Arabic speech-to-text output as the canonical Quran
text. Recognition can help identify the passage; displayed text must
come from the approved Quran database.

## 4.5 Media library

-   Video, image and audio uploads.
-   Upload progress and retry.
-   Media preview.
-   Metadata extraction.
-   Temporary storage.
-   Media rights declaration.
-   Asset deletion.
-   Expiry status.

## 4.6 Template library

-   Cinematic nature.
-   Mosque and architecture.
-   Minimal Arabic typography.
-   Dark luxury.
-   Ramadan and Eid.
-   Reflection and inspiration.

Each template must define: - Template ID and version. - Supported aspect
ratios. - Arabic text region. - Translation regions. - Word highlight
style. - Font requirements and licensing. - Animation presets. -
Background and overlay rules. - Safe margins. - Supported duration.

## 4.7 Video creation studio

-   Guided creation wizard.
-   Quran verse selection.
-   Recitation selection/upload.
-   Media selection/upload.
-   Translation selection.
-   Template selection.
-   Duration selection.
-   Preview.
-   One-click generation.
-   Project autosave.
-   Basic timeline editing.
-   Word timing correction.
-   Export and download.

## 4.8 Verification and export

-   Quran source/edition check.
-   Exact Arabic token check.
-   Ayah sequence check.
-   Reading compatibility check.
-   Alignment confidence and timing checks.
-   Translation attribution check.
-   Rendered frame/text comparison where feasible.
-   Final output validation.
-   Export gate and report.

## 4.9 Administration

-   Users and roles.
-   Quran edition/source versions.
-   Reciter and audio licensing.
-   Translation catalog.
-   Template catalog.
-   Job monitoring.
-   Storage usage and cleanup.
-   Verification failures.
-   Audit logs.
-   Abuse reports.
-   System health.

------------------------------------------------------------------------

# 5. System architecture

``` text
                  PUBLIC WEB APPLICATION
                    React + Vite + TS
                           |
                           | HTTPS REST API
                           v
                    NODE.JS BACKEND
          +----------------+----------------+
          |                |                |
      Auth/User         Project API       Admin API
          |                |                |
          +----------------+----------------+
                           |
                       MySQL DB
                           |
           +---------------+----------------+
           |                                |
      Object Storage                  Job Records
      (private bucket)                     |
           |                                |
           +---------- Worker Queue --------+
                           |
                    PROCESSING WORKER
                           |
          +----------------+----------------+
          |                |                |
      FFmpeg          Audio Alignment   Verification
          |                |                |
          +----------------+----------------+
                           |
                    Temporary Render
                           |
                    Object Storage
                           |
                    Signed Download
                           |
                       User Device
```

## 5.1 Backend module boundaries

Use a modular Node.js backend:

``` text
src/
  app.ts
  server.ts
  config/
  database/
  middleware/
  modules/
    auth/
    users/
    quran/
    translations/
    reciters/
    recitations/
    media/
    templates/
    projects/
    alignment/
    verification/
    rendering/
    exports/
    admin/
  jobs/
  providers/
    object-storage/
    email/
    ai/
  shared/
  tests/
```

The AI/audio alignment implementation may initially be a separate Python
service if the selected models require Python. Do not force Python model
dependencies into the Node API process. Define a stable internal
HTTP/job contract between Node and the alignment worker.

## 5.2 Frontend structure

``` text
src/
  app/
  components/
  layouts/
  pages/
    Dashboard/
    CreateProject/
    QuranLibrary/
    RecitationLibrary/
    Templates/
    Editor/
    Projects/
    Exports/
    Settings/
    Admin/
  features/
    quran/
    audio/
    media/
    alignment/
    templates/
    video-editor/
    verification/
  services/
    api/
  hooks/
  stores/
  types/
  utils/
```

Use a reusable design system. The application must support responsive
desktop/tablet/mobile layouts, Arabic RTL rendering and multilingual UI.

------------------------------------------------------------------------

# 6. MySQL database design

Use MySQL 8.x, InnoDB, UTF-8 (`utf8mb4`) and strict SQL mode. Store
timestamps in UTC. Use foreign keys and indexes. Use migrations; never
make untracked production schema changes.

## 6.1 Main tables

  Table                  Purpose
  ---------------------- -----------------------------------------
  users                  Accounts
  user_preferences       Language, theme and settings
  roles                  Role definitions
  user_roles             User role assignments
  quran_editions         Approved Quran text editions
  quran_surahs           Surah metadata
  quran_ayahs            Canonical Ayah text per edition
  quran_words            Canonical word tokens per edition/Ayah
  translations           Translator and language metadata
  ayah_translations      Translation text per Ayah
  reciters               Reciter metadata
  recitations            Audio source and licensing metadata
  projects               User video projects
  project_verses         Ordered selected Ayahs
  media_assets           Uploaded asset metadata and object keys
  templates              Template definitions and versions
  alignment_jobs         Alignment job state/model metadata
  word_timings           Word start/end timestamps
  verification_reports   Verification results
  render_jobs            Render job state and progress
  exports                Output metadata and expiry
  audit_logs             Sensitive actions and admin activity

## 6.2 Database rules

-   Use immutable/versioned Quran edition records.
-   A canonical Ayah is identified by edition + Surah number + Ayah
    number.
-   Word tokens must reference the exact edition and Ayah.
-   Preserve Arabic Unicode exactly; do not normalize or strip
    diacritics in the canonical value.
-   Search-normalized Arabic, if needed, must be stored separately from
    canonical text.
-   Store translations separately from Arabic Quran text.
-   Store object keys, not public permanent file URLs.
-   Store alignment model version and reading metadata.
-   Store timestamps in a consistent unit and timezone.
-   Use soft-delete only where appropriate; ensure actual media deletion
    still occurs.
-   Use database migrations and seed scripts.
-   Never let a normal user update canonical Quran tables.

## 6.3 Suggested status enums

Project: - `draft` - `uploading` - `aligning` - `verification_pending` -
`ready_to_render` - `rendering` - `completed` - `failed` - `expired`

Media: - `pending_upload` - `uploaded` - `quarantined` - `processing` -
`ready` - `deleting` - `deleted` - `expired`

Alignment: - `queued` - `processing` - `needs_review` - `approved` -
`rejected` - `failed`

Render: - `queued` - `processing` - `verifying` - `completed` -
`failed` - `expired`

------------------------------------------------------------------------

# 7. API requirements

All endpoints must be versioned under `/api/v1`. Use JSON
request/response bodies except for direct object-storage uploads.
Validate all inputs and return consistent error objects.

Example endpoint groups:

``` text
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/logout
GET    /api/v1/me

GET    /api/v1/quran/surahs
GET    /api/v1/quran/surahs/:surahNumber/ayahs
GET    /api/v1/quran/search

GET    /api/v1/reciters
GET    /api/v1/recitations
POST   /api/v1/recitations/upload-intent

GET    /api/v1/templates
GET    /api/v1/templates/:templateId

POST   /api/v1/projects
GET    /api/v1/projects
GET    /api/v1/projects/:projectId
PATCH  /api/v1/projects/:projectId
DELETE /api/v1/projects/:projectId

POST   /api/v1/media/upload-intent
POST   /api/v1/media/:mediaId/complete
DELETE /api/v1/media/:mediaId

POST   /api/v1/projects/:projectId/alignment
GET    /api/v1/alignment/:jobId
POST   /api/v1/alignment/:jobId/corrections

POST   /api/v1/projects/:projectId/verify
GET    /api/v1/projects/:projectId/verification

POST   /api/v1/projects/:projectId/render
GET    /api/v1/render-jobs/:jobId
GET    /api/v1/exports/:exportId/download
```

Do not expose internal storage credentials, raw database errors,
filesystem paths or worker infrastructure details.

Use idempotency keys for upload completion, render submission and other
retry-prone operations.

------------------------------------------------------------------------

# 8. AI and audio alignment workflow

## 8.1 Required workflow

1.  User selects a Quran edition and verse range.
2.  Backend retrieves canonical Ayah and word records.
3.  User chooses an approved recitation or uploads audio.
4.  Audio is validated and preprocessed.
5.  Recognition may identify the Surah/Ayah and detect recitation
    segments.
6.  Alignment service aligns the known canonical words against the
    audio.
7.  Word timestamps and confidence values are returned.
8.  Validation checks ordering, duration, overlap and missing tokens.
9.  High-confidence results can proceed to the next verification stage.
10. Uncertain or unsupported cases require manual review or realignment.
11. Approved timing metadata is saved.
12. Renderer uses canonical Quran tokens plus approved timing metadata.

## 8.2 Alignment contract

Example internal result:

``` json
{
  "editionId": "approved-edition-id",
  "reading": "hafs_an_asim",
  "surahNumber": 112,
  "ayahNumber": 1,
  "audioDurationMs": 3500,
  "modelVersion": "alignment-model-version",
  "words": [
    {
      "wordId": "canonical-word-id",
      "startMs": 420,
      "endMs": 790,
      "confidence": 0.98
    }
  ],
  "status": "needs_review"
}
```

Illustrative structure only; timestamps and confidence must be generated
by the actual alignment service.

## 8.3 Confidence policy

-   Confidence is not proof of Quranic authenticity.
-   Track confidence per word and per Ayah.
-   Calibrate thresholds using manually annotated audio from multiple
    reciters.
-   Track timing error against a test set.
-   Reject missing, duplicated or out-of-order tokens.
-   Do not silently fill uncertain timestamps.
-   Allow manual timing correction without changing canonical Quran
    text.
-   Record who approved a manual correction and when.

A proposed benchmark is at least 95% of word boundaries within ±200 ms
on a curated test set. Treat this as a target to validate, not a
guaranteed capability.

## 8.4 AI assistant restrictions

The AI assistant may: - Find candidate verses in the approved
database. - Recommend templates. - Suggest visual arrangements. -
Generate social captions. - Convert user editing instructions into
structured project changes. - Recommend available translations.

The AI assistant must not: - Write Quranic Arabic. - Correct Quranic
Arabic. - Invent a Surah/Ayah reference. - Generate a translation and
label it as an authoritative published translation. - Change selected
verses without user approval. - Override a failed verification result. -
Bypass export protection.

------------------------------------------------------------------------

# 9. Quran integrity and verification design

This is a deterministic software control, not an LLM prompt.

## 9.1 Required checks

1.  Quran edition is approved and active.
2.  Selected Surah/Ayah references exist.
3.  Selected Ayahs are in the requested sequence.
4.  Render input tokens exactly match canonical source tokens.
5.  No missing or duplicate Quranic tokens.
6.  Reading metadata is compatible with the recitation.
7.  Alignment timestamps are valid and within audio duration.
8.  Translation source and translator metadata are present.
9.  Arabic font and rendering pipeline support required glyphs and
    diacritics.
10. Final rendered output passes available text/frame checks.
11. Verification report is stored and linked to the export.

## 9.2 Export gate

A render cannot be marked `completed` or made downloadable until
mandatory verification checks pass.

If a check fails: - Mark the job `rejected` or `needs_review`. - Explain
the failed check to the user. - Preserve diagnostic metadata. - Do not
automatically edit the Quran text. - Allow a safe retry or manual
correction of non-canonical timing/layout data.

A rendered-frame OCR check is supplementary. OCR must not be treated as
the source of truth. The canonical database remains authoritative.

------------------------------------------------------------------------

# 10. Video rendering requirements

## 10.1 MVP output

-   MP4 container.
-   H.264 video.
-   AAC audio.
-   1080 × 1920 target.
-   9:16 aspect ratio.
-   30 FPS default; 60 FPS optional if resource budget allows.
-   30--180 seconds.
-   Arabic text and optional translations.
-   Word-level highlight animation.
-   Template-based transitions.
-   Safe text margins.

## 10.2 Rendering approach

Use FFmpeg for deterministic rendering. Avoid generative video models
for the core workflow because they are expensive, slow and difficult to
verify.

The project renderer should: - Receive a validated project JSON
specification. - Retrieve media by authorized object key. - Use
canonical Arabic tokens. - Apply word timing metadata. - Render overlays
and animations. - Encode the video. - Upload the output to temporary
storage. - Run final verification. - Return an export ID and expiry
timestamp.

Arabic rendering must be tested with shaping, ligatures, diacritics,
right-to-left direction and the selected font. Use a rendering approach
that has been verified with real Quran text; do not assume FFmpeg's
basic text filter alone handles every Arabic layout correctly.

------------------------------------------------------------------------

# 11. Web UX requirements

Main navigation: - Dashboard - Create Quran Reel - Quran Library -
Recitations - Templates - My Projects - My Media - Exports - Settings

Creation wizard: 1. Select Surah/Ayah. 2. Select recitation. 3. Upload
media. 4. Select translations. 5. Choose template. 6. Preview. 7.
Generate. 8. Verify. 9. Download.

The interface must: - Be beginner-friendly. - Support Arabic RTL and
multilingual UI. - Show upload progress. - Show job status and
processing stage. - Autosave project metadata. - Explain failed
verification in plain language. - Show media expiry and download
deadline. - Work on desktop and mobile browsers. - Keep editing controls
separate from immutable Quran text.

------------------------------------------------------------------------

# 12. Future Android and iOS strategy

Do not build separate backend systems for web and mobile.

Build the Node.js backend as a platform-independent API from day one.

Future mobile architecture: - React Native + Expo. - Same `/api/v1`
endpoints. - Same authentication and user accounts. - Same MySQL
records. - Same Quran service. - Same object-storage upload flow. - Same
alignment and rendering jobs. - Same export records.

Mobile-specific work later: - Native file picker. - Camera and gallery
permissions. - Resumable uploads. - Background upload handling. - Push
notifications for completed renders. - Share/export to social apps. -
Mobile-friendly timeline and preview.

Keep API contracts and project JSON independent of browser-specific
state so that the mobile app can reopen a project created on the web.

------------------------------------------------------------------------

# 13. Security and privacy

Mandatory requirements: - HTTPS everywhere. - Secure password hashing
using Argon2id or an established secure library. - Secure, HttpOnly,
SameSite cookies where cookie sessions are used. - CSRF protection for
cookie-authenticated state-changing requests. - Short-lived access
tokens and refresh-token rotation if token auth is used. - Role-based
authorization. - Ownership checks on every project/media/export
endpoint. - MySQL prepared statements/ORM parameterization. - API rate
limits. - Strict CORS allowlist. - Secrets only in server-side
environment variables. - Private object storage. - Short-lived signed
URLs. - Upload size and media duration limits. - File signature
validation. - Malware/quarantine workflow where feasible. - Worker
isolation. - Audit logs for administrative and Quran data changes. -
Backup and restore tests. - Account and media deletion workflows.

Never store passwords in plain text. Never expose storage secret keys,
database passwords or AI provider keys in React/Vite environment
variables that are bundled into the browser.

------------------------------------------------------------------------

# 14. Free-service operating policy

The application is free to users, but the infrastructure is not
cost-free.

Use these controls: - Temporary uploads and outputs. - Automatic
deletion. - Per-user concurrent job limits. - Maximum file size and
duration. - Queue-based rendering. - Fair-use limits for CPU-intensive
work. - Storage quota monitoring. - Render failure retries with a cap. -
Abuse prevention. - Transparent processing estimates. - Voluntary
donations or ethical sponsorship as possible future funding.

Do not advertise unlimited rendering or unlimited storage unless the
platform can actually fund it.

Do not use advertising or sponsorship in a way that compromises Quran
content integrity or user privacy.

------------------------------------------------------------------------

# 15. Development roadmap

## Phase 0 --- Environment and feasibility

-   Inspect current cPanel package and limits.
-   Confirm Node.js support.
-   Confirm MySQL version.
-   Confirm SSH, cron, SSL and outbound access.
-   Test R2 account and private bucket.
-   Validate upload and signed URL flow.
-   Test FFmpeg availability on a worker environment.
-   Document hosting constraints.

## Phase 1 --- Core foundation

-   React/Vite project.
-   Node.js API.
-   MySQL schema and migrations.
-   Authentication.
-   User profiles.
-   Quran edition import and validation.
-   Quran library UI.
-   Admin source/edition controls.

## Phase 2 --- Audio proof of concept

-   Licensed recitation sample.
-   User audio upload.
-   Audio preprocessing.
-   Quran-aware recognition/alignment evaluation.
-   Word timing contract.
-   Manual correction screen.
-   Benchmark against annotated audio.

## Phase 3 --- Video proof of concept

-   Media upload to object storage.
-   One Islamic template.
-   Arabic text rendering.
-   Word highlighting.
-   FFmpeg rendering.
-   Temporary output download.
-   Automated cleanup.

## Phase 4 --- MVP studio

-   Projects.
-   Template library.
-   Translation catalog.
-   Creation wizard.
-   Basic editor.
-   Queue and progress UI.
-   Export gate.
-   User media expiry.

## Phase 5 --- Beta readiness

-   Multiple reciters.
-   Multiple languages.
-   Security testing.
-   Load and rendering tests.
-   Quran source and translation license review.
-   Scholar/content governance review.
-   Backup and restore.
-   Accessibility and RTL testing.

## Phase 6 --- Public launch

-   Production monitoring.
-   Support and incident process.
-   Transparent fair-use policy.
-   Documentation.
-   Controlled public rollout.

## Phase 7 --- Mobile apps

-   React Native + Expo.
-   API reuse.
-   Upload and notification support.
-   Mobile project editor.
-   Android and iOS release preparation.

The timeline must be estimated after Phase 0 and the audio alignment
benchmark. Do not promise a fixed launch date before the difficult
synchronization component has been proven.

------------------------------------------------------------------------

# 16. MVP acceptance criteria

The MVP is not complete until all of the following pass:

-   User can register and log in.
-   User can select an approved Quran edition and Ayah range.
-   Displayed Arabic is an exact match to canonical source records.
-   User can select an approved recitation or upload audio.
-   Alignment service returns ordered word timestamps.
-   Uncertain alignment can be corrected or rejected.
-   User can upload a video or image directly to private object storage.
-   User can select a template and translation.
-   Renderer produces a valid MP4 between 30 and 180 seconds.
-   Word highlighting follows approved timing data.
-   Verification runs before download is enabled.
-   User can download the output.
-   Temporary source and output files expire according to policy.
-   One user cannot access another user's media or projects.
-   Failed jobs can be safely retried.
-   Project metadata can be reopened.
-   API documentation is available for future mobile development.

------------------------------------------------------------------------

# 17. Instructions to the AI developer

The AI coding agent must follow these instructions throughout
implementation.

## 17.1 Work method

1.  Read this entire blueprint before writing code.
2.  Inspect the existing repository before changing files.
3.  Identify the existing stack, routes, database and conventions.
4.  Do not replace existing architecture without documenting why.
5.  Create a development plan and task checklist.
6.  Implement one phase at a time.
7.  Ask for approval before destructive database migrations, production
    deployment or paid-service activation.
8.  Keep code modular, typed and documented.
9.  Run lint, type checks and tests after each meaningful change.
10. Report completed work, remaining work and known limitations
    honestly.

## 17.2 Non-negotiable Quran rules

-   Never generate Quranic Arabic using an LLM.
-   Never paraphrase Quran text and present it as the original.
-   Never autocorrect canonical Quran text.
-   Never silently substitute a different edition or reading.
-   Never invent Surah/Ayah references.
-   Never bypass verification.
-   Never allow user editing controls to mutate canonical Quran records.
-   Store the edition, source and version for every displayed Quran
    token.
-   Treat translations as separate attributed content.
-   Send uncertain audio alignment for review.

## 17.3 Non-negotiable storage rules

-   Do not store large media files in MySQL.
-   Do not permanently store user uploads by default.
-   Do not proxy large uploads through Node memory.
-   Use private object storage and short-lived signed URLs.
-   Store object keys and metadata in MySQL.
-   Implement cleanup and expiry.
-   Never expose bucket credentials to the frontend.
-   Never claim that free storage is unlimited.

## 17.4 Non-negotiable coding rules

-   Use TypeScript for frontend and Node backend where practical.
-   Use MySQL migrations.
-   Validate API input and output.
-   Use prepared statements or a safe ORM.
-   Enforce ownership checks on all user resources.
-   Use environment variables for secrets.
-   Do not commit `.env` files.
-   Do not place secrets in Vite `VITE_*` variables.
-   Use API versioning.
-   Document API contracts with OpenAPI.
-   Use idempotent job submission and retry logic.
-   Never use fake success responses in production code.
-   Do not leave critical TODOs hidden behind a successful UI.
-   Do not use mock Quran text in production.
-   Clearly label demo data.

## 17.5 AI agent output required for every phase

At the end of each development phase, provide: - Files
created/modified. - Architecture decisions. - Database migrations. - API
endpoints. - Tests executed and results. - Security considerations. -
Quran integrity checks implemented. - Hosting requirements. - Known
limitations. - Remaining tasks. - Manual steps required from the project
owner.

## 17.6 Required repository documents

Maintain these files:

``` text
README.md
docs/
  PRODUCT-PRD.md
  SYSTEM-ARCHITECTURE.md
  HOSTING-AND-DEPLOYMENT.md
  DATABASE-DESIGN.md
  API-SPECIFICATION.md
  QURAN-SOURCE-AND-INTEGRITY.md
  AUDIO-ALIGNMENT-ENGINE.md
  MEDIA-STORAGE-AND-RETENTION.md
  VIDEO-RENDERING.md
  SECURITY-AND-PRIVACY.md
  TESTING-STRATEGY.md
  DEVELOPMENT-ROADMAP.md
  AI-DEVELOPER-INSTRUCTIONS.md
```

Keep documentation updated as implementation decisions change. If a
technical decision differs from this blueprint, record the reason, cost
and impact before proceeding.

------------------------------------------------------------------------

# 18. First task for the AI developer

Do not start by building the entire product.

Start with a feasibility and environment assessment.

Deliver these items first:

1.  Inspect the existing cPanel hosting capabilities.
2.  Confirm whether Node.js applications are supported.
3.  Confirm MySQL version and limits.
4.  Create a minimal React/Vite frontend.
5.  Create a minimal Node.js health-check API.
6.  Connect the API to MySQL.
7.  Configure a private object-storage bucket.
8.  Demonstrate a browser-to-storage presigned upload.
9.  Demonstrate an upload completion callback.
10. Demonstrate automatic expiry/deletion of a test asset.
11. Test FFmpeg on a separate development worker.
12. Produce a report identifying any paid infrastructure required.

Only after this assessment should the team proceed to the Quran database
and audio alignment proof of concept.

------------------------------------------------------------------------

# 19. Official technical references

-   cPanel Application Manager:
    https://docs.cpanel.net/cpanel/software/application-manager/
-   cPanel Node.js deployment:
    https://docs.cpanel.net/knowledge-base/web-services/how-to-install-a-node.js-application/
-   Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
-   Cloudflare R2 S3 API: https://developers.cloudflare.com/r2/api/s3/
-   Cloudflare R2 presigned URLs:
    https://developers.cloudflare.com/r2/api/s3/presigned-urls/
-   MySQL documentation: https://dev.mysql.com/doc/
-   React: https://react.dev/
-   Vite: https://vite.dev/
-   Node.js: https://nodejs.org/docs/
-   FFmpeg: https://ffmpeg.org/documentation.html
-   Tanzil: https://tanzil.net/

Verify current provider pricing, technical limits, source licenses and
API terms before production use.

------------------------------------------------------------------------

# 20. Final engineering principle

Build the product so that:

**Quran data is trusted. AI is controlled. Synchronization is measured.
Rendering is deterministic. User media is temporary. The API is
mobile-ready. The service remains free and sustainable.**

The first successful milestone is not a beautiful dashboard. It is a
verified Quran verse, accurately synchronized word-by-word with a
recitation, rendered into a downloadable vertical video without changing
a single canonical Quran character.
