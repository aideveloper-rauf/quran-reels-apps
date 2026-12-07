# AI Quran Reels Creator

A free, worldwide, AI-assisted Islamic content creation platform for generating verified vertical Quran recitation videos (Reels) with word-by-word synchronized highlighting.

> **Non-Negotiable Principle:** AI may assist with search, recognition, alignment, and editing. AI must never generate, rewrite, autocorrect, or silently alter canonical Quranic Arabic text.

## Repository Structure

- `apps/web` — React + Vite + TypeScript + Tailwind CSS frontend
- `apps/api` — Node.js + TypeScript modular monolith REST API (`/api/v1`)
- `packages/shared-types` — Shared Zod schemas and API contracts
- `docs/` — Architecture and technical documentation ([SYSTEM-ARCHITECTURE.md](docs/SYSTEM-ARCHITECTURE.md))
- `.doc/` — Original product & engineering blueprint

## Quick Start (Phase 0 — Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure API environment:**
   Copy `apps/api/.env.example` to `apps/api/.env` and fill in your local MySQL 8.x and Cloudflare R2 credentials.
3. **Configure Web environment:**
   Copy `apps/web/.env.example` to `apps/web/.env`.
4. **Run API and Web:**
   ```bash
   npm run dev:api
   npm run dev:web
   ```
5. **Database:** `npm --workspace=@quran-reels/api run db:migrate` then `db:seed`.
6. **First admin:** register on the website, then run
   `npm --workspace=@quran-reels/api run db:create-admin -- you@example.com` and sign in again.
7. **Verify:**
   - API Health: `GET http://localhost:4000/api/v1/health`
   - OpenAPI Spec: `GET http://localhost:4000/api/v1/openapi.json`
   - Web UI: `http://localhost:5173`

## Production

See [AUDIT-REPORT.md](AUDIT-REPORT.md) (security audit and go-live checklist) and
`infrastructure/deploy/` (Nginx with CSP/HSTS, systemd units).
