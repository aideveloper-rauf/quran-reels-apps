/**
 * Build-time SEO / AEO / GEO for the public pages.
 *
 * The app is a single-page React app, so search engines that do not run JavaScript, social link
 * previews and AI answer engines would otherwise see one empty page. After `vite build` this
 * plugin writes a real HTML file for every public route (home, /quran and all 114 surahs) with:
 *   - its own <title>, description, canonical URL, Open Graph / Twitter tags;
 *   - schema.org JSON-LD (Organization, WebSite, WebApplication, FAQPage, BreadcrumbList,
 *     Chapter-of-the-Quran pages, the surah list);
 *   - readable fallback content inside #root (React replaces it when the app starts);
 * plus sitemap.xml. Surah metadata comes from the same list the API uses. No Quranic Arabic
 * text is written into these pages: the verified text is only ever served by the API.
 *
 * nginx serves /quran/2 from dist/quran/2/index.html (try_files $uri $uri/index.html /index.html).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { SURAHS_114, type SurahSeed } from '../../api/src/database/surahs-data.ts';
import { FAQ_ITEMS } from '../src/components/home/homeData.ts';
import { HOME_SEO, SECTION_SEO } from '../src/seo-meta.ts';

const BRAND = 'Quran Studio';

interface PageSeo {
  route: string;
  title: string;
  description: string;
  jsonLd: object[];
  body: string;
  ogType?: string;
  keywords?: string[];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const place = (s: SurahSeed) => (s.place === 'makkah' ? 'Makki (revealed in Makkah)' : 'Madani (revealed in Madinah)');

export function seoPages(siteUrl: string): Plugin {
  const site = siteUrl.replace(/\/+$/, '');
  const abs = (route: string) => `${site}${route}`;
  const image = abs('/og-image.jpg');

  const organization = {
    '@type': 'Organization',
    '@id': `${site}/#organization`,
    name: BRAND,
    url: `${site}/`,
    logo: { '@type': 'ImageObject', url: abs('/icons/icon-512.png'), width: 512, height: 512 },
    alternateName: ['Quran Studio — القرآن الكريم'],
    slogan: 'Read • Listen • Create • Edit',
  };
  const website = {
    '@type': 'WebSite',
    '@id': `${site}/#website`,
    name: BRAND,
    alternateName: ['Quran Studio — Read & Listen to the Quran', 'Quran Listen & Read', 'Quran Studio — اقرأ القرآن الكريم واستمع إليه'],
    url: `${site}/`,
    inLanguage: ['en', 'ar'],
    publisher: { '@id': `${site}/#organization` },
  };
  const breadcrumb = (items: Array<[string, string]>) => ({
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, route], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(route) })),
  });
  const surahTitle = (s: SurahSeed) => `Surah ${s.translit} (${s.arabic}) — ${s.english}`;
  const surahLink = (s: SurahSeed) => `<a href="/quran/${s.number}">${s.number}. Surah ${esc(s.translit)} (${s.arabic}) — ${esc(s.english)}</a>`;
  const popular = [1, 2, 18, 36, 55, 56, 67, 112].map((n) => SURAHS_114[n - 1]);

  const pages: PageSeo[] = [];

  // Home
  pages.push({
    route: '/',
    title: HOME_SEO.title,
    description: HOME_SEO.description,
    keywords: [...HOME_SEO.keywords, ...HOME_SEO.keywordsAr],
    jsonLd: [
      organization,
      website,
      {
        '@type': 'WebApplication',
        '@id': `${site}/#app`,
        name: BRAND,
        url: `${site}/`,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web, Android, iOS, Windows, macOS',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        featureList: [
          'Read all 114 surahs in verified Uthmani Arabic',
          'Word-by-word and ayah-by-ayah synchronized recitation',
          'Multiple reciters including Mishary Alafasy, Al-Husary and Al-Minshawi',
          'Translations in many languages and tafsir',
          'Bookmarks, repeat, memorization (hifz) mode and sleep timer',
          'Download surah recitations as MP3',
          'Hadith library: Sahih al-Bukhari, Sahih Muslim and more, with translations',
          'Duas and daily adhkar with meaning and source',
          "Children's Quran: short surahs, duas and an Islamic quiz",
          'Prayer times, Qibla direction, Hijri calendar and the 99 Names of Allah',
          'Create vertical Quran videos for Reels, TikTok and Shorts',
        ],
        inLanguage: ['en', 'ar'],
        image,
        publisher: { '@id': `${site}/#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${site}/#creator-studio`,
        name: `${BRAND} Creator Studio — Quran Video Maker`,
        alternateName: ['Quran video maker', 'Islamic video studio', 'صانع المقاطع القرآنية'],
        description:
          'A free online studio to turn ayahs of the Quran into vertical 9:16 videos for Instagram Reels, TikTok, YouTube Shorts, Facebook Reels and Snapchat: choose ayahs and a reciter or your own recitation, pick a design, sync the words and export MP4 (1080×1920).',
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        url: abs('/app/studio'),
        publisher: { '@id': `${site}/#organization` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
      },
    ],
    body: `
<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]">
  <h1 class="text-3xl font-bold">Read &amp; Listen to the Holy Quran — free, no sign-in</h1>
  <p class="mt-3 text-[#CBD5E1]">${BRAND} lets you read all 114 surahs of the Quran in the verified Uthmani script and listen to beautiful recitations with every word highlighted as it is recited. Choose a reciter, follow word by word or ayah by ayah, read translations and tafsir, bookmark, repeat and download — free, with no account and no ads. You can also turn any ayah into a Quran video for Reels, TikTok and YouTube Shorts.</p>
  <h2 class="mt-8 text-xl font-bold">Popular surahs</h2>
  <ul class="mt-2 space-y-1">${popular.map((s) => `<li>${surahLink(s)}</li>`).join('')}</ul>
  <p class="mt-4"><a href="/quran">Browse all 114 surahs</a></p>
  <h2 class="mt-8 text-xl font-bold">Learn and live your deen</h2>
  <ul class="mt-2 space-y-1">${SECTION_SEO.filter((x) => x.route !== '/content-sources').map((x) => `<li><a href="${x.route}">${esc(x.name)}</a> — ${esc(x.description)}</li>`).join('')}</ul>
  <h2 class="mt-8 text-xl font-bold">Create Quran videos — free Quran video maker</h2>
  <p class="mt-2 text-[#CBD5E1]">Quran Studio is not only for reading and listening. Its free Creator Studio turns any ayah into a beautiful vertical Quran video for Instagram Reels, TikTok, YouTube Shorts, Facebook Reels and Snapchat: choose the ayahs and a reciter (or your own recitation), pick a background and style, and export a 1080×1920 MP4 with the verified Quran text in every frame.</p>
  <h2 class="mt-8 text-xl font-bold" lang="ar" dir="rtl">اقرأ القرآن الكريم واستمع إليه مجانًا</h2>
  <p class="mt-2 text-[#CBD5E1]" lang="ar" dir="rtl">${esc(HOME_SEO.descriptionAr)} <a href="/?lang=ar">النسخة العربية</a></p>
  <h2 class="mt-8 text-xl font-bold">Frequently asked questions</h2>
  ${FAQ_ITEMS.map((f) => `<h3 class="mt-4 font-semibold">${esc(f.question)}</h3><p class="text-[#CBD5E1]">${esc(f.answer)}</p>`).join('\n  ')}
</main>`,
  });

  // All surahs
  pages.push({
    route: '/quran',
    title: `Read & Listen to the Quran Online — All 114 Surahs with Audio | ${BRAND}`,
    description:
      'Browse all 114 surahs and 30 juz of the Holy Quran. Read the verified Arabic text and listen with word-by-word highlighting, translations in many languages, tafsir and MP3 downloads. Free, no sign-in.',
    jsonLd: [
      organization,
      website,
      {
        '@type': 'CollectionPage',
        '@id': `${abs('/quran')}#page`,
        name: 'The Holy Quran — all 114 surahs',
        url: abs('/quran'),
        isPartOf: { '@id': `${site}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: 114,
          itemListElement: SURAHS_114.map((s) => ({ '@type': 'ListItem', position: s.number, url: abs(`/quran/${s.number}`), name: surahTitle(s) })),
        },
      },
      breadcrumb([
        [BRAND, '/'],
        ['Quran', '/quran'],
      ]),
    ],
    body: `
<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]">
  <h1 class="text-3xl font-bold">The Holy Quran — read &amp; listen to all 114 surahs</h1>
  <p class="mt-3 text-[#CBD5E1]">Choose a surah to read the verified Uthmani Arabic text and listen to the recitation with word-by-word highlighting, translations and tafsir. Free, no sign-in.</p>
  <ol class="mt-6 grid gap-1 sm:grid-cols-2">${SURAHS_114.map((s) => `<li>${surahLink(s)} · ${s.ayahs} ayahs</li>`).join('')}</ol>
</main>`,
  });

  // Each surah
  for (const s of SURAHS_114) {
    const route = `/quran/${s.number}`;
    const prev = SURAHS_114[s.number - 2];
    const next = SURAHS_114[s.number];
    pages.push({
      route,
      ogType: 'article',
      title: `Surah ${s.translit} (${s.arabic}) — ${s.english} | Read & Listen with Audio`,
      description: `Read and listen to Surah ${s.translit} (${s.english}), surah ${s.number} of the Quran — ${s.ayahs} ayahs, ${s.place === 'makkah' ? 'Makki' : 'Madani'}. Verified Arabic text with word-by-word recitation, translation, tafsir and MP3 download. Free on ${BRAND}.`,
      jsonLd: [
        organization,
        website,
        {
          '@type': 'WebPage',
          '@id': `${abs(route)}#page`,
          url: abs(route),
          name: `${surahTitle(s)} — read & listen`,
          isPartOf: { '@id': `${site}/#website` },
          primaryImageOfPage: image,
          mainEntity: {
            '@type': 'Chapter',
            name: `Surah ${s.translit}`,
            alternateName: [s.arabic, s.english],
            position: s.number,
            inLanguage: 'ar',
            description: `Surah ${s.number} of the Holy Quran, ${s.ayahs} ayahs, ${place(s)}.`,
            isPartOf: { '@type': 'Book', name: 'The Holy Quran', alternateName: 'القرآن الكريم', inLanguage: 'ar', numberOfPages: 604 },
          },
        },
        breadcrumb([
          [BRAND, '/'],
          ['Quran', '/quran'],
          [`Surah ${s.translit}`, route],
        ]),
      ],
      body: `
<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]">
  <p><a href="/quran">The Holy Quran</a> › Surah ${s.number}</p>
  <h1 class="mt-2 text-3xl font-bold">${esc(surahTitle(s))}</h1>
  <p class="mt-3 text-[#CBD5E1]">Surah ${esc(s.translit)} (“${esc(s.english)}”) is surah ${s.number} of the Holy Quran. It has ${s.ayahs} ayahs and is ${place(s)}. Read the verified Uthmani Arabic text and listen to the recitation with each word highlighted as it is recited, with translations, tafsir and an MP3 download — free, no sign-in.</p>
  <p class="mt-4">${prev ? `← <a href="/quran/${prev.number}">Surah ${esc(prev.translit)}</a>` : ''}${prev && next ? ' · ' : ''}${next ? `<a href="/quran/${next.number}">Surah ${esc(next.translit)}</a> →` : ''}</p>
  <p class="mt-2"><a href="/quran">All 114 surahs</a></p>
</main>`,
    });
  }

  // Section pages (Listen, Hadith, Duas, Adhkar, Ummah, Manzil, Qira'at, Kids, Quiz, Sources)
  for (const x of SECTION_SEO) {
    pages.push({
      route: x.route,
      title: x.title,
      description: x.description,
      keywords: [...x.keywords, ...x.keywordsAr],
      jsonLd: [
        organization,
        website,
        {
          '@type': 'WebPage',
          '@id': `${abs(x.route)}#page`,
          url: abs(x.route),
          name: x.title,
          description: x.description,
          inLanguage: ['en', 'ar'],
          isPartOf: { '@id': `${site}/#website` },
          primaryImageOfPage: image,
          about: x.points,
        },
        breadcrumb([
          [BRAND, '/'],
          [x.name, x.route],
        ]),
      ],
      body: `
<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]">
  <p><a href="/">${BRAND}</a> › ${esc(x.name)}</p>
  <h1 class="mt-2 text-3xl font-bold">${esc(x.title.replace(/ \| Quran Studio$/, ''))}</h1>
  <p class="mt-3 text-[#CBD5E1]">${esc(x.description)}</p>
  <ul class="mt-4 list-disc space-y-1 ps-6">${x.points.map((pt) => `<li>${esc(pt)}</li>`).join('')}</ul>
  <h2 class="mt-8 text-xl font-bold" lang="ar" dir="rtl">${esc(x.nameAr)}</h2>
  <p class="mt-2 text-[#CBD5E1]" lang="ar" dir="rtl">${esc(x.descriptionAr)} <a href="${x.route}?lang=ar">النسخة العربية</a></p>
  <h2 class="mt-8 text-xl font-bold">More on ${BRAND}</h2>
  <ul class="mt-2 space-y-1"><li><a href="/quran">Read the Quran — all 114 surahs</a></li>${SECTION_SEO.filter((o) => o.route !== x.route).map((o) => `<li><a href="${o.route}">${esc(o.name)}</a></li>`).join('')}</ul>
</main>`,
    });
  }

  const head = (p: PageSeo) => {
    const url = abs(p.route);
    return [
      `<title>${esc(p.title)}</title>`,
      `<meta name="description" content="${esc(p.description)}" />`,
      `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`,
      `<link rel="canonical" href="${url}" />`,
      `<link rel="alternate" hreflang="en" href="${url}" />`,
      `<link rel="alternate" hreflang="ar" href="${url}?lang=ar" />`,
      `<link rel="alternate" hreflang="x-default" href="${url}" />`,
      ...(p.keywords?.length ? [`<meta name="keywords" content="${esc(p.keywords.join(', '))}" />`] : []),
      `<meta property="og:type" content="${p.ogType ?? 'website'}" />`,
      `<meta property="og:site_name" content="${BRAND}" />`,
      `<meta property="og:locale" content="en_US" />`,
      `<meta property="og:locale:alternate" content="ar_AR" />`,
      `<meta property="og:title" content="${esc(p.title)}" />`,
      `<meta property="og:description" content="${esc(p.description)}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${image}" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta property="og:image:alt" content="${BRAND} — Read, Listen, Create Quran Reels" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${esc(p.title)}" />`,
      `<meta name="twitter:description" content="${esc(p.description)}" />`,
      `<meta name="twitter:image" content="${image}" />`,
      `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': p.jsonLd }).replace(/</g, '\\u003c')}</script>`,
    ].join('\n    ');
  };

  let outDir = 'dist';
  return {
    name: 'quran-studio-seo-pages',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
      const start = '<!--seo:start-->';
      const end = '<!--seo:end-->';
      if (!template.includes(start) || !template.includes(end)) throw new Error('[seo] index.html is missing the <!--seo:start--> / <!--seo:end--> markers');
      for (const p of pages) {
        const html = template
          .replace(new RegExp(`${start}[\\s\\S]*?${end}`), `${start}\n    ${head(p)}\n    ${end}`)
          .replace('<div id="root"></div>', `<div id="root">${p.body}</div>`);
        const file = p.route === '/' ? path.join(outDir, 'index.html') : path.join(outDir, p.route, 'index.html');
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, html);
      }
      const today = new Date().toISOString().slice(0, 10);
      const entries: Array<[string, string, string]> = [
        ['/', 'daily', '1.0'],
        ['/quran', 'weekly', '0.9'],
        ...SECTION_SEO.map((x): [string, string, string] => [x.route, x.changefreq, x.priority]),
        ...SURAHS_114.map((s): [string, string, string] => [`/quran/${s.number}`, 'monthly', s.number === 1 || s.number === 36 || s.number === 18 || s.number === 67 ? '0.8' : '0.7']),
        ['/register', 'monthly', '0.4'],
        ['/privacy', 'yearly', '0.3'],
        ['/terms', 'yearly', '0.3'],
        ['/content-policy', 'yearly', '0.3'],
      ];
      fs.writeFileSync(
        path.join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries
          .map(
            ([r, f, pr]) =>
              `  <url><loc>${abs(r)}</loc><lastmod>${today}</lastmod><changefreq>${f}</changefreq><priority>${pr}</priority>` +
              `<xhtml:link rel="alternate" hreflang="en" href="${abs(r)}"/><xhtml:link rel="alternate" hreflang="ar" href="${abs(r)}?lang=ar"/><xhtml:link rel="alternate" hreflang="x-default" href="${abs(r)}"/></url>`,
          )
          .join('\n')}\n</urlset>\n`,
      );
      // robots.txt and llms.txt name the sitemap / pages on this site's own URL.
      for (const f of ['robots.txt', 'llms.txt']) {
        const file = path.join(outDir, f);
        if (fs.existsSync(file)) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('{{SITE_URL}}', site));
      }
      console.log(`[seo] wrote ${pages.length} pages and sitemap.xml for ${site}`);
    },
  };
}
