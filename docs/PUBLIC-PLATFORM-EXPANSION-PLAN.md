# Quran Studio — Public Platform Expansion & Admin Move: Workflow and Implementation Plan

Status (13 Dec 2026): plan approved. **Phase 1 is live** (13 Dec 2026, Worker version `1fd92b62`, branch `feature/public-platform-phase1`). Next: Phase 2 (admin.quranstudio.org).
Written: 13 Dec 2026. Inputs: the 32 designs in `.doc/UI UX design proposal/New Desing Proposal/`,
`quran_studio_public_platform_expansion_spec.md` (same folder), and an audit of this repository.

---

## 1. The goal

Turn quranstudio.org from "Quran reader + Creator Studio" into the full platform shown in the designs:
**Read • Listen • Learn • Practice • Connect • Create**, and move the admin panel to its own, locked-down
address **admin.quranstudio.org**.

The work is finished when all of these are true:

1. Every design has a matching, working screen that passes the visual check in §9.
2. Every number, name and religious text on screen comes from a real, named source. Nothing is copied from the images.
3. The admin panel can be reached **only** at admin.quranstudio.org, behind the five security layers in §5.
4. The reader, the listener and Creator Studio still work as they do today. The existing tests and the end-to-end smoke test still pass.
5. Each phase went live behind a feature flag and was signed off by the owner before the next one started.

---

## 2. What was reviewed

### 2.1 Public designs (19)

| # | Design | Page | Builds on today's code |
|---|---|---|---|
| 28 | Homepage "A Companion for Daily Deen" | `/` | `HomePage`, `HeroSection`, `QuranHomeReader` |
| 22 | Quran reading | `/quran/:surah` | `QuranListenPage`, `listen/ReaderPanel` |
| 31 | Neon night listening | `/listen` | `useListenPlayer`, `ListenChrome` |
| 23 | Reciter library | `/reciters` | `quran-explorer/ReciterPicker`, `/api/v1/reciters` |
| 02 | Qira'at | `/qiraat` | New. Uses Qurani.ai narrations (riwayat) |
| 16 | Manzil | `/manzil` | New. Its ayahs come from the canonical Quran text we already have |
| 09 | Daily Adhkar | `/adhkar` | New content type |
| 10 | Dua library | `/duas` | New content type |
| 00 | Hadith library | `/hadith` | New content type |
| 30 | Islamic Talks & Bayans | `/talks` | New. Video embeds |
| 18 | Qasidah & Nasheeds | `/nasheeds` | New. Audio; reuses the player |
| 13 | Islamic News | `/news` | New. Editorial |
| 14 | Quiz | `/quiz` | New |
| 15 | Kids | `/kids` | New |
| 12 | Global search | `/search` | New. Searches across modules |
| 21 | Profile | `/me` | Account data that exists today |
| 29 | Ummah (community) | `/ummah` | New. User posts, needs moderation |
| 06, 07 | Mobile app (3 phones; 16 screens) | Responsive PWA | `mobile/MobileHome`, `MobileTabBar` |
| 26 | Video Creator (mobile flow) | `/app/studio/*` | Existing Studio pages, made mobile-friendly |

### 2.2 Admin designs (13)

| # | Design | Admin page | Builds on today's API (`/api/v1/admin/*`) |
|---|---|---|---|
| 04 | Admin dashboard | `/` | `health-summary`, `jobs` + new stats |
| 05 | Analytics & reports | `/analytics` | New: summed-up event counts |
| 27 | Visitor analytics | `/analytics/visitors` | New: country/device/page counts only |
| 25 | User management | `/users` | `GET /users`, `PATCH /users/:id/status` |
| 01, 19 | Roles & permissions | `/roles` | `GET/POST /roles`, `PUT /roles/:id/permissions` |
| 24 | System & security | `/security` | `audit-logs`, `health-summary` + new sessions, MFA, IP rules |
| 08 | Content management | `/content` | `editions`, `recitations` + the new content types |
| 17 | Media & storage | `/media` | `recitations/upload`, media library, R2 |
| 11 | News & editorial | `/news` | New: a review-and-publish workflow |
| 20 | Notifications & SMTP | `/notifications` | `settings/smtp/test`, mailer |
| 03 | AI & training | `/ai` | `settings/llm/*`, `training/*` (much of this exists) |

### 2.3 The look all designs share

- **Colours:** dark navy background (about `#07111F`); emerald green for main buttons and the active tab; gold for headings and accents.
- **Panels:** glassy cards with a soft glow.
- **Top bar:** Home · Quran · Listen · Daily Adhkar · Duas · Manzil · Qira'at · Hadith · Talks · Kids · Learn ▾ · Ummah, then a gold **Creator Studio** button, the language picker and the profile icon.
- **Page header:** a hero banner with breadcrumbs, a gold serif title and mosque artwork.
- **Under the header:** a row of category chips.
- **Body:** three columns.
  - Left: categories and filters.
  - Middle: a featured item, the player and the latest items.
  - Right: featured people and playlists.
- **Admin:** a left sidebar menu, a top search with Ctrl+K, a row of stat tiles, tab chips, and data tables with a details panel on the right.
- **Phones:** a bottom tab bar (Home, Quran, Listen, Studio, Profile).

The site already uses navy, gold and emerald, so this is a redesign of the existing look, not a new brand.

---

## 3. Audit of today's code

| Area | What exists |
|---|---|
| Web (`apps/web`) | Vite + React 19 + React Router 7 + Tailwind 4, lucide icons. Routes: `/`, `/quran/:surah`, legal pages, login and recovery, `/app/studio/*` (7 steps). **No admin route:** the admin panel is the `SystemSettingsPanel` section *inside* Creator Studio (`StudioSidebar` → "Admin Panel"). |
| API (`apps/api`) | Express + MySQL. `/api/v1/admin/*` is guarded server-side by `requireAuth` + `requireRole('admin')` (`admin.router.ts:260`). It has 33 admin endpoints (settings, LLM, training, recitations, users, roles, audit logs). |
| Login | JWT access token (1 h, kept in memory only). Refresh token in an HttpOnly cookie `qr_refresh` (`SameSite=Strict`, host-only, path-scoped). Role and suspension checks are cached for only a few seconds. |
| Roles | `admin`, `editor`, `creator` with a permission list. **No two-factor login.** |
| Edge (`apps/edge`) | One Cloudflare Worker `quranstudio`: serves `.site`, proxies `/api/*` to `api.quranstudio.org` (VPS), caches content. |
| Database | Plain-SQL migrations `infrastructure/migrations/001…013`. |
| Tests | API unit tests, scene tests, `scripts/e2e-smoke.mts`. |

**What this means for the plan:**

1. The admin panel's code is downloaded by everyone who opens the Studio today. The server still protects the admin endpoints, but the admin screens, the endpoint list and the settings layout are visible to anyone. Moving admin to its own site fixes this.
2. A stolen admin password plus a stolen refresh cookie is enough to take full control today, because there is no second factor. MFA is the first security job in Phase 2.
3. Most of the admin *API* already exists. The admin work is mainly new screens, permission checks per action, and real statistics.

---

## 4. Content integrity: what we will NOT copy from the images

The designs are mock-ups. The following parts of them must **not** be copied into the product.

| In the images | What we do instead |
|---|---|
| Arabic Quran text, Hadith, Duas and Adhkar drawn in the images | Shown **only** from the canonical database or a licensed, named source, with its reference (book, number, grading). Never typed from an image, never AI-written. |
| Counts such as "7,563 Hadith", "1,248,320 users", "182 reciters", "2,486 talks", view counts | Shown only when counted from real data. Otherwise the number is hidden, not made up. |
| Faces of real-looking reciters and scholars (AI-generated) | Licensed photos with written permission, or a neutral monogram/initials. AI faces made to look like real people are never used. |
| Named scholars on Talks (Mufti Menk, Yasir Qadhi, etc.) | Only official channel embeds (YouTube no-cookie) of creators we may embed, with their names exactly as their channel gives them. No "verified" tick unless we actually verified them. |
| Leaderboards with children's names (Kids, Quiz) | No public leaderboards for children. A child sees only their own progress. Usernames are never shown publicly for child accounts. |
| "AI Search Summary", "AI News Discovery" | AI may *suggest* items and link to sources. It never writes religious rulings or texts. Every AI summary shows its sources, and news goes through human review before publishing. |
| News stories (Hajj 2027 dates, etc.) | Real articles only, from feeds we may use (headline + short summary + link to the source). Never invented. |
| Charity "Gaza Relief 72%" | Not built until we work with a registered charity. Collecting money is outside this plan. |
| Admin numbers (3.4 TB storage, $42 API cost, 99.98% uptime) | Read live from the server, R2 and the providers. "Not available" when we cannot measure it. |

These rules match the spec's non-negotiables and §10 of the deployment workflow.

---

## 5. Moving the admin panel to admin.quranstudio.org: security design

### 5.1 Why move it at all

A separate address is a separate **browser origin**. That gives us four things:

- **Nothing shared with the public site.** Cookies, storage and scripts on quranstudio.org cannot be read or used by admin pages, and the other way round. A cross-site-scripting bug on the public site therefore cannot act as an admin.
- **One gate in front of everything.** We can put Cloudflare's sign-in wall in front of the *whole* address. Attackers cannot even load the admin page or probe its login form.
- **Stricter rules where they matter.** The admin site can have stricter security headers, shorter sessions and no search-engine indexing.
- **No admin code in the public download.** Anyone who opens the public site or Studio no longer receives the admin screens.

### 5.2 The five layers (an attacker must beat all of them)

```
Browser ──► [1] Cloudflare Access (Zero Trust)  ──► [2] admin site (own Worker, strict headers)
                 email one-time code / Google,           no secrets, no indexing
                 optional country / IP rule
        ──► [3] Admin sign-in: password + TOTP (MFA), separate short session
        ──► [4] API checks: Access token + admin JWT + permission per action
        ──► [5] Audit log of every change + alert e-mails
```

**1. Cloudflare Access** (Zero Trust, free for up to 50 users)
- An "Access application" for `admin.quranstudio.org` lets only listed email addresses through, using a one-time code sent by email (or Google sign-in).
- Optional rule: only from Qatar/Sri Lanka, or only from fixed IPs.
- Cloudflare stops everyone else before the request reaches our code.
- Every request that passes carries a signed `Cf-Access-Jwt-Assertion` header.

**2. Its own Worker and build** (`apps/admin`, separate from `apps/web`)
- Response headers:
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`
  - `X-Robots-Tag: noindex, nofollow`
  - `Referrer-Policy: no-referrer`
  - `Cache-Control: no-store` for HTML
- No third-party scripts, fonts or analytics.
- `robots.txt` blocks everything.
- The public site gets **no** admin link and no admin code. The Studio's "Admin Panel" button becomes a plain link to the admin address, shown only to admins.

**3. Admin sign-in with two-factor (MFA)**
- **Login:** admins sign in again on the admin site; public-site sessions are never reused.
- **Two-factor code:**
  - A six-digit code from an authenticator app (TOTP) is required for every account that holds any admin permission. This is enforced on the server.
  - Recovery codes are stored hashed, not readable.
- **Cookie:** separate and host-only: `__Host-qs_admin`, `Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`.
- **Session length:** access token 10 minutes. The session ends after 30 minutes idle, or after 12 hours at the most.
- **Re-checks:** these actions need the password or two-factor code again (step-up):
  - changing roles
  - deleting a user
  - changing SMTP, LLM or storage keys
  - restoring a backup
  - maintenance mode
- **Lockouts:** after 5 failed tries an account is locked for 15 minutes and the owner gets an email. Admin logins have their own rate limit.

**4. API checks (defence in depth)**
- **Route:** admin calls go to `admin.quranstudio.org/api/admin/*`. The admin Worker forwards them to the VPS, adding a shared secret header.
- **Public routes:** the public Worker **refuses** `/api/v1/admin/*`. nginx on the VPS also refuses `/api/v1/admin/*` unless it carries that header. So the admin API cannot be reached through quranstudio.org or api.quranstudio.org.
- **Checks on every admin request:**
  1. The Cloudflare Access token, checked against Cloudflare's public keys and our application's ID.
  2. The admin JWT.
  3. A two-factor flag inside the session.
  4. The **specific permission** for that action, for example `users.suspend` or `roles.assign`. Permission checks replace today's single `requireRole('admin')`. Anything not allowed explicitly is refused.
- **Allowed origins (CORS):** the admin routes accept only `https://admin.quranstudio.org`. The public routes keep `https://quranstudio.org`.
- **Super-admin rules:**
  - The last super-admin cannot be removed or demoted.
  - A super-admin cannot raise their own permissions without a second super-admin.
  - The number of super-admins is shown on the dashboard.
- **Secrets:** API keys (LLM, SMTP, R2) stay encrypted on the server, as today. The admin screen shows only `••••last4`, never the value.

**5. Audit log and alerts**
- **What gets logged:** every admin change is written to the append-only table `admin_audit_log`. Each row holds who, what, target, before/after (with secrets masked), IP, country, user-agent and time. The admin app has no endpoint that deletes rows.
- **Backups:** the log is included in the nightly backup to R2.
- **Email alerts to the owner** when:
  - an admin signs in from a new device or country
  - two-factor is turned off
  - a role is given or removed
  - more than five admin logins fail within an hour

### 5.3 What the owner does once (Claude guides each click)

1. Cloudflare dashboard → Zero Trust: pick a team name (free plan). Add the "Access application" `admin.quranstudio.org` with the owner's email(s).
2. Approve the DNS change: Worker custom domain `admin.quranstudio.org`.
3. On first admin sign-in, scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…). Save the recovery codes offline.
4. Change the old admin password, which is still pending from earlier.

### 5.4 Roll-out without lock-out

1. Build admin.quranstudio.org and test it while the old Studio admin panel still works.
2. Owner signs in on the new site and sets up two-factor.
3. Only then switch on "refuse `/api/v1/admin` on the public routes" and remove the panel from the Studio bundle.
4. Rollback: one Worker setting restores the old route. There are no database changes to undo.

---

## 6. Architecture changes

```
quranstudio.org        → Worker "quranstudio"        → .site (public + Studio)   /api/* → VPS (public routes only)
admin.quranstudio.org  → Worker "quranstudio-admin"  → .admin-site (admin only) /api/admin/* → VPS admin routes
  (Cloudflare Access in front)
api.quranstudio.org    → VPS nginx → API (admin routes need the admin Worker's secret header)
```

**New code**
- `apps/admin`: Vite + React app, its own bundle.
- `packages/ui`: shared design tokens and components (card, stat tile, chip row, data table, hero banner), used by both apps so they look the same.

**New database migrations** (014 onward, plain SQL like today)
- `014_admin_security`: `admin_mfa` (TOTP secret, encrypted), `admin_recovery_codes`, `admin_sessions`, `admin_audit_log`, `ip_rules`, `permissions` (with module/action) and seed data.
- `015_content_core`: a shared content model with **provenance**:
  - Fields: `content_items` (type, slug, status draft/review/published, `source_name`, `source_ref`, `license`, `reviewed_by`, `reviewed_at`), `content_translations`, `collections`, `tags`.
  - Used by Adhkar, Duas, Hadith, Talks, Nasheeds, News and Kids lessons.
- `016_engagement`: bookmarks, progress, playlists, quiz attempts (per user, private).
- `017_analytics_daily`: **only daily totals**: page group, country, device type, counts. No IP addresses or individual visitor tracks are stored. This is enough for designs 05 and 27 and is privacy-friendly. (Cloudflare Web Analytics, which is free, can supply visitor numbers too.)

**Feature flags**
- Each new public section has its own flag, e.g. `VITE_FEATURE_HADITH`.
- A server setting lets the admin hide a section without redeploying.

**Free-tier fit**
- Public content pages stay cached at the edge, as Quran pages are today.
- Video is embedded (YouTube no-cookie), not hosted.
- Nasheed audio is in R2 (free egress).
- Nothing in this plan needs a paid Cloudflare plan.

---

## 7. Content sources (owner's choice, 13 Dec 2026)

The owner chose four free APIs. Everything they offer that fits the platform will be used, under one rule: **we import into our own system.**

1. A server job copies each source's content into our MySQL tables, with the source and licence recorded on every item.
2. An editor reviews each batch in the admin panel and publishes it.
3. Visitors are then served from our own API and Cloudflare's edge cache, never directly from these APIs.

This keeps the site fast and inside free limits. It still works when a source is down, and every text shown can be traced to its source. API keys stay on the server, never in the browser.

### 7.1 What each API gives us (read from their docs, 13 Dec 2026)

| API | Free? | Key | What we use it for | Conditions in their docs |
|---|---|---|---|---|
| **UmmahAPI** (ummahapi.com) | Free, "no paywall" | Optional (raises limits) | Duas (127 duas in 27 categories, including morning and evening: **Adhkar & Duas pages**); Hadith (10 collections incl. Nawawi 40 and Qudsi); tafsir (Ibn Kathir, Muyassar, Ma'arif); 99 Names of Allah; Hijri date and Islamic events; prayer times, Qibla, moon phase; Islamic names; Zakat calculator | Asks you to "cache responses where possible". No terms page (404). Sources of duas and hadith not named, so every imported item goes through **editor review** before publishing. Town data credit: GeoNames (CC BY 4.0). |
| **HadithAPI** (hadithapi.com) | "Free for everyone" | **Required**, sent in the URL, so it is used **only from our server** | Hadith in Arabic, **English and Urdu**, with grade (Sahih/Hasan/Da'eef). 9 books, including Mishkat, Musnad Ahmad and Silsila Sahiha | No terms, attribution or source edition stated. Grades are cross-checked against UmmahAPI; any mismatch is flagged for review. |
| **GlobalQuran** (docs.globalquran.com) | "Free forever" | Required for the API (server key); not needed for data files or audio | 97 translations and 193 reciters: more **translations and reciters** for the reader and listener. Text is from Tanzil, the same source as our canonical text | "Credit translators when you show their text." Audio: "**Link our audio. Do not host it.**" So we stream it from their server and don't copy it to R2. Commercial use: "talk to us first". Quran Studio is free and ad-free, but we email them before launch to be safe. No ayah or word timings yet, so their reciters **do not** get word highlighting (our rule: only verified timing). |
| **Kalimat** (kalimat.dev) | Free tier for **personal and non-commercial** use | Required (request by Google form), header `X-Api-Key` | AI meaning-based search across Quran, the six hadith books and Athkar: **Global Search (design 12)** | Attribution to Kalimat is required ("Powered by Kalimat" under search results). No bots or scrapers, so we only call it live for user searches (cached), never to bulk-copy. Paid plans for commercial use. |

Our Quran text stays the canonical Tanzil Uthmani edition already in the database. No API above replaces it.

### 7.2 Module → source map

| Module (design) | Main source | Second source / check |
|---|---|---|
| Daily Adhkar (09) | UmmahAPI duas (morning/evening/sleep… categories) | Editor review; Quran-based adhkar show the ayah from our own text |
| Duas (10) | UmmahAPI duas | Editor review |
| Hadith (00) | UmmahAPI (10 collections) + HadithAPI (Urdu, Mishkat, Musnad Ahmad) | Grades compared between the two |
| Manzil (16) | Our canonical Quran text (7 traditional ranges) | — |
| Qira'at (02) | Qurani.ai narrations (already integrated, non-commercial) | — |
| Reader and Listen extras (22, 31, 23) | GlobalQuran translations and reciters (audio streamed) | Translator credited on screen |
| Tafsir tab | Existing tafsir + UmmahAPI (Ibn Kathir, Muyassar) | Source named per tafsir |
| Homepage widgets (28) | UmmahAPI: Hijri date, prayer times by visitor's city, Name of Allah of the day | — |
| Global search (12) | Kalimat (meaning search) + our own database search | "Powered by Kalimat" |
| Talks (30), Nasheeds (18), News (13), Quiz/Kids (14, 15) | Not covered by these APIs: official YouTube embeds, licensed audio, chosen news feeds, reviewed questions (unchanged from the first plan) | — |
| Reciter photos (23) | Initials until permission is collected | — |
| Ummah community (29) | User posts. Built last, only with a moderator | — |

### 7.3 Keys

Status, 13 Dec 2026:
- The UmmahAPI, HadithAPI and Kalimat keys are stored **only** on the server, in `/etc/quran-reels/content-apis.env` (root:quranreels, mode 640). All three were tested and work.
- The HadithAPI key contains `$` signs, so it is stored in single quotes.
- GlobalQuran: no key issued yet.

### 7.3a Things the owner does once (original list)

1. Register for free keys:
   - HadithAPI: sign up; the key appears on your profile page.
   - GlobalQuran: sign in at docs.globalquran.com/keys and choose a "server" key.
   - Kalimat: fill in their Google form.
   - UmmahAPI: optional key at ummahapi.com/register.
2. Save each key in a text file on the PC, as with the earlier secrets. Claude moves it to the server and deletes the local copy. Keys are never pasted into chat.
3. Optional but recommended: a short email to GlobalQuran and Kalimat saying Quran Studio is free, ad-free and non-profit, and asking them to confirm our use.

## 8. Phases

Each phase works like this:
1. Build on a branch, behind its flag.
2. Run the checks in §9.
3. Deploy with the flag off and switch it on for the owner only.
4. The owner signs off, then the flag is switched on for everyone.

| Phase | What | Designs | Done when |
|---|---|---|---|
| **0** | This review and plan | all | Owner approves (now) |
| **1** | Design system and new homepage: shared tokens and components, new top bar with Learn ▾, hero banner, three-column layout, mobile tab bar; homepage keeps the **Play Quran reader directly under the hero** (max 3 Arabic lines, verified timing only) | 28, 06 | Homepage matches 28 at desktop and 06 on phones; reader and Studio unchanged |
| **2** | admin.quranstudio.org: Access, own Worker, MFA, permission checks, audit log; screens: Dashboard, Users, Roles & Permissions, System & Security | 04, 25, 01, 19, 24 | All of §5 in place and tested; old Studio admin panel removed |
| **3** | Quran and Listen refresh, Reciter library, Qira'at, Manzil | 22, 31, 23, 02, 16 | Same features as today plus the new pages; audio and timing tests pass |
| **4** | Daily content: Adhkar, Duas, Hadith, plus the admin Content Management screen | 09, 10, 00, 08 | Every item shows its source; nothing published without review |
| **5** | Media: Talks, Nasheeds, plus admin Media & Storage | 30, 18, 17 | Real embeds and licensed audio only |
| **6** | Learn and account: Quiz, Kids, Profile, Search, plus admin Notifications | 14, 15, 21, 12, 20 | Child-privacy rules met; search covers all live modules |
| **7** | News + admin Editorial, Analytics, Visitor analytics, AI & Training screens | 13, 11, 05, 27, 03 | Real totals only; news only after human review |
| **8** | Ummah community (only if the owner wants it and a moderator is in place) | 29 | Reporting, blocking and moderation queue work |
| Mobile | Every phase is built phone-first; native apps stay "later" (deployment doc §9) | 07, 26 | Each page passes the phone widths in §9 |

Phase 1 and the security part of Phase 2 can run side by side. Phases 3–8 follow in order. Each phase is about one to two working sessions with Claude, plus the owner's review.

---

## 9. How each page is checked against its design

1. **Screenshot comparison.**
   - A headless browser (Puppeteer, already used for Zerone Mail) takes the built page at the design's own size (1500×1000), next to the design image.
   - The owner gets a side-by-side sheet for each page.
   - We check: layout and column widths, colours (tokens), typography, which components are present, spacing, and active states.
2. **Responsive check** at widths 320, 375, 768, 1024 and 1440. There must be no sideways scrolling, and tap targets must be at least 44 px.
3. **Data check.** Every number and text on the page is traced to its source. There must be no placeholder numbers.
4. **Accessibility.**
   - Keyboard-only use works.
   - Visible focus.
   - Contrast meets WCAG AA.
   - Arabic is marked `lang="ar" dir="rtl"`.
   - The player is usable with a screen reader.
5. **Quality gates.**
   - `npm run typecheck`, `npm test` and the e2e smoke test pass.
   - No console errors.
   - Lighthouse on phones: performance ≥ 85 and accessibility ≥ 95.
   - The public bundle contains no admin code (checked by a build test).
6. **Security tests for admin**, all automated:
   - Without Access → blocked.
   - Without MFA → refused.
   - Wrong permission → 403.
   - `/api/v1/admin` through the public site → 404.
   - Every change appears in the audit log.

---

## 10. Decisions

Decided on 13 Dec 2026:
- The plan is approved.
- The admin site is **restricted by country** in Cloudflare Access: Qatar + Sri Lanka, unless the owner names others.
- Content APIs: UmmahAPI, HadithAPI, GlobalQuran and Kalimat (§7).

Still open (sensible defaults are used until answered):
1. Which email address(es) may sign in to admin.quranstudio.org. This is needed before Phase 2 goes live.
2. Whether the Ummah community (design 29) is wanted. Default: built last, only with a moderator.
3. Reciter and scholar photos. Default: initials.

---

## 11. Progress log

### Phase 1: homepage and navigation (live 13 Dec 2026)

**What was built**
- **Site header** (`components/site/SiteHeader.tsx`):
  - The sections in the spec's order, plus a Learn ▾ menu, Creator Studio, a language menu and the account button.
  - Sections that are not built yet carry a "Soon" mark.
  - Below 1280 px the sections move into a drawer menu.
- **Section list** (`src/features.ts`):
  - Every section has a key, address, icon, description and source note.
  - A section goes live when it is marked ready in code, or when it is added to the build setting `VITE_LIVE_FEATURES`.
  - The address of a section that is not built shows `FeatureSoonPage`. That page is not indexed by search engines and says honestly where the content will come from, so there are no dead links.
- **Hero** "A Companion for Your Daily Deen":
  - "Read the Quran" button.
  - "Start Listening" button, which scrolls to the player and starts it (the click counts as the visitor's own gesture).
- **Play Quran** (`QuranHomeReader.tsx`), placed directly under the hero and rebuilt to the design-28 layout. It uses the same player engine, text, preferences and bookmarks as before.
  - **At most three Arabic lines at every width.** Tested at 320, 375, 768, 1024, 1440 and 1920 px.
  - Scrolling always stops on a line boundary, so no part-lines show.
  - In long ayahs the window follows the recited **word**. Tested through 2:282 with zero part-lines; the recited word was always visible.
  - Previous/next move by ayah.
  - Highlighting uses verified timing only:
    - with no ayah timing, the page says "Text synchronization unavailable";
    - with no word timing, whole ayahs are highlighted.
  - Translation can be switched on and off, with its own language picker. Tafsir opens on its own page.
- **Today at a Glance:**
  - Continue/Today's reading comes from the visitor's own saved progress.
  - The Hijri date is calculated in the browser (Umm al-Qura calendar), with a note that it may differ by a day.
  - Daily Dhikr and Dua of the Day say "Coming soon".
  - No made-up progress figures.
- **Explore Quran** and **Learn & Grow:** photo cards using the site's own images, converted to WebP (about 220 KB in total). Sections that are not built are labelled "Coming soon".
- **Footer:** links to the new **Content Sources & Authenticity** page (`/content-sources`), which covers the editorial policy and copyright/takedown. The unprovable claim "Join thousands of creators" was removed.
- **New route:** `/listen` opens the full reader.
- **Removed from the homepage:** Features, How It Works and Templates. The Creator Studio section, About, FAQ and the footer stay.

**Checks**
- Type-check passes.
- 62 API tests and 15 scene tests pass.
- No sideways scrolling and no console errors at any width. The only 401 is the normal "not signed in" check.
- The full reader at `/quran` and `/listen` is unchanged.

**Known limitations, handled in later phases**
- The phone bottom tabs are still Home · Quran · Reciters · Library · More. The spec asks for Home · Quran · Listen · Daily · More. This changes the reader's own panels, so it moves to Phase 3 together with the reader refresh.
- The reciter photos in the player come from the existing reader. The permission review is in Phase 3.
- Rotating a tablet across the phone/desktop layout boundary rebuilds the player. It continues from the start of the current ayah.

### Phase 1b: owner review fixes and the section pages (built 13 Dec 2026, waiting for go-ahead to deploy)

**Fixes from the owner's review**
- **Translation dropdown closed by itself.** It closed on every scroll anywhere on the page, including the verse box following the recitation. It now moves with its button and closes only if the button leaves the screen.
- **Homepage width.** The homepage now uses the same width as the reader pages (1680 px, same side margins). The header and footer match.
- **Header.**
  - Emblem with "Quran Studio" and the tagline underneath.
  - The menu spreads evenly across the bar.
- **Language menu works.** English, Arabic, Urdu, Indonesian, Turkish and French.
  - It translates the menus and main headings.
  - It switches the Quran translation shown in the readers.
  - The Arabic Quran text never changes.

**New live pages, built on the shared kit `components/site/PageKit.tsx`** (hero with breadcrumb and Arabic title, category tiles, three columns, gold frame, source note):

| Page | Design | Source | What it offers |
|---|---|---|---|
| Daily Adhkar `/daily-adhkar` | 09 | UmmahAPI | Sets; repeat counter; mark as done; tasbeeh counter; today's and this week's progress (kept on the device) |
| Duas `/duas` | 10 | UmmahAPI | 27 categories in 10 groups; favourites; recently viewed; Dua of the Day |
| Hadith `/hadith` | 00 | HadithAPI, UmmahAPI, Kalimat | 7 collections; chapter and grade filters; Arabic, English and Urdu; reference, grade and chapter; hadith of the day (Nawawi); meaning search |
| Ummah `/ummah` | 29, part | UmmahAPI | Prayer times by city or the visitor's location (asked first); Qibla; Hijri calendar and events; 99 Names. Community posts come later, once there is moderation |
| Manzil `/manzil` | 16 | Our verified text | The 18 passages with the reader's translation and daily progress |
| Qira'at `/qiraat` | 02 | Reciter catalogue (Qurani.ai) | 8 narrations with their reciters |
| Quiz `/competitions` | 14 | 99 Names and the surah list | Four quizzes built from this real data |
| Kids `/kids/quran` | 15 | Our verified text, UmmahAPI | Short surahs to memorise; everyday duas |

**Content service**
- `apps/api/src/modules/content/content.router.ts`, at `/api/v1/content/*`.
- Keys are read from `/etc/quran-reels/content-apis.env`, which a systemd drop-in loads.
- Answers are cached in memory and in MySQL (`content_cache`). If a provider is down, the last good copy is served.
- Every answer names its source.

**Still "coming soon"**
- News, Talks and Nasheeds: they have no licensed source yet.

