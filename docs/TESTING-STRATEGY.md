# Testing Strategy — AI Quran Reels Creator

## 1. Automated Verification Commands
- **Build all workspaces:** `npm run build`
- **Typecheck all workspaces:** `npm run typecheck`
- **API & Integrity test suite:** `npm test`

## 2. Covered Test Suites (`apps/api/tests/`)
- `health.test.ts`: Validates `/api/v1/health` structured payload and MySQL/R2 status reporting.
- `phase1.test.ts`: Validates `normalizeArabicForSearch` (non-mutating), `/api/v1/me` and `/api/v1/admin/editions` auth enforcement.
- `phase2.test.ts`: Validates `validateTimingSequence` (ordered, overlapping, out-of-order) and `/api/v1/projects` auth enforcement.
- `phase3.test.ts`: Validates `generateQuranAssScript` verbatim canonical Arabic output + karaoke timings, and `/verify` + `/render` auth enforcement.
- `phase4.test.ts`: Validates `/api/v1/media` and `/api/v1/exports` auth enforcement.
- `phase5.test.ts`: Validates `/api/v1/me/export`, `DELETE /api/v1/me`, `/api/v1/admin/jobs`, and `/api/v1/admin/audit-logs` auth enforcement.
- `phase6.test.ts`: Validates `/api/v1/reports/abuse` and `/api/v1/admin/health-summary` auth enforcement.

## 3. Manual / Pre-Launch Verification
- **Audio Alignment Benchmark:** Measure word-boundary error against manually annotated recitations (target: >= 95% within +/- 200 ms).
- **FFmpeg Arabic Shaping Check:** Visually inspect rendered 1080x1920 MP4 output with `Amiri` font for ligatures, diacritics, and RTL word highlight accuracy.
