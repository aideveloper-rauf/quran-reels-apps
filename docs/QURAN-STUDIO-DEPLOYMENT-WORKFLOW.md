# Quran Studio — Deployment Workflow & System Implementation

> **Start here to continue the work.** This file records how quranstudio.org is built and deployed,
> what is live, what is pending, and the exact steps for Phase 2 (the Studio server).
> Last updated: 9 December 2026.

---

## 1. Status at a glance

| Area | Status |
|---|---|
| Domain | `quranstudio.org` bought at Namecheap, DNS moved to Cloudflare (Free plan), **Active** |
| Phase 1 (public reader) | **Live** at https://quranstudio.org on a Cloudflare Worker, $0/month |
| Reciters with word-by-word highlighting | Alafasy and Abdul Basit (Murattal) ready; more preparing (see §5) |
| All other reciters | Listed and playable (audio only, "highlight coming soon") |
| `www.quranstudio.org` | **Pending:** DNS record + redirect rule (see §7, step 1) |
| Google Search Console / Bing | **Pending** (see §7, step 2) |
| Phase 2 (sign-in, Studio, rendering) | **Waiting for the VPS purchase** (see §8) |

---

## 2. Architecture

### Phase 1 (now): everything public on Cloudflare

```
Browser ──► quranstudio.org (Cloudflare Worker "quranstudio")
              ├─ static assets: the built website (apps/web/dist) + /_data/* exported files
              └─ /api/*  → apps/edge/src/worker.ts
                    ├─ /quran/surahs, /quran/editions, /quran/surahs/N/ayahs, /quran/search
                    │     → served from /_data (verified text exported from our MySQL, unchanged)
                    ├─ /discover/timings, /discover/word-timings
                    │     → /_data files prepared on the dev machine (ffmpeg + aligner)
                    ├─ /discover/* (translations, tafsir, tajweed, search, audio, reciters, download)
                    │     → live Qurani.ai calls using the SAME service code as the Node API
                    └─ anything else (auth, Studio, rendering) → 503 "STUDIO_COMING_SOON"
```

- The website is built with `VITE_STUDIO_ENABLED=false`: sign-in and Studio routes show the
  "coming soon" page (`apps/web/src/pages/StudioComingSoonPage.tsx`), the Recitation Library
  option and "Sign In" are hidden.
- The Worker reuses `apps/api/src/integrations/qurani/*` directly. `apps/edge/build.mjs` swaps
  three modules for edge stubs (`apps/edge/stubs/`): `config/env.js`, `database/mysql.js`, `mysql2`.
  The mysql stub answers the integrity check (`attachCanonical`) from the exported verified text,
  so `canonicalMatch` and tajweed colouring work exactly as on the Node API.
- Free-plan limits that matter: 100,000 Worker requests/day (static files don't count),
  10 ms CPU per request, 20,000 static files per Worker.

### Phase 2 (after the VPS): add the Studio server behind the same domain

```
Browser ──► quranstudio.org (same Worker)
              ├─ static site + public reader data (unchanged, still free)
              └─ /api/* not handled at the edge → proxied to the VPS (api origin)
VPS (Ubuntu 24.04): nginx → Node API (apps/api) + render worker (workers/render-worker)
                    + MySQL + ffmpeg (+ optional alignment worker, workers/alignment-worker)
Files: Cloudflare R2 (STORAGE_DRIVER=r2) — 10 GB free, no download fees
```

Keeping `/api` on the same domain keeps cookies first-party (refresh-token cookie) and needs no CORS.

---

## 3. Repository layout for deployment

| Path | Purpose |
|---|---|
| `apps/web/` | React website. `seo/seo-pages.ts` writes 116 pre-rendered pages + sitemap at build |
| `apps/edge/src/worker.ts` | Cloudflare Worker (public API at the edge) |
| `apps/edge/build.mjs` | Bundles the Worker, assembles `.site/` = `web/dist` + `data/` + search index + `_headers` |
| `apps/edge/wrangler.jsonc` | Worker config (name `quranstudio`, custom domain `quranstudio.org`) |
| `apps/edge/_headers` | Security headers (CSP etc.) for static files |
| `apps/edge/scripts/export-data.mjs` | Exports verified text + prepares reciter timings from the local API |
| `apps/edge/data/` | Exported data (**git-ignored**, regenerate with the export script) |
| `apps/edge/.site/`, `.site-worker/` | Build output (**git-ignored**) |
| `infrastructure/deploy/` | nginx + systemd examples for the Phase 2 VPS |
| `infrastructure/migrations/` | MySQL schema (001–013), run in order on a new database |
| `docs/HOSTING-AND-DEPLOYMENT.md` | Backup/restore runbook (MySQL) |

---

## 4. Deploy Phase 1 (website + edge API)

Prerequisites on the dev machine: Node.js, the repo installed (`npm install`), Wrangler logged in
(`npx wrangler login` once; `npx wrangler whoami` to check).

```bash
# 1. Build the website for the public domain, Studio switched off
cd apps/web
VITE_SITE_URL=https://quranstudio.org VITE_STUDIO_ENABLED=false npx vite build

# 2. Assemble and deploy the Worker
cd ../edge
node build.mjs            # needs apps/edge/data (see §5)
npx wrangler deploy       # uploads only changed files; prints the version id
```

Check after every deploy:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://quranstudio.org/quran/36          # 200
curl -s https://quranstudio.org/api/v1/health                                       # {"ok":true,"mode":"edge"}
curl -s "https://quranstudio.org/api/v1/discover/ayah/36:1?editions=quran-uthmani" | grep -o '"canonicalMatch":true'
```

Local test before deploying (no custom domain):

```bash
cd apps/edge
# .wrangler-local.jsonc = wrangler.jsonc without the "routes" line (git-ignored)
npx wrangler dev -c .wrangler-local.jsonc --port 8787 --local
```

Rollback: `npx wrangler rollback` (or Cloudflare dashboard → Workers → quranstudio → Deployments).

---

## 5. Data export & adding reciters

The export reads from the **local API** (`npm run dev:api`, port 4000, local MySQL with the
verified Tanzil Uthmani edition). Quran text is copied byte-for-byte; nothing is generated or edited.

```bash
# Everything in the launch list (resumes; finished files are skipped)
node apps/edge/scripts/export-data.mjs

# Specific reciters (can run a second copy in parallel to go faster)
node apps/edge/scripts/export-data.mjs --reciters ar.husary.hafs,ar.minshawi.hafs
```

- About **1 hour per reciter** (114 surahs: ayah timings + word timings).
- Only reciters with per-ayah **and** whole-surah audio are prepared (exact ayah timing).
- `apps/edge/data/prepared.json` lists finished reciters; the Worker marks them `syncReady`.
- Logs: `apps/edge/export.log`, `apps/edge/export2.log`.
- **After new reciters finish:** rebuild and redeploy (§4). The reciter list is edge-cached for up
  to 1 hour after a deploy.

Launch list (in order): Alafasy, Abdul Basit (Murattal), Abdul Basit (Mujawwad), Husary, Minshawi,
Sudais, Shuraym, Maher Al-Muaiqly, Ghamdi*, Ajamy, Yasser Al-Dossari*, Muhammad Ayyoub, Shatri,
Nasser Al-Qatami*, Hudhaify, Abdullah Basfar. (*no per-ayah audio: skipped, audio-only.)

---

## 6. Cloudflare account facts

| Item | Value |
|---|---|
| Worker | `quranstudio` (Workers & Pages) |
| Custom domain | `quranstudio.org` (DNS record + certificate managed by Cloudflare) |
| Compatibility | date `2026-12-01`, flag `nodejs_compat` |
| Static assets | `html_handling: drop-trailing-slash`, `not_found_handling: single-page-application`, Worker runs first only for `/api/*` |
| Login on a new machine | `npx wrangler login` (browser OAuth; no API keys in the repo) |

---

## 7. Pending manual steps (owner)

1. **www → root redirect** (Cloudflare dashboard → quranstudio.org):
   - DNS → Add record: `AAAA`, name `www`, IPv6 `100::`, **Proxied**.
   - Rules → Redirect Rules → template **"Redirect from WWW to Root"** → Deploy.
2. **Search engines:**
   - Google Search Console → add property `quranstudio.org` (Domain, verify by DNS TXT in Cloudflare)
     → Sitemaps → submit `https://quranstudio.org/sitemap.xml`.
   - Bing Webmaster Tools → import from Google Search Console (or add the site + sitemap).
3. **SSL/TLS** → Edge Certificates → **Always Use HTTPS: On**.

---

## 8. Phase 2 — Studio server (start after buying the VPS)

### 8.1 VPS requirements

- 2+ vCPU, **4 GB RAM** minimum, 40 GB+ SSD, **Ubuntu 24.04**, full root SSH.
- Not shared/"application" hosting: rendering needs ffmpeg, long-running workers and root.

### 8.2 Server setup (in order)

1. Secure SSH (key login, disable password login), create user `quranreels`, enable `ufw` (22, 80, 443).
2. Install Node.js 22 LTS, MySQL 8 (or MariaDB 10.11+), nginx, ffmpeg, git.
3. Clone the repo to `/var/www/quran-reels`, `npm ci`, then `npm run build` (shared types, scene,
   API, web). The render worker runs as described in its systemd example.
4. MySQL: create database + user; run `infrastructure/migrations/001…013` in order; import the
   verified Quran edition (same data as local; verify 6236 ayahs and the edition's checksum_sha256 per
   `docs/QURAN-SOURCE-AND-INTEGRITY.md`).
5. Secrets in `/etc/quran-reels/api.env` (chmod 600, never in git): `JWT_SECRET`,
   `SETTINGS_ENCRYPTION_KEY`, `MYSQL_*`, `STORAGE_DRIVER=r2`, `R2_*`, `APP_PUBLIC_URL=https://quranstudio.org`,
   `CORS_ORIGIN=https://quranstudio.org`, `TRUST_PROXY=true`, `QURANI_*`.
6. Cloudflare R2: create bucket + API token (Object Read & Write, this bucket only) → `R2_*`.
7. systemd: copy `infrastructure/deploy/quran-reels-api.service.example` and
   `quran-reels-render-worker.service.example` → enable + start.
8. nginx: `infrastructure/deploy/nginx.conf.example` (+ `security-headers.conf`), API on
   `api.quranstudio.org`; Cloudflare DNS `A api → VPS IP` (Proxied); SSL mode **Full (strict)**
   with a Cloudflare Origin Certificate on nginx.
9. Cron: `infrastructure/cron/cleanup-expired.ts` (daily) — deletes expired exports to keep R2 small.
10. Backups: `docs/HOSTING-AND-DEPLOYMENT.md` (daily MySQL dump to R2, monthly restore test).

### 8.3 Connect the edge to the VPS (code change, do in Phase 2)

- In `apps/edge/src/worker.ts`, replace `throw COMING_SOON` (and the non-GET early return) with a
  proxy to `env.API_ORIGIN` (`https://api.quranstudio.org`), passing method, headers, body and
  cookies; add `"vars": { "API_ORIGIN": "https://api.quranstudio.org" }` to `wrangler.jsonc`.
- Keep the edge-served public routes (fast, cached, free).
- Build the website with `VITE_STUDIO_ENABLED=true` (sign-in, Studio, Recitation Library return).
- Test: register → verify email → create a reel → render → download from R2.

### 8.4 Render capacity rules (free service, unknown traffic)

- One render at a time per server (queue), a daily render limit per user, exports auto-expire.
- Upgrade the VPS only when the render queue is regularly long; the website stays free.

---

## 9. Later: mobile apps

- **Phone layout (live 10 Dec 2026):** below 768px the home page and reader use the app design
  (`.doc/UI UX design proposal/Mobile-APP/`): `apps/web/src/components/mobile/` (MobileHome,
  MobileReader, MobileTabBar). Reader links accept `?panel=surahs|reciters|library|playlists|search|more|settings`,
  `?mode=word|ayah|audio`, `?learn=1`, `?tab=translation|tafsir`. Images: `apps/web/public/images/m/`.
- **PWA (now):** installable from the site (Install button / banner; iPhone shows
  Share → Add to Home Screen steps). Service worker `apps/web/public/sw.js` — bump `VERSION` when
  its caching rules change.
- **Native iOS/Android (later):** reuse the same `/api/v1` on quranstudio.org. Apple Developer
  $99/year, Google Play $25 once.

---

## 10. Rules that must never change

- Never generate, modify or paraphrase Quranic text with AI. The site shows only the verified
  Tanzil Uthmani text from our database (exported unchanged) and checks provider text against it.
- Qurani.ai content is used under its free, non-commercial terms (decision 8 Dec 2026). If the
  service ever becomes paid/for-profit, switch it off or get written permission from Misraj AI.
- Never commit `.env` files, API tokens or the R2/JWT secrets. `.doc/brand/` originals and design
  PNGs stay out of git unless the owner asks.

---

## 11. How to resume with Claude

Say: *"Read docs/QURAN-STUDIO-DEPLOYMENT-WORKFLOW.md and continue"*, then one of:
- "Deploy the new reciters" → §5 then §4.
- "I bought the VPS: <provider, plan, IP>" → §8.
- "Submit to Google/Bing" → §7.
