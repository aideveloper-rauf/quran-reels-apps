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
 * plus sitemap.xml. Surah metadata comes from the same list the API uses. The Arabic of the Quran on
 * the surah pages is copied unchanged from the files exported from our verified database
 * (apps/edge/data); without those files it is left out.
 *
 * Arabic versions are written to dist/_ar/…: the Cloudflare Worker serves them for ?lang=ar.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { SURAHS_114, type SurahSeed } from '../../api/src/database/surahs-data.ts';
import { FAQ_ITEMS } from '../src/components/home/homeData.ts';
import { ARTICLE_SEO, HOME_SEO, QURAN_SEO, SECTION_SEO, juzSeo, surahSeo } from '../src/seo-meta.ts';
import { duasBody, esc, faqHtml, h2, hadithBody, juzBody, juzFaq, juzList, kursiBody, link, list, namesBody, sectionExtra, surahBody, surahFaq } from './content.ts';
import { SECTION_FAQ, type Qa } from '../src/seo-faq.ts';
import { DOCS, LAST_UPDATED } from '../src/pages/legalDocs.ts';

const BRAND = 'Quran Studio';

interface PageSeo {
  route: string;
  title: string;
  description: string;
  jsonLd: object[];
  body: string;
  ogType?: string;
  keywords?: string[];
  image?: string;
  /** The Arabic version, served at ?lang=ar. */
  ar?: { title: string; description: string; body: string; jsonLd?: object[] };
}

interface ReciterSeed { slug: string; en: string; ar: string; country: [string, string] | null; riwayah: string; type: string; img: string | null }
const RIWAYAT: Record<string, [string, string]> = {
  hafs: ['Hafs from Asim', 'حفص عن عاصم'], shoba: ["Shu'bah from Asim", 'شعبة عن عاصم'], warsh: ["Warsh from Nafi'", 'ورش عن نافع'], qaloon: ["Qalun from Nafi'", 'قالون عن نافع'],
  aldouri: ['ad-Duri', 'الدوري'], alsoosi: ['as-Susi from Abu Amr', 'السوسي عن أبي عمرو'], albazzi: ['al-Bazzi from Ibn Kathir', 'البزي عن ابن كثير'], qunbul: ['Qunbul from Ibn Kathir', 'قنبل عن ابن كثير'],
  ibndhakwan: ['Ibn Dhakwan from Ibn Amir', 'ابن ذكوان عن ابن عامر'], khalaf: ['Khalaf', 'خلف'], kisai: ["al-Kisa'i", 'الكسائي'], yaqub: ["Ya'qub", 'يعقوب'],
};
const LEGAL: Array<[string, keyof typeof DOCS]> = [['/privacy', 'privacy'], ['/terms', 'terms'], ['/content-policy', 'content-policy']];

/** The day the words of the surah, juz, section and collection pages last really changed (sitemap, schema.org). */
const CONTENT_DATE = '2026-12-31';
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
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: 'info@quranstudio.org', url: abs('/contact') },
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
  const reciters = JSON.parse(fs.readFileSync(new URL('./reciters.json', import.meta.url), 'utf8')) as ReciterSeed[];
  const faqLd = (qa: readonly Qa[]) => ({ '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const main = (inner: string) => `\n<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]">\n${inner}\n</main>`;
  const surahLinkAr = (s: SurahSeed) => `<a href="/quran/${s.number}?lang=ar">${s.number}. سورة ${s.arabic}</a>`;
  const sectionsAr = (skip: string) => `<h2 class="mt-8 text-xl font-bold">المزيد في ${BRAND}</h2>\n  <ul class="mt-2 space-y-1"><li><a href="/quran?lang=ar">القرآن الكريم — 114 سورة</a></li>${SECTION_SEO.filter((o) => o.route !== skip).map((o) => `<li><a href="${o.route}?lang=ar">${esc(o.nameAr)}</a></li>`).join('')}</ul>`;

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
        url: abs('/quran-video-maker'),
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
  <h2 class="mt-8 text-xl font-bold">Read on one page</h2>
  ${list(ARTICLE_SEO.map((x) => link(x.route, x.name)))}
  <h2 class="mt-8 text-xl font-bold">The 30 juz</h2>
  ${juzList(false)}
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

  pages[0].ar = {
    title: HOME_SEO.titleAr,
    description: HOME_SEO.descriptionAr,
    body: main(`  <h1 class="text-3xl font-bold">اقرأ القرآن الكريم واستمع إليه مجانًا</h1>
  <p class="mt-3 text-[#CBD5E1]">${esc(HOME_SEO.descriptionAr)}</p>
  <h2 class="mt-8 text-xl font-bold">سور يكثر قراءتها</h2>
  <ul class="mt-2 space-y-1">${popular.map((s) => `<li>${surahLinkAr(s)}</li>`).join('')}</ul>
  <h2 class="mt-8 text-xl font-bold">أقسام الموقع</h2>
  <ul class="mt-2 space-y-1"><li><a href="/quran?lang=ar">القرآن الكريم — 114 سورة</a></li>${SECTION_SEO.map((x) => `<li><a href="${x.route}?lang=ar">${esc(x.nameAr)}</a> — ${esc(x.descriptionAr)}</li>`).join('')}</ul>`),
  };

  // All surahs
  pages.push({
    route: '/quran',
    title: QURAN_SEO.title,
    description: QURAN_SEO.description,
    ar: {
      title: QURAN_SEO.titleAr,
      description: QURAN_SEO.descriptionAr,
      jsonLd: [organization, website, faqLd(SECTION_FAQ['/quran'].ar)],
      body: main(`  <h1 class="text-3xl font-bold">القرآن الكريم — قراءة واستماع</h1>
  <p class="mt-3 text-[#CBD5E1]">${esc(QURAN_SEO.descriptionAr)}</p>
  <ol class="mt-6 grid gap-1 sm:grid-cols-2">${SURAHS_114.map((s) => `<li>${surahLinkAr(s)} · ${s.ayahs} آية</li>`).join('')}</ol>
  ${faqHtml(SECTION_FAQ['/quran'].ar, true)}
  ${sectionsAr('/quran')}`),
    },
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
      faqLd(SECTION_FAQ['/quran'].en),
    ],
    body: `
<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]">
  <h1 class="text-3xl font-bold">The Holy Quran — read &amp; listen to all 114 surahs</h1>
  <p class="mt-3 text-[#CBD5E1]">Choose a surah to read the verified Uthmani Arabic text and listen to the recitation with word-by-word highlighting, translations and tafsir. Free, no sign-in.</p>
  <ol class="mt-6 grid gap-1 sm:grid-cols-2">${SURAHS_114.map((s) => `<li>${surahLink(s)} · ${s.ayahs} ayahs</li>`).join('')}</ol>
  ${faqHtml(SECTION_FAQ['/quran'].en, false)}
</main>`,
  });

  // Each surah
  for (const s of SURAHS_114) {
    const route = `/quran/${s.number}`;
    const m = { number: s.number, translit: s.translit, arabic: s.arabic, english: s.english, ayahs: s.ayahs, makki: s.place === 'makkah' };
    pages.push({
      route,
      ogType: 'article',
      ...surahSeo(m, false),
      ar: {
        ...surahSeo(m, true),
        body: main(`  <p><a href="/quran?lang=ar">القرآن الكريم</a> › السورة ${s.number}</p>
  <h1 class="mt-2 text-3xl font-bold">سورة ${s.arabic}</h1>
  <p class="mt-3 text-[#CBD5E1]">${esc(surahSeo(m, true).description)}</p>
  ${surahBody(s, true)}`),
      },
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
          dateModified: CONTENT_DATE,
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
        faqLd(surahFaq(s, false)),
      ],
      body: `
<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]">
  <p><a href="/quran">The Holy Quran</a> › Surah ${s.number}</p>
  <h1 class="mt-2 text-3xl font-bold">${esc(surahTitle(s))}</h1>
  <p class="mt-3 text-[#CBD5E1]">Surah ${esc(s.translit)} (“${esc(s.english)}”) is surah ${s.number} of the Holy Quran. It has ${s.ayahs} ayahs and is ${place(s)}. Read the verified Uthmani Arabic text and listen to the recitation with each word highlighted as it is recited, with translations, tafsir and an MP3 download — free, no sign-in.</p>
  ${surahBody(s, false)}
</main>`,
    });
  }

  // Section pages (Listen, Hadith, Duas, Adhkar, Ummah, Manzil, Qira'at, Kids, Quiz, Sources)
  const byReciter = `<h2 class="mt-8 text-xl font-bold">All reciters</h2><ul class="mt-2 grid gap-1 sm:grid-cols-2">${reciters.map((q) => `<li><a href="/reciters/${q.slug}">${esc(q.en)}</a>${q.riwayah === 'hafs' ? '' : ` (${esc(RIWAYAT[q.riwayah]?.[0] ?? q.riwayah)})`}</li>`).join('')}</ul>`;
  const byReciterAr = `<h2 class="mt-8 text-xl font-bold">كل القرّاء</h2><ul class="mt-2 grid gap-1 sm:grid-cols-2">${reciters.map((q) => `<li><a href="/reciters/${q.slug}?lang=ar">${esc(q.ar)}</a></li>`).join('')}</ul>`;
  for (const x of SECTION_SEO) {
    const faq = SECTION_FAQ[x.route];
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
        ...(faq ? [faqLd(faq.en)] : []),
      ],
      ar: {
        title: x.titleAr,
        description: x.descriptionAr,
        jsonLd: [organization, website, ...(faq ? [faqLd(faq.ar)] : [])],
        body: main(`  <p><a href="/?lang=ar">${BRAND}</a> › ${esc(x.nameAr)}</p>
  <h1 class="mt-2 text-3xl font-bold">${esc(x.titleAr.replace(/ \| Quran Studio$/, ''))}</h1>
  <p class="mt-3 text-[#CBD5E1]">${esc(x.descriptionAr)}</p>
  ${faqHtml(faq?.ar ?? [], true)}
  ${x.route === '/reciters' ? byReciterAr : ''}
  ${sectionExtra(x.route, true)}
  ${sectionsAr(x.route)}`),
      },
      body: `
<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]">
  <p><a href="/">${BRAND}</a> › ${esc(x.name)}</p>
  <h1 class="mt-2 text-3xl font-bold">${esc(x.title.replace(/ \| Quran Studio$/, ''))}</h1>
  <p class="mt-3 text-[#CBD5E1]">${esc(x.description)}</p>
  <ul class="mt-4 list-disc space-y-1 ps-6">${x.points.map((pt) => `<li>${esc(pt)}</li>`).join('')}</ul>
  ${sectionExtra(x.route, false)}
  ${faqHtml(faq?.en ?? [], false)}
  ${x.route === '/reciters' ? byReciter : ''}
  <h2 class="mt-8 text-xl font-bold">More on ${BRAND}</h2>
  <ul class="mt-2 space-y-1"><li><a href="/quran">Read the Quran — all 114 surahs</a></li>${SECTION_SEO.filter((o) => o.route !== x.route).map((o) => `<li><a href="${o.route}">${esc(o.name)}</a></li>`).join('')}</ul>
</main>`,
    });
  }

  // Each juz, and the single-subject pages. The app shows these same words (pages/ArticlePage.tsx).
  const aboutPage = (route: string, name: string, description: string, qa: readonly Qa[], trail: Array<[string, string]>) => [
    organization,
    website,
    { '@type': 'WebPage', '@id': `${abs(route)}#page`, url: abs(route), name, description, isPartOf: { '@id': `${site}/#website` }, publisher: { '@id': `${site}/#organization` }, primaryImageOfPage: image, dateModified: CONTENT_DATE },
    breadcrumb([[BRAND, '/'], ...trail, [name, route]]),
    ...(qa.length ? [faqLd(qa)] : []),
  ];
  for (let j = 1; j <= 30; j += 1) {
    const route = `/juz/${j}`;
    const [en, arabicSeo] = [juzSeo(j, false), juzSeo(j, true)];
    const heading = (t: string) => esc(t.split(' — ')[0]);
    pages.push({
      route,
      ogType: 'article',
      ...en,
      jsonLd: aboutPage(route, `Juz ${j} of the Quran`, en.description, juzFaq(j, false), [['Juz & Hizb', '/juz']]),
      body: main(`  <p><a href="/juz">Juz &amp; Hizb</a> › Juz ${j}</p>\n  <h1 class="mt-2 text-3xl font-bold">${heading(en.title)}</h1>\n  ${juzBody(j, false)}`),
      ar: {
        ...arabicSeo,
        jsonLd: aboutPage(route, `الجزء ${j}`, arabicSeo.description, juzFaq(j, true), []),
        body: main(`  <p><a href="/juz?lang=ar">الأجزاء والأحزاب</a> › الجزء ${j}</p>\n  <h1 class="mt-2 text-3xl font-bold">${heading(arabicSeo.title)}</h1>\n  ${juzBody(j, true)}`),
      },
    });
  }
  const articleText: Record<string, () => string> = {
    '/99-names-of-allah': namesBody,
    '/ayatul-kursi': kursiBody,
    '/quranic-duas': duasBody,
    '/40-hadith-nawawi': () => hadithBody('nawawi'),
    '/40-hadith-qudsi': () => hadithBody('qudsi'),
  };
  for (const x of ARTICLE_SEO) {
    const faq = SECTION_FAQ[x.route]?.en ?? [];
    pages.push({
      route: x.route,
      ogType: 'article',
      title: x.title,
      description: x.description,
      jsonLd: aboutPage(x.route, x.name, x.description, faq, []),
      body: main(`  <p><a href="/">${BRAND}</a> › ${esc(x.name)}</p>
  <h1 class="mt-2 text-3xl font-bold">${esc(x.title.replace(/ \| Quran Studio$/, ''))}</h1>
  <p>${esc(x.intro)}</p>
  ${articleText[x.route]()}
  ${faqHtml(faq, false)}
  ${h2('Read next')}${list([...ARTICLE_SEO.filter((o) => o !== x).map((o) => link(o.route, o.name)), link('/duas', 'Dua Library'), link('/daily-adhkar', 'Morning and evening adhkar'), link('/hadith', 'Hadith Library'), link('/quran', 'The Quran, all 114 surahs'), link('/content-sources', 'Where our content comes from')])}`),
    });
  }

  // Each reciter: only what the source says about the recording.
  const reciterFaq = (q: ReciterSeed, ar: boolean): Qa[] => {
    const [riw, riwAr] = RIWAYAT[q.riwayah] ?? [q.riwayah, q.riwayah];
    const slow = q.type === 'mujawwad';
    return ar
      ? [
          [`بأي رواية يقرأ ${q.ar} في هذا التسجيل؟`, `برواية ${riwAr}، ${slow ? 'بأسلوب المجوّد' : 'بأسلوب المرتّل'}.`],
          [`كيف أستمع إلى القرآن بصوت ${q.ar}؟`, 'اختر سورة من القائمة في هذه الصفحة واضغط تشغيل. الاستماع مجاني ودون حساب.'],
        ]
      : [
          [`Which narration does ${q.en} recite in this recording?`, `The narration of ${riw}, in ${slow ? 'mujawwad (slow and melodic)' : 'murattal (steady and measured)'} style.`],
          [`How can I listen to the Quran by ${q.en}?`, 'Choose a surah from the list on this page and press play. Listening is free and needs no account.'],
        ];
  };
  for (const q of reciters) {
    const route = `/reciters/${q.slug}`;
    const [riw, riwAr] = RIWAYAT[q.riwayah] ?? [q.riwayah, q.riwayah];
    const slow = q.type === 'mujawwad';
    const kind = [q.riwayah === 'hafs' ? '' : riw, slow ? 'Mujawwad' : ''].filter(Boolean).join(', ');
    const kindAr = [q.riwayah === 'hafs' ? '' : `رواية ${riwAr}`, slow ? 'المصحف المجوّد' : ''].filter(Boolean).join('، ');
    // Two recordings of one reciter can share the Arabic name: the English name tells them apart.
    const twin = reciters.some((o) => o !== q && o.ar === q.ar && o.riwayah === q.riwayah);
    const nameAr = twin ? `${q.ar} – ${q.en}` : q.ar;
    const near = reciters.filter((o) => o !== q && o.country && o.country[0] === q.country?.[0]).slice(0, 12);
    pages.push({
      route,
      ogType: 'profile',
      image: q.img ? abs(q.img) : undefined,
      title: `${q.en}${kind ? ` (${kind})` : ''} — Listen to the Quran Online Free | ${BRAND}`,
      description: `Listen to the Holy Quran recited by ${q.en} (${q.ar})${q.country ? ` from ${q.country[0]}` : ''}, in the narration of ${riw}, ${slow ? 'mujawwad' : 'murattal'} style. Choose a surah and play it free, without an account.`,
      jsonLd: [
        organization,
        website,
        { '@type': 'ProfilePage', '@id': `${abs(route)}#page`, url: abs(route), name: `${q.en} — Quran recitation`, isPartOf: { '@id': `${site}/#website` }, mainEntity: { '@type': 'Person', name: q.en, alternateName: q.ar, jobTitle: 'Quran reciter', ...(q.country ? { nationality: { '@type': 'Country', name: q.country[0] } } : {}), ...(q.img ? { image: abs(q.img) } : {}) } },
        breadcrumb([[BRAND, '/'], ['Quran Reciters', '/reciters'], [q.en, route]]),
      ],
      body: main(`  <p><a href="/reciters">Quran Reciters</a> › ${esc(q.en)}</p>
  <h1 class="mt-2 text-3xl font-bold">${esc(q.en)} (${q.ar})</h1>
  ${q.img ? `<img src="${q.img}" alt="${esc(q.en)}" width="160" height="160" class="mt-4 rounded-full" />` : ''}
  <p class="mt-3 text-[#CBD5E1]">Listen to the Holy Quran recited by ${esc(q.en)}. Narration: ${esc(riw)}. Style: ${slow ? 'mujawwad (slow and melodic)' : 'murattal (steady and measured)'}.${q.country ? ` Country: ${esc(q.country[0])}.` : ''} Free, without an account.</p>
  ${near.length ? `<h2 class="mt-8 text-xl font-bold">More reciters from ${esc(q.country![0])}</h2><ul class="mt-2 space-y-1">${near.map((o) => `<li><a href="/reciters/${o.slug}">${esc(o.en)}</a></li>`).join('')}</ul>` : ''}
  ${faqHtml(reciterFaq(q, false), false)}
  ${h2('Surahs to begin with')}${list(popular.map(surahLink))}
  <p class="mt-4"><a href="/reciters">All reciters</a> · <a href="/quran">All 114 surahs</a></p>`),
      ar: {
        title: `القارئ ${nameAr}${kindAr ? ` (${kindAr})` : ''} — استمع إلى القرآن الكريم | ${BRAND}`,
        description: `استمع إلى القرآن الكريم بصوت القارئ ${nameAr}${q.country ? ` من ${q.country[1]}` : ''} برواية ${riwAr}. اختر السورة واستمع مجانًا دون حساب.`,
        body: main(`  <p><a href="/reciters?lang=ar">قرّاء القرآن الكريم</a> › ${esc(q.ar)}</p>
  <h1 class="mt-2 text-3xl font-bold">القارئ ${esc(q.ar)}</h1>
  <p class="mt-3 text-[#CBD5E1]">استمع إلى القرآن الكريم بصوت ${esc(q.ar)}. الرواية: ${esc(riwAr)}.${q.country ? ` البلد: ${esc(q.country[1])}.` : ''}</p>
  ${faqHtml(reciterFaq(q, true), true)}
  ${near.length ? `${h2(`قرّاء آخرون من ${q.country![1]}`)}${list(near.map((o) => link(`/reciters/${o.slug}`, o.ar, true)))}` : ''}
  ${h2('سور للبدء')}${list(popular.map(surahLinkAr))}
  <p class="mt-4"><a href="/reciters?lang=ar">كل القرّاء</a></p>`),
      },
    });
  }

  // Legal pages (English only)
  for (const [route, key] of LEGAL) {
    const d = DOCS[key];
    pages.push({
      route,
      title: `${d.title} | ${BRAND}`,
      description: `${d.title} of ${BRAND}: ${d.sections.map((x) => x.heading.toLowerCase()).join(', ')}.`.slice(0, 300),
      jsonLd: [organization, website, breadcrumb([[BRAND, '/'], [d.title, route]])],
      body: main(`  <h1 class="text-3xl font-bold">${esc(d.title)}</h1>\n  <p>Last updated: ${LAST_UPDATED}</p>\n  ${d.sections.map((x) => `<h2 class="mt-6 text-xl font-bold">${esc(x.heading)}</h2>${x.body.map((t) => `<p class="mt-2 text-[#CBD5E1]">${esc(t)}</p>`).join('')}`).join('\n  ')}`),
    });
  }

  const head = (page: PageSeo, ar = false) => {
    const p = ar ? { ...page, ...page.ar!, jsonLd: page.ar!.jsonLd ?? page.jsonLd } : page;
    const url = `${abs(p.route)}${ar ? '?lang=ar' : ''}`;
    const base = abs(p.route);
    const image = p.image ?? abs('/og-image.jpg');
    return [
      `<title>${esc(p.title)}</title>`,
      `<meta name="description" content="${esc(p.description)}" />`,
      `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`,
      `<link rel="canonical" href="${url}" />`,
      ...(page.ar ? [`<link rel="alternate" hreflang="en" href="${base}" />`, `<link rel="alternate" hreflang="ar" href="${base}?lang=ar" />`, `<link rel="alternate" hreflang="x-default" href="${base}" />`] : []),
      ...(p.keywords?.length ? [`<meta name="keywords" content="${esc(p.keywords.join(', '))}" />`] : []),
      `<meta property="og:type" content="${p.ogType ?? 'website'}" />`,
      `<meta property="og:site_name" content="${BRAND}" />`,
      `<meta property="og:locale" content="${ar ? 'ar_AR' : 'en_US'}" />`,
      ...(page.ar ? [`<meta property="og:locale:alternate" content="${ar ? 'en_US' : 'ar_AR'}" />`] : []),
      `<meta property="og:title" content="${esc(p.title)}" />`,
      `<meta property="og:description" content="${esc(p.description)}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${image}" />`,
      ...(p.image ? [] : [`<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`]),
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
      const write = (p: PageSeo, ar: boolean) => {
        const html = (ar ? template.replace('<html lang="en"', '<html lang="ar" dir="rtl"') : template)
          .replace(new RegExp(`${start}[\\s\\S]*?${end}`), () => `${start}\n    ${head(p, ar)}\n    ${end}`)
          // The app keeps these words at the foot of the screen (site/pageText.ts) and needs to know whose they are.
          .replace('<div id="root"></div>', () => `<div id="root">${(ar ? p.ar!.body : p.body).replace('<main ', `<main data-route="${p.route}" data-lang="${ar ? 'ar' : 'en'}"${p.ar ? ' data-ar' : ''} `)}</div>`);
        const file = path.join(outDir, ar ? '_ar' : '', p.route, 'index.html');
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, html);
      };
      for (const p of pages) {
        write(p, false);
        if (p.ar) write(p, true);
      }
      // True dates only (today's for the pages that change every day): a false one makes search engines ignore them all.
      const today = new Date().toISOString().slice(0, 10);
      const section = new Map(SECTION_SEO.map((x) => [x.route, x]));
      const how = (route: string): [string, string] => {
        const x = section.get(route);
        if (x) return [x.changefreq, x.priority];
        if (route === '/') return ['daily', '1.0'];
        if (route === '/quran') return ['weekly', '0.9'];
        if (/^\/juz\/|^\/ayatul|^\/99-|^\/40-|^\/quranic/.test(route)) return ['monthly', '0.7'];
        if (route.startsWith('/quran/')) return ['monthly', ['/quran/1', '/quran/36', '/quran/18', '/quran/67'].includes(route) ? '0.8' : '0.7'];
        return route.startsWith('/reciters/') ? ['monthly', '0.5'] : ['yearly', '0.3'];
      };
      const alternates = (r: string) => `<xhtml:link rel="alternate" hreflang="en" href="${abs(r)}"/><xhtml:link rel="alternate" hreflang="ar" href="${abs(r)}?lang=ar"/><xhtml:link rel="alternate" hreflang="x-default" href="${abs(r)}"/>`;
      fs.writeFileSync(
        path.join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages
          .flatMap((p) => {
            const [freq, priority] = how(p.route);
            return ['', ...(p.ar ? ['?lang=ar'] : [])].map(
              (q) => `  <url><loc>${abs(p.route)}${q}</loc><lastmod>${freq === 'daily' ? today : freq === 'yearly' ? LAST_UPDATED : CONTENT_DATE}</lastmod><changefreq>${freq}</changefreq><priority>${priority}</priority>${p.ar ? alternates(p.route) : ''}</url>`,
            );
          })
          .join('\n')}\n</urlset>\n`,
      );
      // robots.txt and llms.txt name the sitemap / pages on this site's own URL.
      for (const f of ['robots.txt', 'llms.txt']) {
        const file = path.join(outDir, f);
        if (fs.existsSync(file)) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('{{SITE_URL}}', site));
      }
      console.log(`[seo] wrote ${pages.length} pages (${pages.filter((p) => p.ar).length} also in Arabic) and sitemap.xml for ${site}`);
    },
  };
}
