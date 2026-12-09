import assert from 'node:assert/strict';
import http from 'node:http';
import test, { after } from 'node:test';
import { createApp } from '../src/app.js';
import { closeMysqlPool } from '../src/database/mysql.js';
import {
  QuraniClient,
  QuraniProviderError,
  TtlLruCache,
  setQuraniClientForTests,
  type FetchLike,
} from '../src/integrations/qurani/qurani.client.js';
import { arabicComparisonKey, PassageSchema, safeMediaUrl, sameAyahText } from '../src/integrations/qurani/qurani.schemas.js';
import { parseAyahReference } from '../src/integrations/qurani/qurani.service.js';

after(async () => {
  await closeMysqlPool();
});

// ---------------------------------------------------------------------------
// Fixtures (trimmed copies of live Qurani.ai responses recorded 2026-12-08)
// ---------------------------------------------------------------------------

const SURAH_REF_2 = {
  number: 2,
  name: 'سورة البقرة',
  englishName: 'Al-Baqara',
  englishNameTranslation: 'The Cow',
  revelationType: 'Medinan',
  numberOfAyahs: 286,
};
const EDITION_UTHMANI = { identifier: 'quran-uthmani', language: 'ar', name: 'Uthamani', englishName: 'Uthamani', format: 'text', type: 'quran', direction: 'rtl' };
const EDITION_SAHIH = { identifier: 'en.sahih', language: 'en', name: 'Saheeh International', englishName: 'Saheeh International', format: 'text', type: 'translation', direction: 'ltr' };
const AYAH_META = { juz: 3, manzil: 1, page: 42, ruku: 35, hizbQuarter: 17, sajda: false };

function envelope(data: unknown, code = 200) {
  return JSON.stringify(code === 200 ? { code, status: 'OK', data } : { code, status: 'Error', data });
}

type Route = (url: string) => { status: number; body: string } | null;

function mockFetch(routes: Route[], calls: string[]): FetchLike {
  return async (url) => {
    calls.push(url);
    for (const r of routes) {
      const hit = r(url);
      if (hit) return { status: hit.status, ok: hit.status < 400, text: async () => hit.body };
    }
    return { status: 200, ok: true, text: async () => envelope('Something wrong happened: Edition not found', 400) };
  };
}

function makeClient(fetchImpl: FetchLike, overrides: Partial<ConstructorParameters<typeof QuraniClient>[0]> = {}) {
  return new QuraniClient({
    baseUrl: 'https://api.test/gw/qh/v1',
    timeoutMs: 1000,
    cacheMaxBytes: 1024 * 1024,
    enabled: true,
    disabledReason: null,
    fetchImpl,
    retryDelayMs: 0,
    ...overrides,
  });
}

async function withServer(fn: (base: string) => Promise<void>) {
  const server = http.createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  try {
    await fn(`http://127.0.0.1:${address.port}/api/v1/discover`);
  } finally {
    setQuraniClientForTests(null);
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

test('parseAyahReference accepts global numbers and surah:ayah, rejects out-of-range', () => {
  assert.deepEqual(parseAyahReference('262'), { surah: 2, ayah: 255, ref: '2:255' });
  assert.deepEqual(parseAyahReference('1'), { surah: 1, ayah: 1, ref: '1:1' });
  assert.deepEqual(parseAyahReference('6236'), { surah: 114, ayah: 6, ref: '114:6' });
  assert.deepEqual(parseAyahReference('2:255'), { surah: 2, ayah: 255, ref: '2:255' });
  assert.throws(() => parseAyahReference('0'));
  assert.throws(() => parseAyahReference('6237'));
  assert.throws(() => parseAyahReference('2:287'));
  assert.throws(() => parseAyahReference('115:1'));
  assert.throws(() => parseAyahReference('abc'));
});

test('PassageSchema accepts tafsir ayahs with no text of their own (commentary shared with neighbours)', () => {
  const parsed = PassageSchema.safeParse({
    number: 2,
    ayahs: [
      { number: 257, text: 'Commentary on 2:250 and 2:251', numberInSurah: 250 },
      { number: 258, text: null, numberInSurah: 251 },
    ],
  });
  assert.ok(parsed.success);
  assert.deepEqual(parsed.data.ayahs.map((a) => a.text), ['Commentary on 2:250 and 2:251', '']);
});

test('safeMediaUrl only allows https URLs on the provider CDN', () => {
  assert.equal(
    safeMediaUrl('https://quranhub.b-cdn.net/quran/audio/versebyverse/128/ar.alafasy.hafs/1.mp3'),
    'https://quranhub.b-cdn.net/quran/audio/versebyverse/128/ar.alafasy.hafs/1.mp3',
  );
  assert.equal(safeMediaUrl('http://quranhub.b-cdn.net/x.mp3'), null);
  assert.equal(safeMediaUrl('https://evil.example/x.mp3'), null);
  assert.equal(safeMediaUrl('javascript:alert(1)'), null);
  assert.equal(safeMediaUrl(''), null);
});

test('arabicComparisonKey ignores diacritics, BOM and alif variants but keeps different words distinct', () => {
  const uthmani = 'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ';
  const simple = 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ';
  // Simple script writes the long alif; Uthmani uses a dagger alif — both fold to the same letters
  // except that explicit alif, so only check the shared, script-independent case:
  assert.equal(arabicComparisonKey('\uFEFFبِسْمِ ٱللَّهِ'), arabicComparisonKey('بسم الله'));
  assert.notEqual(arabicComparisonKey(uthmani), arabicComparisonKey('قُلْ هُوَ اللَّهُ أَحَدٌ'));
  assert.ok(arabicComparisonKey(simple).length > 0);
});

test('sameAyahText allows a Bismillah prefix on ayah 1 and hamza spelling variants only', () => {
  const canonical = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ قُلْ هُوَ اللَّهُ أَحَدٌ';
  const provider = 'قُلْ هُوَ ٱللَّهُ أَحَدٌ';
  assert.equal(sameAyahText(canonical, provider, 112, 1), true);
  assert.equal(sameAyahText(canonical, provider, 112, 2), false, 'prefix only tolerated on ayah 1');
  assert.equal(sameAyahText(canonical, provider, 1, 1), false, 'Al-Fatihah ayah 1 IS the Bismillah');
  // ءا (provider) vs ـَٔا (canonical) in "بالآخرة"
  assert.equal(sameAyahText('بِٱلْـَٔاخِرَةِ', 'بِٱلۡءَاخِرَةِ', 6, 113), true);
  assert.equal(sameAyahText('قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ', 'قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ', 113, 1), false);
});

test('TtlLruCache evicts least-recently-used entries past the byte budget and keeps stale entries', () => {
  let now = 0;
  const cache = new TtlLruCache(400, () => now);
  cache.set('a', 1, 100, 10);
  cache.set('b', 2, 100, 10);
  cache.set('c', 3, 100, 10);
  cache.get('a'); // a is now most recent
  cache.set('d', 4, 100, 10);
  cache.set('e', 5, 100, 10); // over budget → evicts b (least recent)
  assert.equal(cache.get('b'), null);
  assert.ok(cache.get('a'));
  now = 50;
  const stale = cache.get('a');
  assert.ok(stale && stale.fresh === false, 'expired entries stay available as stale');
  cache.set('huge', 0, 1000, 10); // larger than a quarter of the budget → not cached
  assert.equal(cache.get('huge'), null);
});

// ---------------------------------------------------------------------------
// Client behaviour
// ---------------------------------------------------------------------------

test('QuraniClient caches responses and de-duplicates concurrent requests', async () => {
  const calls: string[] = [];
  const client = makeClient(mockFetch([(u) => (u.endsWith('/edition/language') ? { status: 200, body: envelope(['ar', 'en']) } : null)], calls));
  const [a, b] = await Promise.all([client.get('edition/language', 60_000), client.get('edition/language', 60_000)]);
  assert.deepEqual(a.data, ['ar', 'en']);
  assert.deepEqual(b.data, ['ar', 'en']);
  const c = await client.get('edition/language', 60_000);
  assert.equal(c.cached, true);
  assert.equal(calls.length, 1);
});

test('QuraniClient retries once on HTTP 502 and serves stale cache when the provider is down', async () => {
  let now = 0;
  let fail = false;
  let attempts = 0;
  const fetchImpl: FetchLike = async () => {
    attempts++;
    if (fail) return { status: 502, ok: false, text: async () => 'error code: 502' };
    return { status: 200, ok: true, text: async () => envelope(['en']) };
  };
  const client = makeClient(fetchImpl, { now: () => now });
  await client.get('edition/language', 10);
  now = 100; // entry expired
  fail = true;
  attempts = 0;
  const stale = await client.get('edition/language', 10);
  assert.equal(stale.cached, true);
  assert.deepEqual(stale.data, ['en']);
  assert.equal(attempts, 2, 'one retry before falling back');
});

test('QuraniClient opens the circuit after repeated failures', async () => {
  let attempts = 0;
  const client = makeClient(async () => {
    attempts++;
    return { status: 503, ok: false, text: async () => '' };
  });
  for (let i = 0; i < 5; i++) {
    await assert.rejects(client.get(`x/${i}`, 1000), (e: unknown) => e instanceof QuraniProviderError);
  }
  assert.equal(client.isCircuitOpen(), true);
  const before = attempts;
  await assert.rejects(client.get('x/next', 1000), (e: unknown) => (e as QuraniProviderError).code === 'PROVIDER_CIRCUIT_OPEN');
  assert.equal(attempts, before, 'no upstream call while the circuit is open');
});

test('QuraniClient maps provider "Edition not found" to PROVIDER_NOT_FOUND and respects the release gate', async () => {
  const client = makeClient(mockFetch([], []));
  await assert.rejects(client.get('ayah/1:1/nope', 1000), (e: unknown) => (e as QuraniProviderError).code === 'PROVIDER_NOT_FOUND');

  const gated = makeClient(mockFetch([], []), { enabled: false, disabledReason: 'gate closed' });
  await assert.rejects(gated.get('edition/language', 1000), (e: unknown) => (e as QuraniProviderError).code === 'PROVIDER_DISABLED');
});

// ---------------------------------------------------------------------------
// HTTP endpoints
// ---------------------------------------------------------------------------

test('GET /discover/ayah/:ref returns Arabic + translation with attribution', async () => {
  const calls: string[] = [];
  setQuraniClientForTests(
    makeClient(
      mockFetch(
        [
          (u) =>
            u.endsWith('/ayah/2%3A255/editions/quran-uthmani,en.sahih')
              ? {
                  status: 200,
                  body: envelope([
                    { number: 262, text: 'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ', edition: EDITION_UTHMANI, surah: SURAH_REF_2, numberInSurah: 255, ...AYAH_META },
                    { number: 262, text: 'Allah - there is no deity except Him', edition: EDITION_SAHIH, surah: SURAH_REF_2, numberInSurah: 255, ...AYAH_META },
                  ]),
                }
              : null,
        ],
        calls,
      ),
    ),
  );
  await withServer(async (base) => {
    const res = await fetch(`${base}/ayah/262?editions=quran-uthmani,en.sahih`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ayahs.length, 2);
    assert.equal(body.ayahs[0].surah.number, 2);
    assert.equal(body.ayahs[0].numberInSurah, 255);
    assert.equal(body.ayahs[1].edition.identifier, 'en.sahih');
    assert.equal(body.source.provider, 'qurani.ai');
    assert.match(res.headers.get('cache-control') ?? '', /max-age=86400/);
  });
});

test('GET /discover/ayah rejects a provider answer for a different ayah', async () => {
  setQuraniClientForTests(
    makeClient(
      mockFetch([
        () => ({ status: 200, body: envelope({ number: 1, text: 'x', edition: EDITION_UTHMANI, surah: { ...SURAH_REF_2, number: 1, numberOfAyahs: 7 }, numberInSurah: 1 }) }),
      ], []),
    ),
  );
  await withServer(async (base) => {
    const res = await fetch(`${base}/ayah/2:255`);
    assert.equal(res.status, 502);
    assert.equal((await res.json()).error.code, 'PROVIDER_INVALID_RESPONSE');
  });
});

test('GET /discover/search clamps limit to the provider maximum and forwards filters', async () => {
  const calls: string[] = [];
  setQuraniClientForTests(
    makeClient(
      mockFetch(
        [
          (u) =>
            u.includes('/search/mercy?')
              ? {
                  status: 200,
                  body: envelope({
                    keyword: 'mercy',
                    normalizedKeyword: 'mercy',
                    isArabic: false,
                    exactSearch: false,
                    searchType: 'fuzzy',
                    count: 1,
                    ayahs: [{ number: 3472, text: 'As guidance and mercy', surah: { ...SURAH_REF_2, number: 31, numberOfAyahs: 34 }, numberInSurah: 3, similarity: { relevanceScore: 90 } }],
                    edition: EDITION_SAHIH,
                  }),
                }
              : null,
        ],
        calls,
      ),
    ),
  );
  await withServer(async (base) => {
    const res = await fetch(`${base}/search?q=mercy&language=en&exact=false&limit=50&surah=31`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.hits[0].relevanceScore, 90);
    assert.equal(body.limit, 20);
    const url = new URL(calls[0]);
    assert.equal(url.searchParams.get('limit'), '20');
    assert.equal(url.searchParams.get('exactSearch'), 'false');
    assert.equal(url.searchParams.get('surahNumber'), '31');
    assert.equal(url.searchParams.get('language'), 'en');
  });
});

test('GET /discover/audio returns allow-listed per-ayah URLs for the requested range only', async () => {
  const ayahs = [1, 2, 3].map((n) => ({
    number: n,
    text: 'x',
    numberInSurah: n,
    audio: n === 3 ? 'https://evil.example/3.mp3' : `https://quranhub.b-cdn.net/quran/audio/versebyverse/128/ar.alafasy.hafs/${n}.mp3`,
    audioSecondary: [],
  }));
  // Surah 1 has 7 ayahs; pad so the completeness check passes.
  for (let n = 4; n <= 7; n++) ayahs.push({ ...ayahs[0], number: n, numberInSurah: n });
  setQuraniClientForTests(
    makeClient(
      mockFetch(
        [
          (u) =>
            u.endsWith('/surah/1/ar.alafasy.hafs')
              ? {
                  status: 200,
                  body: envelope({
                    number: 1,
                    name: 'سورة الفاتحة',
                    englishName: 'Al-Faatiha',
                    englishNameTranslation: 'The Opening',
                    revelationType: 'Meccan',
                    numberOfAyahs: 7,
                    audio: 'https://quranhub.b-cdn.net/quran/audio/surah/128/ar.alafasy.hafs/1.mp3',
                    ayahs,
                    edition: { identifier: 'ar.alafasy.hafs', language: 'ar', name: 'Alafasy', format: 'audio', type: 'versebyverse', direction: null },
                  }),
                }
              : null,
        ],
        [],
      ),
    ),
  );
  await withServer(async (base) => {
    const res = await fetch(`${base}/audio?reciter=ar.alafasy.hafs&surah=1&from=2&to=3`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.surahAudioUrl, 'https://quranhub.b-cdn.net/quran/audio/surah/128/ar.alafasy.hafs/1.mp3');
    assert.deepEqual(
      body.tracks.map((t: { ayahNumber: number }) => t.ayahNumber),
      [2],
      'ayah 3 dropped: its URL is not on the allow-listed CDN',
    );
  });
});

test('GET /discover passage and input validation errors', async () => {
  setQuraniClientForTests(makeClient(mockFetch([], [])));
  await withServer(async (base) => {
    assert.equal((await fetch(`${base}/juz/31`)).status, 400);
    assert.equal((await fetch(`${base}/hizb-quarter/241`)).status, 400);
    assert.equal((await fetch(`${base}/page/0`)).status, 400);
    assert.equal((await fetch(`${base}/ayah/2:300`)).status, 400);
    assert.equal((await fetch(`${base}/ayah/1:1?editions=a,b,c,d,e,f`)).status, 400);
    assert.equal((await fetch(`${base}/search?q=a`)).status, 400);
    assert.equal((await fetch(`${base}/audio?reciter=ar.alafasy.hafs&surah=1&from=5&to=2`)).status, 400);
    assert.equal((await fetch(`${base}/unknown/1`)).status, 404);
    const notFound = await fetch(`${base}/surah/1?edition=xx.nothing`);
    assert.equal(notFound.status, 404);
    assert.equal((await notFound.json()).error.code, 'PROVIDER_NOT_FOUND');
  });
});

test('GET /discover/tajweed/:ref converts byte offsets and drops rules that do not match their span', async () => {
  setQuraniClientForTests(
    makeClient(
      mockFetch([
        (u) =>
          u.endsWith('/ayah/1%3A2/tajweed')
            ? {
                status: 200,
                body: envelope({
                  surah_number: 1,
                  ayah_number: 2,
                  words: [
                    { position: 2, text: 'لِلَّهِ', location: '1:2:2', tajweed: { rules: [{ cls: 'tarqeeq', len: 1, span: 'ل', offset: 5 }, { cls: 'bogus', len: 1, span: 'x', offset: 99 }] } },
                    { position: 1, text: 'ٱلۡحَمۡدُ', location: '1:2:1', tajweed: { rules: [{ cls: 'ham_wasl_fatha', len: 1, span: 'ٱ', offset: 1 }] } },
                  ],
                }),
              }
            : null,
      ], []),
    ),
  );
  await withServer(async (base) => {
    const res = await fetch(`${base}/tajweed/2`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.words.map((w: { position: number }) => w.position), [1, 2]);
    assert.deepEqual(body.words[1].rules.map((r: { cls: string }) => r.cls), ['tarqeeq'], 'rule with a bad offset is dropped');
    // Provider offset 5 (1-based UTF-8 bytes) = the second lam, UTF-16 index 2.
    assert.deepEqual(body.words[1].rules[0], { cls: 'tarqeeq', span: 'ل', offset: 2, len: 1 });
    assert.deepEqual(body.words[0].rules[0], { cls: 'ham_wasl_fatha', span: 'ٱ', offset: 0, len: 1 });
  });
});

test('GET /discover/status reports the gate, cache and attribution', async () => {
  setQuraniClientForTests(makeClient(mockFetch([], []), { enabled: false, disabledReason: 'gate closed' }));
  await withServer(async (base) => {
    const res = await fetch(`${base}/status`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.enabled, false);
    assert.equal(body.reason, 'gate closed');
    assert.equal(body.provider.termsUrl, 'https://qurani.ai/en/terms');
    const blocked = await fetch(`${base}/ayah/1:1`);
    assert.equal(blocked.status, 503);
    assert.equal((await blocked.json()).error.code, 'PROVIDER_DISABLED');
  });
});

// ---------------------------------------------------------------------------
// Persistent (MySQL) tier
// ---------------------------------------------------------------------------

class FakePersistent {
  rows = new Map<string, { value: unknown; storedAt: number; expiresAt: number }>();
  writes = 0;
  hits = 0;
  enabled = true;
  async get(key: string) {
    return this.rows.get(key) ?? null;
  }
  async set(key: string, value: unknown, _json: string, ttlMs: number, now: number) {
    this.writes++;
    this.rows.set(key, { value, storedAt: now, expiresAt: now + ttlMs });
  }
}

test('QuraniClient serves fresh rows from the persistent tier without calling the provider', async () => {
  let now = 1_000;
  const calls: string[] = [];
  const persistent = new FakePersistent();
  persistent.rows.set('edition/language', { value: ['ar', 'ur'], storedAt: 500, expiresAt: 5_000 });
  const client = makeClient(mockFetch([], calls), { persistent, now: () => now });
  const res = await client.get('edition/language', 60_000);
  assert.deepEqual(res.data, ['ar', 'ur']);
  assert.equal(res.cached, true);
  assert.equal(calls.length, 0);
  assert.equal(persistent.hits, 1);
  // Promoted to memory: a second read doesn't touch the persistent tier.
  persistent.rows.clear();
  assert.deepEqual((await client.get('edition/language', 60_000)).data, ['ar', 'ur']);
});

test('QuraniClient writes provider responses to the persistent tier and falls back to its stale rows', async () => {
  let now = 1_000;
  let down = false;
  const persistent = new FakePersistent();
  const fetchImpl: FetchLike = async () =>
    down ? { status: 502, ok: false, text: async () => '' } : { status: 200, ok: true, text: async () => envelope(['en']) };
  const client = makeClient(fetchImpl, { persistent, now: () => now });
  await client.get('edition/language', 100);
  await new Promise((r) => setImmediate(r));
  assert.equal(persistent.writes, 1);

  // A fresh process (empty memory) while the provider is down: stale persistent row is served.
  const restarted = makeClient(fetchImpl, { persistent, now: () => now });
  now = 10_000; // row expired
  down = true;
  const res = await restarted.get('edition/language', 100);
  assert.deepEqual(res.data, ['en']);
  assert.equal(res.cached, true);
});

test('MysqlContentCache disables itself when the content_cache table is missing', async () => {
  const { MysqlContentCache } = await import('../src/integrations/qurani/content-cache.store.js');
  let queries = 0;
  const fakePool = {
    query: async () => {
      queries++;
      throw Object.assign(new Error("Table 'content_cache' doesn't exist"), { code: 'ER_NO_SUCH_TABLE' });
    },
  };
  const store = new MysqlContentCache('qurani.ai', () => fakePool as never);
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(store.enabled, true);
    assert.equal(await store.get('x'), null);
    assert.equal(store.enabled, false);
    await store.set('x', 1, '1', 1000, Date.now());
    assert.equal(queries, 1, 'no further queries once disabled');
  } finally {
    console.warn = warn;
  }
});

function surahBody(edition: Record<string, unknown>, count: number, surahAudio: string | null) {
  return envelope({
    number: 78,
    name: 'سورة النبإ',
    englishName: "An-Naba'",
    englishNameTranslation: 'The Announcement',
    revelationType: 'Meccan',
    numberOfAyahs: count,
    audio: surahAudio,
    ayahs: Array.from({ length: count }, (_, i) => ({
      number: 5673 + i,
      text: 'x',
      numberInSurah: i + 1,
      audio: `https://quranhub.b-cdn.net/quran/audio/versebyverse/128/${edition.identifier}/${5673 + i}.mp3`,
      audioSecondary: [],
    })),
    edition,
  });
}

test('A recording in another riwayah (different ayah count) falls back to the whole surah with a clear notice', async () => {
  const duri = { identifier: 'ar.husary.aldouri', language: 'ar', name: 'الحصري', englishName: 'Mahmoud Khalil Al-Husary', format: 'audio', type: 'surah', direction: null, narratorIdentifier: 'quran-aldouri' };
  const textEd = { identifier: 'quran-aldouri-text', language: 'ar', name: 'x', englishName: 'Duri text', format: 'text', type: 'quran', direction: 'rtl', narratorIdentifier: 'quran-aldouri' };
  setQuraniClientForTests(
    makeClient(
      mockFetch(
        [
          (u) => (u.endsWith('/surah/78/ar.husary.aldouri') ? { status: 200, body: surahBody(duri, 41, 'https://quranhub.b-cdn.net/quran/audio/surah/128/ar.husary.aldouri/78.mp3') } : null),
          (u) => (u.endsWith('/surah/78/quran-aldouri-text') ? { status: 200, body: surahBody(textEd, 41, null) } : null),
        ],
        [],
      ),
    ),
  );
  await withServer(async (base) => {
    const res = await fetch(`${base}/audio?reciter=ar.husary.aldouri&surah=78`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.tracks, [], 'no per-ayah tracks: numbering differs from our Hafs text');
    assert.equal(body.surahAudioUrl, 'https://quranhub.b-cdn.net/quran/audio/surah/128/ar.husary.aldouri/78.mp3');
    assert.equal(body.narration, 'quran-aldouri');
    assert.match(body.numberingNotice, /the aldouri riwayah.*41 ayahs.*has 40/);

    const text = await fetch(`${base}/surah/78?edition=quran-aldouri-text`);
    assert.equal(text.status, 422);
    assert.equal((await text.json()).error.code, 'NUMBERING_DIFFERS');
  });
});

test('ayahTimingsFromDurations scales per-ayah lengths onto the joined file exactly', async () => {
  const { ayahTimingsFromDurations, parseAyahTimings } = await import('../src/integrations/qurani/qurani-recitation.js');
  const t = ayahTimingsFromDurations([5, 6, 7], [1000, 2000, 1000], 4040);
  assert.deepEqual(t, [
    { ayah: 5, startMs: 0, endMs: 1010 },
    { ayah: 6, startMs: 1010, endMs: 3030 },
    { ayah: 7, startMs: 3030, endMs: 4040 },
  ]);
  assert.deepEqual(parseAyahTimings(JSON.stringify(t)), t);
  assert.equal(parseAyahTimings('[{"ayah":1,"startMs":5,"endMs":2}]'), null, 'end before start is rejected');
  assert.equal(parseAyahTimings(null), null);
});

test('fitWordsToSegmentBounds keeps each ayah inside its exact bounds', async () => {
  const { fitWordsToSegmentBounds } = await import('../src/modules/alignment/local-aligner.js');
  const w = (wordId: number, startMs: number, endMs: number) => ({ wordId, startMs, endMs, confidence: 0.9 });
  // Ayah 1 = words 0-1 (already inside 0–1000), ayah 2 = words 2-3 (spill before its 1000–3000 bounds).
  const out = fitWordsToSegmentBounds([w(1, 100, 400), w(2, 400, 900), w(3, 800, 1200), w(4, 1200, 1600)], [2], [
    { startMs: 0, endMs: 1000 },
    { startMs: 1000, endMs: 3000 },
  ]);
  assert.deepEqual(out.slice(0, 2).map((x) => [x.startMs, x.endMs]), [[100, 400], [400, 900]], 'ayah already inside: untouched');
  assert.deepEqual(out.slice(2).map((x) => [x.startMs, x.endMs]), [[1000, 2000], [2000, 3000]], 'ayah mapped into its bounds');
});

test('audio catalogue: verified coverage distinguishes per-ayah from whole-surah-only reciters', async () => {
  const { PER_AYAH_AUDIO, WHOLE_SURAH_AUDIO } = await import('../src/integrations/qurani/audio-catalog.js');
  assert.ok(PER_AYAH_AUDIO.has('ar.alafasy.hafs') && WHOLE_SURAH_AUDIO.has('ar.alafasy.hafs'));
  assert.ok(!PER_AYAH_AUDIO.has('ar.abdullahkhayat.hafs'), 'Abdullah Khayat has whole-surah files only');
  assert.ok(WHOLE_SURAH_AUDIO.has('ar.abdullahkhayat.hafs'));
  assert.ok(WHOLE_SURAH_AUDIO.size >= 130);
});

// --- Ayah timings for whole-surah recordings (pause segmentation) ---
import { findPauses, segmentByPauses, speechSpan } from '../src/integrations/qurani/pause-segmenter.js';
import { ayahBoundsByLength, basmalaRecitedInAyah1 } from '../src/integrations/qurani/ayah-timings.js';

/** 20 ms frames: speech at -20 dB, silence at -60 dB. */
function synthLevels(parts: Array<['s' | 'p', number]>): number[] {
  const out: number[] = [];
  for (const [kind, ms] of parts) for (let i = 0; i < ms / 20; i += 1) out.push(kind === 's' ? -20 : -60);
  return out;
}

test('pause segmentation splits at the real ayah pauses, ignoring short breaths', () => {
  // 3 ayahs (letters 10, 20, 10): speech 2s | pause 600ms | speech 2s, breath 200ms, speech 2s | pause 700ms | speech 2s
  const levels = synthLevels([['p', 300], ['s', 2000], ['p', 600], ['s', 2000], ['p', 200], ['s', 2000], ['p', 700], ['s', 2000], ['p', 300]]);
  const durationMs = levels.length * 20;
  const span = speechSpan(levels);
  const segs = segmentByPauses(findPauses(levels), [10, 20, 10], durationMs, span.startMs, span.endMs);
  assert.ok(segs);
  assert.equal(segs.length, 3);
  assert.equal(segs[0].startMs, 0);
  assert.ok(Math.abs(segs[1].startMs - 2900) <= 150, `ayah 2 starts near 2.9s, got ${segs[1].startMs}`);
  assert.ok(Math.abs(segs[2].startMs - 7800) <= 150, `ayah 3 starts near 7.8s, got ${segs[2].startMs}`);
  assert.equal(segs[2].endMs, durationMs);
});

test('pause segmentation gives up when there are fewer pauses than ayah boundaries', () => {
  const levels = synthLevels([['p', 300], ['s', 4000], ['p', 300]]);
  const span = speechSpan(levels);
  assert.equal(segmentByPauses(findPauses(levels), [5, 5, 5], levels.length * 20, span.startMs, span.endMs), null);
});

test('length-based ayah timing covers the whole recording in order', () => {
  const bounds = ayahBoundsByLength([{ ayah: 1, letters: 10 }, { ayah: 2, letters: 30 }], 4000);
  assert.deepEqual(bounds, [{ ayah: 1, startMs: 0, endMs: 1000 }, { ayah: 2, startMs: 1000, endMs: 4000 }]);
});

test('Bismillah words: detects whether a recording recites the Bismillah in Ayah 1', () => {
  // Ayah 1 = 4 Bismillah words (19 letters) + 4 words (16 letters); ayahs 2–3 have 20 letters each.
  const words = [
    ...['بسم', 'الله', 'الرحمن', 'الرحيم'].map((t) => ({ ayah_number: 1, token_canonical: t.padEnd(5, 'ـ') })),
    ...['قل', 'هو', 'الله', 'احد'].map((t) => ({ ayah_number: 1, token_canonical: t.padEnd(4, 'ـ') })),
    ...Array.from({ length: 4 }, () => ({ ayah_number: 2, token_canonical: 'ـــــ' })),
    ...Array.from({ length: 4 }, () => ({ ayah_number: 3, token_canonical: 'ـــــ' })),
  ];
  // 100 ms per letter elsewhere: 2000 ms per ayah.
  const later = [
    { ayah: 2, startMs: 0, endMs: 2000 },
    { ayah: 3, startMs: 2000, endMs: 4000 },
  ];
  const recited = { ayahs: [{ ayah: 1, startMs: 0, endMs: 3600 }, ...later] };
  const silent = { ayahs: [{ ayah: 1, startMs: 0, endMs: 1600 }, ...later] };
  assert.equal(basmalaRecitedInAyah1(words, 4, recited), true);
  assert.equal(basmalaRecitedInAyah1(words, 4, silent), false);
});
