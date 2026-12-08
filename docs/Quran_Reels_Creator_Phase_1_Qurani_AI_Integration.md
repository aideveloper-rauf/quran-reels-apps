# Quran Reels Creator --- Phase 1 Qurani.ai Integration Plan

**Project:** Quran Reels Creator\
**Phase:** 1 --- Free Public Quran APIs and MCP-assisted development\
**Prepared:** 8 December 2026\
**Status:** Proposed implementation specification

------------------------------------------------------------------------

## 1. Executive decision

Extend the existing Quran Reels Creator instead of rebuilding it.

Use Qurani.ai's documented **General APIs** as an external Quran data
source for development and integration testing. Use its **public MCP
server** as a development assistant interface for compatible coding
tools.

Keep the existing application as the product:

-   React frontend and existing Studio
-   Node.js backend/API layer
-   Existing MySQL database
-   Existing video editor and FFmpeg rendering pipeline
-   Existing synchronization engine and verified timing datasets

Do not make the production frontend call Qurani.ai directly. Route
requests through our backend so we can validate responses, cache data,
handle provider downtime, preserve attribution, and change providers
later.

**Commercial-use gate:** Qurani.ai's Terms of Service state that the
service is free for personal and non-commercial use and that commercial
use, including use inside a for-profit service, requires prior written
permission from Misraj AI. Therefore, Phase 1 can include development,
local testing and a permission review; do not deploy Qurani.ai-sourced
content in a public production service until written permission and each
edition's content rights are confirmed.

Official terms: https://qurani.ai/en/terms

------------------------------------------------------------------------

## 2. Free basic tools confirmed by Qurani.ai

The Qurani.ai homepage identifies these as Basic Tools / free APIs:

  ------------------------------------------------------------------------
  Tool                             Free basic access Proposed use in our
                                                     app
  --------------------- ---------------------------- ---------------------
  MCP Server                  Yes, public/no sign-in Development assistant
                                   according to docs only

  Get Ayah                                       Yes Retrieve a verse by
                                                     global number or
                                                     `surah:ayah`

  Random Ayah                                    Yes Random Ayah /
                                                     discovery feature

  Fuzzy Search                                   Yes Search Arabic text or
                                                     translations with
                                                     fuzzy matching

  Surah                                          Yes Surah list, details
                                                     and verse retrieval

  Juz                                            Yes Juz navigation and
                                                     retrieval

  Hizb                                           Yes Hizb navigation and
                                                     retrieval

  Hizb Quarter                                   Yes More precise Quran
                                                     navigation
  ------------------------------------------------------------------------

The General APIs documentation describes its general Quran APIs as free.
The MCP documentation lists additional Quran tools, including pages,
editions, metadata, audio-edition discovery, Tajweed, fonts, layouts and
more. Confirm each endpoint's current availability and response schema
during integration tests.

Official references: - https://qurani.ai/en -
https://qurani.ai/en/docs - https://qurani.ai/en/docs/1-general-apis -
https://qurani.ai/en/docs/mcp

### 2.1 Fuzzy search details

The documented search endpoint is:

``` http
GET https://api.qurani.ai/gw/qh/v1/search/{keyword}
```

Documented query parameters include:

-   `language` --- language code such as `en` or `ar`
-   `editionIdentifier` --- edition identifier such as `en.sahih`
-   `surahNumber` --- optional Surah filter, 1--114
-   `exactSearch` --- exact matching toggle; documented default is
    `true`
-   `limit` --- result count; documented maximum is 20
-   `offset` --- pagination offset

For fuzzy matching, explicitly send `exactSearch=false`.

Example:

``` http
GET https://api.qurani.ai/gw/qh/v1/search/mercy?language=en&exactSearch=false&limit=10
```

Do not confuse this lexical/fuzzy Quran text search with the paid
Advanced Semantic Search service. Fuzzy search matches text with
flexible matching; semantic search discovers passages by meaning.

Reference:
https://qurani.ai/en/docs/1-general-apis/search/Search_the_text_of_the_Quran_by_Keyword_and_Surah_Number_and\_\_Edition_or_Language\_\_v1_search\_\_keyword\_\_get

### 2.2 Get Ayah

Documented endpoint:

``` http
GET https://api.qurani.ai/gw/qh/v1/ayah/{reference}
```

The reference can be a global Ayah number or `surah:ayah`.

Example:

``` http
GET https://api.qurani.ai/gw/qh/v1/ayah/2:255
```

Edition-specific retrieval is also documented. Check the endpoint
documentation for the exact edition path/query format before
implementation.

Reference:
https://qurani.ai/en/docs/1-general-apis/ayah/Get_Ayah_by_Number_or_Number_in_Surah_v1_ayah\_\_reference\_\_get

### 2.3 Surah, Juz, Hizb and Hizb Quarter through MCP

The MCP documentation lists these tools:

  MCP tool                   Example input
  -------------------------- -----------------------------
  `get_surah`                `2`
  `get_surah_by_edition`     Surah 1, edition `en.sahih`
  `get_ayah`                 `2:255`
  `get_juz`                  `3`
  `get_hizb`                 `15`
  `get_hizb_quarter`         `120`
  `get_random_ayah`          No input
  `search_quran`             `mercy`
  `get_all_surahs`           `revelationOrder: false`
  `get_all_juzs_metadata`    No input
  `get_all_hizbs_metadata`   No input

MCP is a tool interface for compatible developer assistants/agents. It
is not the REST API endpoint our React application should call at
runtime. For runtime application features, use the documented REST APIs.

MCP reference: https://qurani.ai/en/docs/mcp

------------------------------------------------------------------------

## 3. Other public data capabilities to evaluate in Phase 1

These are listed in Qurani.ai's General API/MCP documentation. Treat
them as **available for technical evaluation**, not as blanket
permission to redistribute all returned assets.

  -----------------------------------------------------------------------
  Capability                          What we can build
  ----------------------------------- -----------------------------------
  Quran editions                      Edition selector and source
                                      metadata

  Languages                           Language/translation availability
                                      list

  Complete Quran                      Optional controlled data import;
                                      avoid repeated full downloads

  Surah metadata                      Surah browser and filters

  Juz metadata                        Juz navigation

  Hizb metadata                       Hizb navigation

  Page metadata                       Mushaf page navigation

  Word data                           Word-level references and
                                      synchronization mapping

  Tajweed rules                       Tajweed display metadata

  Morphology                          Optional word analysis panel

  Similar Ayahs / Mutashabihat        Related-verse discovery, if
                                      confirmed within the free General
                                      API

  Ayah themes                         Theme-based verse discovery, if
                                      confirmed within the free General
                                      API

  Reciter/audio editions              Reciter directory and audio edition
                                      metadata

  Narration differences               Research/reference feature

  Fonts                               Arabic typography evaluation

  Mushaf layouts                      Page/line rendering evaluation

  Sajda/Ruku/Manzil                   Quran navigation
  -----------------------------------------------------------------------

Before enabling a feature, test the exact REST endpoint, record its
response schema, verify source attribution and confirm the relevant
edition's terms.

------------------------------------------------------------------------

## 4. What is not part of Phase 1

Do not integrate or budget for these paid/advanced services in this
phase:

  -----------------------------------------------------------------------
  Service                             Phase 1 decision
  ----------------------------------- -----------------------------------
  Nabr live recitation correction     Defer; subscription/API key
                                      required

  Nabr offline audio grading          Defer; subscription/API key
                                      required

  Nabr AI pronunciation/Tajweed       Defer with Nabr
  grading                             

  Advanced Semantic Search            Defer; API key/plan required

  Semantic Hadith/Fiqh/Fatwa          Defer; verify plan and access
  discovery                           separately
  -----------------------------------------------------------------------

Our own word alignment and synchronization engine remains independent.
Do not assume that Get Ayah, Fuzzy Search or MCP returns word-level
audio timestamps.

------------------------------------------------------------------------

## 5. MCP integration --- developer workflow only

**Current MCP endpoint shown on the official MCP documentation page:** `https://mcp.qurani.ai/mcp`

Example configuration for an MCP-compatible development tool (use the
exact configuration format supported by that tool):

``` json
{
  "mcpServers": {
    "quranhub": {
      "type": "http",
      "url": "https://mcp.qurani.ai/mcp"
    }
  }
}
```

Use MCP to help developers and coding agents:

-   inspect Quran API capabilities
-   retrieve sample Surahs and Ayahs
-   inspect edition and language identifiers
-   understand Juz/Hizb/page structures
-   test sample search queries
-   inspect Tajweed, word and Mushaf metadata
-   generate and review integration code

**Do not:**

-   make the browser depend on an MCP connection
-   expose MCP tools to normal end users as an application backend
-   use MCP as a substitute for REST API integration
-   assume MCP access grants commercial content rights
-   send private user data or uploaded audio to MCP unnecessarily

The MCP server is public and does not require sign-in according to its
connection documentation. Confirm the endpoint shown in the current
documentation when configuring it; Qurani.ai pages have displayed more
than one MCP URL over time.

------------------------------------------------------------------------

## 6. Recommended lightweight architecture

``` text
Existing React Quran Reels Creator
             |
             v
Our Node.js backend
  |          |           |
  |          |           +--> Existing application services
  |          |
  |          +--> Cache / local MySQL lookup
  |
  +--> Qurani.ai REST API (server-to-server)
             |
             v
       Validated response
             |
             v
     Existing React Studio
```

### Key architecture rules

1.  **Backend proxy:** React calls our own backend, never Qurani.ai
    directly.
2.  **Cache-first:** Check MySQL/cache before calling the provider.
3.  **Fetch only what is needed:** Do not download the entire Quran for
    every user/session.
4.  **Selective persistence:** Store stable metadata and only the
    content needed by existing product workflows, subject to licensing.
5.  **Provider adapter:** Keep Qurani.ai-specific code in one service so
    another source can be substituted later.
6.  **Graceful fallback:** If Qurani.ai is unavailable, show
    cached/approved content or a clear temporary error.
7.  **No duplicate modules:** Extend existing Quran selection, search
    and recitation screens instead of creating parallel versions.
8.  **No duplicate alignment:** Continue using our own synchronization
    engine for word timing and video highlighting.

### Suggested backend structure

``` text
src/
  integrations/
    qurani/
      qurani.client.js
      qurani.config.js
      qurani.editions.service.js
      qurani.ayah.service.js
      qurani.surah.service.js
      qurani.search.service.js
      qurani.structure.service.js
      qurani.mapper.js
      qurani.validators.js
  modules/
    quran/
      quran.controller.js
      quran.routes.js
      quran.service.js
```

Adapt this to the existing repository structure rather than creating
duplicate files or services.

------------------------------------------------------------------------

## 7. Proposed application features

Add these to the existing app only where equivalent functionality does
not already exist.

### Quran selection

-   Search by Surah name/number
-   Select Ayah range
-   Jump to a global Ayah reference
-   Browse by Juz
-   Browse by Hizb
-   Browse by Hizb Quarter
-   Random Ayah
-   Select text edition

### Search

-   Arabic keyword search
-   Translation keyword search
-   Exact/fuzzy toggle
-   Surah filter
-   Pagination
-   Display Surah/Ayah reference for every result

### Quran data

-   Edition/language selector
-   Surah metadata
-   Ayah details
-   Word reference mapping where supported
-   Source and edition attribution

### Recitation workflow

-   Show available reciter/audio edition metadata
-   Map selected Surah/Ayah to the existing recitation workflow
-   Keep audio file hosting and playback under our existing
    rights-cleared audio process
-   Do not assume metadata access permits audio redistribution

------------------------------------------------------------------------

## 8. Phase 1 implementation tasks

  -------------------------------------------------------------------------------
  ID               Task                               Priority Acceptance
                                                               criteria
  ---------------- --------------------- --------------------- ------------------
  QH-001           Review current                     Critical Existing Quran
                   app/database                                modules and tables
                                                               documented; no
                                                               duplicate rebuild

  QH-002           Test public API                    Critical Sample requests
                   connectivity                                succeed;
                                                               response/error
                                                               schemas recorded

  QH-003           Add backend provider               Critical All provider calls
                   adapter                                     go through Node.js

  QH-004           Implement Get Ayah                 Critical Fetch by global
                                                               number and
                                                               `surah:ayah`;
                                                               validate
                                                               references

  QH-005           Implement Surah                    Critical List Surahs and
                   retrieval                                   retrieve a
                                                               selected Surah

  QH-006           Implement Juz/Hizb                     High Juz, Hizb and Hizb
                   navigation                                  Quarter references
                                                               work

  QH-007           Implement fuzzy Quran                  High Exact/fuzzy
                   search                                      toggle,
                                                               edition/language
                                                               and Surah filter
                                                               work

  QH-008           Implement Random Ayah                Medium Random result
                                                               includes valid
                                                               reference and
                                                               edition

  QH-009           Add cache and rate                 Critical Repeated requests
                   protection                                  use cache;
                                                               failures are
                                                               handled

  QH-010           Add                                Critical Source/edition
                   attribution/source                          attribution is
                   metadata                                    retained and
                                                               displayed

  QH-011           Evaluate word/Tajweed                  High Sample coverage
                   metadata                                    and mapping
                                                               accuracy
                                                               documented

  QH-012           Evaluate                             Medium Rights and
                   fonts/layouts/audio                         technical
                   metadata                                    suitability
                                                               recorded

  QH-013           Configure developer                  Medium Developer tool can
                   MCP                                         list/call QuranHub
                                                               tools

  QH-014           Commercial permission          Release gate Written permission
                   review                                      and relevant
                                                               edition rights
                                                               recorded
  -------------------------------------------------------------------------------

------------------------------------------------------------------------

## 9. Data integrity and Quran safeguards

-   Preserve Arabic source text exactly as returned; do not normalize or
    rewrite stored canonical text.
-   Store provider, edition identifier, language and retrieval/version
    metadata.
-   Keep translations and Tafsir separate from the Arabic Quran text.
-   Never use an LLM to generate, correct or paraphrase canonical Quran
    text.
-   Validate Surah/Ayah references and word ordering.
-   Compare imported text against a trusted reference before marking it
    verified.
-   Record data provenance and content attribution.
-   Do not mark a recitation as word-synchronized merely because the
    verse text is available.
-   Require separate validation for Tajweed and narration differences.
-   Keep a human-review path for uncertain Quran text or alignment
    results.

------------------------------------------------------------------------

## 10. Performance and hosting strategy

The goal is to reduce hosting load and avoid unnecessary database
growth.

-   Use a small server-side cache for frequently requested Surah/edition
    metadata.
-   Cache search results briefly; use query + edition + language +
    filters as the cache key.
-   Cache stable metadata longer, subject to provider terms.
-   Avoid fetching the full Quran on every page load.
-   Fetch individual Ayahs or a selected Surah/range when needed.
-   Paginate search results; respect the provider's documented maximum
    result limit.
-   Avoid repeated API calls from React components during re-render.
-   Use request deduplication and backend timeouts.
-   Log provider latency, errors and cache hit rate without logging
    unnecessary user content.
-   Keep uploaded videos, audio processing and FFmpeg rendering on our
    existing media pipeline; do not send large media files to
    Qurani.ai's basic Quran data APIs.

Do not run load tests or bulk scrape the public service. Respect its
fair-use terms and any published limits.

------------------------------------------------------------------------

## 11. Licensing and release gate

Qurani.ai's published Terms of Service state:

-   The service is free for personal and non-commercial use.
-   Commercial use, including use inside a for-profit service, requires
    prior written permission from Misraj AI.
-   Quran translations, Tafsir, recitations, fonts and Mushaf layouts
    may belong to their original publishers, authors, reciters or
    institutions.
-   Attribution must be preserved and edition-specific terms must be
    respected.
-   The service is provided as-is and may change.

Therefore:

**Allowed for this project phase:** local development, endpoint
exploration, schema tests and prototype integration subject to the
current terms.

**Not approved yet:** public production deployment or commercial
redistribution of Qurani.ai-sourced content.

Before release, obtain written confirmation covering: 1. Use of public
REST APIs in our free-to-end-users application. 2. Whether the
application is considered commercial/for-profit under their terms. 3.
Caching and local storage permissions. 4. Attribution requirements. 5.
Rights for each selected translation, Tafsir, audio, font and Mushaf
edition. 6. API rate limits, service-level expectations and production
use conditions.

Contact: use the support/contact address published on Qurani.ai's
current official website.

Terms: https://qurani.ai/en/terms

------------------------------------------------------------------------

## 12. Phase 1 completion definition

Phase 1 is technically complete when:

-   Existing application architecture has been reviewed and preserved.
-   Backend can call Get Ayah, Surah, Juz, Hizb, Hizb Quarter, Random
    Ayah and Fuzzy Search.
-   Exact/fuzzy search works with filters and pagination.
-   React Studio uses our backend endpoints.
-   Cache, validation, error handling and source attribution are
    implemented.
-   MCP is configured for development use only.
-   No paid Nabr or Semantic Search service is required.
-   No duplicate Quran database or synchronization engine has been
    created unnecessarily.
-   Rights and commercial permission are documented before production
    release.

**Target outcome:** A richer Quran Reels Creator with better Quran
browsing, search and selection, while keeping the existing editor,
synchronization and rendering systems intact and avoiding unnecessary
infrastructure.

------------------------------------------------------------------------

## 13. Official documentation

-   Qurani.ai homepage: https://qurani.ai/en
-   General APIs: https://qurani.ai/en/docs/1-general-apis
-   MCP tools: https://qurani.ai/en/docs/mcp
-   Get Ayah:
    https://qurani.ai/en/docs/1-general-apis/ayah/Get_Ayah_by_Number_or_Number_in_Surah_v1_ayah\_\_reference\_\_get
-   Fuzzy search:
    https://qurani.ai/en/docs/1-general-apis/search/Search_the_text_of_the_Quran_by_Keyword_and_Surah_Number_and\_\_Edition_or_Language\_\_v1_search\_\_keyword\_\_get
-   Terms of Service: https://qurani.ai/en/terms
-   Privacy Policy: https://qurani.ai/en/privacy

------------------------------------------------------------------------

## 14. Implementation status (8 December 2026)

Phase 1 is implemented for local development. The release gate is enforced in code:
with `NODE_ENV=production` the integration stays off until `QURANI_ALLOW_PRODUCTION=true`
is set, which must only happen after written permission from Misraj AI (QH-014).

### What was built

| Task | Where |
|---|---|
| QH-003 provider adapter | `apps/api/src/integrations/qurani/` — `qurani.client.ts` (HTTP, cache, breaker, gate), `qurani.schemas.ts` (validation/mapping), `qurani.service.ts` (the only file that knows Qurani.ai paths) |
| QH-004/005/006/008 | `GET /api/v1/discover/ayah/:ref`, `/ayah/random`, `/surah|juz|hizb|hizb-quarter|page|manzil|ruku/:n`, `/sajdas` |
| QH-007 | `GET /api/v1/discover/search` (exact/fuzzy, Arabic or any translation, surah filter, pagination) |
| QH-009 | 64 MB byte-bounded LRU with TTLs (editions 24 h, text 7 days, search 1 h), stale-on-error, in-flight de-duplication, 1 retry, circuit breaker (5 failures → 60 s), per-IP limit 90/min on `/discover` in production, HTTP `Cache-Control` |
| QH-010 | Every response carries `source` (provider, edition, cached, fetchedAt); UI shows it under each result plus a footer with the terms link |
| QH-011 | `GET /api/v1/discover/tajweed/:ref` — offsets converted and verified per rule |
| QH-012 | `GET /api/v1/discover/reciters`, `/audio` (per-ayah + whole-surah URLs, CDN allow-list) |
| QH-013 | `.mcp.json` registers `https://mcp.qurani.ai/mcp` for Claude Code (developer use only) |
| Extra | `GET /api/v1/discover/editions` (by type/format/language), `/languages`, `/status` |
| UI | Studio → Quran Explorer → **Discover** tab (lazy-loaded chunk, ~9 KB gzip): Read & Browse, Search, Listen, ayah panel with translations, tafsir, tajweed colours and recitation |
| Tests | `apps/api/tests/qurani-discover.test.ts` (16 tests, mocked provider) |

### Verified against the live API (not just the docs)

- Base URL `https://api.qurani.ai/gw/qh/v1`; envelope `{code, status, data}`.
- Working: `ayah/{ref}[/{edition}]`, `ayah/{ref}/editions/{a,b}`, `ayah/{ref}/tajweed`, `ayah/random`,
  `surah/{n}[/{edition}]`, `juz|hizb|hizbQuarter|page|manzil|ruku/{n}/{edition}`, `sajda/{edition}`,
  `search/{keyword}`, `edition/language`, `edition/language/{lang}`, `edition/format/{text|audio}`, `edition/type/{type}`.
- **Failing (HTTP 502 on every try):** `surah` (list), `edition` (list), `meta`. We use our local surah list instead.
- `hizb-quarter` path is `hizbQuarter` (camelCase); `search` `limit` maximum is 20.
- Counts on 2026-12-08: 343 text editions, 157 tafsir, 95 languages, 165 reciters (208 audio editions:
  `surah`, `versebyverse`, `wordbyword`). Audio and reciter photos are served from `https://quranhub.b-cdn.net`
  (128 kbps, 64 kbps secondary; supports HTTP range requests). CSP updated in `infrastructure/deploy/security-headers.conf`.
- Sajda ayahs carry a sajda **number**, not `true`; hizb passages carry `hizb` instead of `hizbQuarter`.
- Tajweed `offset` is a **1-based UTF-8 byte offset**; some spans name `ى` where the word has `ي`.
  The API converts offsets to UTF-16 indexes and keeps a rule only if its letters match: 84/84 rules kept on the sampled ayahs.

### Quran text integrity result

All 6,236 ayahs of `quran-uthmani` were compared once with our canonical edition (letters only, with
diacritics, alif/hamza forms and the Bismillah-prefix convention folded). **6,233 match; 3 differ:**
2:127 (إبراهيم spelled with ا/ي instead of the Uthmani rasm), 12:39 and 12:41 (an extra ى in يَٰصَىٰحِبَىِ).
The UI therefore always shows our canonical text (`canonicalText`) and labels provider text when no
canonical edition is loaded. Tajweed colouring is offered only for ayahs whose provider letters match ours.

### Not done yet

- "Use in a reel" hand-off from Discover into the reel wizard (pre-filled surah/range/reciter).
- Using provider audio inside reels/renders — blocked on audio rights (QH-012, QH-014).
- Persistent (MySQL) cache; the in-memory cache is per API process.
- QH-014 written permission and per-edition rights record.
