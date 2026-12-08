# Qurani.ai Integration, Lightweight Architecture & Quran Listener Platform

> **Status:** Implementation plan (not yet started)
> **Branch context:** written on `audit/production-hardening`, 2026-12-08
> **Scope:** (1) adopt the qurani.ai toolkit where it is accurate and allowed, (2) make the app lighter by moving bulk content to APIs/CDN, (3) extend the Reels Creator into a full Quran & Islamic companion: listen, read, recite-and-check, memorize, duas/adhkar, prayer.
> **Non-negotiable (unchanged):** AI and external APIs may assist with search, recognition, alignment, audio and metadata. **Canonical Quranic Arabic shown in a reel or in the reader always comes from our own verified edition in MySQL**, never directly from a third-party response.

---

## 0. Executive summary

| Decision | Why |
|---|---|
| Keep canonical Arabic text local (it is only ~8.5 MB JSON / one DB edition) | Integrity gate, checksum, offline-safe, no runtime dependency for the core promise. |
| Move **audio, translations, tafsir, metadata, mushaf layouts** to an API-first content gateway with a DB cache | These are the heavy/large parts (823 MB of local MP3s today) and the parts qurani.ai covers best. |
| Use qurani.ai **Nabr** (recitation corrector) for a new *Recite & Check* feature and for validating user-uploaded recitations | It is the single unique capability qurani.ai has that we cannot easily build. |
| Use qurani.ai **semantic search** for "find a verse by meaning" in both the Studio and the Listener app | Replaces keyword-only search; covers Quran + Hadith + Fatwa. |
| Use **other sources** for duas/adhkar and prayer times | qurani.ai does not offer them (verified: not mentioned anywhere on the site). |
| Wrap every provider behind one interface (`ContentProvider`) | Lets us switch / fall back between qurani.ai, local DB and other APIs; required anyway because of the license question in §2.4. |
| Grow the product into four surfaces sharing one API: **Create** (Reels, existing), **Listen**, **Read & Learn**, **Daily** (duas, adhkar, prayer) | Same users, same content, same accounts; the Listen surface feeds the Create surface ("make a reel from this ayah"). |

Expected outcome of the "lightweight" work: repository/runtime footprint drops by ~1.3 GB (local MP3 + PDFs no longer needed at runtime), first-load JS/CSS drops by an estimated 40–60 %, and the API host no longer streams audio at all.

---

## 1. Current project — what we have (analysed 2026-12-08)

### 1.1 Stack
- **Monorepo:** `apps/web` (React 19 + Vite 6 + Tailwind 4), `apps/api` (Express 4 modular monolith, MySQL 8, Zod, Argon2, JWT cookies), `apps/mobile` (Expo 52 stub, 53-line `App.tsx` + `src/api/client.ts`), `packages/scene` (shared WYSIWYG scene engine), `packages/shared-types`, `workers/render-worker` (Node + FFmpeg), `workers/alignment-worker` (Python).
- **API modules:** `admin`, `alignment` (local aligner + Whisper via Groq/OpenAI), `auth`, `design-ai`, `editor`, `health`, `media`, `projects`, `quran`, `reciters`, `rendering`, `templates`, `translations`, `users`, `verification`.
- **DB (migrations 001–011):** canonical `quran_editions / quran_surahs / quran_ayahs / quran_words`, `translations / ayah_translations`, `reciters / recitations`, `projects / project_verses`, `alignment_jobs / word_timings / alignment_revisions`, `verification_reports`, `render_jobs / exports`, video editor tables, `system_settings`, AI training tables, auth/security tables.
- **i18n:** `en`, `ar` only (`apps/web/src/i18n/translations.ts`).
- **LLM layer:** `apps/api/src/lib/llm.ts` — multi-provider chat with encrypted keys in `system_settings('ai_llm')`.

### 1.2 Weight / performance hotspots found
| Hotspot | Evidence | Impact |
|---|---|---|
| Full-Quran MP3s served by Node | `quran.router.ts` `GET /surahs/:n/audio` copies `.doc/quran/full-quran/NNN.mp3` (114 files, **823 MB**) into local storage and range-streams it from Express | API host CPU/bandwidth, single reciter only, no per-ayah files, no CDN |
| PDFs in `.doc/quran` | 17 + 159 + 193 + 128 MB | Not used at runtime; must never be deployed |
| Web bundle | `index-*.js` 359 KB, `StudioHomePage-*.js` 310 KB, `index-*.css` **315 KB**, **30 font files** (each font shipped as both `.woff` and `.woff2`, all subsets) | Slow first paint on mobile networks |
| Fonts | `packages/scene/fonts.css` imports full `@fontsource/*` CSS (latin + latin-ext + arabic subsets, 2 weights each) | Several MB downloaded by the studio |
| `public/images` | 6.7 MB shipped as static | Should be on CDN / converted to AVIF/WebP |
| Large page components | `StudioEditorPage.tsx` 2,125 lines, `QuranLibrary.tsx` 1,737 lines | Hard to code-split |
| Content scope | 1 local audio reciter, translations seeded from Tanzil, no tafsir, no word-by-word meaning, no tajweed colouring | Limits both Reels and a Listener app |

### 1.3 Strengths to keep
- Integrity architecture (verification gate, checksummed edition import, word-level timings with human review).
- Word-by-word sync engine and RTL renderer — this is exactly what a "follow-along" Listener player needs.
- Admin settings with encrypted provider keys — reuse for qurani.ai keys.

---

## 2. Qurani.ai — what it offers (verified 2026-12-08)

Qurani.ai is a **developer toolkit**, not a consumer app ("Toolkit that muslim developers need to build apps"), operated by **Misraj AI**. Pages read: `/en`, `/en/docs`, `/en/docs/mcp`, `/en/connect`, General APIs index + Ayah pages, Nabr streaming + offline pages, semantic search pages, GitHub `misraj-ai/quranhub` README.

### 2.1 Free tools
| Tool | Access | Details |
|---|---|---|
| **General REST APIs** | `https://api.qurani.ai/gw/qh/v1/...` | Sections: Ayah, Ayah theme, Edition, Font, Hizb, Hizb quarter, Juz, Manzil, Meta, Morphology, Mushaf layout, Mutashabihat, Narration differences, Page, Quran, Ruku, Sajda, Search, Similar ayah, Surah, Tajweed, Word. Verified path: `GET /v1/ayah/{reference}/{editionIdentifier}` e.g. `/v1/ayah/2:255/quran-uthmani`. Response envelope `{code, status, data:{number, text, edition{…}, surah{…}, numberInSurah, juz, manzil, page, ruku, hizbQuarter, sajda}}`. Edition ids seen: `quran-uthmani`, `en.sahih`, `ar.mukhtasar` (tafsir). |
| **MCP server** | `https://mcp.qurani.ai/mcp` (HTTP, no key) | ~60 tools: surah/ayah/juz/page/hizb, `search_quran`, `get_similar_ayahs_hafs`, `get_mutashabihat_phrases_hafs`, `get_ayah_themes`, editions/languages, audio editions by narrator, `get_tajweed_rules`, word images/line numbers, fonts, mushaf layouts (604-page Madani), sajdas, narration differences. |

### 2.2 Paid tools (subscription + API key from the qurani.ai dashboard)
| Tool | Access | Details |
|---|---|---|
| **Nabr — Quran Recitation Corrector (streaming)** | `wss://api.qurani.ai/v2?api_key=…&lang=…&audio_format=wav` | MessagePack binary protocol; 16 kHz mono Opus/WAV. Methods `START_TILAWA_SESSION`, `CHECK_TILAWA_AUDIO`, `RESET_TILAWA_SESSION`, `KEEP_ALIVE`; events `TILAWA_RESULT`, `QRC_ERROR`, etc. Detects skipped/substituted words, tajweed mistakes (ghunna, qalqala, iqlab, idgham, ikhfa, tafkheem/tarqeeq, madd) and letter mistakes. Has a **search mode** (finds the location from audio with no surah given). Feedback languages: ar, en, es, tr, id, ur. Returns `credits_balance` (metered). Reference clients: `github.com/misraj-ai/nabr-client` (Python, Dart). |
| **Nabr — offline grading** | `POST https://api.qurani.ai/gw/qrc/offline`, header `X-Api-Key` | Body: `audio_url` (must be publicly fetchable), `chapter_index`, `start_verse_index`, `end_verse_index`, `hafz_level` 1–3, `tajweed_level` 1–5, `stream` (SSE; raises max audio from 2 to 12 min). Returns `exit_code` (6 = success), `confirmed_words`, `skipped_words`, `substituted_words`, `tajweed_mistakes`, `letter_mistakes`. Errors 400/401/402 (quota used)/413/422/502/503. |
| **Semantic search** | `GET https://api.qurani.ai/gw/ss/...`, header `X-Api-Key` | Verified: `/ftawy/fuzzy?query=&limit=&page=` and `/ftawy/semantic?question=&limit=&page=`. Quran and Hadith semantic modes exist in the playground; their paths are **not yet verified**. |

### 2.3 Scope figures
Homepage: 362 editions (274 text, 88 audio), 354,346 audio files, 34 reciters. The QuranHub README claims larger numbers (551 editions, 151 reciters, 95 languages, 157 tafsir). **Treat the homepage numbers as what the qurani.ai gateway serves until we query `get_all_editions` ourselves** (task P1-3).

### 2.4 Constraints we must respect
1. **License:** the QuranHub codebase/data README states **NCL — Non-Commercial License**; commercial use needs written permission from Misraj AI (hello@misraj.ai). Our product is described as free, but any paid tier, ads, or sponsorship would be commercial. → **Action:** email Misraj AI for written permission for our use case *before* production launch of qurani.ai-backed features; keep the provider abstraction so we can fall back.
2. **Rate limits and pricing are not published.** → Our own per-user quotas + server-side caching are mandatory.
3. **Nabr privacy:** streaming recordings "may be used to improve the Nabr AI model" by default. → Turn this off in the qurani.ai dashboard (Settings) and disclose third-party processing in our privacy policy; ask user consent before the first recitation check.
4. **API key in WebSocket query string:** the browser must never see it → we proxy Nabr through our API.
5. **Offline grading needs a public `audio_url`:** → give it a short-lived (e.g. 10 min) presigned R2 GET URL, never a permanent public object.
6. Docs inconsistencies exist (sample responses do not match their requests) → contract tests against the live API, not against the docs.

### 2.5 What qurani.ai does **not** have (verified absent on all pages read)
Duas/adhkar, prayer times, qibla, Hijri calendar, consumer listening app, bookmarks/khatm tracking, per-ayah audio URL field in the Ayah response (audio CDN host unverified). These come from other sources (§5).

---

## 3. Fit analysis — every qurani.ai tool vs our product

Rating: ★★★ adopt now · ★★ adopt in a later phase · ★ optional · ✗ do not use

| Qurani.ai tool | Use in **Create (Reels)** | Use in **Listen / Read / Learn** | Rating | Accuracy notes |
|---|---|---|---|---|
| Ayah/Surah/Juz/Page/Hizb/Ruku/Manzil/Sajda | Verse picker by juz/page/hizb; sajda badge on reels | Reader navigation, juz/hizb reading plans | ★★★ | Metadata only; Arabic text cross-checked against our canonical edition (§4.3). |
| Edition list + translations | Many more translation languages for subtitles | Reader translation switcher | ★★★ | Store each imported translation with source + license; admin approves before it's selectable. |
| Tafsir editions (e.g. `ar.mukhtasar`, Ibn Kathir via MCP) | "Explain this ayah" caption card / description text | Tafsir panel under each ayah | ★★★ | Display verbatim with attribution; never summarise tafsir with an LLM without a clear "AI summary" label (recommend: don't). |
| Audio editions by narrator | Choose any of 34+ reciters for a reel without uploading | Core of the Listen app | ★★★ | Need the audio file URL source verified (P1-3). Per-ayah audio enables exact-range reels without cutting full-surah files. |
| Tajweed endpoint / `get_tajweed_rules` | **Tajweed-coloured reel template** (colour per rule) | Tajweed-coloured reader mode + rule legend | ★★★ | Colouring metadata only; letters still from our canonical text, mapped by word/char index; reject if indices don't match. |
| Word / Morphology / word images | Word-by-word meaning overlay under highlighted word | Tap a word → root, meaning, morphology | ★★ | Morphology is linguistic metadata; show source. |
| Mushaf layouts, line numbers, fonts (604-page Madani) | **"Mushaf page" reel style** — real page layout with highlighting | Page-by-page Mushaf view | ★★ | Fonts have their own licenses (KFGQPC/QPC); confirm before embedding in rendered video. |
| Mutashabihat, similar ayahs | "Similar verses" suggestions | Hifz mode: warn about similar verses | ★★ | Hafs only. |
| Ayah themes | Template/topic recommendations ("reels about patience") | Browse Quran by theme | ★★ | Use for discovery only. |
| Narration differences (Hafs/Warsh) | Warsh reels (later) | Info panel | ★ | Requires a Warsh canonical edition locally first. |
| Random ayah | "Ayah of the day" reel idea | Daily ayah notification | ★★★ | Trivial. |
| **Semantic search** (Quran) | Find verses by meaning in the verse picker | Global search | ★★★ | Results are references; text rendered from our DB. |
| Semantic search (Hadith, Fatwa) | — | "Learn" section search, linked from duas | ★★ | Show "this is a search result, consult scholars" disclaimer for fatwa content. |
| **Nabr streaming** | Live "recite yourself" reel recording with mistake check before render | **Recite & Check**, Hifz testing | ★★★ | Metered; gate behind login + quota. |
| **Nabr offline grading** | Validate uploaded user recitations in `verification` (complements `validate-recitation`) | Grade a saved recitation | ★★★ | Does not (per docs) return word timestamps → keep our aligner for timing; use Nabr for correctness. |
| Nabr search mode | Auto-detect surah/ayah range from an uploaded clip (replaces Whisper guesswork in `whisper-aligner.ts`) | "What am I listening to?" (Shazam for Quran) | ★★ | Verify accuracy on our test set first (§8). |
| MCP server | Optional tool source for our `design-ai` LLM (suggest ayahs for a theme) and for developers using Claude Code on this repo | — | ★ | Never let MCP output become rendered Arabic; references only. |

---

## 4. Lightweight architecture

### 4.1 Content Gateway (new API module)
```
apps/api/src/modules/content/
  content.router.ts            # /api/v1/content/*  (public, cached)
  providers/
    provider.ts                # ContentProvider interface
    local-db.provider.ts       # canonical text, our approved translations
    qurani-ai.provider.ts      # qurani.ai REST (gw/qh/v1)
    audio-cdn.provider.ts      # per-ayah audio URL resolution
  cache.ts                     # MySQL-backed cache + in-memory LRU
  integrity.ts                 # cross-check external Arabic vs canonical
apps/api/src/modules/recite/
  recite.router.ts             # Nabr offline grading
  nabr-proxy.ts                # WebSocket proxy (ws) — key stays server-side
apps/api/src/modules/search/   # semantic search proxy
apps/api/src/modules/listen/   # playlists, history, bookmarks, downloads manifest
apps/api/src/modules/daily/    # duas, adhkar, prayer times proxy
```

```ts
// providers/provider.ts
export interface ContentProvider {
  id: 'local' | 'qurani-ai' | string;
  getEditions(filter?: { type?: 'translation'|'tafsir'|'quran'|'audio'; language?: string }): Promise<Edition[]>;
  getAyahs(ref: AyahRange, editionId: string): Promise<AyahPayload[]>;
  getAudio(ref: AyahRange, audioEditionId: string): Promise<AudioTrack[]>; // url + duration + optional segments
  getTajweed(ref: AyahRange): Promise<TajweedSpan[]>;
  getWordMeta?(ref: AyahRange): Promise<WordMeta[]>;
  health(): Promise<{ ok: boolean; latencyMs: number }>;
}
```
- **Routing:** `system_settings('content_providers')` holds priority order per capability (text → local only; translations → local then qurani-ai; audio → qurani-ai then local fallback). Reuse the encrypted-secrets pattern from `lib/llm.ts`.
- **Resilience:** 3 s timeout, 1 retry with jitter, circuit breaker (open after 5 failures/60 s), serve stale cache when open.
- **Cache (migration `012_content_cache.sql`):**
  ```sql
  CREATE TABLE content_cache (
    cache_key     VARCHAR(255) PRIMARY KEY,     -- provider:capability:edition:ref
    provider_id   VARCHAR(32)  NOT NULL,
    payload_json  JSON         NOT NULL,
    payload_sha256 CHAR(64)    NOT NULL,
    fetched_at    DATETIME     NOT NULL,
    expires_at    DATETIME     NOT NULL,
    INDEX (expires_at)
  );
  ```
  TTLs: editions list 24 h, translations/tafsir 30 days (immutable content), audio URL manifests 7 days, search results 1 h. Add a daily cron in `infrastructure/cron` to purge expired rows.
- **HTTP caching to clients:** `Cache-Control: public, max-age=86400, stale-while-revalidate=604800` + `ETag` on all `/content/*` GETs; put Cloudflare in front of `/api/v1/content/*`.

### 4.2 Audio — stop streaming from Node
1. Replace `GET /quran/surahs/:n/audio` with `GET /content/audio?reciter=&from=2:255&to=2:257` returning a **manifest** (`[{surah, ayah, url, durationMs, segments?}]`), not bytes.
2. Clients play the URLs directly from the provider CDN (or our R2 + Cloudflare when we host a reciter ourselves).
3. The render worker downloads per-ayah files (cached on the worker disk, keyed by URL hash) and concatenates with FFmpeg — removes the need to cut full-surah MP3s and fixes range accuracy.
4. Move the existing local reciter's 114 MP3s to R2 once (`scripts/upload-full-quran-to-r2.mts`), delete the `.doc` copy fallback in `quran.router.ts`, and add `.doc/quran/*.pdf` and `.doc/quran/full-quran/` to `.gitignore` + deployment excludes.
5. CSP: add the audio CDN host(s) to `media-src` in `infrastructure/deploy` Nginx config.

### 4.3 Integrity gate for external content
`integrity.ts`:
- For any provider response that contains Quranic Arabic (`quran-uthmani` etc.), normalise (`normalizeArabicForSearch`) and compare with our canonical ayah. On mismatch: log to `audit_logs` (`content_integrity_mismatch`), **use our text**, never theirs.
- Tajweed/word metadata is accepted only if its word count equals our `quran_words` count for that ayah.
- Translations/tafsir are imported into `translations`/new `tafsirs` tables via an **admin approval** step (extend `POST /admin/editions/import`) — the reader and reels only show `is_approved = TRUE` editions.

### 4.4 Frontend weight
| Task | Change | Target |
|---|---|---|
| Fonts | In `packages/scene/fonts.css` import subset files only (`@fontsource/amiri/arabic-400.css`, `latin-400.css`) and **woff2 only**; load reel-only fonts lazily when the Design step opens (`document.fonts.load`) | -70 % font bytes |
| CSS 315 KB | Check Tailwind 4 `@source` globs aren't scanning `node_modules`/`dist`; split studio-only CSS | < 80 KB |
| Route splitting | `React.lazy` per route group: Home, Listen, Read, Daily, Studio; split `StudioEditorPage` into editor shell + lazy panels | Home first-load JS < 150 KB gz-equivalent |
| Images 6.7 MB | Convert to AVIF/WebP, `srcset`, move to R2/CDN, `loading="lazy"` | < 1.5 MB |
| Data | TanStack Query (or a tiny SWR) with persisted cache for content calls | No refetch on navigation |
| PWA | `vite-plugin-pwa`: precache shell, runtime cache audio with a user-controlled "Download for offline" | Offline listening |
| Budget | Add `size-limit` (or Vite `build.chunkSizeWarningLimit` + CI check) to `npm run build` | Regressions fail CI |

---

## 5. Sources for what qurani.ai does not cover

> Items in this section come from our own knowledge, **not** from the qurani.ai review. Verify license and terms for each before use (task P0-4).

| Need | Candidate | Notes |
|---|---|---|
| Prayer times, Hijri date, qibla | **Aladhan API** (`api.aladhan.com/v1/timings`, `/gToH`, `/qibla`) — free, no key | Or compute locally with the `adhan` JS library (MIT) — lighter and works offline; recommended for mobile. |
| Duas & adhkar | **Hisn al-Muslim** content (curate into our DB) | Store each dua with Arabic, transliteration, translation, **hadith source reference**, grading, and `reviewed_by` scholar field. Same integrity principle as Quran text: read-only, versioned, approved. |
| Per-ayah timing segments (follow-along highlighting without our aligner) | **Quran Foundation (Quran.com) Content API v4** — recitations with verse/word segments for several reciters | Now requires OAuth2 client credentials; check terms. If usable, these timings can seed `word_timings` as *unverified* rows for human review — never auto-marked verified. |
| Additional reciters / per-ayah MP3 | EveryAyah-style public archives | Licensing differs per reciter; whitelist individually. |
| Hadith collections | qurani.ai Hadith semantic search (paid) or a licensed hadith dataset | Show collection, book, number, grading. |

---

## 6. Product extension — the Quran Companion

### 6.1 Information architecture
```
/                    Home: continue listening · ayah of the day · next prayer · quick dua
/listen              Reciters · Surahs · Playlists · Downloads · Radio (continuous)
/listen/reciter/:id  Reciter page (bio, style, riwayah, all surahs)
/read                Mushaf (page view) | Ayah list view (translation, tafsir, tajweed colours)
/read/:surah/:ayah?  Deep-linkable ayah
/recite              Recite & Check (Nabr) · Hifz tests · history
/hifz                Memorization plans, review schedule, mutashabihat warnings
/daily               Morning/evening adhkar · Duas by category · Tasbih counter
/prayer              Times · Qibla · Hijri calendar · Adhan notifications (mobile)
/search              Semantic search across Quran / Hadith / Fatwa
/studio/*            Existing Reels Creator (unchanged entry, new hooks below)
```
Every ayah view gets a **"Make a Reel"** action → opens `/studio` with surah, range, reciter and translation pre-filled. That is how the companion grows the creator product.

### 6.2 Feature specifications

**A. Listen (★★★, Phase 2)**
- Reciter browser with filters (riwayah, style: murattal/mujawwad/muallim, country).
- Player: continuous surah playback, per-ayah seek, repeat ayah N times, repeat range (hifz), speed 0.5–1.5×, sleep timer, gapless next surah, background playback + lock-screen controls (Media Session API on web, `react-native-track-player` on mobile).
- **Follow-along:** reuse `packages/scene` word highlighting with `word_timings` (our verified timings) or ayah-level highlighting when only ayah timings exist.
- Translation audio-overlay toggle (where audio translation editions exist).
- History, "continue listening", favourites, playlists; offline downloads (PWA cache / mobile filesystem).

**B. Read & Learn (★★★, Phase 2–3)**
- Ayah list view: canonical Arabic + chosen translations + tafsir drawer.
- Tajweed colour mode with legend (from qurani.ai tajweed endpoint, validated per §4.3).
- Mushaf page view (604-page layout) — Phase 3, after font licensing check.
- Word tap → meaning, root, morphology.
- Bookmarks, notes, highlights, khatm (completion) tracker, reading plans (juz per day, Ramadan khatm).

**C. Recite & Check (★★★, Phase 3)**
- Flow: pick range → consent screen (third-party processing) → mic capture (16 kHz mono) → WebSocket to **our** `/api/v1/recite/stream` → proxy to Nabr → live word states (confirmed / skipped / substituted) and tajweed/letter mistakes, highlighted on our canonical text by word index.
- Settings: `hafz_level`, `tajweed_level`, feedback language (ar/en/es/tr/id/ur — map our UI language).
- Result report saved to `recitation_attempts`; optional "turn this recitation into a reel" (audio already recorded + verified).
- Quotas: free daily seconds per user (admin-configurable); credits balance surfaced in Admin.

**D. Hifz (★★, Phase 4)**
- Plans (new / revision), spaced-repetition schedule, tests powered by Nabr (hide text, recite, score), mutashabihat warnings from qurani.ai.

**E. Daily: Duas, Adhkar, Tasbih (★★★, Phase 2)**
- Categories (morning, evening, after salah, sleep, travel, distress, food, etc.), each item: Arabic, transliteration, translation, benefit, source reference, repetition count with tap counter.
- Audio for adhkar (where licensed), reminders (mobile push / web notifications).
- "Share as reel/card" → Studio template for duas (same text-integrity rules).

**F. Prayer (★★, Phase 3)**
- Times by geolocation (calculation method & madhab selectable), next-prayer countdown, qibla compass (mobile), Hijri calendar with Islamic events, adhan notifications (mobile).

**G. Search (★★★, Phase 2)**
- One box: keyword (local `quran_ayahs` normalised search — already exists at `/quran/search`) + semantic (qurani.ai) merged; tabs Quran / Hadith / Fatwa. Results deep-link to reader or studio.

### 6.3 Reels Creator upgrades unlocked by qurani.ai
1. Reciter picker shows all provider audio editions (no upload needed); exact per-ayah audio → better alignment start points.
2. New templates: **Tajweed colours**, **Mushaf page**, **Word-by-word meaning**, **Tafsir card**, **Dua card**.
3. Verse picker: by juz/hizb/page/theme + semantic search.
4. Verification step: optional Nabr grading for user-recorded/uploaded recitations (blocks export on skipped/substituted words; tajweed notes are warnings only).
5. Auto-detect surah/range from uploaded clips (Nabr search mode) — feature-flagged until accuracy target met.

---

## 7. Data model additions

| Migration | Tables / changes |
|---|---|
| `012_content_cache.sql` | `content_cache` (§4.1), `content_providers_health` (latency, last error) |
| `013_editions_extended.sql` | `tafsirs`, `ayah_tafsirs`; `translations.provider_id`, `translations.external_identifier`; `reciters.provider_id`, `reciters.external_identifier`, `reciters.riwayah`, `reciters.country`, `reciters.photo_url` |
| `014_listen.sql` | `playlists`, `playlist_items`, `listening_history` (user, reciter, surah, position_ms), `favorites` (polymorphic: ayah/surah/reciter/dua) |
| `015_reading.sql` | `bookmarks`, `notes`, `reading_plans`, `reading_progress`, `khatm_sessions` |
| `016_recitation_checks.sql` | `recitation_attempts` (user, range, levels, provider, duration_ms, exit_code, score), `recitation_mistakes` (attempt, word_index, type, rule_code, message) |
| `017_hifz.sql` | `hifz_plans`, `hifz_items` (ayah, ease, interval, due_at) |
| `018_daily.sql` | `dua_categories`, `duas` (arabic, transliteration, translation_json, source_ref, grading, reviewed_by, version, is_approved), `user_adhkar_progress`, `user_prayer_settings` (method, madhab, lat/lng rounded to 2 decimals for privacy) |
| `019_usage_quotas.sql` | `usage_counters` (user, feature, day, units) for Nabr seconds, semantic queries |

All new user tables must be included in the existing `GET /users/me/export` and `DELETE /users/me` flows (GDPR parity with current code).

---

## 8. Accuracy & quality gates

| Area | Test | Pass criteria |
|---|---|---|
| Canonical text | Contract test: for 300 random ayahs, qurani.ai `quran-uthmani` normalised == our canonical normalised | 100 % or mismatch logged & our text used; never shown from provider |
| Tajweed mapping | Word count + char-offset check for all 6,236 ayahs (one-time batch job) | 100 % mapped or ayah falls back to plain text |
| Audio manifest | Each reciter: 114 surahs resolvable, durations within ±1 % of ffprobe (`lib/audio-probe.ts`) | 100 % before reciter is enabled |
| Nabr correctness | Test set of 50 clean + 50 deliberately mistaken recitations (skips, substitutions) | Skip/substitution recall ≥ 95 %, false positives ≤ 3 % on clean set before enabling export blocking |
| Nabr search mode | 100 clips of unknown location | Top-1 ayah range correct ≥ 95 % before replacing Whisper detection |
| Semantic search | 50 curated meaning queries with expected ayahs | Expected ayah in top-5 ≥ 85 % |
| Duas | Every item has source reference + scholar review | 100 % before publish |
| Prayer times | Compare 20 cities × 3 methods with a reference timetable | ±1 min |
| Performance | Lighthouse mobile on `/`, `/listen`, `/read/2` | LCP < 2.5 s, TBT < 200 ms, JS first-load budget enforced in CI |

Add these as `apps/api/tests/content-*.test.ts` (mocked provider) plus a nightly `scripts/provider-contract.mts` that hits the live APIs and posts results to Admin → Health.

---

## 9. Security & privacy

- Qurani.ai key stored encrypted in `system_settings('content_providers')` via `lib/secrets.ts`; never sent to clients; masked in Admin UI.
- Nabr WebSocket proxy: authenticate our user (cookie session) before upgrading; enforce quota per message; max session length; drop audio after forwarding (no server-side storage unless the user saves the attempt).
- Offline grading: presigned R2 GET URL, 10-minute expiry, object deleted after grading unless saved.
- Location for prayer times: computed on-device when possible; if sent to the API, round to ~1 km and don't persist without consent.
- Privacy policy (`LegalPage.tsx`): add qurani.ai/Misraj AI as a processor for recitation audio and semantic queries; add Aladhan if used server-side.
- CSP updates for new `connect-src` (api.qurani.ai, wss://api.qurani.ai only if the browser connects directly — it should not) and `media-src` (audio CDN).
- Rate limits (`express-rate-limit`) on `/search`, `/recite/*`, `/content/*` (higher limits for cached GETs).

---

## 10. Mobile (Expo) plan

The mobile app is currently a stub, so build it **Listener-first** (Listen, Read, Daily, Prayer, Recite); keep Reels creation web-first with a "continue on web" handoff until the editor is ready for touch.

- Navigation: `expo-router` tabs: Home · Listen · Read · Daily · More.
- Audio: `react-native-track-player` (background, lock screen, queue) and `expo-file-system` for offline surahs.
- Recite: `expo-audio` recording at 16 kHz mono → our WebSocket proxy.
- Prayer/qibla: `adhan` lib + `expo-location` + `expo-sensors` magnetometer; local notifications via `expo-notifications`.
- Shares `packages/shared-types` and the same `/api/v1` contracts; upgrade Expo SDK and React to match web (React 19) when starting.

---

## 11. Delivery phases

Each phase ends with typecheck + tests + e2e smoke (`npm run typecheck && npm test && npm run test:e2e`) green.

### Phase P0 — Foundations & approvals (1 week)
- P0-1 Email Misraj AI for written permission (non-commercial/free use, rendering their audio into user videos, caching).
- P0-2 Create qurani.ai account, get key, **disable "Help improve Nabr"**, record plan limits.
- P0-3 Store `.doc/quran` MP3s in R2; ignore PDFs & MP3s in git/deploy.
- P0-4 Verify licenses: each reciter audio, translations, tafsir, Mushaf fonts, dua source, Quran Foundation API terms.
- P0-5 Frontend weight quick wins (§4.4: fonts subset + woff2, image conversion, route lazy-loading, size budget).

### Phase P1 — Content Gateway (2 weeks)
- P1-1 `content` module, provider interface, local + qurani-ai providers, cache table, circuit breaker.
- P1-2 Integrity checks (§4.3) + contract tests.
- P1-3 Edition discovery job: pull editions/audio editions → Admin review screen → approve into `translations`/`tafsirs`/`reciters`.
- P1-4 Audio manifest endpoint; render worker per-ayah download & concat; retire Node audio streaming.
- P1-5 Studio uses gateway for reciters/translations; add Tafsir card + Tajweed colour templates.

### Phase P2 — Listen, Read, Daily, Search (3–4 weeks)
- Listen surface (§6.2 A), Reader list view with translation/tafsir/tajweed (B, minus Mushaf page), Duas & Adhkar (E), unified search (G), "Make a Reel" deep links, PWA offline audio.
- i18n: add at least `ur`, `id`, `tr`, `fr`, `bn` (largest Muslim-language audiences) — reuse qurani.ai translation editions for content, human-translate UI strings.

### Phase P3 — Recite & Check, Prayer, Mushaf (3 weeks)
- Nabr proxy + Recite UI + attempts history; verification hook in Studio; quotas.
- Prayer times, Hijri calendar; Mushaf page view after font licensing.

### Phase P4 — Hifz & Mobile (4+ weeks)
- Hifz plans, spaced repetition, Nabr-based tests, mutashabihat.
- Expo app Listener-first release (Android, then iOS).

### Phase P5 — Growth
- Ayah-of-the-day + push, shareable dua/ayah cards, reciter pages for SEO (`/listen/reciter/:id` server-rendered or prerendered + `schema.org/AudioObject`), sitemap expansion.

---

## 12. Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Misraj AI declines/limits permission (NCL) | Medium | Provider abstraction; local DB + other sources keep core features working; Nabr-only features can be hidden by flag. |
| Unpublished rate limits/pricing → outage or bill shock | Medium | Cache, quotas, circuit breaker, Admin usage dashboard, alerts on `credits_balance` |
| External Arabic text differs from canonical | Low–Medium | Never displayed; integrity log (§4.3) |
| Nabr false positives discourage users | Medium | Tajweed mistakes shown as "notes", not failures; accuracy gate before blocking exports |
| Scope creep from 4 product surfaces | High | Phase gates; Listener-first mobile; Reels remain the core differentiator |
| Religious-content accuracy (duas, fatwa search) | Medium | Source + grading on every item, scholar review field, disclaimers on fatwa results |

---

## 13. Open questions for the product owner
1. Will the platform ever have paid tiers, ads or sponsorships? (Determines the license request wording.)
2. Which reciters are priority for launch (top 10)?
3. Which UI languages after `en`/`ar`?
4. Should Recite & Check be free with a daily limit, or require sign-in only?
5. Is a scholar/reviewer available to approve duas and tafsir editions?

---

## Appendix A — verification log
- **Verified on qurani.ai (2026-12-08):** General API base `api.qurani.ai/gw/qh/v1`, Ayah endpoint + response shape, MCP URL and tool groups, Nabr WebSocket protocol, offline grading endpoint/fields/errors, Fatwa fuzzy & semantic endpoints, homepage counts, NCL license in QuranHub README.
- **Not verified yet:** paths of other General API sections, audio URL fields/CDN host, Quran & Hadith semantic endpoints, rate limits, pricing, dashboard. These are tracked by P0-2 and P1-3.
- **Not from qurani.ai (our own suggestions, verify before use):** Aladhan, `adhan` library, Hisn al-Muslim, Quran Foundation API, EveryAyah, `react-native-track-player`, `vite-plugin-pwa`.
