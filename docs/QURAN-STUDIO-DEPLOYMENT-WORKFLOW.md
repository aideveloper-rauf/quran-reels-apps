# Quran Studio — Deployment Workflow & System Implementation

> **Start here to continue the work.** This file records how quranstudio.org is built and deployed,
> what is live, what is pending, and how the Phase 2 Studio server is set up and operated.
> Last updated: 16 December 2026.

---

## 1. Status at a glance

| Area | Status |
|---|---|
| Domain | `quranstudio.org` bought at Namecheap, DNS moved to Cloudflare (Free plan), **Active** |
| Phase 1 (public reader) | **Live** at https://quranstudio.org on a Cloudflare Worker, $0/month |
| Reciters with word-by-word highlighting | Alafasy (114 surahs) and Al-Husary (113) live; about 150 more Hafs reciters can follow from MP3Quran after the owner's test (`word-sync/README.md`) |
| All other reciters | Playable; most light up ayah by ayah |
| `www.quranstudio.org` | **Pending:** DNS record + redirect rule (see §7, step 1) |
| Google Search Console / Bing | **Pending** (see §7, step 2) |
| Studio server (VPS) | **Running** — HostKey, Spain, 82.22.131.39, API + render worker + MySQL (see §8) |
| `api.quranstudio.org` | **Live** behind Cloudflare (Proxied, Full strict), health OK |
| Edge → server proxy + Studio-enabled website | **Live since 13 Dec 2026** (Worker version 8d23fc8e; sign-in works on quranstudio.org) |
| Admin account | `admin@quranstudio.org` created (admin role); owner changes the password after first login |
| Email | **Own mail server live on the VPS** (mailboxes; **Zerone Mail https://inbox.quranstudio.org** (§8.5c); backup webmail https://webmail.quranstudio.org, admin /admin/); SMTP ports unblocked by HostKey 13 Dec 2026; **MX switched to mail.quranstudio.org 13 Dec 2026** — all incoming mail lands on the VPS (see §8.5b) |
| Reverse DNS (PTR) `mail.quranstudio.org` | Set; HostKey confirmed, propagating (up to 24 h from 13 Dec 2026) |

### Servers

| Server | Work | Notes |
|---|---|---|
| Cloudflare Worker | The public website and edge API | Free plan |
| Website VPS, HostKey 82.22.131.39 | Studio API, database, mail, our copy of the recitations (`recitation-mirror`), word timings, hourly publisher | Key-only SSH |
| Word sync VPS 135.126.87.94 | Measures recitations that have no published word timings (`wordsync`) | Nothing else runs there |
| InstaBox | Second measuring server and other heavy jobs | Free; pauses itself after 8 hours and must rest |

The owner's PC is needed only to write and publish code.

### Pages rebuilt to the owner's designs

| Page | State |
|---|---|
| Home, Quran / Listen | Live |
| Daily Adhkar, Duas, Manzil, Qira'at, Hadith | Live, one shared template (`components/site/Board.tsx`) |
| Kids | Live 16 Dec 2026 (`pages/KidsPage.tsx`, `components/kids/`) |
| Talks, Nasheeds | Live 16 Dec 2026. The channels' own YouTube videos; nothing is loaded from YouTube before play |
| News | Live 16 Dec 2026. Publishers' public feeds (`apps/edge/src/news.ts`). Before a build, refresh the kept list: `node --no-warnings scripts/news-feeds.mjs` in `apps/edge` |
| Ummah, Quiz, Search | Live 16 Dec 2026 (`components/ummah/`, `components/quiz/`, `components/search/`) |
| Phone app (home, welcome, listening, profile) | Built 17 Dec 2026 from `Mobile-App-1.png`: `components/mobile/`, `pages/ProfilePage.tsx`, iPhone start pictures `public/splash/` |
| Ummah discussions | Built 17 Dec 2026. API `modules/community/`, tables in migration 014, page `components/community/`. Three reports by different members hide a post; moderators see Reports under Discussions |
| Next | The design the owner sends next |
| Later | Remaining app screens, admin panel, Studio |

### How a page is made

1. The owner sends a design. 2. It is built on the shared template with real numbers, verified text and named sources.
3. Checked in English and Arabic, on computer and phone, with its sound. 4. Committed, pushed, deployed (§4) and tested again on the live site.
5. Report to the owner, who then sends the next design.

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

## 8. Phase 2 — Studio server (VPS, set up 13 Dec 2026)

### 8.1 The server

| Item | Value |
|---|---|
| Provider / plan | HostKey VPS, server id **79947**, location Spain (ES), $5.70/month |
| Size | 4 vCPU, 6 GB RAM, 120 GB SSD, 1 Gbit/s, 3 TB traffic |
| OS | Ubuntu 24.04.5 LTS, hostname `quranstudio`, timezone UTC |
| IP | `82.22.131.39` (hidden behind Cloudflare for the web; visible only as `mail.quranstudio.org`) |
| Control panel | https://invapi.hostkey.com/?my_servers&id_server=79947 (browser console, reinstall, PTR) |
| SSH | `ssh -i ~/.ssh/quranstudio_ed25519 root@82.22.131.39` — **key only**, passwords disabled |
| SSH host key | ED25519 `SHA256:OACLOyaUHd3XqhEPYBZdq33xKWLLZxYp2hsiMNoLvE0` (verified in the console) |

The SSH private key lives only on the owner's PC (`C:\Users\Lenovo\.ssh\quranstudio_ed25519`).
If it is lost: log in through the HostKey browser console and add a new public key to
`/root/.ssh/authorized_keys`. If the host key ever changes, verify it in the console
(`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`) before trusting it.

### 8.2 What was set up (in order)

1. **SSH hardening**: `/etc/ssh/sshd_config.d/00-quranstudio-hardening.conf` (root by key only,
   no passwords). HostKey's cloud-init regenerated host keys and the hostname on every boot; pinned
   off in `/etc/cloud/cloud.cfg.d/99-quranstudio.cfg`.
2. **Base**: full upgrade, `ufw`, `fail2ban`, `unattended-upgrades`, user `quranreels` (app) and
   system user `quranreels-render` (render worker, member of group `quranreels`).
3. **Software**: Node.js 22 (NodeSource), MySQL 8.0, nginx 1.24, ffmpeg 6.1 (libass),
   Google Chrome stable (Google's apt repo, for the render worker's overlay renderer), Postfix + OpenDKIM.
4. **Code**: `/var/www/quran-reels`, cloned from GitHub branch `audit/production-hardening` with a
   **read-only deploy key** (`~quranreels/.ssh/github_deploy`, added under the repo's Deploy keys).
   `npm ci` + `npm run build`.
5. **Database**: MySQL db `quran_reels`, user `quranreels@localhost` (that database only).
   Migrations 001–013 applied. Edition `tanzil-uthmani-v1` copied from the verified dev database
   and checked identical: 6236 ayahs, 77881 words, 114 surahs, checksum `6bdc8f7d…70dc`,
   text fingerprint `fa8bd415…b256` (recorded in `audit_logs`). The dev sample edition was not copied.
6. **Secrets**: `/etc/quran-reels/api.env` (root:quranreels, 640). Generated on the server, never
   shown or committed: `JWT_SECRET`, `SETTINGS_ENCRYPTION_KEY`, `MYSQL_PASSWORD`; plus `R2_*`,
   `HOST=127.0.0.1`, `APP_PUBLIC_URL`/`CORS_ORIGIN=https://quranstudio.org`, `TRUST_PROXY=true`,
   `CHROME_PATH`, `RENDER_JOB_CONCURRENCY=1`, `RENDER_WORKER_AUTOSTART=false`. Qurani.ai needs no key.
7. **R2**: bucket `quranstudio-media`, token *Object Read & Write* on that bucket only (cannot change
   bucket settings). Write/read/delete tested from the server.
8. **Services (systemd)**: `quran-reels-api` (Node, `127.0.0.1:4000`, MemoryMax 1.5G) and
   `quran-reels-render-worker` (tsx, user `quranreels-render`, 1 job at a time, MemoryMax 3G,
   CPUQuota 300%, read-only filesystem except `/var/www/quran-reels/tmp`). Both start at boot and
   restart on failure.
9. **nginx**: `/etc/nginx/sites-available/quranstudio-api` — only `api.quranstudio.org/api/*` →
   `127.0.0.1:4000`; other paths 404; unknown hosts and direct-IP requests dropped. TLS with a
   **Cloudflare Origin Certificate** (`*.quranstudio.org`, valid to 2041) in `/etc/ssl/quranstudio/`.
   Real visitor IP from `CF-Connecting-IP` (`/etc/nginx/conf.d/cloudflare-realip.conf`).
10. **Firewall**: SSH 22 open; **80/443 only from Cloudflare's IP ranges**
    (`/usr/local/sbin/quranstudio-cf-firewall`, refreshed weekly).
11. **Cloudflare**: DNS `A api → 82.22.131.39` (**Proxied**), SSL/TLS mode **Full (strict)**.
12. **Admin**: `admin@quranstudio.org` registered through the API, promoted with
    `src/database/create-admin.ts`, email marked verified by hand (audit-logged) until email works.

### 8.3 Connect the website to the server (edge proxy)

Done in code (commit `3670a54`): `apps/edge/src/worker.ts` answers the public reader at the edge as
before and forwards everything else (all writes, and GETs outside the reader routes — sign-in,
Studio, library, rendering) to `env.API_ORIGIN`, uncached. `wrangler.jsonc` sets
`"vars": { "API_ORIGIN": "https://api.quranstudio.org" }`. Tested locally with `wrangler dev`:
edge reader OK, login through the proxy OK (HttpOnly/Secure/SameSite=Strict cookie on quranstudio.org).

**Live since 13 Dec 2026.** Visitor IP: Worker subrequests reach nginx from a Cloudflare Worker
address, so the Worker sends `X-QS-Client-IP` + `X-QS-Edge-Secret` (Worker secret
`EDGE_PROXY_SECRET`; server copy `/etc/quran-reels/edge-proxy-secret`). nginx
(`/etc/nginx/conf.d/quranstudio-edge-ip.conf`) trusts the IP only when the secret matches; log
`/var/log/nginx/quranstudio-api.log` shows `client via connecting-address`. To rotate: new secret on
the server → `wrangler secret put EDGE_PROXY_SECRET` (pipe it in, never paste) → reload nginx.

Deploy (changes the live site — owner approval):

```bash
cd apps/web
VITE_SITE_URL=https://quranstudio.org VITE_STUDIO_ENABLED=true npx vite build
cd ../edge
node build.mjs
npx wrangler deploy
```

Then test: sign in as admin → System Settings visible → create a reel → render → download.
Rollback: `npx wrangler rollback` (returns to the "coming soon" version).

### 8.4 Render capacity and free-tier rules

- One render at a time on the server (queue); concurrent active renders limited per user.
- Finished videos (`renders/` in R2) expire after **24 hours**.
- Cron `/etc/cron.d/quranstudio`:
  - `cleanup-expired.ts` **hourly** — deletes expired videos/uploads from R2;
  - `r2-usage-check.ts` **daily 03:30 UTC** — warns at **8 GB** (free tier is 10 GB);
  - `quranstudio-cf-firewall` **weekly** (Mon 04:45 UTC).
- Owner rule: stay inside Cloudflare's **free** tiers (R2 storage price rises to $0.0185/GB from
  1 Jan 2027 — only matters above 10 GB).
- Owner to-do (Cloudflare dashboard): R2 lifecycle rule `renders/` → delete after 2 days; billing
  notification for R2 usage.
- Upgrade the VPS only when the render queue is regularly long; the website stays free.

### 8.5 Email (verification and password reset)

- HostKey blocks outgoing SMTP ports (24, 25, 465, 587, 2525) on every VPS until support approves.
  Ticket filed 13 Dec 2026; HostKey asked for an A record pointing to the server — done.
- **Own send-only mail server** (owner's choice over Brevo/ZeptoMail): Postfix listening on
  `127.0.0.1:25` only, never relays for others, rate-limited; OpenDKIM signs as `quranstudio.org`,
  selector `qs2026` (key tested OK against DNS).
- **DNS (Cloudflare)**: `A mail → 82.22.131.39` (**DNS only**, must stay grey);
  SPF `v=spf1 ip4:82.22.131.39 mx ~all` (since the MX cutover, 13 Dec 2026);
  DKIM `qs2026._domainkey`; DMARC `v=DMARC1; p=none; rua=mailto:admin@quranstudio.org; adkim=r; aspf=r`.
  MX `mail.quranstudio.org` (priority 10); the Namecheap `eforward1–5` forwarding was removed 13 Dec 2026.
- **PTR** `82.22.131.39 → mail.quranstudio.org`: set in the HostKey panel; the reverse zone
  `22.82.in-addr.arpa` is hosted on Azure DNS, so it may need HostKey to apply it.
- **When HostKey opens the ports**: test delivery to Gmail and Outlook (inbox, not spam, DKIM/SPF
  pass) → Admin Panel → SMTP: host `127.0.0.1`, port `25`, no encryption, no login, from
  `noreply@quranstudio.org` → turn on *Require email verification* → after a few clean weeks,
  DMARC `p=quarantine`.
- **Fallback**: the app can also send through Brevo's HTTPS API (SMTP host `api.brevo.com`, port 443,
  password = Brevo API key), which works even while SMTP ports are blocked.

### 8.5b Mailboxes and webmail (set up 13 Dec 2026)

| Part | Details |
|---|---|
| Webmail (Roundcube 1.7.7) | https://webmail.quranstudio.org — read/send, folders, filters, password change (Settings → Password) |
| Mail admin (PostfixAdmin 4.0.7) | https://webmail.quranstudio.org/admin/ — login `superadmin@quranstudio.org`; create/delete mailboxes and aliases |
| First mailbox | `admin@quranstudio.org` (2 GB); aliases abuse@, postmaster@, hostmaster@, webmaster@ → admin@ |
| Phone/Outlook | IMAP `mail.quranstudio.org:993` SSL; SMTP `mail.quranstudio.org:465` SSL or `587` STARTTLS; full email as login |
| Logins | Owner's Desktop file `QuranStudio-Mail-Logins.txt` (no plain passwords kept on the server) |

Stack on the VPS:
- **Postfix**: MX on port 25 (public), submission 587/465 (login + TLS required, sender must own the
  address), virtual domains/mailboxes/aliases from MySQL db `mailserver` (read-only user `mailro`),
  delivery to Dovecot LMTP. Local app mail: `127.0.0.1:25` without login.
- **Dovecot 2.3**: `/var/vmail/<domain>/<user>/Maildir` (uid/gid 5000 `vmail`), IMAPS 993 public,
  IMAP 143 + ManageSieve 4190 on localhost only (for Roundcube), quotas, folders auto-created,
  Junk/Trash emptied after 30 days, spam goes to Junk (`/etc/dovecot/sieve/spam-to-junk.sieve`).
  Config: `/etc/dovecot/local.conf`, `/etc/dovecot/dovecot-sql.conf.ext`.
- **Rspamd 3.8 + Redis**: milter on `127.0.0.1:11332`, spam scoring (greylist 4, header 6,
  reject 15), Bayes autolearn, **DKIM signing** (selector `qs2026`, key
  `/var/lib/rspamd/dkim/quranstudio.org.qs2026.key`). OpenDKIM is disabled.
- **TLS**: Let's Encrypt `mail.quranstudio.org` via Cloudflare DNS-01 (token in
  `/root/.secrets/cloudflare.ini`, DNS-edit for this zone only), auto-renew + reload hook.
  Webmail itself uses the Cloudflare Origin Certificate (proxied `webmail` record).
- **Firewall**: 25, 465, 587, 993 open to all; fail2ban jails `postfix-sasl`, `dovecot`, `sshd`.
- **Databases**: `mailserver` (PostfixAdmin, user `mailadmin`), `roundcube` (user `roundcube`);
  passwords in `/root/.secrets/db-*`.
- **Backup**: `/usr/local/sbin/quranstudio-backup` nightly 02:10 UTC → encrypted (AES-256, key
  `/root/.secrets/backup-key`, copy in the owner's Desktop file) → R2 `backups/YYYY-MM-DD/`, 7 days
  kept. Covers databases `quran_reels`, `mailserver`, `roundcube` and `/var/vmail`. Restore tested.

- **PHP 8.5** (since 13 Dec 2026, owner asked for a current PHP): Roundcube and PostfixAdmin run on
  `php8.5-fpm` from the ondrej/php PPA (8.5.13; security support to end of 2028), same settings
  (`conf.d/90-quranstudio-mail.ini`: 25 MB uploads, `expose_php Off`, secure session cookies).
  Verified before switching: all 4,019 PHP files lint clean, real Roundcube sign-in, mailbox screen,
  styles, PostfixAdmin page + CLI, no PHP errors. `php8.3-fpm` is stopped and disabled (rollback:
  `cp /root/quranstudio-webmail.php83.bak /etc/nginx/sites-available/quranstudio-webmail`, start
  php8.3-fpm, reload nginx). Unattended security updates include the PPA
  (`/etc/apt/apt.conf.d/52quranstudio-php-ppa`). Launchpad labels that PPA "deprecated" in favour
  of packages.sury.org; it is still updated, but move to packages.sury.org if updates stop.
  PHP 8.6.0 is out but brand new — move once Roundcube/PostfixAdmin support it.
- **Mail domain must stay active**: PostfixAdmin → Domain List → the "Active" YES/NO is a one-click
  toggle. If `quranstudio.org` is switched off, Postfix stops treating it as local and sends mail
  for our own addresses to the MX (Namecheap), where it bounces. (Happened by accident 13 Dec 12:57;
  re-activated 13:45.)

**MX cutover — done 13 Dec 2026 (owner approved)**: the five `eforward*.registrar-servers.com` MX
records were replaced by `MX @ → mail.quranstudio.org` (priority 10, TTL 300) and SPF became
`v=spf1 ip4:82.22.131.39 mx ~all`. The DNS before the change is saved in
`/root/dns-before-mx-cutover.json` (rollback). Verified: 1.1.1.1 and 8.8.8.8 return the new MX and
SPF; port 25 accepts mail over TLS with a valid certificate; senders whose domain takes no mail are
refused; suspicious senders are greylisted (asked to retry after 5 minutes — real servers do).

### 8.5c Zerone Mail — the main webmail (live 13 Dec 2026)

**https://inbox.quranstudio.org** — our own mail client, branded ZERONE LANKA. Sign in with any
`@quranstudio.org` mailbox and its password. Roundcube at webmail.quranstudio.org stays as a backup
(and for changing a mailbox password).

| Part | Details |
|---|---|
| Code | Separate repo `E:\wamp64\www\zerone-mail` (local git, `main`); Next.js 16.5, React 19.3, TypeScript, Tailwind 4, ImapFlow, Nodemailer, TipTap |
| Features | Folders with unread counts, create/rename/delete folders, search, unread/flagged filters, paging, read/unread, flag, archive, junk/not junk, move, delete (to Trash; permanent in Trash/Junk), bulk actions, rich-text compose, reply/reply-all/forward (with the original attachments), attachments up to 25 MB, drafts with 30 s autosave, Sent copies, contacts with address suggestions, display name + signature, live new mail (IMAP IDLE → browser), desktop notifications, keyboard shortcuts (c, j/k, r, a, f, e, #, s, u, /), phone layout |
| Security | Server-side sessions in Redis (db 2); `__Host-` HttpOnly/Secure/SameSite=Strict cookie; mailbox password AES-256-GCM encrypted in the session; CSRF token + Origin check on every change; login rate limit (6 per mailbox, 20 per IP per 15 min); sending limit 120/hour; only `@quranstudio.org` logins; mail HTML sanitized and shown in a sandboxed frame without scripts; remote images blocked until allowed ("always from this sender" option); attachments always downloaded, never opened on our site; strict CSP with a per-request nonce |
| Server | User `zeronemail`, code `/var/www/zerone-mail/app`, systemd `zerone-mail` on `127.0.0.1:3100` (hardened, MemoryMax 768M), settings `/etc/zerone-mail/env` (root:zeronemail 640: session key, DB password), database `zerone_mail` (user `zeronemail@localhost`, via the MySQL socket) |
| Mail path | IMAP `127.0.0.1:143` upgraded to TLS (certificate checked as `mail.quranstudio.org`); sends through `mail.quranstudio.org:465` with the user's own login, so Rspamd DKIM-signs it |
| nginx | `/etc/nginx/sites-available/zerone-mail` (copy in the repo `ops/`), Origin Certificate, `/api/events` unbuffered; `Cache-Control: no-transform` so Cloudflare's Email Obfuscation does not rewrite pages |
| DNS | `inbox` A → 82.22.131.39, **proxied** |
| Dovecot | `mail_max_userip_connections = 30` (the app connects from 127.0.0.1) |
| Backup | Database `zerone_mail` added to the nightly encrypted backup |

Deploy a change: commit in the zerone-mail repo, then run `./deploy.sh` (Git Bash). It copies the
commit, runs `npm ci`, the tests and the build on the server, swaps the folders and restarts; the
previous version stays in `/var/www/zerone-mail/app.old` for a quick rollback.

Verified 13 Dec 2026 with a throwaway mailbox (deleted afterwards): 22/22 end-to-end checks
(login, wrong password, CSRF block, folders, send with attachment, delivery, live push, sanitizing,
attachment byte-identical, read state, search, flag, move, Sent copy, drafts replace, contacts,
settings, sign-out) and a real-browser check on desktop and phone with no app errors.

### 8.6 Everyday operations (run from the owner's PC; Claude can do these)

```bash
S="ssh -i ~/.ssh/quranstudio_ed25519 root@82.22.131.39"
# Update the server to the latest pushed code
$S 'cd /var/www/quran-reels && sudo -u quranreels git pull && sudo -u quranreels npm ci && sudo -u quranreels npm run build && systemctl restart quran-reels-api quran-reels-render-worker'
# New database migrations (after a pull that adds infrastructure/migrations/0xx_*.sql)
$S 'cd /var/www/quran-reels/apps/api && sudo -u quranreels bash -c "set -a; . /etc/quran-reels/api.env; set +a; npm run db:migrate"'
# Status and logs
$S 'systemctl status quran-reels-api quran-reels-render-worker --no-pager | head -20'
$S 'journalctl -u quran-reels-api -n 50 --no-pager'
$S 'journalctl -t quranstudio-r2 -n 5 --no-pager'        # R2 usage
curl -s https://api.quranstudio.org/api/v1/health          # API + MySQL + R2
```

---

### 8.7 News, Talks and Nasheeds (hourly, since 18 Dec 2026)

`feeds.timer` on the main VPS runs `feeds.service` every hour as the `feeds` user: `/opt/feeds/scripts/news-feeds.mjs` and
`media-feeds.mjs` write `/opt/feeds/data/media/{news,talks,nasheeds}.json`, served at `https://api.quranstudio.org/feeds/<name>.json`
(nginx, `quranstudio-api`; backup of the earlier file in `/root/quranstudio-api.nginx.bak-20261218`). The Worker reads them and falls
back to the copy saved at build time. After changing channels or feeds in `apps/edge/src/media.ts` / `news.ts`, copy both files to
`/opt/feeds/src/`. The Talks phone screen shows "Today's Talks": every talk of the last day, filled up to five from the library.

Kids letter sounds: `apps/web/public/kids/letters/` (GCompris, recorded by Makni Bassem, GPL; see CREDITS.txt there).

### 8.8 Admin panel — admin.quranstudio.org (live 18 Dec 2026)

- Same Cloudflare Worker as the site (custom domain in `apps/edge/wrangler.jsonc`). On that host the Worker serves an
  empty, `noindex` page shell and its own `robots.txt` (Disallow all); `quranstudio.org/admin/...` redirects there.
  `/`, `/index.html` and `/robots.txt` pass the Worker first so the admin host never gets the public pages.
- The web app switches to `src/admin/` (lazy-loaded, never downloaded by visitors) when the host starts with `admin.`
  (or the path starts with `/admin` on a test server). No service worker on the admin host.
- Sign-in is a normal account with the **admin** role; every `/api/v1/admin/*` route checks the role on the server.
- Round 1 screens: Dashboard (`GET /admin/overview`: real counts only), Users (`/admin/users/details`, suspend,
  roles), Roles & Permissions (matrix, create role), Logs (`/admin/audit-logs/details`, render jobs), System Health.
  Analytics, Content, Media, AI, Notifications, Settings and Backup are marked "next round".
- Content Management (live 18 Dec 2026) and Analytics & Reports (live 19 Dec 2026).
- Visitor numbers are counted by Quran Studio itself (no outside tracker, no cookie): the site sends
  `POST /api/v1/stats/hit` per page; the Worker adds `X-QS-Country`; table `site_hits` (migration 015) keeps
  no IP (daily-changing visitor hash, per-tab visit id), skips robots and Do Not Track / GPC, deletes after 400 days.
- `npm run db:migrate` on the VPS cannot see the service's database settings from a plain shell: apply a new
  migration with `mysql quran_reels < infrastructure/migrations/NNN.sql` and add its name to `schema_migrations`.

## 9. Later: mobile apps

- **Phone layout (live 10 Dec 2026):** below 768px the home page and reader use the app design
  (`.doc/UI UX design proposal/Mobile-APP/`): `apps/web/src/components/mobile/` (MobileHome, MobileListen,
  MobileTabBar). Images: `apps/web/public/images/m/`.
- **App screens (17 Dec 2026), `apps/web/src/components/app/`:** `/quran` on a phone is the Quran Explorer;
  `/quran/N?view=word|ayah|translation|tafsir|meaning` the reader (Reader.tsx); `/listen/N?view=player|audio|ayahs|words|range`
  the listening screens (ListenScreens.tsx); `/reciters`, `/reciters/alafasy`, `/juz`, and `/my/library|bookmarks|playlists|history|
  notes|downloads|progress|stats|hifz|settings|appearance|quran` (pages/AppPages.tsx). Older links (`?panel=`, `?mode=`, `?learn=1`,
  `?tab=tafsir`) still lead to the right screen. `?play=1` starts the recitation.
- **Learning and personal screens (17 Dec 2026, designs app_8 to 14):** `/learn`, `/learn/tajweed|practice|courses|stories`
  (`components/learn/`; data built by `learn/make_data.py`, which checks every story reference and tajweed example against our text),
  `/my/notifications|audio|goals|today` (`components/app/MyMore.tsx`). On a phone `/daily-adhkar`, `/duas`, `/manzil`
  (`components/app/Remember.tsx`), `/qiraat` (`learn/QiraatPhone.tsx`) and `/kids/quran` (`kids/KidsPhone.tsx`) have their own screens;
  the computer pages are unchanged. Reminders are an .ics calendar file: no push server yet.
- In React effects write `() => void window.scrollTo(...)`: new Chrome versions return a promise from it, which crashes the page on clean-up.
- What a listener does is kept in their browser only (`activity.ts`, keys `qs.*` and `qlr.*`); App Settings → Backup saves it to a file.
  Colours of the app screens are the CSS variables `--ap-*` (index.css), chosen with `data-tone`.
- Word meanings: `python apps/edge/scripts/word-meanings.py <quran-wordbyword.json>` writes `apps/edge/data/quran/meanings/` (not in git);
  roots and grammar go through the worker (`apps/edge/src/words.ts`) to Qurani.ai.
- **PWA (now):** installable from the site (Install button / banner; iPhone shows
  Share → Add to Home Screen steps). Service worker `apps/web/public/sw.js` — bump `VERSION` when
  its caching rules change.
- **Native iOS/Android (later):** reuse the same `/api/v1` on quranstudio.org. Apple Developer
  $99/year, Google Play $25 once.

**Worship and daily-life phone screens (live 17 Dec 2026, commit 849c225, designs app_15 to 25):**
`/ummah?t=prayer|qibla|calendar|events|names`, `/my/worship` (salah and ibadah tracker), `/my/activity`,
`/my/languages`, `/learn/reading`, `/daily-adhkar?tab=tasbih`, and phone versions of `/news`, `/talks`,
`/nasheeds`, `/competitions`, `/ummah`, `/search`, `/my/downloads`. Code: `components/app/` (`prayer.ts`,
`Worship`, `Tracker`, `Tasbih`, `Feeds`, `Media`, `BellHost`). Prayer bells ring only while the app is open;
closed-app notifications need the server part (push), not started.
**Support, account and charity phone screens (live 18 Dec 2026, commit 4431c06, designs 26 to 30):** `/my/privacy|help|about|feedback|
contact|report|achievements|challenges|give|organizations|guest`; on a phone `/login`, `/register`, `/forgot-password`, `/reset-password`,
`/verify-email` use `components/app/Account.tsx`. Feedback, contact and reports open the visitor's email app to `info@quranstudio.org`
(an alias of admin@ in the `mailserver` database, made 18 Dec 2026; address in `site/contact.ts`). Account emails (confirmation,
password reset) are sent since 18 Dec 2026 (see below).
**Account emails (live 18 Dec 2026):** `system_settings` rows `smtp` (host `mail.quranstudio.org`, port 25, no login, from
`noreply@quranstudio.org`, name Quran Studio) and `general` (appName Quran Studio). The API reaches Postfix by its public name
(the certificate does not cover 127.0.0.1), so Postfix `mynetworks` includes `82.22.131.39/32` (backup `main.cf.bak-20261218`)
and Rspamd `local.d/options.inc` lists `local_addrs` with the server's address, else Rspamd greylists the API's mail. Messages
carry the quranstudio.org DKIM signature. A test account `studio-test@quranstudio.org` (alias to admin@) is used for Studio tests;
its password is only in `~/.quranstudio/studio-test.txt` on the owner's PC.
**Studio phone screens (live 18 Dec 2026, commit 5b43791, designs 32 to 38):** on a phone every `/app/studio…` address shows
`components/studio-phone/` (dashboard, new, quran, audio, sync, design tabs, editor, `/app/studio/export`, exports, projects,
`/app/studio/assistant`, templates). They save through the same API calls as the computer Studio; `?full=1` opens the full tool.
**Templates:** the 14 rows of `apps/api/src/database/seed.ts` were added to production on 18 Dec 2026 (only that table; the
rest of the seed was not run). First live render the same day: Al-Ikhlas 1–4, 1080×1920, 13 s, 74 s to render.
**Still missing:** `/translations` is empty, so videos are Arabic only.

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
- "Switch the Studio on" → §8.3 (deploy).
- "HostKey opened the mail ports" → §8.5.
- "Update the server" → §8.6.
- "Submit to Google/Bing" → §7.
