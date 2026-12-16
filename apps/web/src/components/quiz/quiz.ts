/**
 * The quizzes: what there is, and how the questions are made. Quran questions are cut from the verified text, only from ayahs
 * whose words stand nowhere else (ayahs.json). With a seed the same questions come for everybody: that is how the challenges work.
 */
import { BookOpen, Hash, Layers, MapPin, Moon, ScrollText, Shuffle, Sparkles, SquareDashed, Star, Trees, Waypoints, type LucideIcon } from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { fetchContent } from '../site/PageKit.tsx';
import type { Two } from '../media/media.ts';
import { FACTS, type Fact, type FactCat } from './facts.ts';
import AYAHS from './ayahs.json';

export type Cat = 'quran' | 'hadith' | 'prophets' | 'seerah' | 'worship' | 'stories' | 'names' | 'mix';
export type Level = 'easy' | 'medium' | 'hard';
export interface Quiz {
  key: string;
  cat: Cat;
  label: Two;
  text: Two;
  icon: LucideIcon;
  level: Level;
  /** Asks for English meanings: not offered on the Arabic site. */
  en?: boolean;
}
export const QUIZZES: Quiz[] = [
  { key: 'which-surah', cat: 'quran', label: ['Which Surah?', 'من أي سورة؟'], text: ['Read an ayah and name its surah.', 'اقرأ الآية وحدّد سورتها.'], icon: BookOpen, level: 'medium' },
  { key: 'missing-word', cat: 'quran', label: ['Missing Word', 'الكلمة الناقصة'], text: ['Find the word that completes the ayah.', 'أكمل الآية بالكلمة الصحيحة.'], icon: SquareDashed, level: 'medium' },
  { key: 'next-ayah', cat: 'quran', label: ['Next Ayah', 'الآية التالية'], text: ['Choose the ayah that comes next: for memorisers.', 'اختر الآية التالية: للحفّاظ.'], icon: Waypoints, level: 'hard' },
  { key: 'place', cat: 'quran', label: ['Makki or Madani', 'مكية أم مدنية'], text: ['Where was the surah revealed?', 'أين نزلت السورة؟'], icon: MapPin, level: 'easy' },
  { key: 'surah-number', cat: 'quran', label: ['Surah Order', 'ترتيب السور'], text: ['Which number does the surah have?', 'ما رقم السورة في المصحف؟'], icon: Layers, level: 'medium' },
  { key: 'ayahs', cat: 'quran', label: ['Ayah Count', 'عدد الآيات'], text: ['How many ayahs does the surah have?', 'كم عدد آيات السورة؟'], icon: Hash, level: 'hard' },
  { key: 'surah-meaning', cat: 'quran', label: ['Surah Meanings', 'معاني السور'], text: ['What does the name of the surah mean?', 'ما معنى اسم السورة؟'], icon: Star, level: 'easy', en: true },
  { key: 'hadith', cat: 'hadith', label: ['Hadith Quiz', 'اختبار الحديث'], text: ['Well-known hadiths of Bukhari and Muslim.', 'أحاديث مشهورة من البخاري ومسلم.'], icon: ScrollText, level: 'easy' },
  { key: 'seerah', cat: 'seerah', label: ['Seerah Quiz', 'اختبار السيرة'], text: ['The life of the Prophet ﷺ.', 'حياة النبي ﷺ.'], icon: Trees, level: 'medium' },
  { key: 'prophets', cat: 'prophets', label: ['Prophets in the Quran', 'الأنبياء في القرآن'], text: ['Who was it? With the ayah that tells it.', 'من هو؟ مع الآية الدالة.'], icon: Star, level: 'medium' },
  { key: 'worship', cat: 'worship', label: ['Worship', 'العبادات'], text: ['Prayer, fasting, zakat and Hajj.', 'الصلاة والصيام والزكاة والحج.'], icon: Moon, level: 'easy' },
  { key: 'stories', cat: 'stories', label: ['Stories & Facts of the Quran', 'قصص ومعلومات قرآنية'], text: ['People, angels, numbers and signs.', 'أشخاص وملائكة وأعداد وآيات.'], icon: BookOpen, level: 'medium' },
  { key: 'names', cat: 'names', label: ['99 Names of Allah', 'أسماء الله الحسنى'], text: ['What does the Name mean?', 'ما معنى الاسم؟'], icon: Sparkles, level: 'easy', en: true },
  { key: 'mix', cat: 'mix', label: ['General Islamic Quiz', 'اختبار إسلامي عام'], text: ['A little of everything.', 'من كل بستان زهرة.'], icon: Shuffle, level: 'medium' },
];
export const CATS: { key: Cat; label: Two; icon: LucideIcon }[] = [
  { key: 'quran', label: ['Quran', 'القرآن'], icon: BookOpen },
  { key: 'hadith', label: ['Hadith', 'الحديث'], icon: ScrollText },
  { key: 'seerah', label: ['Seerah (Biography)', 'السيرة النبوية'], icon: Trees },
  { key: 'prophets', label: ['Prophets', 'الأنبياء'], icon: Star },
  { key: 'worship', label: ['Worship', 'العبادات'], icon: Moon },
  { key: 'stories', label: ['Stories of the Quran', 'قصص القرآن'], icon: Layers },
  { key: 'names', label: ['Names of Allah', 'أسماء الله الحسنى'], icon: Sparkles },
  { key: 'mix', label: ['General Islamic Knowledge', 'معلومات إسلامية عامة'], icon: Shuffle },
];
export const LEVELS: Record<Level, { label: Two; cls: string }> = {
  easy: { label: ['Easy', 'سهل'], cls: 'border-[#34D399]/70 bg-[#065F46]' },
  medium: { label: ['Medium', 'متوسط'], cls: 'border-[#FBBF24]/70 bg-[#7C4A03]' },
  hard: { label: ['Hard', 'صعب'], cls: 'border-rose-400/70 bg-[#9F1239]' },
};

export interface Question {
  q: Two;
  /** Quran text or an Arabic name, shown large. */
  arabic?: string;
  options: Two[];
  /** The options are Quran text. */
  quran?: boolean;
  right: number;
  why?: Two;
  /** The complete ayah, shown after the answer. */
  full?: string;
  ref?: string;
}

// ---------- Chance that can be repeated ----------
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mix = <T,>(a: T[], rnd: () => number): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const put = (right: Two, wrong: Two[], rnd: () => number) => {
  const options = mix([right, ...wrong], rnd);
  return { options, right: options.indexOf(right) };
};

// ---------- Questions ----------
const fromFact = (f: Fact, rnd: () => number): Question => ({ q: f.q, ...put(f.o[0], f.o.slice(1), rnd), ref: f.ref });
const facts = (c: FactCat | null, n: number, rnd: () => number) => mix(FACTS.filter((f) => !c || f.c === c), rnd).slice(0, n).map((f) => fromFact(f, rnd));

const SAFE: [number, number][] = Object.entries(AYAHS as Record<string, number[]>).flatMap(([s, l]) => l.map((n): [number, number] => [Number(s), n]));
/** Short surahs are known to more people: about half of the ayahs come from surah 50 onwards. */
function pickAyahs(n: number, rnd: () => number): [number, number][] {
  const late = mix(SAFE.filter(([s]) => s >= 50), rnd);
  const early = mix(SAFE.filter(([s]) => s < 50), rnd);
  const out: [number, number][] = [];
  const seen = new Set<number>();
  for (let i = 0; out.length < n && i < 400; i++) {
    const x = (i % 2 ? early : late)[i >> 1];
    if (x && !seen.has(x[0])) {
      seen.add(x[0]);
      out.push(x);
    }
  }
  return out;
}
const bare = (w: string) => w.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '');
const surahName = (s: QuranSurah): Two => [s.nameTransliteration, s.nameArabic];

async function ayahQuestions(kind: 'which-surah' | 'missing-word' | 'next-ayah', n: number, rnd: () => number, surahs: QuranSurah[]): Promise<Question[]> {
  const picks = pickAyahs(n, rnd);
  const loaded = await Promise.all(picks.map(([s]) => api.getSurahAyahs(s)));
  return picks.map(([s, a], i) => {
    const ayahs = loaded[i].ayahs;
    const text = ayahs[a - 1].textCanonical;
    const here = surahs[s - 1];
    const ref = `${s}:${a}`;
    if (kind === 'which-surah') {
      const near = mix(surahs.filter((x) => x.surahNumber !== s && Math.abs(x.surahNumber - s) <= 12), rnd).slice(0, 3);
      return { q: ['Which surah is this ayah from?', 'من أي سورة هذه الآية؟'], arabic: text, ...put(surahName(here), near.map(surahName), rnd), ref };
    }
    if (kind === 'next-ayah') {
      const next = ayahs[a].textCanonical;
      const size = next.split(' ').length;
      // Ayahs of the same surah, about as long, and none of them twice.
      const seen = new Set([bare(next), bare(text)]);
      const wrong: string[] = [];
      for (const x of mix(ayahs.slice(1), rnd).sort((p, q) => Math.abs(p.textCanonical.split(' ').length - size) - Math.abs(q.textCanonical.split(' ').length - size))) {
        if (wrong.length < 3 && !seen.has(bare(x.textCanonical))) {
          seen.add(bare(x.textCanonical));
          wrong.push(x.textCanonical);
        }
      }
      return { q: [`Surah ${here.nameTransliteration}: which ayah comes next?`, `سورة ${here.nameArabic}: ما الآية التالية؟`], arabic: text, quran: true, ...put([next, next], wrong.map((w): Two => [w, w]), rnd), ref: `${s}:${a + 1}` };
    }
    const words = text.split(' ');
    const can = words.map((w, k) => k).filter((k) => bare(words[k]).length >= 4 && words.filter((w) => bare(w) === bare(words[k])).length === 1);
    const at = can.length ? can[Math.floor(rnd() * can.length)] : words.length - 1;
    const seen = new Set(words.map(bare));
    const wrong: Two[] = [];
    for (const w of mix(ayahs.slice(1).flatMap((x) => x.textCanonical.split(' ')), rnd).sort((p, q) => Math.abs(bare(p).length - bare(words[at]).length) - Math.abs(bare(q).length - bare(words[at]).length))) {
      if (wrong.length < 3 && bare(w).length >= 3 && !seen.has(bare(w))) {
        seen.add(bare(w));
        wrong.push([w, w]);
      }
    }
    return { q: [`Surah ${here.nameTransliteration}: which word is missing?`, `سورة ${here.nameArabic}: ما الكلمة الناقصة؟`], arabic: words.map((w, k) => (k === at ? '﹍﹍﹍' : w)).join(' '), quran: true, ...put([words[at], words[at]], wrong, rnd), full: text, ref };
  });
}

interface Name {
  arabic: string;
  transliteration: string;
  english: string;
}
export async function build(key: string, count: number, rnd: () => number, ar: boolean): Promise<Question[]> {
  if (key === 'names') {
    const { names } = (await fetchContent<{ names: Name[] }>('/names')).data;
    const main = (s: string) => s.toLowerCase().replace(/^(the|al)\b/g, '').split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.slice(0, 5));
    return mix(names, rnd).slice(0, count).map((n) => {
      const used = new Set(main(n.english));
      const wrong: Two[] = [];
      for (const x of mix(names, rnd))
        if (wrong.length < 3 && x !== n && !main(x.english).some((w) => used.has(w))) {
          main(x.english).forEach((w) => used.add(w));
          wrong.push([x.english, x.english]);
        }
      return { q: [`What does the Name ${n.transliteration} mean?`, 'ما معنى هذا الاسم؟'], arabic: n.arabic, ...put([n.english, n.english], wrong, rnd) };
    });
  }
  if (['hadith', 'seerah', 'prophets', 'worship', 'stories'].includes(key)) return facts(key as FactCat, count, rnd);
  const { surahs } = await api.getSurahs();
  if (key === 'which-surah' || key === 'missing-word' || key === 'next-ayah') return ayahQuestions(key, count, rnd, surahs);
  if (key === 'place')
    return mix(surahs, rnd).slice(0, count).map((s) => {
      const options: Two[] = [['Makki (before the Hijrah)', 'مكية'], ['Madani (after the Hijrah)', 'مدنية']];
      return { q: [`Is Surah ${s.nameTransliteration} Makki or Madani?`, `هل سورة ${s.nameArabic} مكية أم مدنية؟`], arabic: s.nameArabic, options, right: s.revelationPlace === 'makkah' ? 0 : 1, ref: `${s.surahNumber}:1` };
    });
  if (key === 'surah-number' || key === 'ayahs')
    return mix(surahs, rnd).slice(0, count).map((s) => {
      const v = (x: QuranSurah) => (key === 'ayahs' ? x.ayahCount : x.surahNumber);
      const right = v(s);
      const others = [...new Set(surahs.map(v))].filter((x) => x !== right).sort((a, b) => Math.abs(a - right) - Math.abs(b - right)).slice(0, 10);
      const wrong = mix(others, rnd).slice(0, 3).map((x): Two => [String(x), String(x)]);
      const q: Two = key === 'ayahs' ? [`How many ayahs are in Surah ${s.nameTransliteration}?`, `كم عدد آيات سورة ${s.nameArabic}؟`] : [`Which number is Surah ${s.nameTransliteration} in the Quran?`, `ما رقم سورة ${s.nameArabic} في المصحف؟`];
      return { q, arabic: s.nameArabic, ...put([String(right), String(right)], wrong, rnd), ref: `${s.surahNumber}:1` };
    });
  if (key === 'surah-meaning')
    return mix(surahs, rnd).slice(0, count).map((s) => ({ q: [`What does the name “${s.nameTransliteration}” mean?`, 'ما معنى اسم السورة؟'], arabic: s.nameArabic, ...put([s.nameEnglish, s.nameEnglish], mix(surahs.filter((x) => x.nameEnglish !== s.nameEnglish), rnd).slice(0, 3).map((x): Two => [x.nameEnglish, x.nameEnglish]), rnd), ref: `${s.surahNumber}:1` }));
  if (key === 'quran') {
    // The Quran challenge: each kind in turn.
    const each = Math.ceil(count / 4);
    const parts = await Promise.all([build('which-surah', each, rnd, ar), build('place', each, rnd, ar), build('missing-word', each, rnd, ar), build('surah-number', each, rnd, ar)]);
    return Array.from({ length: each }, (_, i) => parts.map((p) => p[i])).flat().filter(Boolean).slice(0, count);
  }
  const some = Math.floor(count / 5);
  const parts = [...facts(null, count - some * 2, rnd), ...(await ayahQuestions('which-surah', some, rnd, surahs)), ...(await build('place', some, rnd, ar))];
  return mix(parts, rnd);
}

// ---------- Challenges ----------
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export interface Challenge {
  key: 'daily' | 'weekly' | 'monthly';
  id: string;
  label: Two;
  topic: Two;
  quiz: string;
  count: number;
  from: Date;
  to: Date;
}
const THEMES: [string, Two][] = [
  ['quran', ['The Holy Quran', 'القرآن الكريم']],
  ['prophets', ['The Prophets', 'الأنبياء']],
  ['worship', ['Worship', 'العبادات']],
  ['seerah', ['The Seerah', 'السيرة النبوية']],
  ['stories', ['Stories of the Quran', 'قصص القرآن']],
];
/** The same questions for everyone, all day, all week or all month. */
export function challenges(now = new Date()): Challenge[] {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = new Date(day);
  monday.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const theme = THEMES[(now.getFullYear() * 12 + now.getMonth() + 4) % THEMES.length];
  return [
    { key: 'daily', id: `d-${iso(day)}`, label: ['Daily Challenge', 'تحدي اليوم'], topic: ['General knowledge', 'معلومات عامة'], quiz: 'mix', count: 10, from: day, to: day },
    { key: 'weekly', id: `w-${iso(monday)}`, label: ['Weekly Quran Challenge', 'تحدي القرآن الأسبوعي'], topic: ['The Holy Quran', 'القرآن الكريم'], quiz: 'quran', count: 12, from: monday, to: sunday },
    { key: 'monthly', id: `m-${iso(first)}`, label: ['Monthly Challenge', 'التحدي الشهري'], topic: theme[1], quiz: theme[0], count: 12, from: first, to: last },
  ];
}

// ---------- What the visitor did, kept on this device ----------
export interface Done {
  k: string;
  right: number;
  of: number;
  sec: number;
  at: string;
}
export const points = (log: Done[]) => log.reduce((n, d) => n + d.right * 10, 0);
export const LEVEL_STEP = 300;
/** Days in a row up to today or yesterday. */
export function streak(log: Done[]): number {
  const days = new Set(log.map((d) => d.at.slice(0, 10)));
  const d = new Date();
  if (!days.has(iso(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(iso(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
export const stamp = () => `${iso(new Date())}T${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
