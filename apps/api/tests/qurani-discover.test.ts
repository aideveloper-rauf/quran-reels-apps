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
import { arabicComparisonKey, safeMediaUrl, sameAyahText } from '../src/integrations/qurani/qurani.schemas.js';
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
