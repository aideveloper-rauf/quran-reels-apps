/**
 * Collects one day's Daily Islamic Newsletter from Quran Studio's own sources. Nothing here is
 * written by AI: every text is copied from its source, with the reference kept next to it.
 *
 *  - Quran: our verified Uthmani text (tanzil-uthmani-v1) and Sahih International, from the database.
 *    The ayah is chosen from a fixed list of references; the text itself is never typed here.
 *  - Hadith: Sahih al-Bukhari and Sahih Muslim from the site's hadith library, with book and number.
 *  - Dua: UmmahAPI duas, only those whose book and number were checked (references.ts).
 *  - Adhkar: Hisn al-Muslim (the website's Daily Adhkar data), with the book and number of the hadith.
 *  - News and talks: the lists the server collects every hour (feeds.timer), hidden items excluded.
 *  - Prayer times: UmmahAPI for Doha, Qatar, with the Qatar calculation method.
 * A section that cannot be fetched or checked is stored as unavailable with a plain message.
 */
import { readFile } from 'node:fs/promises';
import type mysql from 'mysql2/promise';
import { cached } from '../../modules/content/content.router.js';
import { ADHKAR, DUAS, HADITHS } from './references.js';

export const SITE_URL = 'https://quranstudio.org';
const DAY = 86_400_000;
const FEEDS_DIR = process.env.NEWSLETTER_FEEDS_DIR || '/opt/feeds/data/media';
const HISN_FILE = new URL('../../../../web/src/data/hisn-muslim.json', import.meta.url);
export const DOHA = { name: 'Doha, Qatar', lat: 25.29, lng: 51.53, method: 'Qatar', timezone: 'Asia/Qatar' };

export interface Source { name: string; url: string }
export type Section<T> = { ok: true; data: T; source: Source } | { ok: false; message: string };

export interface AyahData { surah: number; ayah: number; surahAr: string; surahName: string; surahMeaning: string; arabic: string; translation: string; translator: string; link: string }
export interface HadithData { id: string; title: string; arabic: string; english: string; attribution: string; attributionAr: string; grade: string; gradeAr: string; link: string; sourceLink: string }
export interface DuaData { title: string; arabic: string; transliteration: string; translation: string; reference: string; repeat: number; link: string }
export interface DhikrData { chapter: string; chapterAr: string; reference?: string; arabic: string; transliteration: string; translation: string; repeat: number; link: string }
export interface NewsData { items: { title: string; text: string; source: string; at: string; url: string; category: string; picture: string }[]; link: string }
export interface PrayerData { city: string; date: string; method: string; times: { fajr: string; sunrise: string; dhuhr: string; asr: string; maghrib: string; isha: string }; link: string }
export interface TalkData { id: string; title: string; speaker: string; text: string; date: string; thumb: string; link: string }

export interface IssueContent {
  version: 1;
  date: string;
  weekday: string;
  longDate: string;
  hijri: string;
  greeting: { arabic: string; english: string; intro: string };
  ayah: Section<AyahData>;
  hadith: Section<HadithData>;
  dua: Section<DuaData>;
  dhikr: Section<DhikrData>;
  news: Section<NewsData>;
  prayer: Section<PrayerData>;
  talk: Section<TalkData>;
  /** Published translations of the same day's texts, by language (missing in issues made before 27 Dec 2026). */
  l10n?: Record<string, LocalTexts>;
}
export interface LocalTexts {
  ayah?: { translation: string; translator: string };
  hadith?: { title: string; english: string; attribution: string; grade: string };
  news?: NewsData['items'];
  talk?: TalkData;
}

/** Quran translations of our own database, by newsletter language. */
const QURAN_TRANSLATIONS: Record<string, [id: string, translator: string]> = {
  ur: ['ur-jalandhry', 'Fateh Muhammad Jalandhry'], ta: ['ta-tamil', 'Jan Trust Foundation'], hi: ['hi-hindi', 'Suhel Farooq Khan and Saifur Rahman Nadwi'],
  bn: ['bn-bengali', 'Muhiuddin Khan'], si: ['si-naseemismail', 'Naseem Ismail, Masoor Maulana, Kaleel'], id: ['id-indonesian', 'Kementerian Agama RI'],
  ms: ['ms-basmeih', 'Abdullah Muhammad Basmeih'], tr: ['tr-diyanet', 'Diyanet İşleri'], fr: ['fr-hamidullah', 'Muhammad Hamidullah'],
  es: ['es-cortes', 'Julio Cortés'], de: ['de-aburida', 'Abu Rida Muhammad ibn Ahmad ibn Rassoul'], ru: ['ru-kuliev', 'Elmir Kuliev'],
};
/** Languages the hadith library has (the others read the hadith in English, marked as English). */
const HADITH_LANGS: Record<string, string> = { ur: 'urd', ta: 'tam', bn: 'ben', id: 'ind', tr: 'tur', fr: 'fra', ru: 'rus' };

/**
 * Ayahs that read well on their own (references only; the text comes from the verified edition).
 * One a day in order; an ayah too long for the card is passed over.
 */
const AYAHS: [number, number][] = [
  [94, 6], [2, 152], [13, 28], [65, 3], [2, 186], [39, 53], [3, 139], [2, 153], [14, 7], [40, 60],
  [9, 51], [12, 87], [20, 114], [21, 87], [29, 69], [33, 41], [49, 10], [50, 16], [51, 56], [55, 13],
  [64, 11], [93, 5], [94, 5], [3, 8], [3, 173], [3, 200], [8, 46], [16, 128], [18, 10], [23, 118],
  [25, 63], [39, 10], [2, 45], [2, 216], [3, 31], [3, 92], [4, 28], [6, 162], [7, 56], [7, 205],
  [8, 2], [10, 62], [13, 11], [15, 99], [16, 90], [20, 46], [25, 74], [28, 24], [29, 45], [31, 17],
  [40, 44], [47, 7], [52, 48], [61, 2], [62, 10], [64, 16], [65, 2], [67, 2], [87, 14], [112, 1],
  [16, 97], [33, 56], [59, 18], [2, 155], [3, 159], [11, 115], [17, 80], [27, 62], [42, 19], [57, 4],
];

const TALK_SPEAKERS: Record<string, string> = {
  menk: 'Mufti Menk', qadhi: 'Yasir Qadhi', bayyinah: 'Nouman Ali Khan (Bayyinah)', yaqeen: 'Yaqeen Institute (Omar Suleiman)',
  zad: 'Zad TV', islamweb: 'Islamweb', assim: 'Assim Al-Hakeem', qalam: 'Qalam Institute', epic: 'EPIC Masjid',
  webb: 'Suhaib Webb', onepath: 'OnePath Network', onemessage: 'One Message Foundation', fqe: 'FreeQuranEducation',
};
/** Channels of lectures and lessons (not question-and-answer or debate channels). */
const AR_TALK_CHANNELS = new Set(['zad', 'islamweb']);
const LECTURE_CHANNELS = new Set(['menk', 'qadhi', 'bayyinah', 'yaqeen', 'qalam', 'epic', 'webb', 'fqe']);
const NEWS_SOURCES: Record<string, string> = {
  // Arabic: only the news agency of the Islamic countries (the general Arabic channels bring sport and celebrity news).
  una: 'يونا — اتحاد وكالات أنباء دول منظمة التعاون الإسلامي',
  aljazeera: 'Al Jazeera', saudigazette: 'Saudi Gazette', arabnews: 'Arab News', dailysabah: 'Daily Sabah', un: 'UN News',
  hajj: 'Hajj Reporters', halal: 'Halal Times', aboutislam: 'About Islam', muslimmatters: 'MuslimMatters',
};
const NEWS_CATEGORIES: Record<string, string> = {
  ummah: 'Ummah', hajj: 'Hajj & Umrah', quran: 'Quran & Faith', science: 'Halal & Science', mideast: 'Middle East',
  opinion: 'Opinion', education: 'Education', world: 'World',
};

const HIJRI_MONTHS = ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Akhir', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah'];

/** Today's date in Qatar, YYYY-MM-DD. */
export function qatarToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: DOHA.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function dayIndex(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY);
}

export function dateLabels(date: string): { weekday: string; longDate: string; hijri: string } {
  const at = new Date(`${date}T09:00:00Z`);
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(at);
  const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(at);
  let hijri = '';
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }).formatToParts(at);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value.replace(/\D/g, ''));
    const m = get('month');
    if (m >= 1 && m <= 12) hijri = `${get('day')} ${HIJRI_MONTHS[m - 1]} ${get('year')} AH`;
  } catch {
    hijri = '';
  }
  return { weekday, longDate, hijri };
}

const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });
const clean = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();

async function ayahSection(pool: mysql.Pool, date: string): Promise<Section<AyahData>> {
  const start = dayIndex(date) % AYAHS.length;
  for (let k = 0; k < AYAHS.length; k++) {
    const [s, a] = AYAHS[(start + k) % AYAHS.length];
    const r = await ayahFor(pool, s, a);
    if (r.ok && r.data.arabic.length <= 260) return r; // a long ayah is passed over to keep the card readable
  }
  return fail('The Quran text could not be read from the verified edition today.');
}

interface LibHadith { metadata: { section?: Record<string, string> }; hadiths: { hadithnumber: number; arabicnumber: number | string; text: string }[] }
const libHadith = (edition: string, n: number) => {
  const get = () => cached<LibHadith>('hadithlib', `/editions/${edition}/${n}.min.json`, {}, 60 * DAY);
  return get().catch(get); // the library's servers sometimes miss a first request
};

/** Words the Tamil edition breaks in two at its old line ends. */
const TA_JOIN = ['கூறி னார்கள்', 'உயிருள்ள வரின்', 'உயிரற்ற வரின்', 'ஒத்திருக் கிறது', 'கிடைக் கும்', 'குடும்பத் தாருக்கு', 'என்னி டம்', 'அளவுக் கென்றால்', 'புன்னகைப்பவர்களா கவே', 'சொர்க்கத் தில்', 'செயல் படுங்கள்', 'அறிமுகமானவருக் கும்', 'கூறுகிறார் கள்'];

/** The words of the book, without the edition's leftovers (footnote marks, chapter stubs, print numbers). */
export function cleanHadith(raw: string, lang: string): string {
  let t = clean(raw).replace(/\s*\(See Hadith[^)]*\)\s*$/i, '');
  if (lang === 'en') t = t.replace(/^(Narrated [^:]{2,60}):(?=\S)/, '$1: ').replace(/\b(said|reported|saying|observed):(?=\S)/g, '$1: ').replace(/\s+([,.])/g, '$1');
  if (lang === 'ta') t = t.replace(/\s*அத்தியாயம்\s*:?\s*[\d\s.]*$/, '').replace(/([.!?)”"’])\d{1,3}(?=\s|$)/g, '$1');
  if (lang === 'ta') for (const w of TA_JOIN) t = t.replaceAll(w, w.replace(' ', ''));
  if (lang === 'bn') {
    t = t.replace(/\s*[([]?\s*(আধুনিক প্রকাশনী|ইসলামিক ফাউন্ডেশন).*$/, '');
    for (let p = ''; p !== t; ) t = (p = t).replace(/\s*[([][^()[\]]*[\d০-৯][^()[\]]*[)\]][.\s]*$/, '').replace(/[\s([]+$/, '');
  }
  if (lang === 'tr') t = t.replace(/\s*(Diğer tahric|Tekrar\s?:|Yalnız Müslim|Tuhfe|Fethu['’]?l|Ek açıklama|İzah|AÇIKLAMA|NEVEV[İI]|Açıklama|(Bu )?Hadis(in geçtiği)? (diğer|\d)).*$/, '');
  if (lang === 'id') t = t.replace(/[[\]]/g, '');
  // The English edition drops the closing quotation mark and full stop.
  if (lang === 'en' && (t.match(/\(/g)?.length ?? 0) > (t.match(/\)/g)?.length ?? 0)) t += ')';
  if ((t.match(/"/g)?.length ?? 0) % 2) t += /[.!?]$/.test(t) ? '"' : '."';
  else if (/[\p{L}\p{N})]$/u.test(t) && lang !== 'ar' && lang !== 'ur') t += '.';
  return t;
}

async function hadithSection(date: string): Promise<Section<HadithData>> {
  const start = dayIndex(date) % HADITHS.length;
  for (let k = 0; k < 4; k++) {
    const [book, n] = HADITHS[(start + k) % HADITHS.length];
    try {
      const [en, ar] = await Promise.all([libHadith(`eng-${book}`, n), libHadith(`ara-${book}`, n)]);
      const h = en.hadiths[0];
      const a = ar.hadiths[0];
      if (h?.hadithnumber !== n || a?.hadithnumber !== n || !h.text || !a.text) continue;
      // Muslim is cited by the number used in print and on sunnah.com (2588), not the library's running one.
      const [whole, part] = String(h.arabicnumber).split('.');
      const number = part ? `${whole}${String.fromCharCode(96 + Number(part))}` : whole;
      const chapter = clean(Object.values(en.metadata.section ?? {})[0]);
      const sourceLink = `https://sunnah.com/${book}:${number}`;
      const title = book === 'bukhari' ? 'Sahih al-Bukhari' : 'Sahih Muslim';
      return {
        ok: true,
        data: {
          id: `${book}:${n}`,
          title: chapter,
          arabic: clean(a.text),
          english: cleanHadith(h.text, 'en'),
          attribution: `${title} ${number}`,
          attributionAr: `${title} ${number}`,
          grade: 'Sahih',
          gradeAr: 'صحيح',
          link: `${SITE_URL}/hadith?book=sahih-${book}`,
          sourceLink,
        },
        source: { name: `${title}, hadith ${number}`, url: sourceLink },
      };
    } catch {
      /* the next one */
    }
  }
  return fail('The hadith source could not be reached today.');
}

interface UmmahEnvelope<T> { data: T }
interface Dua { id: number; title: string; arabic: string; transliteration: string; translation: string; source: string; reference: string | null; repeat: number }

async function duaSection(date: string): Promise<Section<DuaData>> {
  const start = dayIndex(date) % DUAS.length;
  for (let k = 0; k < 4; k++) {
    const [category, id, reference] = DUAS[(start + k) % DUAS.length];
    try {
      const r = await cached<UmmahEnvelope<{ duas: Dua[] }>>('ummahapi', `/api/duas/category/${category}`, {}, 7 * DAY);
      const d = r.data.duas.find((x) => x.id === id);
      // The source changed the entry or its reference: it is not used until it has been checked again.
      if (!d?.arabic || !d.translation || !reference.split(', ').every((x) => clean(d.reference).includes(x))) continue;
      return {
        ok: true,
        data: {
          title: clean(d.title),
          arabic: clean(d.arabic),
          transliteration: clean(d.transliteration),
          translation: clean(d.translation),
          reference,
          repeat: Number(d.repeat) || 1,
          link: `${SITE_URL}/duas`,
        },
        source: { name: 'UmmahAPI duas', url: 'https://ummahapi.com' },
      };
    } catch {
      /* the next one */
    }
  }
  return fail('The dua source could not be reached today.');
}

interface HisnItem { id: number; c: number; ar: string; tr: string; en: string; r: number }
interface HisnChapter { id: number; en: string; ar: string }
/** The book's notes on how often or when ("three times", "ثلاث مرات إذا أصبح") are shown as the repeat count instead. */
const withoutNotes = (t: string) => t.replace(/\s*\([^()]*\)/g, (m) => (/\btimes\b|مر(ات|ه|ة)|اذا/.test(m.replace(/[\u064B-\u0652]/g, '').replace(/إ/g, 'ا')) ? '' : m));

async function dhikrSection(date: string): Promise<Section<DhikrData>> {
  try {
    const hisn = JSON.parse(await readFile(HISN_FILE, 'utf8')) as { chapters: HisnChapter[]; items: HisnItem[] };
    const [id, reference, tab] = ADHKAR[dayIndex(date) % ADHKAR.length];
    const it = hisn.items.find((i) => i.id === id);
    const chapter = hisn.chapters.find((c) => c.id === it?.c);
    if (!it || !chapter) return fail('The adhkar could not be read today.');
    return {
      ok: true,
      data: {
        chapter: chapter.en,
        chapterAr: chapter.ar,
        // The book's own brackets and evening notes are left out; the words themselves are unchanged.
        arabic: clean(withoutNotes(it.ar.replace(/\[[^\]]*\]/g, '').replace(/\(\(|\)\)/g, ''))).replace(/^[(.\s]+|[.\s]+$/g, '').replace(/^([^(]*)\)$/, '$1').trim(),
        transliteration: clean(it.tr),
        translation: clean(withoutNotes(it.en)).replace(/^[(‘']+|[)’']+$/g, '').trim(),
        reference,
        repeat: Number(it.r) || 1,
        link: `${SITE_URL}/daily-adhkar?c=${tab}`,
      },
      source: { name: 'Hisn al-Muslim (Fortress of the Muslim) by Said ibn Wahf al-Qahtani, from HisnMuslim.com', url: 'https://www.hisnmuslim.com/' },
    };
  } catch {
    return fail('The adhkar could not be read today.');
  }
}

async function hiddenRefs(pool: mysql.Pool, target: string): Promise<Set<string>> {
  const [rows] = await pool
    .query<mysql.RowDataPacket[]>(`SELECT data_json FROM site_content WHERE kind = 'hide' AND is_published = 1`)
    .catch(() => [[] as mysql.RowDataPacket[]]);
  const out = new Set<string>();
  for (const r of rows as mysql.RowDataPacket[]) {
    const d = typeof r.data_json === 'string' ? JSON.parse(r.data_json) : r.data_json;
    if (d?.target === target && d.ref) out.add(String(d.ref));
  }
  return out;
}

/** Our own subject illustrations (the same set as the News page), never press photos. */
function newsPicture(n: { title: string; text: string }, i: number): string {
  const t = `${n.title} ${n.text}`;
  const pick =
    /gaza|palestin|jerusalem|aqsa|west bank|غزة|فلسطين|القدس|الأقصى|الضفة/i.test(t) ? 'aqsa'
    : /madin|medina|prophet.?s mosque|المدينة المنورة|المسجد النبوي/i.test(t) ? 'nabawi'
    : /makkah|mecca|hajj|umrah|pilgrim|kaaba|مكة|الحج|العمرة|الكعبة|المسجد الحرام/i.test(t) ? 'kaaba'
    : /mosque|masjid|مسجد|مساجد/i.test(t) ? 'mosque'
    : /halal|financ|\bbank|\bcourt|\blaws?\b|zakat|اقتصاد|مصرف|زكاة|محكمة/i.test(t) ? 'scales'
    : /school|student|universit|education|children|youth|مدرسة|جامعة|تعليم|طلاب/i.test(t) ? 'school'
    : /quran|qur.an|القرآن/i.test(t) ? 'quran'
    : /aid|relief|charity|refugee|famine|humanitarian|إغاثة|مساعدات|لاجئ|إنساني/i.test(t) ? 'charity'
    : ['lamps', 'books', 'tree'][i % 3];
  return `${SITE_URL}/newsletter/topics/${pick}.jpg`;
}

/** Show business, sport and opinion pieces that some publishers file under their Muslim-world news. */
const NOT_OURS = /\b(actors?|actress(es)?|hollywood|bollywood|netflix|hbo|celebrit\w*|supermodels?|hadid|fashion|runway|red carpet|box office|movies?|films?|series|singers?|pop star|album|concert|football\w*|soccer|cricket|premier league|la liga|world cup|olympics?|formula 1|golf|tennis|esports?|harry potter|horoscope)\b/i;

interface FeedNews { url: string; src: string; title: string; text: string; at: string; cat: string; lang: string }

async function newsSection(pool: mysql.Pool, date: string, lang: 'en' | 'ar' = 'en'): Promise<Section<NewsData>> {
  try {
    const feed = JSON.parse(await readFile(`${FEEDS_DIR}/news.json`, 'utf8')) as { data: { items: FeedNews[] } };
    const hidden = await hiddenRefs(pool, 'news');
    const end = Date.parse(`${date}T23:59:59+03:00`);
    const recent = feed.data.items
      .filter((n) => n.lang === lang && n.title && n.url.startsWith('https://') && !hidden.has(n.url) && NEWS_SOURCES[n.src])
      .filter((n) => n.cat !== 'opinion' && !NOT_OURS.test(`${n.title} ${n.text}`))
      .filter((n) => Date.parse(n.at) <= end && end - Date.parse(n.at) < 3 * DAY)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    // The issue's own day first, then the days before; within a day, different publishers first.
    const picked: FeedNews[] = [];
    for (let d = 0; d < 3; d++) {
      const day = recent.filter((n) => Math.floor((end - Date.parse(n.at)) / DAY) === d);
      for (const n of day) if (picked.length < 3 && !picked.some((p) => p.src === n.src)) picked.push(n);
      for (const n of day) if (picked.length < 3 && !picked.includes(n)) picked.push(n);
    }
    picked.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    if (!picked.length) return fail('No recent news from our publishers was found today.');
    return {
      ok: true,
      data: {
        items: picked.map((n, i) => ({
          picture: newsPicture(n, i),
          title: clean(n.title),
          text: clean(n.text).slice(0, 220),
          source: NEWS_SOURCES[n.src],
          at: n.at,
          url: n.url,
          category: NEWS_CATEGORIES[n.cat] ?? 'News',
        })),
        link: `${SITE_URL}/news`,
      },
      source: { name: 'Publishers’ public news feeds (headlines and excerpts as published)', url: `${SITE_URL}/news` },
    };
  } catch {
    return fail('The news list could not be read today.');
  }
}

export interface ReaderPlace { lat: number; lng: number; city: string; country: string | null }

/** Prayer times of a place; Doha when it is not known. Same source and methods as the site's prayer page. */
export async function prayerSection(date: string, place?: ReaderPlace | null): Promise<Section<PrayerData>> {
  try {
    const r = await cached<UmmahEnvelope<{ date: string; calculation_method: string; prayer_times: Record<string, string> }>>(
      'ummahapi',
      '/api/prayer-times',
      place
        ? { lat: Math.round(place.lat * 100) / 100, lng: Math.round(place.lng * 100) / 100, method: place.country === 'QA' ? DOHA.method : undefined, date }
        : { lat: DOHA.lat, lng: DOHA.lng, method: DOHA.method, date },
      2 * DAY,
    );
    const t = r.data.prayer_times;
    const keys = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
    if (r.data.date !== date || !keys.every((k) => /^\d{2}:\d{2}$/.test(t[k] ?? ''))) return fail('Today’s prayer times could not be confirmed.');
    return {
      ok: true,
      data: {
        city: place ? place.city : DOHA.name,
        date,
        method: r.data.calculation_method === 'Qatar' ? 'Qatar (Ministry of Awqaf method)' : r.data.calculation_method.replace(/([a-z])([A-Z])/g, '$1 $2'),
        times: { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha },
        link: `${SITE_URL}/ummah?t=prayer`,
      },
      source: { name: 'UmmahAPI prayer times (astronomical calculation)', url: 'https://ummahapi.com' },
    };
  } catch {
    return fail('Prayer times could not be fetched today.');
  }
}

interface FeedTalk { id: string; ch: string; title: string; date: string; views: number; cats: string[]; lang: string; text?: string }

async function talkSection(pool: mysql.Pool, date: string, lang: 'en' | 'ar' = 'en'): Promise<Section<TalkData>> {
  try {
    const feed = JSON.parse(await readFile(`${FEEDS_DIR}/talks.json`, 'utf8')) as { items: FeedTalk[] };
    const hidden = await hiddenRefs(pool, 'talks');
    // Lectures and lessons only: question-and-answer clips, debates and clickbait titles are left to the Talks page.
    const calm = (title: string) => !/\p{Extended_Pictographic}|‼|!!/u.test(title) && !/\b[A-Z]{3,}\b(\s+\b[A-Z]{2,}\b){1,}/.test(title.replace(/\b(PBUH|SAW|SWT|USA|UK|UN|EP)\b/g, ''));
    const ok = (t: FeedTalk) =>
      t.lang === lang && t.cats.length > 0 && (lang === 'ar' ? AR_TALK_CHANNELS : LECTURE_CHANNELS).has(t.ch) && calm(t.title) && !hidden.has(t.id) && /^[\w-]{11}$/.test(t.id) && t.date <= date;
    const since = (days: number) => new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
    let pool2 = feed.items.filter((t) => ok(t) && t.date >= since(5));
    if (!pool2.length) pool2 = feed.items.filter((t) => ok(t) && t.date >= since(21));
    if (!pool2.length) return fail('No new talk was published by our speakers this week.');
    const t = [...pool2].sort((a, b) => b.views - a.views)[0];
    return {
      ok: true,
      data: {
        id: t.id,
        title: clean(t.title),
        speaker: TALK_SPEAKERS[t.ch],
        text: clean(t.text).slice(0, 200),
        date: t.date,
        thumb: `${SITE_URL}/api/v1/media/v/${t.id}.jpg`,
        link: `${SITE_URL}/talks?v=${t.id}`,
      },
      source: { name: `${TALK_SPEAKERS[t.ch]} on YouTube`, url: `https://www.youtube.com/watch?v=${t.id}` },
    };
  } catch {
    return fail('The talks list could not be read today.');
  }
}

/** The day's newest news again, in both languages, for an issue that was made at midnight. */
export async function refreshFeeds(pool: mysql.Pool, c: IssueContent): Promise<IssueContent> {
  const [news, newsAr] = await Promise.all([newsSection(pool, c.date), newsSection(pool, c.date, 'ar')]);
  if (!news.ok || !c.news.ok) return c; // turned off, or the list could not be read: keep what is there
  const l10n = { ...c.l10n };
  if (newsAr.ok) l10n.ar = { ...l10n.ar, news: newsAr.data.items };
  return { ...c, news, l10n };
}

export async function collectIssue(pool: mysql.Pool, date: string): Promise<IssueContent> {
  const labels = dateLabels(date);
  const [ayah, hadith, dua, dhikr, news, prayer, talk] = await Promise.all([
    ayahSection(pool, date),
    hadithSection(date),
    duaSection(date),
    dhikrSection(date),
    newsSection(pool, date),
    prayerSection(date),
    talkSection(pool, date),
  ]);
  const content: IssueContent = {
    version: 1,
    date,
    ...labels,
    greeting: {
      arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
      english: 'Assalamu Alaikum wa Rahmatullahi wa Barakatuh',
      intro: 'Here is your daily Islamic update from Quran Studio — a reminder to strengthen your faith, increase your knowledge and keep you connected to the Ummah.',
    },
    ayah,
    hadith,
    dua,
    dhikr,
    news,
    prayer,
    talk,
  };
  content.l10n = await collectLocalTexts(pool, content);
  return content;
}

/**
 * The published translations of an issue's ayah and hadith, and Arabic news and an Arabic talk.
 * Only a section that is on gets one, and a hadith edited by hand has none. A language whose
 * source does not answer is left out, and the reader sees that text in English.
 */
export async function collectLocalTexts(pool: mysql.Pool, c: IssueContent): Promise<Record<string, LocalTexts>> {
  const out: Record<string, LocalTexts> = { ar: {} };
  for (const lang of Object.keys(QURAN_TRANSLATIONS)) out[lang] = {};
  const jobs: Promise<unknown>[] = [];
  if (c.ayah.ok) {
    const { surah, ayah } = c.ayah.data;
    jobs.push(
      pool
        .query<mysql.RowDataPacket[]>('SELECT translation_id, text_translated FROM ayah_translations WHERE surah_number = ? AND ayah_number = ?', [surah, ayah])
        .then(([rows]) => {
          for (const [lang, [id, translator]] of Object.entries(QURAN_TRANSLATIONS)) {
            const text = clean(rows.find((r) => r.translation_id === id)?.text_translated);
            if (text) out[lang].ayah = { translation: text, translator };
          }
        }),
    );
  }
  const ref = c.hadith.ok ? /^(bukhari|muslim):(\d+)$/.exec(c.hadith.data.id) : null;
  if (c.hadith.ok && ref) {
    const { attribution, english } = c.hadith.data;
    for (const [lang, code] of Object.entries(HADITH_LANGS))
      jobs.push(
        libHadith(`${code}-${ref[1]}`, Number(ref[2])).then((r) => {
          const h = r.hadiths[0];
          const text = cleanHadith(h?.text ?? '', lang);
          // Some editions add a long commentary to the hadith: that one stays in English.
          if (h?.hadithnumber === Number(ref[2]) && text.length > 20 && text.length < Math.max(600, english.length * 2.5)) out[lang].hadith = { title: '', english: text, attribution, grade: '' };
        }),
      );
  }
  if (c.news.ok) jobs.push(newsSection(pool, c.date, 'ar').then((s) => void (s.ok && (out.ar.news = s.data.items))));
  if (c.talk.ok) jobs.push(talkSection(pool, c.date, 'ar').then((s) => void (s.ok && (out.ar.talk = s.data))));
  await Promise.allSettled(jobs);
  return out;
}

/** Re-reads the Quran section for an admin-chosen reference (the text is never typed by hand). */
export async function ayahFor(pool: mysql.Pool, surah: number, ayah: number): Promise<Section<AyahData>> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT q.text_canonical AS arabic, t.text_translated AS translation, s.name_arabic, s.name_transliteration, s.name_english
       FROM quran_ayahs q JOIN quran_surahs s ON s.surah_number = q.surah_number
       LEFT JOIN ayah_translations t ON t.translation_id = 'en-sahih' AND t.surah_number = q.surah_number AND t.ayah_number = q.ayah_number
      WHERE q.edition_id = 'tanzil-uthmani-v1' AND q.surah_number = ? AND q.ayah_number = ?`,
    [surah, ayah],
  );
  const r = rows[0];
  if (!r?.arabic || !r.translation) return fail('That ayah was not found in the verified edition.');
  return {
    ok: true,
    data: {
      surah,
      ayah,
      surahAr: r.name_arabic,
      surahName: r.name_transliteration,
      surahMeaning: r.name_english,
      arabic: String(r.arabic),
      translation: clean(r.translation),
      translator: 'Sahih International',
      link: `${SITE_URL}/quran/${surah}?ayah=${ayah}`,
    },
    source: { name: 'Tanzil Uthmani text (verified) · Sahih International', url: `${SITE_URL}/content-sources` },
  };
}
