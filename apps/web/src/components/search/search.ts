/**
 * Search of the whole site. The Quran and the hadith collections are searched by our API; duas, talks, nasheeds, news,
 * reciters, quizzes and pages are lists the site already has, searched here on the device. Nothing is made up to fill a section.
 */
import type { QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { fetchContent } from '../site/PageKit.tsx';
import { fromHit, type Hit } from '../hadith/parts.ts';
import { bookOf } from '../hadith/hadith.ts';
import { loadDuaLibrary, type LibraryDua } from '../duas/library.ts';
import { day as dayText, face, short, thumb, type MediaData, type Two } from '../media/media.ts';
import { QUIZZES } from '../quiz/quiz.ts';
import { FEATURES } from '../../features.ts';

export type Kind = 'quran' | 'hadith' | 'audio' | 'duas' | 'talks' | 'nasheeds' | 'news' | 'pages';
export interface Result {
  key: string;
  kind: Kind;
  title: Two;
  text?: string;
  /** Arabic religious text, shown in the Quran typeface. */
  arabic?: string;
  image?: string;
  /** Round picture (a person). */
  face?: boolean;
  chips: Two[];
  to?: string;
  href?: string;
  more?: { label: Two; to: string }[];
  at?: string;
  /** Speaker, publisher, collection: for the "Source" filter. */
  by?: Two;
}
export interface Found {
  asked: string;
  surah?: QuranSurah;
  results: Record<Kind, Result[]>;
  /** The service stopped at its limit: there are more. */
  more: Partial<Record<Kind, boolean>>;
  failed: Kind[];
  ms: number;
}

const MARKS = /[̀-ͯؐ-ًؚ-ٰٟۖ-ۭـ]/g;
export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(MARKS, '')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .replace(/['’‘`ʿʾ“”"]/g, '')
    .replace(/[^\p{L}\p{N}:]+/gu, ' ')
    .trim();
const STOP = new Set('the a an of in on for and to is are what how about with surah sura surat ayah ayat verse verses hadith hadiths dua duas talk talks nasheed news سوره ايه ايات حديث دعاء في من عن على'.split(' '));
/** The words that matter; all of them if there would be none left. */
export const wordsOf = (q: string) => {
  const all = norm(q).split(' ').filter(Boolean);
  const kept = all.filter((w) => !STOP.has(w));
  return kept.length ? kept : all;
};
const stem = (w: string) => (/^[a-z]{5,}$/.test(w) ? w.replace(/(ies|es|s|ing|ed|ful)$/, '') : w.replace(/^(?:وال|بال|ال)(?=.{3,})/, ''));
/** Every word must stand there, at the beginning of a word (Arabic: anywhere in it). */
function matcher(q: string) {
  const ws = wordsOf(q).map(stem);
  return (text: string) => {
    const t = ` ${norm(text)}`;
    return ws.length > 0 && ws.every((w) => (/^[a-z]/.test(w) ? t.includes(` ${w}`) : t.includes(w)));
  };
}

// ---------- surah names ----------
const nameKey = (s: string) =>
  norm(s)
    .replace(/^(al|an|ar|as|ash|at|ad|az|adh|ath) (?=.)/, '')
    .replace(/^ال(?=.{2,})/, '')
    .replace(/ /g, '')
    .replace(/([a-z])\1/g, '$1')
    .replace(/h$/, '');
export function findSurah(q: string, surahs: QuranSurah[]): { surah: QuranSurah; rest: string } | null {
  const ws = norm(q).split(' ').filter(Boolean);
  const said = ws.findIndex((w) => ['surah', 'sura', 'surat', 'سوره'].includes(w));
  const at = (w: string) => surahs.find((s) => nameKey(s.nameTransliteration) === nameKey(w) || nameKey(s.nameArabic) === nameKey(w));
  for (let size = 3; size > 0; size--)
    for (let i = 0; i + size <= ws.length; i++) {
      const part = ws.slice(i, i + size).join(' ');
      const number = /^\d{1,3}$/.test(part) && said >= 0 && i === said + 1 ? surahs[Number(part) - 1] : undefined;
      const surah = number ?? (nameKey(part).length >= 2 && !STOP.has(part) ? at(part) : undefined);
      if (surah) return { surah, rest: ws.filter((_, k) => (k < i || k >= i + size) && k !== said).join(' ') };
    }
  return null;
}

// ---------- the lists, loaded at the first search ----------
interface News {
  sources: { key: string; name: string }[];
  items: { url: string; src: string; title: string; text: string; at: string }[];
}
const once = <T,>(load: () => Promise<T>) => {
  let p: Promise<T> | null = null;
  return () =>
    (p ??= load().catch((e) => {
      p = null;
      throw e;
    }));
};
const talks = once(async () => (await fetchContent<MediaData>('/talks')).data);
const nasheeds = once(async () => (await fetchContent<MediaData>('/nasheeds')).data);
const news = once(async () => (await fetchContent<News>('/news')).data);

const PAGES: [Two, string, string, string][] = [
  [['Prayer Times', 'مواقيت الصلاة'], '/ummah?t=prayer', 'salah salat fajr dhuhr asr maghrib isha sunrise الصلاه الفجر الظهر العصر المغرب العشاء', 'Prayer times for your city.'],
  [['Qibla Direction', 'اتجاه القبلة'], '/ummah?t=qibla', 'kaaba makkah compass direction الكعبه مكه', 'The direction of the Kaaba from where you are.'],
  [['Islamic Calendar', 'التقويم الهجري'], '/ummah?t=calendar', 'hijri date ramadan eid ashura hajj arafah laylat qadr events رمضان عيد عاشوراء الحج عرفه', 'Hijri date and the coming Islamic days.'],
  [['99 Names of Allah', 'أسماء الله الحسنى'], '/ummah?t=names', 'asma ul husna beautiful names rahman rahim', 'The beautiful Names with their meanings.'],
  [['Charity & Relief', 'الإغاثة والخير'], '/ummah?t=relief', 'zakat sadaqah donate aid gaza unrwa زكاه صدقه تبرع غزه', 'Relief organizations and their official sites.'],
  [['Arabic Alphabet for Children', 'الحروف العربية للأطفال'], '/kids/quran?module=alphabet', 'kids letters learn arabic children الاطفال تعلم', 'Letters with their sounds.'],
  [['Noorani Qaida', 'القاعدة النورانية'], '/kids/quran?module=qaida', 'kids learn reading children tajweed الاطفال تعلم', 'The first steps of reading the Quran.'],
  [['Tajweed Basics for Children', 'أساسيات التجويد للأطفال'], '/kids/quran?module=tajweed', 'kids rules learn children noon qalqalah الاطفال تعلم', 'The first rules of tajweed.'],
  [["Children's Memorisation", 'تحفيظ الأطفال'], '/kids/quran?view=memorize', 'kids hifz memorize memorise children الاطفال حفظ', 'Short surahs, word by word.'],
  [['Daily Islamic Newsletter', 'النشرة الإسلامية اليومية'], '/daily-newsletter', 'newsletter email subscribe daily ayah hadith dua prayer times نشرة اشتراك', 'The ayah, hadith, dua and adhkar of the day, news and prayer times, every morning.'],
  [['Daily Adhkar', 'الأذكار اليومية'], '/daily-adhkar', 'morning evening remembrance dhikr zikr azkar الصباح المساء اذكار الذكر', 'Morning, evening and daily remembrance with audio.'],
  [['Morning Adhkar', 'أذكار الصباح'], '/daily-adhkar?c=morning', 'dhikr remembrance azkar الذكر', 'Remembrance for the morning.'],
  [['Evening Adhkar', 'أذكار المساء'], '/daily-adhkar?c=evening', 'dhikr remembrance azkar الذكر', 'Remembrance for the evening.'],
  [['Seven Manzils', 'المنازل السبعة'], '/manzil', 'manzil khatm weekly recitation complete quran ختم', 'The Quran in seven parts, one for each day.'],
  [["Qira'at", 'القراءات'], '/qiraat', 'warsh qalun hafs doori shubah recitations riwayah narration ورش قالون حفص الدوري شعبه روايه', 'Compare the readings of the Quran.'],
  [['Learn & Memorise', 'التعلّم والحفظ'], '/my/hifz', 'hifz memorize word by word حفظ كلمه', 'Listen and repeat, word by word.'],
  [['Creator Studio', 'استوديو المبدعين'], '/app/studio', 'video reels create quran video فيديو', 'Make Quran videos.'],
];

const SECTIONS_AR: Record<string, string> = { quran: 'قراءة القرآن', listen: 'الاستماع للتلاوة', duas: 'الأدعية', hadith: 'مكتبة الحديث', news: 'الأخبار الإسلامية', talks: 'المحاضرات والدروس', kids: 'تعليم القرآن للأطفال', quiz: 'الاختبارات والمسابقات', nasheeds: 'القصائد والأناشيد', ummah: 'الأمة الإسلامية' };
const empty = (): Record<Kind, Result[]> => ({ quran: [], hadith: [], audio: [], duas: [], talks: [], nasheeds: [], news: [], pages: [] });
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s);

export interface Options {
  exact: boolean;
  ar: boolean;
}
export async function searchAll(asked: string, { exact, ar }: Options): Promise<Found> {
  const t0 = performance.now();
  const results = empty();
  const more: Found['more'] = {};
  const failed: Kind[] = [];
  const has = matcher(asked);
  const { surahs } = await api.getSurahs();
  const hit = findSurah(asked, surahs);
  const refer = /(\d{1,3})\s*:\s*(\d{1,3})/.exec(asked);
  const direct = refer && surahs[Number(refer[1]) - 1] && Number(refer[2]) >= 1 && Number(refer[2]) <= surahs[Number(refer[1]) - 1].ayahCount ? { s: surahs[Number(refer[1]) - 1], a: Number(refer[2]) } : null;
  const surah = direct?.s ?? hit?.surah;
  const part = async (kind: Kind, job: () => Promise<void>) => {
    try {
      await job();
    } catch {
      failed.push(kind);
    }
  };
  const ayah = (s: QuranSurah, a: number, text: string, arabic?: string): Result => ({
    key: `q${s.surahNumber}:${a}`,
    kind: 'quran',
    title: [`Surah ${s.nameTransliteration}, ayah ${a}`, `سورة ${s.nameArabic}، الآية ${a}`],
    text: text || undefined,
    arabic,
    chips: [[`Quran ${s.surahNumber}:${a}`, `${s.surahNumber}:${a}`]],
    to: `/quran/${s.surahNumber}?ayah=${a}`,
    more: [
      { label: ['Tafsir', 'التفسير'], to: `/quran/${s.surahNumber}?ayah=${a}&tab=tafsir` },
      { label: ['Listen', 'استماع'], to: `/listen/${s.surahNumber}?ayah=${a}` },
    ],
    by: [s.nameTransliteration, s.nameArabic],
  });

  if (surah && !direct) {
    results.quran.push({
      key: `s${surah.surahNumber}`,
      kind: 'quran',
      title: [`Surah ${surah.nameTransliteration}`, `سورة ${surah.nameArabic}`],
      text: ar ? undefined : `${surah.nameEnglish} · ${surah.ayahCount} ayahs · ${surah.revelationPlace === 'makkah' ? 'Makki' : 'Madani'}`,
      arabic: `سورة ${surah.nameArabic}`,
      chips: [[`Surah ${surah.surahNumber}`, `السورة ${surah.surahNumber}`], [`${surah.ayahCount} ayahs`, `عدد الآيات ${surah.ayahCount}`]],
      to: `/quran/${surah.surahNumber}`,
      more: [
        { label: ['Tafsir', 'التفسير'], to: `/quran/${surah.surahNumber}?tab=tafsir` },
        { label: ['Listen', 'استماع'], to: `/listen/${surah.surahNumber}` },
      ],
      by: [surah.nameTransliteration, surah.nameArabic],
    });
  }

  await Promise.all([
    part('quran', async () => {
      if (direct) {
        const r = await api.getSurahAyahs(direct.s.surahNumber);
        const x = r.ayahs[direct.a - 1];
        results.quran.push(ayah(direct.s, direct.a, ar ? '' : (x.translationText ?? ''), x.textCanonical));
        return;
      }
      // "Surah Al-Baqarah peace": the other words inside that surah. The name alone: the surah itself is the answer.
      const named = hit && /(^| )(surah|sura|surat|سوره)( |$)/.test(norm(asked));
      const q = named || (hit && hit.rest) ? hit!.rest : asked;
      if (wordsOf(q).join('').length < 2) return;
      // The service gives 20 at a time. In Arabic it also guesses at similar letters (السفر → السفينة): only ayahs that hold the word stay.
      const one = async (keyword: string, inSurah?: number) => {
        const arabic = /[\u0600-\u06ff]/.test(keyword);
        const bare = wordsOf(keyword).map(stem).join(' ');
        const really = matcher(keyword);
        const hits = new Map<string, Awaited<ReturnType<typeof api.discover.search>>['hits'][number]>();
        let full = false;
        for (const q of arabic && !exact && bare !== keyword ? [keyword, bare] : [keyword])
          for (let offset = 0; offset < 60; offset += 20) {
            const r = await api.discover.search({ q, limit: 20, offset, exact, ...(inSurah ? { surah: inSurah } : {}) });
            const good = r.hits.filter((h) => !arabic || exact || really(h.text));
            for (const h of good) hits.set(`${h.surah?.number}:${h.numberInSurah}`, h);
            full = r.hits.length === 20 && good.length > 0;
            if (!full) break;
          }
        return { hits: [...hits.values()], full };
      };
      let r = await one(hit ? wordsOf(q).join(' ') : asked, hit?.surah.surahNumber);
      if (!r.hits.length && hit && !named) r = await one(asked);
      more.quran = r.full;
      for (const h of r.hits) {
        const s = surahs[(h.surah?.number ?? 1) - 1];
        const arabic = /[؀-ۿ]/.test(h.text);
        results.quran.push(ayah(s, h.numberInSurah, arabic ? '' : h.text, arabic ? h.text : undefined));
      }
    }),
    part('hadith', async () => {
      if (asked.trim().length < 3 || direct) return;
      const r = await fetchContent<{ results: Hit[]; total_results_num: number }>(`/search?${new URLSearchParams({ type: 'hadith', q: asked.trim() })}`);
      const list = r.data.results.filter((h) => h.matnAr || h.text).map(fromHit);
      more.hadith = (r.data.total_results_num ?? 0) > list.length;
      results.hadith = list.map((h, i) => {
        const b = bookOf(h.book)?.name ?? [h.book, h.book];
        return {
          key: `h${h.book}${h.number}-${i}`,
          kind: 'hadith',
          title: [`${b[0]} ${h.number}`, `${b[1]} ${h.number}`],
          text: ar ? undefined : cut(h.en ?? '', 420),
          arabic: ar ? cut(h.ar, 420) : undefined,
          chips: [...(h.grade ? [[h.grade, h.grade] as Two] : []), ...(h.chapter ? [[cut(h.chapter.name[0], 60), cut(h.chapter.name[1], 60)] as Two] : [])],
          to: `/hadith?q=${encodeURIComponent(asked.trim())}`,
          by: [b[0], b[1]],
        };
      });
    }),
    part('audio', async () => {
      const { reciters } = await api.discover.reciters();
      const n = surah?.surahNumber;
      results.audio = reciters
        .filter((r) => r.isQuranRecitation && r.wholeSurahAudio && has(`${r.englishName} ${r.name} reciter recitation القارئ`))
        .map((r) => ({
          key: `r${r.identifier}`,
          kind: 'audio',
          title: [r.englishName || r.name, r.name],
          image: r.imageUrl ?? undefined,
          face: true,
          chips: [...(r.nationality ? [[r.nationality.en, r.nationality.ar] as Two] : []), ['Recitation', 'تلاوة']],
          to: `/listen/${n ?? 1}?reciter=${encodeURIComponent(r.identifier)}`,
        }));
      if (surah) results.audio.unshift({ key: `l${surah.surahNumber}`, kind: 'audio', title: [`Listen to Surah ${surah.nameTransliteration}`, `استمع إلى سورة ${surah.nameArabic}`], chips: [['Recitation', 'تلاوة']], to: `/listen/${surah.surahNumber}${direct ? `?ayah=${direct.a}` : ''}` });
    }),
    part('duas', async () => {
      const list: LibraryDua[] = await loadDuaLibrary();
      results.duas = list
        .filter((d) => has(`${d.title} ${d.titleAr} ${d.translation ?? ''} ${d.arabic} ${d.transliteration ?? ''}`))
        // Found in the name first, then in the words.
        .sort((a, b) => Number(has(`${b.title} ${b.titleAr}`)) - Number(has(`${a.title} ${a.titleAr}`)))
        .map((d) => ({
          key: `d${d.slug}`,
          kind: 'duas',
          title: d.part ? [`${d.title} (${d.part[0]}/${d.part[1]})`, `${d.titleAr} (${d.part[0]}/${d.part[1]})`] : [d.title, d.titleAr],
          text: ar || !d.translation ? undefined : cut(d.translation, 260),
          arabic: cut(d.arabic.replace(/\{\{q\d+\}\}/g, '…'), 220),
          chips: [d.hisn ? ['Hisn al-Muslim', 'حصن المسلم'] : [d.source ?? '', `${d.surahAr} ${d.ref}`]],
          to: `/duas?d=${d.slug}`,
          by: d.hisn ? ['Hisn al-Muslim', 'حصن المسلم'] : ['Quran', 'القرآن'],
        }));
    }),
    ...(['talks', 'nasheeds'] as const).map((kind) =>
      part(kind, async () => {
        const d = await (kind === 'talks' ? talks() : nasheeds());
        const ch = new Map(d.channels.map((c) => [c.key, c]));
        results[kind] = d.items
          .filter((i) => has(`${i.title} ${ch.get(i.ch)?.name} ${ch.get(i.ch)?.ar}`))
          .map((i) => {
            const c = ch.get(i.ch);
            const by: Two = [c?.name ?? '', c?.ar ?? ''];
            return { key: `v${i.id}`, kind, title: [i.title, i.title], image: thumb(i.id), chips: [by, [`${short(i.views, 'en')} views`, `${short(i.views, 'ar')} مشاهدة`], [dayText(i.date, 'en'), dayText(i.date, 'ar')]], to: `/${kind}?v=${i.id}`, at: i.date, by };
          });
        for (const c of d.channels) if (has(`${c.name} ${c.ar}`)) results[kind].unshift({ key: `c${c.key}`, kind, title: [c.name, c.ar], image: face(c.key), face: true, chips: [c.role], to: `/${kind}?by=${c.key}`, by: [c.name, c.ar] });
      }),
    ),
    part('news', async () => {
      const d = await news();
      const by = new Map(d.sources.map((s) => [s.key, s.name]));
      results.news = d.items
        .filter((i) => has(`${i.title} ${i.text}`))
        .map((i) => ({ key: i.url, kind: 'news', title: [i.title, i.title], text: i.text, chips: [[by.get(i.src) ?? i.src, by.get(i.src) ?? i.src], [dayText(i.at.slice(0, 10), 'en'), dayText(i.at.slice(0, 10), 'ar')]], href: i.url, at: i.at, by: [by.get(i.src) ?? i.src, by.get(i.src) ?? i.src] }));
    }),
  ]);
  results.pages = [
    ...PAGES.filter((p) => has(`${p[0][0]} ${p[0][1]} ${p[2]}`)).map((p): Result => ({ key: `p${p[1]}`, kind: 'pages', title: p[0], text: ar ? undefined : p[3], chips: [['Page', 'صفحة']], to: p[1] })),
    ...QUIZZES.filter((q) => (!ar || !q.en) && has(`${q.label[0]} ${q.label[1]} ${q.text[0]} ${q.text[1]} quiz test competition اختبار مسابقه`)).map((q): Result => ({ key: `z${q.key}`, kind: 'pages', title: q.label, text: q.text[ar ? 1 : 0], chips: [['Quiz', 'اختبار']], to: `/competitions?play=${q.key}` })),
    ...Object.values(FEATURES)
      .filter((f) => has(`${f.label} ${f.navLabel} ${SECTIONS_AR[f.key] ?? ''}`) && !PAGES.some((p) => p[1] === f.path))
      .map((f): Result => ({ key: `f${f.key}`, kind: 'pages', title: [f.label, SECTIONS_AR[f.key] ?? f.label], text: ar ? undefined : f.blurb, chips: [['Section', 'قسم']], to: f.path })),
  ];
  return { asked, surah, results, more, failed, ms: performance.now() - t0 };
}
