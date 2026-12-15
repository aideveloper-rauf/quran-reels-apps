/**
 * Daily Adhkar (design 09) and Dua Library (design 10). Content: UmmahAPI duas (Arabic,
 * transliteration, translation, source reference and repeat count), served through our API.
 * Favourites, progress and the tasbeeh counter stay in this browser only.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bed, BookHeart, BookOpen, Bookmark, BookmarkCheck, Briefcase, Check, ChevronLeft, ChevronRight, CircleCheck, Circle, Clock, Copy, Feather,
  Hand, HeartPulse, Home, LayoutGrid, Library, Minus, Moon, Pause, Plane, Play, Plus, Repeat, RotateCcw, Share2, Shield, Sparkles, Star, Sun, Sunrise, Target, Users,
  type LucideIcon,
} from 'lucide-react';
import {
  CONTAINER, Failed, GoldFrame, ListButton, Loading, PageHero, PageShell, Panel, SourceNote, TileRow, todayKey, useContent, useLocalState, type Tile,
} from '../components/site/PageKit.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import { ChapterPicker, HISN_CREDIT, HISN_SETS, HISN_URL, HisnArabic, previewArabic, useHisn, useHisnTimings, wordAt, type HisnChapter, type HisnData, type HisnItem, type QuranRef } from '../components/adhkar/hisn.tsx';

interface DuaCategory {
  id: string;
  name: string;
  description?: string;
  count: number;
}
export interface Dua {
  id: number;
  category: string;
  title: string;
  arabic: string;
  transliteration?: string;
  translation?: string;
  source?: string;
  reference?: string;
  repeat?: number;
  authenticity_note?: string | null;
  /** Hisn al-Muslim: recitation audio and Quran passages shown from the verified text. */
  audio?: string;
  quran?: QuranRef[][];
  hisn?: boolean;
}

/** Keeps Hisn al-Muslim ids apart from the UmmahAPI duas. */
const HISN_ID_BASE = 100000;
/** A Hisn al-Muslim dhikr in the page's dua shape. */
function hisnDua(it: HisnItem, ch: HisnChapter | undefined, cat: string): Dua {
  return {
    id: HISN_ID_BASE + it.id,
    category: cat,
    title: ch?.en ?? 'Hisn al-Muslim',
    arabic: it.ar,
    transliteration: it.tr,
    translation: it.en,
    source: `Hisn al-Muslim ${it.id}`,
    repeat: it.r,
    audio: it.au,
    quran: it.q,
    hisn: true,
  };
}
function hisnDuas(data: HisnData | null, chapters: number[], cat: string): Dua[] {
  if (!data) return [];
  const byId = new Map(data.items.map((i) => [i.id, i]));
  return chapters.flatMap((cid) => {
    const ch = data.chapters.find((c) => c.id === cid);
    return (ch?.items ?? []).map((id) => byId.get(id)).filter((x): x is HisnItem => Boolean(x)).map((it) => hisnDua(it, ch, cat));
  });
}

/** The word of this dhikr being recited; `el` is its player while it plays, otherwise null. */
function useRecitedWord(dhikrId: number, el: HTMLAudioElement | null) {
  const timings = useHisnTimings();
  const [word, setWord] = useState<string | null>(null);
  const t = timings?.[dhikrId - HISN_ID_BASE];
  useEffect(() => {
    if (!el || !t) return setWord(null);
    // Frame by frame: the player's own 'timeupdate' (about 4 a second) is too coarse for words.
    let raf = 0;
    const follow = () => {
      setWord(wordAt(t, el.currentTime * 1000));
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, [el, t]);
  return word;
}

/** Keep the recited word on screen; leaves the page alone for a while after the visitor scrolls. */
function useFollowWord(word: string | null) {
  const box = useRef<HTMLParagraphElement>(null);
  const scrolledAt = useRef(0);
  useEffect(() => {
    const mark = () => {
      scrolledAt.current = Date.now();
    };
    window.addEventListener('wheel', mark, { passive: true });
    window.addEventListener('touchmove', mark, { passive: true });
    return () => {
      window.removeEventListener('wheel', mark);
      window.removeEventListener('touchmove', mark);
    };
  }, []);
  useEffect(() => {
    if (!word || Date.now() - scrolledAt.current < 5000) return;
    const el = box.current?.querySelector('[data-reciting]');
    if (!el) return;
    const { top, bottom } = el.getBoundingClientRect();
    // Clear of the site header and of the phone's bottom bar.
    if (top >= 90 && bottom <= window.innerHeight - 110) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  }, [word]);
  return box;
}

/** Play / pause one dhikr's recitation (only on a tap). */
function useDhikrAudio() {
  const [playing, setPlaying] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [el] = useState(() => (typeof Audio === 'undefined' ? null : new Audio()));
  useEffect(() => {
    if (!el) return;
    const stopped = () => setPlaying(null);
    const end = () => {
      setPlaying(null);
      setProgress(0);
    };
    const tick = () => setProgress(el.duration ? el.currentTime / el.duration : 0);
    el.addEventListener('ended', end);
    el.addEventListener('pause', stopped);
    el.addEventListener('timeupdate', tick);
    return () => {
      el.pause();
      el.removeEventListener('ended', end);
      el.removeEventListener('pause', stopped);
      el.removeEventListener('timeupdate', tick);
    };
  }, [el]);
  const toggle = (url: string) => {
    if (!el) return;
    if (playing === url) return el.pause();
    if (el.src !== new URL(url, location.href).href) {
      el.src = url;
      setLoaded(url);
      setProgress(0);
    }
    void el.play().then(() => setPlaying(url)).catch(() => setPlaying(null));
  };
  const stop = () => el?.pause();
  /** 0–1 position of this recitation; kept while paused, because play resumes from there. */
  const progressOf = (url: string) => (loaded === url ? progress : 0);
  return { el, playing, progressOf, toggle, stop };
}

const CAT_ICON: Record<string, LucideIcon> = {
  morning: Sunrise, evening: Moon, wudu: Sparkles, prayer: Hand, after_prayer: Hand, sleep: Bed, food: Sparkles, travel: Plane, home: Home,
  masjid: Home, distress: HeartPulse, forgiveness: Feather, illness: HeartPulse, weather: Sun, knowledge: BookOpen, parents: Users, guidance: Star,
  gratitude: Sparkles, protection: Shield, dhikr: Feather, marriage: Users, hajj: Plane, grief: HeartPulse, children: Users, business: Briefcase,
  night_prayer: Moon, quran_recitation: BookOpen,
};
const catIcon = (id: string) => CAT_ICON[id] ?? BookHeart;

const ARABIC_CAT: Record<string, string> = {
  morning: 'أذكار الصباح', evening: 'أذكار المساء', after_prayer: 'أذكار بعد الصلاة', sleep: 'أذكار النوم', travel: 'أذكار السفر', home: 'أذكار المنزل',
  dhikr: 'أذكار عامة', protection: 'الحفظ والرقية', favorites: 'المفضلة', all: 'جميع الأدعية',
};

// ---------- shared pieces ----------

/** A hadith or Quran reference ("Sahih Muslim 2723, Quran 2:201") with the book names in Arabic. */
const REF_BOOKS: [RegExp, string][] = [
  [/Sahih al-Bukhari|Sahih Al-Bukhari/g, 'صحيح البخاري'],
  [/Sahih Muslim/g, 'صحيح مسلم'],
  [/Sunan Abi Dawud|Abu Dawud/g, 'سنن أبي داود'],
  [/Jami at-Tirmidhi|At-Tirmidhi/g, 'جامع الترمذي'],
  [/Sunan Ibn Majah|Ibn Majah/g, 'سنن ابن ماجه'],
  [/An-Nasai/g, 'سنن النسائي'],
  [/Al-Kubra/g, 'الكبرى'],
  [/Al-Hakim/g, 'الحاكم'],
  [/Ibn Hibban/g, 'ابن حبان'],
  [/Ibn As-Sunni/g, 'ابن السني'],
  [/Al-Bayhaqi/g, 'البيهقي'],
  [/Al-Azraqi/g, 'الأزرقي'],
  [/Al-Muwatta' \(Malik\)|Al-Muwatta'/g, 'الموطأ'],
  [/Ahmad/g, 'أحمد'],
  [/Based on Quran/g, 'استنادًا إلى القرآن'],
  [/Quran/g, 'القرآن'],
  [/ and /g, ' و'],
  [/, /g, '، '],
];
/** "Home" as a dua category is the house (البيت), not the site's home page. */
const catName = (id: string, name: string, lang: string) => (lang === 'ar' && id === 'home' ? 'البيت' : name);
export function arabicRef(ref: string, lang: string) {
  return lang === 'ar' ? REF_BOOKS.reduce((s, [re, ar]) => s.replace(re, ar), ref) : ref;
}

function useDuaCategories() {
  return useContent<{ total: number; categories: DuaCategory[] }>('/duas');
}
function useCategory(id: string | null) {
  return useContent<{ category: DuaCategory; total: number; duas: Dua[] }>(id ? `/duas/${id}` : null);
}

function useFavourites() {
  const [favs, setFavs] = useLocalState<Dua[]>('qs.duas.favourites', []);
  const isFav = (d: Dua) => favs.some((f) => f.id === d.id);
  const toggle = (d: Dua) => setFavs((list) => (list.some((f) => f.id === d.id) ? list.filter((f) => f.id !== d.id) : [d, ...list].slice(0, 200)));
  return { favs, isFav, toggle };
}

async function shareDua(d: Dua) {
  const text = `${d.title}\n\n${d.arabic}\n\n${d.translation ?? ''}\n${d.reference || d.source ? `— ${d.reference || d.source}` : ''}\n\nQuran Studio`;
  try {
    if (navigator.share) await navigator.share({ title: d.title, text, url: location.href });
    else await navigator.clipboard.writeText(`${text}\n${location.href}`);
  } catch {
    /* cancelled */
  }
}

function DuaText({ dua, size = 'lg', player = null }: { dua: Dua; size?: 'lg' | 'md'; player?: HTMLAudioElement | null }) {
  const word = useRecitedWord(dua.id, player);
  const textRef = useFollowWord(word);
  const { lang } = useLang();
  return (
    <>
      <p ref={textRef} lang="ar" dir="rtl" className={`font-quran text-center leading-[2.05] text-[#F5F1E8] ${size === 'lg' && dua.arabic.length < 160 ? 'text-[26px] sm:text-[34px]' : 'text-[22px] sm:text-[27px]'}`}>
        {dua.hisn ? <HisnArabic ar={dua.arabic} q={dua.quran} active={word} /> : dua.arabic}
      </p>
      {dua.transliteration && <p className="en-only mt-3 text-center text-[15px] italic leading-relaxed text-[#C8D2DC]">{dua.transliteration}</p>}
      {dua.translation && (
        <blockquote className="en-only mt-4 rounded-xl border border-[#34D399]/30 bg-[#0B3B2E]/45 px-4 py-3 text-[15px] leading-relaxed text-[#ECFDF5]">
          <span className="me-1 font-serif text-2xl leading-none text-[#34D399]" aria-hidden="true">
            “
          </span>
          {dua.translation}
        </blockquote>
      )}
      {dua.hisn ? (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-[#C8D2DC]">
          <BookOpen className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Source:{' '}
          <a href={HISN_URL} target="_blank" rel="noopener noreferrer" className="text-[#F5D27A] hover:underline">
            {HISN_CREDIT}
          </a>
          {dua.quran?.length ? <span className="text-[#9FB0C2]">· Quran verses shown from our verified Quran text.</span> : null}
        </p>
      ) : (dua.reference || dua.source) && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-[#C8D2DC]">
          <BookOpen className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Source: <span className="text-[#F5D27A]">{arabicRef(dua.reference || dua.source || '', lang)}</span>
          {dua.reference && dua.source && dua.source !== dua.reference && <span className="text-[#9FB0C2]">({arabicRef(dua.source, lang)})</span>}
        </p>
      )}
      {dua.authenticity_note && <p className="mt-1 text-xs text-[#F5D27A]/90">{dua.authenticity_note}</p>}
    </>
  );
}

function IconBtn({ label, onClick, children, on }: { label: string; onClick: () => void; children: React.ReactNode; on?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${on ? 'border-[#E9C46A] bg-[#E9C46A]/15 text-[#F5D27A]' : 'border-white/15 bg-white/5 text-[#E3E8EE] hover:border-[#D4AF6A]/60'}`}>
      {children}
    </button>
  );
}

// =====================================================================
// Daily Adhkar
// =====================================================================
const ADHKAR_TILES: Tile[] = [
  { key: 'morning', label: 'Morning Adhkar', arabic: 'أذكار الصباح', icon: Sunrise },
  { key: 'evening', label: 'Evening Adhkar', arabic: 'أذكار المساء', icon: Moon },
  { key: 'after_prayer', label: 'After Salah', arabic: 'أذكار بعد الصلاة', icon: Hand },
  { key: 'sleep', label: 'Before Sleep', arabic: 'أذكار النوم', icon: Bed },
  { key: 'travel', label: 'Travel Adhkar', arabic: 'أذكار السفر', icon: Plane },
  { key: 'home', label: 'Home & Family', arabic: 'أذكار المنزل', icon: Home },
  { key: 'dhikr', label: 'General Dhikr', arabic: 'أذكار عامة', icon: Feather },
  { key: 'protection', label: 'Protection', arabic: 'الحفظ والرقية', icon: Shield },
  { key: 'hisn', label: 'Hisn al-Muslim', arabic: 'حصن المسلم', icon: Library },
  { key: 'favorites', label: 'Favorites', arabic: 'المفضلة', icon: Star },
];
const DAILY_SETS = ['morning', 'evening', 'after_prayer', 'sleep'];
const ADHKAR_IDS = ADHKAR_TILES.map((t) => t.key).filter((k) => k !== 'favorites');

type DoneLog = Record<string, Record<string, number[]>>; // date -> category -> dua ids done

function useDoneLog() {
  const [log, setLog] = useLocalState<DoneLog>('qs.adhkar.done', {});
  const today = todayKey();
  const doneToday = log[today] ?? {};
  const mark = (cat: string, id: number, on: boolean) =>
    setLog((l) => {
      const day = { ...(l[today] ?? {}) };
      const ids = new Set(day[cat] ?? []);
      if (on) ids.add(id);
      else ids.delete(id);
      day[cat] = [...ids];
      // keep the last 60 days
      const keep = Object.keys(l).sort().slice(-59);
      return { ...Object.fromEntries(keep.map((k) => [k, l[k]])), [today]: day };
    });
  return { log, doneToday, mark };
}

export function adhkarSetsDoneToday(): { done: number; total: number } {
  try {
    const log = JSON.parse(localStorage.getItem('qs.adhkar.done') ?? '{}') as DoneLog;
    const totals = JSON.parse(localStorage.getItem('qs.adhkar.totals') ?? '{}') as Record<string, number>;
    const day = log[todayKey()] ?? {};
    const done = DAILY_SETS.filter((c) => totals[c] && (day[c]?.length ?? 0) >= totals[c]).length;
    return { done, total: DAILY_SETS.length };
  } catch {
    return { done: 0, total: DAILY_SETS.length };
  }
}

function TasbeehCounter() {
  const PHRASES = [
    { t: 'Subḥānallāh', a: 'سُبْحَانَ اللّٰه' },
    { t: 'Alḥamdulillāh', a: 'الْحَمْدُ لِلّٰه' },
    { t: 'Allāhu Akbar', a: 'اللّٰهُ أَكْبَر' },
    { t: 'Lā ilāha illā Allāh', a: 'لَا إِلٰهَ إِلَّا اللّٰه' },
  ];
  const [state, setState] = useLocalState('qs.tasbeeh', { phrase: 0, count: 0, target: 33 });
  const pct = Math.min(1, state.count / state.target);
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <Panel title="Tasbeeh Counter" icon={Target}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Count one less" onClick={() => setState((s) => ({ ...s, count: Math.max(0, s.count - 1) }))} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white hover:border-[#D4AF6A]/60">
          <Minus className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" aria-label={`Count. ${state.count} of ${state.target}`} onClick={() => setState((s) => ({ ...s, count: s.count + 1 }))} className="relative h-32 w-32 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]">
          <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="7" />
            <circle cx="55" cy="55" r={r} fill="none" stroke="#34D399" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className="transition-all" />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-bold tabular-nums text-[#6EE7B7]">{state.count}</span>
            <span className="text-sm text-[#C8D2DC]">/ {state.target}</span>
          </span>
        </button>
        <div className="flex flex-col items-center gap-2">
          <button type="button" aria-label="Count one more" onClick={() => setState((s) => ({ ...s, count: s.count + 1 }))} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white hover:border-[#D4AF6A]/60">
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Reset the counter" onClick={() => setState((s) => ({ ...s, count: 0 }))} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-[#C8D2DC] hover:text-white">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="mt-3 flex justify-center gap-1.5 text-xs">
        {[33, 99, 100].map((n) => (
          <button key={n} type="button" onClick={() => setState((s) => ({ ...s, target: n }))} className={`rounded-full px-2.5 py-0.5 ${state.target === n ? 'bg-[#E9C46A]/20 text-[#F5D27A]' : 'text-[#9FB0C2] hover:text-white'}`}>
            Target {n}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {PHRASES.map((p, i) => (
          <button
            key={p.t}
            type="button"
            onClick={() => setState((s) => ({ ...s, phrase: i, count: 0 }))}
            className={`rounded-xl border px-2 py-2 text-center text-[13px] leading-tight ${state.phrase === i ? 'border-[#34D399]/80 bg-[#10B981]/25 text-white' : 'border-white/10 bg-white/[0.03] text-[#D5DCE6] hover:border-[#D4AF6A]/50'}`}
          >
            {p.t}
            <span lang="ar" dir="rtl" className="mt-1.5 block font-quran text-[16px] leading-[1.9] text-[#E9C46A]">
              {p.a}
            </span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

export function AdhkarPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [params, setParams] = useSearchParams();
  const cat = ADHKAR_TILES.some((t) => t.key === params.get('c')) ? params.get('c')! : 'morning';
  const setCat = (c: string) => setParams({ c }, { replace: true });
  const cats = useDuaCategories();
  const fromHisn = cat === 'hisn' || cat in HISN_SETS;
  const list = useCategory(cat === 'favorites' || fromHisn ? null : cat);
  const hisn = useHisn();
  const chapterId = Number(params.get('h')) || 27;
  const setChapter = (h: number) => setParams({ c: 'hisn', h: String(h) }, { replace: true });
  const audio = useDhikrAudio();
  const { lang } = useLang();
  const { favs, isFav, toggle } = useFavourites();
  const { log, doneToday, mark } = useDoneLog();
  const [index, setIndex] = useState(0);
  const [reps, setReps] = useState(0);
  const [totals, setTotals] = useLocalState<Record<string, number>>('qs.adhkar.totals', {});

  useEffect(() => setPageSeo({ title: 'Daily Adhkar — Morning, Evening and After Salah | Quran Studio', description: 'Authentic remembrances of Allah for every moment of the day, with Arabic, transliteration, meaning and source.', path: '/daily-adhkar' }), []);
  useEffect(() => setIndex(0), [cat]);

  const duas: Dua[] = useMemo(
    () => (cat === 'favorites' ? favs : cat === 'hisn' ? hisnDuas(hisn.data, [chapterId], cat) : fromHisn ? hisnDuas(hisn.data, HISN_SETS[cat], cat) : (list.data?.duas ?? [])),
    [cat, favs, hisn.data, chapterId, fromHisn, list.data],
  );
  // Set sizes for progress: Hisn al-Muslim sets are counted from the book itself.
  const hisnTotals = useMemo(() => (hisn.data ? Object.fromEntries(DAILY_SETS.map((c) => [c, hisnDuas(hisn.data, HISN_SETS[c], c).length])) : null), [hisn.data]);
  useEffect(() => {
    if (hisnTotals && DAILY_SETS.some((c) => totals[c] !== hisnTotals[c])) setTotals((t) => ({ ...t, ...hisnTotals }));
  }, [hisnTotals, totals, setTotals]);
  useEffect(() => {
    if (!fromHisn && list.data && totals[cat] !== list.data.duas.length) setTotals((t) => ({ ...t, [cat]: list.data!.duas.length }));
  }, [list.data, cat, totals, setTotals, fromHisn]);
  useEffect(() => setIndex(0), [chapterId]);
  useEffect(() => audio.stop(), [cat, index]); // eslint-disable-line react-hooks/exhaustive-deps
  const chapter = hisn.data?.chapters.find((c) => c.id === chapterId);
  const dua = duas[Math.min(index, duas.length - 1)];
  useEffect(() => setReps(dua?.repeat ?? 1), [dua]);

  const counts = useMemo(() => Object.fromEntries((cats.data?.categories ?? []).map((c) => [c.id, c.count])), [cats.data]);
  // Know every set's size from the start (not only after it is opened), so progress shows at once.

  const hour = new Date().getHours();
  const nowSet = hour >= 3 && hour < 12 ? 'morning' : hour >= 15 && hour < 20 ? 'evening' : hour >= 20 || hour < 3 ? 'sleep' : null;
  const catInfo = cats.data?.categories.find((c) => c.id === cat);
  const doneIds = new Set(doneToday[cat] ?? []);
  const tile = ADHKAR_TILES.find((t) => t.key === cat)!;
  const setsDone = DAILY_SETS.filter((c) => totals[c] && (doneToday[c]?.length ?? 0) >= totals[c]).length;

  // Week view: a day counts when at least one daily set was completed.
  const week = useMemo(() => {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      const key = day.toISOString().slice(0, 10);
      const entry = log[key] ?? {};
      const any = DAILY_SETS.some((c) => totals[c] && (entry[c]?.length ?? 0) >= totals[c]);
      return { d, any, future: day > now };
    });
  }, [log, totals]);

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Daily Adhkar" title="Daily" gold="Adhkar" arabic="أذكار اليوم" subtitle="Authentic remembrances of Allah for every moment of your day." icon={Sunrise} />
      <TileRow tiles={ADHKAR_TILES} value={cat} onChange={setCat} label="Adhkar sets" />

      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_330px]`}>
        {/* Left */}
        <div className="flex flex-col gap-4">
          <Panel title="Adhkar Categories" icon={LayoutGrid}>
            {cats.loading && <Loading />}
            <div className="flex flex-col gap-1">
              {ADHKAR_TILES.map((t) => (
                <ListButton key={t.key} active={t.key === cat} onClick={() => setCat(t.key)} icon={t.icon} label={t.label} count={t.key === 'favorites' ? favs.length : t.key === 'hisn' ? hisn.data?.chapters.length : hisn.data && t.key in HISN_SETS ? hisnDuas(hisn.data, HISN_SETS[t.key], t.key).length : counts[t.key]} />
              ))}
            </div>
          </Panel>
          <Panel title="My Progress" icon={Target}>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#C8D2DC]">Daily adhkar sets</span>
              <span className="font-semibold text-white">
                {setsDone} / {DAILY_SETS.length} sets
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-all" style={{ width: `${(setsDone / DAILY_SETS.length) * 100}%` }} />
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-[#C8D2DC]">
              {week.map((w) => (
                <div key={w.d} className="rounded-lg border border-white/10 bg-white/[0.03] py-1.5">
                  {w.d}
                  <span className="mt-1 flex justify-center">
                    {w.any ? <CircleCheck className="h-4 w-4 text-[#34D399]" aria-label="done" /> : <Circle className={`h-4 w-4 ${w.future ? 'text-white/15' : 'text-white/35'}`} aria-label="not done" />}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[#9FB0C2]">Saved on this device only.</p>
          </Panel>
        </div>

        {/* Centre */}
        <section aria-labelledby="set-title" className="min-w-0 rounded-2xl border border-[#D4AF6A]/30 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.35)]">
          <div className="mb-3 flex flex-wrap items-start gap-3">
            <tile.icon className="h-9 w-9 shrink-0 text-[#E9C46A]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 id="set-title" className="font-serif text-2xl font-bold text-white">
                {tile.label}{' '}
                {lang !== 'ar' && (
                  <span lang="ar" dir="rtl" className="font-quran text-lg font-normal text-[#F5D27A]">
                    ({ARABIC_CAT[cat] ?? tile.arabic})
                  </span>
                )}
              </h2>
              <p className="text-sm text-[#C8D2DC]">
                {cat === 'favorites' ? 'The adhkar and duas you saved on this device.' : fromHisn ? (lang === 'ar' ? `من حصن المسلم · ${duas.length.toLocaleString('ar-EG')} ذكرًا` : `From Hisn al-Muslim · ${duas.length} adhkar`) : catInfo?.description}
              </p>
            </div>
          </div>
          {cat === 'hisn' && hisn.data && <ChapterPicker chapters={hisn.data.chapters} value={chapterId} onChange={setChapter} lang={lang} />}

          {cat !== 'favorites' && (fromHisn ? !hisn.data && !hisn.error : list.loading) && <Loading />}
          {fromHisn && hisn.error && <Failed message={hisn.error} retry={() => location.reload()} />}
          {!fromHisn && cat !== 'favorites' && list.error && <Failed message={list.error} retry={list.retry} />}
          {cat === 'favorites' && !favs.length && <p className="py-10 text-center text-sm text-[#9FB0C2]">Tap the bookmark on any dua to keep it here.</p>}

          {dua && (
            <>
              <GoldFrame>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-[#F5D27A]">
                    {dua.hisn && lang === 'ar' ? (hisn.data?.chapters.find((c) => c.en === dua.title)?.ar ?? dua.title) : dua.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button type="button" aria-label="Previous" disabled={index === 0} onClick={() => setIndex((i) => i - 1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-30">
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="min-w-[52px] text-center text-sm tabular-nums text-[#C8D2DC]">
                      {Math.min(index, duas.length - 1) + 1} / {duas.length}
                    </span>
                    <button type="button" aria-label="Next" disabled={index >= duas.length - 1} onClick={() => setIndex((i) => i + 1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-30">
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <IconBtn label={isFav(dua) ? 'Remove from favourites' : 'Save to favourites'} onClick={() => toggle(dua)} on={isFav(dua)}>
                      {isFav(dua) ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </IconBtn>
                    <IconBtn label="Share" onClick={() => shareDua(dua)}>
                      <Share2 className="h-4 w-4" />
                    </IconBtn>
                  </div>
                </div>
                {dua.audio && (
                  <div className="mb-4 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => audio.toggle(dua.audio!)}
                      aria-label={audio.playing === dua.audio ? 'Pause recitation' : 'Listen to this dhikr'}
                      title={audio.playing === dua.audio ? 'Pause recitation' : 'Listen to this dhikr'}
                      className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#6EE7B7] bg-gradient-to-b from-[#10B981] to-[#047857] text-white shadow-[0_0_28px_rgba(16,185,129,0.6)] transition hover:scale-105 hover:shadow-[0_0_36px_rgba(16,185,129,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D27A]"
                    >
                      {audio.playing === dua.audio && <span className="absolute inset-0 animate-ping rounded-full border-2 border-[#34D399]/60" aria-hidden="true" />}
                      {audio.playing === dua.audio ? <Pause className="h-6 w-6" fill="currentColor" /> : <Play className="h-6 w-6 translate-x-0.5" fill="currentColor" />}
                    </button>
                    <div className="min-w-0 max-w-[260px] flex-1">
                      <p className="text-sm font-semibold text-white">{audio.playing === dua.audio ? 'Playing recitation' : 'Listen to this dhikr'}</p>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-[width] duration-300" style={{ width: `${audio.progressOf(dua.audio) * 100}%` }} />
                      </div>
                    </div>
                  </div>
                )}
                <DuaText dua={dua} player={audio.playing === dua.audio ? audio.el : null} />
              </GoldFrame>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 rounded-full border border-[#34D399]/60 bg-[#10B981]/15 px-3 py-1.5 text-white">
                  <Repeat className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
                  <span className="text-sm font-semibold">Repeat</span>
                  <button type="button" aria-label="One less" onClick={() => {
                      const left = Math.max(0, reps - 1);
                      setReps(left);
                      // Finished the count: mark this dhikr done and move to the next one.
                      if (left === 0 && reps > 0 && cat !== 'favorites' && !doneIds.has(dua.id)) {
                        mark(cat, dua.id, true);
                        if (index < duas.length - 1) window.setTimeout(() => setIndex((i) => i + 1), 450);
                      }
                    }} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="min-w-[24px] text-center text-lg font-bold tabular-nums" aria-live="polite">
                    {reps}
                  </span>
                  <span className="text-xs text-[#A7F3D0]">left</span>
                </div>
                {cat !== 'favorites' && (
                  <button
                    type="button"
                    onClick={() => {
                      mark(cat, dua.id, !doneIds.has(dua.id));
                      if (!doneIds.has(dua.id) && index < duas.length - 1) setIndex((i) => i + 1);
                    }}
                    className={`inline-flex items-center gap-2 rounded-full border px-5 py-2 text-sm font-semibold transition ${doneIds.has(dua.id) ? 'border-[#34D399] bg-[#10B981]/30 text-white' : 'border-white/20 bg-white/5 text-white hover:border-[#34D399]/70'}`}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" /> {doneIds.has(dua.id) ? 'Done' : 'Mark as Done'}
                  </button>
                )}
                {(dua.repeat ?? 1) > 1 && <span className="text-xs text-[#9FB0C2]">Recite {dua.repeat} times</span>}
              </div>

              <ol className="mt-4 flex flex-col gap-1.5">
                {duas.map((d, i) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => setIndex(i)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition ${i === index ? 'border-[#34D399]/70 bg-[#10B981]/15' : 'border-white/8 bg-white/[0.02] hover:border-[#D4AF6A]/40'}`}
                    >
                      <span className="w-6 shrink-0 text-center text-xs tabular-nums text-[#9FB0C2]">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span lang="ar" dir="rtl" className="block truncate font-quran text-lg text-[#F5F1E8]">
                          {d.hisn ? previewArabic(d.arabic) : d.arabic}
                        </span>
                        <span className="block truncate text-xs text-[#9FB0C2]" data-no-translate={d.hisn ? true : undefined}>
                          {d.hisn ? (lang === 'ar' ? hisn.data?.chapters.find((c) => c.en === d.title)?.ar : d.translation?.replace(/[()]/g, '').slice(0, 90)) : d.title}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-xs text-[#C8D2DC]">{d.repeat ?? 1}×</span>
                      {cat !== 'favorites' &&
                        (doneIds.has(d.id) ? <CircleCheck className="h-5 w-5 shrink-0 text-[#34D399]" aria-label="done" /> : <Circle className="h-5 w-5 shrink-0 text-white/30" aria-label="not done" />)}
                    </button>
                  </li>
                ))}
              </ol>
              <div className="mt-3">
                {fromHisn ? (
                  <p className="text-xs text-[#9FB0C2]">
                    Source:{' '}
                    <a href={HISN_URL} target="_blank" rel="noopener noreferrer" className="text-[#F5D27A] hover:underline">
                      {HISN_CREDIT}
                    </a>
                    . Quran verses inside the adhkar are shown from our verified Quran text.
                  </p>
                ) : (
                  <SourceNote sources={list.sources} />
                )}
              </div>
            </>
          )}
        </section>

        {/* Right */}
        <div className="flex flex-col gap-4 lg:col-span-2 lg:grid lg:grid-cols-2 xl:col-span-1 xl:flex">
          <TasbeehCounter />
          <Panel title="Today's Adhkar" icon={Clock}>
            <ul className="flex flex-col gap-1.5">
              {DAILY_SETS.map((c) => {
                const t = ADHKAR_TILES.find((x) => x.key === c)!;
                const n = doneToday[c]?.length ?? 0;
                const total = hisnTotals?.[c] ?? totals[c] ?? 0;
                const complete = Boolean(total && n >= total);
                const pct = total ? Math.min(100, Math.round((n / total) * 100)) : 0;
                return (
                  <li key={c}>
                    <button type="button" onClick={() => setCat(c)} aria-current={cat === c ? 'true' : undefined} className={`flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-start transition hover:bg-white/5 ${cat === c ? 'border-[#D4AF6A]/50 bg-white/[0.04]' : 'border-transparent'}`}>
                      <t.icon className="h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm text-white">
                          {t.label}
                          {c === nowSet && !complete && <span className="rounded-full bg-[#D4AF6A]/20 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#F5D27A]" data-no-translate>{lang === 'ar' ? 'الآن' : 'Now'}</span>}
                        </span>
                        <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                          <span className={`block h-full rounded-full ${complete ? 'bg-[#34D399]' : 'bg-[#D4AF6A]'}`} style={{ width: `${pct}%` }} />
                        </span>
                      </span>
                      {complete ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/60 bg-[#10B981]/20 px-2 py-0.5 text-xs text-[#A7F3D0]">
                          <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" /> Completed
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs tabular-nums text-[#C8D2DC]">{total ? `${n} / ${total}` : '…'}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}

// =====================================================================
// Dua Library
// =====================================================================
const GROUPS: (Tile & { cats: string[] })[] = [
  { key: 'all', label: 'All Duas', arabic: 'جميع الأدعية', icon: Hand, cats: [] },
  { key: 'daily', label: 'Daily Life', arabic: 'الحياة اليومية', icon: Sun, cats: ['morning', 'evening', 'sleep', 'food', 'home', 'masjid', 'wudu', 'weather', 'travel'] },
  { key: 'worship', label: 'Worship', arabic: 'العبادات', icon: Home, cats: ['prayer', 'after_prayer', 'night_prayer', 'quran_recitation', 'dhikr', 'hajj'] },
  { key: 'family', label: 'Family & Home', arabic: 'الأسرة', icon: Users, cats: ['parents', 'marriage', 'children', 'home'] },
  { key: 'health', label: 'Health & Healing', arabic: 'الصحة والشفاء', icon: HeartPulse, cats: ['illness', 'distress', 'grief'] },
  { key: 'protection', label: 'Protection', arabic: 'الحفظ', icon: Shield, cats: ['protection'] },
  { key: 'travel', label: 'Travel', arabic: 'السفر', icon: Plane, cats: ['travel', 'hajj'] },
  { key: 'forgiveness', label: 'Forgiveness', arabic: 'الاستغفار', icon: Feather, cats: ['forgiveness'] },
  { key: 'guidance', label: 'Knowledge & Guidance', arabic: 'العلم والهداية', icon: BookOpen, cats: ['knowledge', 'guidance', 'gratitude'] },
  { key: 'provision', label: 'Provision', arabic: 'الرزق', icon: Briefcase, cats: ['business'] },
];

export function DuasPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const [params, setParams] = useSearchParams();
  const group = GROUPS.find((g) => g.key === params.get('g')) ?? GROUPS[0];
  const cats = useDuaCategories();
  const visible = useMemo(() => {
    const all = cats.data?.categories ?? [];
    return group.cats.length ? all.filter((c) => group.cats.includes(c.id)) : all;
  }, [cats.data, group]);
  const catId = params.get('c') && visible.some((c) => c.id === params.get('c')) ? params.get('c')! : visible[0]?.id ?? null;
  const list = useCategory(catId);
  const [index, setIndex] = useState(0);
  const { favs, isFav, toggle } = useFavourites();
  const [recent, setRecent] = useLocalState<Dua[]>('qs.duas.recent', []);
  const daily = useContent<{ category: DuaCategory; dua: Dua }>('/dua-of-the-day');

  useEffect(() => setPageSeo({ title: 'Dua Library — Authentic Duas from the Quran and Sunnah | Quran Studio', description: 'Authentic duas for every situation in life, with Arabic, transliteration, meaning and source reference.', path: '/duas' }), []);
  useEffect(() => setIndex(0), [catId]);
  const duas = list.data?.duas ?? [];
  const dua = duas[Math.min(index, duas.length - 1)];
  useEffect(() => {
    if (dua) setRecent((r) => [dua, ...r.filter((x) => x.id !== dua.id)].slice(0, 6));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dua?.id]);

  const open = (d: Dua) => {
    setParams({ g: group.key, c: d.category }, { replace: true });
    const i = (list.data?.category.id === d.category ? duas : []).findIndex((x) => x.id === d.id);
    setIndex(Math.max(0, i));
    if (list.data?.category.id !== d.category) pendingId.current = d.id;
  };
  const pendingId = useMemoRef<number | null>(null);
  useEffect(() => {
    if (pendingId.current !== null && duas.length) {
      const i = duas.findIndex((x) => x.id === pendingId.current);
      if (i >= 0) setIndex(i);
      pendingId.current = null;
    }
  }, [duas, pendingId]);

  const total = cats.data?.total;
  const groupCount = (g: (typeof GROUPS)[number]) => (g.cats.length ? (cats.data?.categories ?? []).filter((c) => g.cats.includes(c.id)).reduce((s, c) => s + c.count, 0) : total);

  const MiniList = ({ items, empty }: { items: Dua[]; empty: string }) =>
    items.length ? (
      <ul className="flex flex-col gap-1">
        {items.slice(0, 5).map((d) => (
          <li key={d.id}>
            <button type="button" onClick={() => open(d)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-start text-sm text-[#E3E8EE] hover:bg-white/5">
              <ChevronRight className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
              <span className="truncate">{d.title}</span>
            </button>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-sm text-[#9FB0C2]">{empty}</p>
    );

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Dua Library" title="Dua" gold="Library" arabic="مكتبة الأدعية" subtitle="Authentic duas from the Quran and Sunnah for every situation in life." icon={Hand} />
      <TileRow tiles={GROUPS} value={group.key} onChange={(g) => setParams({ g }, { replace: true })} label="Dua groups" />

      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_330px]`}>
        <div className="flex flex-col gap-4">
          <Panel title="Dua Categories" icon={LayoutGrid} right={total ? <span className="text-xs text-[#9FB0C2]">{groupCount(group)} duas</span> : undefined}>
            {cats.loading && <Loading />}
            {cats.error && <Failed message={cats.error} retry={cats.retry} />}
            <div className="flex max-h-[560px] flex-col gap-1 overflow-y-auto pe-1">
              {visible.map((c) => (
                <ListButton key={c.id} active={c.id === catId} onClick={() => setParams({ g: group.key, c: c.id }, { replace: true })} icon={catIcon(c.id)} label={catName(c.id, c.name, lang)} count={c.count} />
              ))}
            </div>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-2xl border border-[#D4AF6A]/30 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.35)]">
            {list.loading && <Loading />}
            {list.error && <Failed message={list.error} retry={list.retry} />}
            {dua && (
              <>
                <div className="mb-3 flex items-start gap-3">
                  <Hand className="h-9 w-9 shrink-0 text-[#E9C46A]" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-serif text-2xl font-bold text-white">{dua.title}</h2>
                    <p className="text-sm text-[#C8D2DC]">{list.data && catName(list.data.category.id, list.data.category.name, lang)}</p>
                  </div>
                  <IconBtn label={isFav(dua) ? 'Remove from favourites' : 'Save to favourites'} onClick={() => toggle(dua)} on={isFav(dua)}>
                    {isFav(dua) ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                  </IconBtn>
                  <IconBtn label="Share" onClick={() => shareDua(dua)}>
                    <Share2 className="h-4 w-4" />
                  </IconBtn>
                  <IconBtn label="Copy" onClick={() => navigator.clipboard?.writeText(`${dua.arabic}\n${dua.translation ?? ''}`)}>
                    <Copy className="h-4 w-4" />
                  </IconBtn>
                </div>
                <GoldFrame>
                  <DuaText dua={dua} />
                  {(dua.repeat ?? 1) > 1 && <p className="mt-2 text-end text-sm text-[#C8D2DC]">Repeat: {dua.repeat}×</p>}
                </GoldFrame>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button type="button" disabled={index === 0} onClick={() => setIndex((i) => i - 1)} className="inline-flex items-center gap-1 rounded-full border border-white/15 px-4 py-1.5 text-sm text-white disabled:opacity-30">
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
                  </button>
                  <span className="text-sm tabular-nums text-[#C8D2DC]">
                    {index + 1} / {duas.length}
                  </span>
                  <button type="button" disabled={index >= duas.length - 1} onClick={() => setIndex((i) => i + 1)} className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/60 bg-[#10B981]/20 px-4 py-1.5 text-sm text-white disabled:opacity-30">
                    Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </section>

          {duas.length > 1 && (
            <Panel title="More Duas in this Category" icon={Sparkles}>
              <ul className="flex flex-col gap-1.5">
                {duas.map((d, i) => (
                  <li key={d.id}>
                    <button type="button" onClick={() => setIndex(i)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start ${i === index ? 'border-[#34D399]/70 bg-[#10B981]/15' : 'border-white/8 hover:border-[#D4AF6A]/40'}`}>
                      <span className="min-w-0 flex-1 truncate text-sm text-white">{d.title}</span>
                      <span lang="ar" dir="rtl" className="hidden max-w-[50%] truncate font-quran text-lg text-[#F5F1E8] sm:block">
                        {d.arabic}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-3">
                <SourceNote sources={list.sources} />
              </div>
            </Panel>
          )}
        </div>

        <div className="flex flex-col gap-4 lg:col-span-2 lg:grid lg:grid-cols-3 xl:col-span-1 xl:flex">
          <Panel title="My Favorites" icon={Star} right={<span className="text-xs text-[#9FB0C2]">{favs.length} duas</span>}>
            <MiniList items={favs} empty="Tap the bookmark on a dua to save it here." />
          </Panel>
          <Panel title="Recently Viewed" icon={Clock}>
            <MiniList items={recent.filter((r) => r.id !== dua?.id)} empty="Duas you open will appear here." />
          </Panel>
          <Panel title="Dua of the Day" icon={Sparkles}>
            {daily.loading && <Loading />}
            {daily.data && (
              <button type="button" onClick={() => open(daily.data!.dua)} className="w-full rounded-xl border border-[#34D399]/40 bg-gradient-to-b from-[#ECFDF5]/95 to-[#D1FAE5]/90 p-4 text-start text-[#06281F]">
                <span lang="ar" dir="rtl" className="block font-quran text-xl leading-loose">
                  {daily.data.dua.arabic.length > 140 ? `${daily.data.dua.arabic.slice(0, 140)}…` : daily.data.dua.arabic}
                </span>
                <span className="mt-1 block text-sm font-semibold">{daily.data.dua.title}</span>
              </button>
            )}
            {daily.data && (daily.data.dua.reference || daily.data.dua.source) && (
              <p className="mt-2 text-xs text-[#C8D2DC]">
                Source: <span className="text-[#F5D27A]">{arabicRef(daily.data.dua.reference || daily.data.dua.source || '', lang)}</span>
              </p>
            )}
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}

/** A ref that survives renders without triggering them (useRef with a stable identity for effects). */
function useMemoRef<T>(initial: T) {
  return useMemo(() => ({ current: initial }), []); // eslint-disable-line react-hooks/exhaustive-deps
}
