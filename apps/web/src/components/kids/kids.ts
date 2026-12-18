/**
 * Children's Quran learning: the lessons, what the child has done (kept in this browser only), points, levels and badges,
 * and the player that recites one word, one ayah or a whole surah. Example words come from our verified text
 * (kids/make_examples.py); their sound is cut out of the recitation by its word times, never made by a computer voice.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiscoverWordTimings, QuranAyah } from '@quran-reels/shared-types';
import { api, pickRecording } from '../../services/api.ts';
import { useLocalState } from '../site/PageKit.tsx';
import EXAMPLES from './examples.json';

export type Two = [string, string];
export type Example = [surah: number, ayah: number, wordId: number, word: string];
export const examplesOf = (key: string) => ((EXAMPLES as unknown as Record<string, Example[]>)[key] ?? []);

// ---------- lessons ----------
/** Letter, its name, how it sounds. */
export const LETTERS: { ch: string; name: Two; sound: Two; alone?: boolean }[] = [
  { ch: 'ا', name: ['Alif', 'ألف'], sound: ['Holds a long “aa”, or carries the hamza', 'يمدّ الفتحة أو يحمل الهمزة'], alone: true },
  { ch: 'ب', name: ['Ba', 'باء'], sound: ['Like b in “book”', 'من الشفتين'] },
  { ch: 'ت', name: ['Ta', 'تاء'], sound: ['A light t', 'طرف اللسان، خفيفة'] },
  { ch: 'ث', name: ['Tha', 'ثاء'], sound: ['Like th in “three”', 'طرف اللسان بين الأسنان'] },
  { ch: 'ج', name: ['Jeem', 'جيم'], sound: ['Like j in “jam”', 'وسط اللسان'] },
  { ch: 'ح', name: ['Haa', 'حاء'], sound: ['A breathy h from the middle of the throat', 'من وسط الحلق'] },
  { ch: 'خ', name: ['Khaa', 'خاء'], sound: ['Like ch in the Scottish “loch”', 'من أدنى الحلق، مفخّمة'] },
  { ch: 'د', name: ['Dal', 'دال'], sound: ['A light d', 'طرف اللسان'], alone: true },
  { ch: 'ذ', name: ['Dhal', 'ذال'], sound: ['Like th in “this”', 'طرف اللسان بين الأسنان'], alone: true },
  { ch: 'ر', name: ['Ra', 'راء'], sound: ['A lightly tapped r', 'طرف اللسان'], alone: true },
  { ch: 'ز', name: ['Zay', 'زاي'], sound: ['Like z in “zoo”', 'طرف اللسان مع صفير'], alone: true },
  { ch: 'س', name: ['Seen', 'سين'], sound: ['Like s in “sun”', 'طرف اللسان مع صفير'] },
  { ch: 'ش', name: ['Sheen', 'شين'], sound: ['Like sh in “ship”', 'وسط اللسان'] },
  { ch: 'ص', name: ['Saad', 'صاد'], sound: ['A heavy s, with a full mouth', 'مثل السين مفخّمة'] },
  { ch: 'ض', name: ['Daad', 'ضاد'], sound: ['A heavy d, from the side of the tongue', 'حافة اللسان، مفخّمة'] },
  { ch: 'ط', name: ['Taa', 'طاء'], sound: ['A heavy t, with a full mouth', 'مثل التاء مفخّمة'] },
  { ch: 'ظ', name: ['Zaa', 'ظاء'], sound: ['A heavy th, as in “this”', 'مثل الذال مفخّمة'] },
  { ch: 'ع', name: ['Ayn', 'عين'], sound: ['A voiced sound from the middle of the throat', 'من وسط الحلق'] },
  { ch: 'غ', name: ['Ghayn', 'غين'], sound: ['Like gargling softly', 'من أدنى الحلق، مفخّمة'] },
  { ch: 'ف', name: ['Fa', 'فاء'], sound: ['Like f in “fish”', 'الشفة السفلى مع الأسنان'] },
  { ch: 'ق', name: ['Qaf', 'قاف'], sound: ['A heavy k, from the back of the tongue', 'أقصى اللسان، مفخّمة'] },
  { ch: 'ك', name: ['Kaf', 'كاف'], sound: ['Like k in “kite”', 'أقصى اللسان، خفيفة'] },
  { ch: 'ل', name: ['Lam', 'لام'], sound: ['Like l in “lamp”', 'طرف اللسان'] },
  { ch: 'م', name: ['Meem', 'ميم'], sound: ['Like m in “moon”', 'من الشفتين'] },
  { ch: 'ن', name: ['Noon', 'نون'], sound: ['Like n in “nose”', 'طرف اللسان'] },
  { ch: 'ه', name: ['Ha', 'هاء'], sound: ['Like h in “hat”', 'من أقصى الحلق'] },
  { ch: 'و', name: ['Waw', 'واو'], sound: ['Like w in “water”', 'بضمّ الشفتين'], alone: true },
  { ch: 'ي', name: ['Ya', 'ياء'], sound: ['Like y in “yes”', 'وسط اللسان'] },
];
export const PER_LESSON = 4;

export interface Step {
  title: Two;
  text: Two;
  /** What to look for, written on three letters. */
  show: string[];
}
export const QAIDA: Step[] = [
  { title: ['Fatha', 'الفتحة'], text: ['A small line above the letter. Say a short “a”.', 'خط صغير فوق الحرف، ينطق الحرف مفتوحًا.'], show: ['بَ', 'تَ', 'سَ'] },
  { title: ['Kasra', 'الكسرة'], text: ['A small line below the letter. Say a short “i”.', 'خط صغير تحت الحرف، ينطق الحرف مكسورًا.'], show: ['بِ', 'تِ', 'سِ'] },
  { title: ['Damma', 'الضمة'], text: ['A small waw above the letter. Say a short “u”.', 'واو صغيرة فوق الحرف، ينطق الحرف مضمومًا.'], show: ['بُ', 'تُ', 'سُ'] },
  { title: ['Tanween', 'التنوين'], text: ['The mark is written twice. Say “an”, “in” or “un” at the end of the word.', 'حركتان في آخر الكلمة، تُنطق بعدهما نون ساكنة.'], show: ['بًا', 'بٍ', 'بٌ'] },
  { title: ['Sukun', 'السكون'], text: ['A small circle: the letter has no vowel. Join it to the letter before it.', 'دائرة صغيرة: الحرف بلا حركة، ويوصل بما قبله.'], show: ['أَبْ', 'أَتْ', 'أَسْ'] },
  { title: ['Long vowels', 'حروف المد'], text: ['Alif, waw and ya make the vowel long: “aa”, “oo”, “ee”. Hold it for two counts.', 'الألف والواو والياء تطيل الحركة بمقدار حركتين.'], show: ['بَا', 'بُو', 'بِي'] },
  { title: ['Soft letters', 'حرفا اللين'], text: ['Waw or ya with sukun after a fatha: say “aw” or “ay”, softly.', 'الواو أو الياء الساكنة بعد فتح، تُنطق بلين.'], show: ['بَوْ', 'بَيْ', 'سَوْ'] },
  { title: ['Shadda', 'الشدّة'], text: ['The letter is said twice: first with sukun, then with its vowel.', 'يُنطق الحرف مرتين: ساكنًا ثم متحركًا.'], show: ['بَّ', 'بِّ', 'بُّ'] },
  { title: ['Small alif', 'الألف الصغيرة'], text: ['A small alif above the letter is read long, like a full alif.', 'ألف صغيرة فوق الحرف، تُمدّ مثل الألف.'], show: ['بَٰ', 'مَٰ', 'هَٰ'] },
  { title: ['Whole words', 'كلمات كاملة'], text: ['Now put it all together. Read each word slowly, then listen.', 'اجمع ما تعلمته: اقرأ كل كلمة ببطء ثم استمع.'], show: [] },
];
export const TAJWEED: Step[] = [
  { title: ['Ghunnah', 'الغنّة'], text: ['Noon or meem with shadda: hum through the nose for two counts.', 'النون والميم المشدّدتان: غنّة من الأنف بمقدار حركتين.'], show: ['نَّ', 'مَّ'] },
  { title: ['Qalqalah', 'القلقلة'], text: ['The letters ق ط ب ج د with sukun: let the sound bounce a little.', 'حروف «قطب جد» إذا سكنت اضطرب صوتها قليلًا.'], show: ['قْ', 'طْ', 'بْ', 'جْ', 'دْ'] },
  { title: ['The long madd', 'المدّ الزائد'], text: ['A wave above the letter: hold the vowel longer than two counts.', 'علامة المدّ فوق الحرف: يُمدّ أكثر من حركتين.'], show: ['آ'] },
  { title: ['Iqlab', 'الإقلاب'], text: ['A small meem before ب: the noon turns into a meem, with a hum.', 'ميم صغيرة قبل الباء: تُقلب النون ميمًا مع الغنّة.'], show: ['نۢب'] },
  { title: ['Sun letters', 'اللام الشمسية'], text: ['The lam of “al” is not said; the next letter is doubled.', 'لا تُنطق لام التعريف، ويُشدّد الحرف بعدها.'], show: [] },
  { title: ['Moon letters', 'اللام القمرية'], text: ['The lam of “al” is said clearly, with sukun.', 'تُنطق لام التعريف ساكنة واضحة.'], show: [] },
];
/** Reading lessons: one short surah each. */
export const READING = [1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 103];
/** Surahs to memorise and to practise. */
export const SURAHS = [1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 104, 103, 102, 97];

export type ModuleKey = 'alphabet' | 'qaida' | 'reading' | 'tajweed';
export const MODULES: { key: ModuleKey; name: Two; count: number }[] = [
  { key: 'alphabet', name: ['Arabic Alphabet', 'الحروف العربية'], count: LETTERS.length / PER_LESSON },
  { key: 'qaida', name: ['Noorani Qaida', 'القاعدة النورانية'], count: QAIDA.length },
  { key: 'reading', name: ['Quran Reading', 'قراءة القرآن'], count: READING.length },
  { key: 'tajweed', name: ['Tajweed Basics', 'أساسيات التجويد'], count: TAJWEED.length },
];
export const LESSONS = MODULES.reduce((n, m) => n + m.count, 0);
export const moduleOf = (k: string | null) => MODULES.find((m) => m.key === k);

// ---------- what the child has done ----------
export interface Day {
  lessons?: number;
  practice?: number;
  ayahs?: number;
  games?: number;
}
export interface Child {
  name: string;
  girl?: boolean;
  /** "alphabet-1" … */
  lessons: string[];
  /** Surah → ayahs known by heart. */
  ayahs: Record<string, number[]>;
  practice: number[];
  games: Record<string, number>;
  days: Record<string, Day>;
  /** Ayahs a day, set by the parent. */
  goal: number;
  /** Lessons open one after the other. */
  ordered?: boolean;
  /** Set when the surahs marked on the old page were taken over. */
  moved?: boolean;
}
export const NEW: Child = { name: '', lessons: [], ayahs: {}, practice: [], games: {}, days: {}, goal: 5 };
/** The day where the child is, not in Greenwich. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const AYAHS: Record<number, number> = { 1: 7, 114: 6, 113: 5, 112: 4, 111: 5, 110: 3, 109: 6, 108: 3, 107: 7, 106: 4, 105: 5, 104: 9, 103: 3, 102: 8, 97: 5 };
export const LEVELS: [number, Two][] = [
  [0, ['New Learner', 'متعلّم جديد']],
  [60, ['Letter Explorer', 'مستكشف الحروف']],
  [160, ['Word Reader', 'قارئ الكلمات']],
  [320, ['Quran Learner', 'متعلّم القرآن']],
  [550, ['Ayah Reader', 'قارئ الآيات']],
  [850, ['Surah Friend', 'صديق السور']],
  [1200, ['Tajweed Star', 'نجم التجويد']],
  [1600, ['Quran Star', 'نجم القرآن']],
];
export const POINTS = { lesson: 20, ayah: 5, practice: 10, badge: 30 };

export interface Badge {
  key: string;
  name: Two;
  text: Two;
  have: number;
  need: number;
}

export function summary(c: Child) {
  const done = (m: ModuleKey) => c.lessons.filter((l) => l.startsWith(`${m}-`)).length;
  const known = (s: number) => c.ayahs[s]?.length ?? 0;
  const surahs = SURAHS.filter((s) => known(s) >= AYAHS[s]);
  const ayahs = Object.values(c.ayahs).reduce((n, a) => n + a.length, 0);
  const active = (d: Day | undefined) => Boolean(d && (d.lessons || d.practice || d.ayahs || d.games));
  // Days in a row up to today, or up to yesterday while today has not begun.
  let streak = 0;
  const day = new Date();
  if (!active(c.days[dayKey(day)])) day.setDate(day.getDate() - 1);
  while (active(c.days[dayKey(day)])) {
    streak += 1;
    day.setDate(day.getDate() - 1);
  }
  let best = 0;
  let run = 0;
  let before = 0;
  for (const k of Object.keys(c.days).filter((x) => active(c.days[x])).sort()) {
    const t = Math.round(Date.parse(k) / 864e5);
    run = t === before + 1 ? run + 1 : 1;
    before = t;
    best = Math.max(best, run);
  }
  const perfect = Object.values(c.games).filter((s) => s >= 5).length;
  const badges: Badge[] = [
    { key: 'first', name: ['First Step', 'الخطوة الأولى'], text: ['Finish your first lesson', 'أكمل درسك الأول'], have: c.lessons.length, need: 1 },
    { key: 'letters', name: ['Letter Hero', 'بطل الحروف'], text: ['Finish the Arabic alphabet', 'أكمل الحروف العربية'], have: done('alphabet'), need: MODULES[0].count },
    { key: 'qaida', name: ['Qaida Reader', 'قارئ القاعدة'], text: ['Finish the Noorani Qaida', 'أكمل القاعدة النورانية'], have: done('qaida'), need: MODULES[1].count },
    { key: 'reader', name: ['Quran Reader', 'قارئ القرآن'], text: ['Finish all reading lessons', 'أكمل دروس القراءة'], have: done('reading'), need: MODULES[2].count },
    { key: 'surah', name: ['First Surah', 'أول سورة'], text: ['Memorise one surah', 'احفظ سورة واحدة'], have: surahs.length, need: 1 },
    { key: 'surahs', name: ['Five Surahs', 'خمس سور'], text: ['Memorise five surahs', 'احفظ خمس سور'], have: surahs.length, need: 5 },
    { key: 'practice', name: ['Good Listener', 'المستمع الجيد'], text: ['Practise five surahs', 'تدرّب على خمس سور'], have: c.practice.length, need: 5 },
    { key: 'games', name: ['Game Champion', 'بطل الألعاب'], text: ['Get 5 out of 5 in two games', 'احصل على ٥ من ٥ في لعبتين'], have: perfect, need: 2 },
    { key: 'three', name: ['Three Days', 'ثلاثة أيام'], text: ['Learn three days in a row', 'تعلّم ثلاثة أيام متتالية'], have: best, need: 3 },
    { key: 'week', name: ['Whole Week', 'أسبوع كامل'], text: ['Learn seven days in a row', 'تعلّم سبعة أيام متتالية'], have: best, need: 7 },
  ].map((b) => ({ ...b, name: b.name as Two, text: b.text as Two, have: Math.min(b.have, b.need) }));
  const won = badges.filter((b) => b.have >= b.need).length;
  const points = c.lessons.length * POINTS.lesson + ayahs * POINTS.ayah + c.practice.length * POINTS.practice + won * POINTS.badge;
  const level = LEVELS.filter(([from]) => points >= from).length;
  const part = (c.lessons.length / LESSONS + surahs.length / SURAHS.length + c.practice.length / SURAHS.length + won / badges.length) / 4;
  const t = c.days[dayKey()] ?? {};
  const today = [(t.lessons ?? 0) > 0, (t.practice ?? 0) > 0, (t.ayahs ?? 0) >= c.goal, (t.games ?? 0) > 0];
  return { done, known, surahs, ayahs, streak, badges, won, points, level, percent: Math.round(part * 100), today };
}

/** The first lesson not done yet: the module in progress first. */
export function nextLesson(c: Child): { module: ModuleKey; lesson: number } | null {
  for (const m of MODULES) for (let i = 1; i <= m.count; i += 1) if (!c.lessons.includes(`${m.key}-${i}`)) return { module: m.key, lesson: i };
  return null;
}

export function useChild() {
  const [child, set] = useLocalState<Child>('qs.kids.child', NEW);
  // The page before this one kept a list of learned surahs.
  useEffect(() => {
    if (child.moved) return;
    let old: number[] = [];
    try {
      old = JSON.parse(localStorage.getItem('qs.kids.learned') ?? '[]') as number[];
    } catch {
      /* unreadable: nothing to take over */
    }
    const ayahs = Object.fromEntries(old.filter((s) => AYAHS[s]).map((s) => [s, Array.from({ length: AYAHS[s] }, (_, i) => i + 1)]));
    set((c) => ({ ...c, moved: true, ayahs: { ...ayahs, ...c.ayahs } }));
  }, [child.moved, set]);

  const count = (c: Child, k: keyof Day, n = 1): Child => {
    const d = c.days[dayKey()] ?? {};
    const days = { ...c.days, [dayKey()]: { ...d, [k]: Math.max(0, (d[k] ?? 0) + n) } };
    return { ...c, days: Object.fromEntries(Object.entries(days).sort().slice(-120)) };
  };
  return {
    child,
    set,
    finish: (m: ModuleKey, i: number) => set((c) => count({ ...c, lessons: [...new Set([...c.lessons, `${m}-${i}`])] }, 'lessons')),
    practised: (s: number) => set((c) => count({ ...c, practice: [...new Set([...c.practice, s])] }, 'practice')),
    know: (s: number, a: number) =>
      set((c) => {
        const had = c.ayahs[s] ?? [];
        const has = had.includes(a);
        return count({ ...c, ayahs: { ...c.ayahs, [s]: has ? had.filter((x) => x !== a) : [...had, a].sort((x, y) => x - y) } }, 'ayahs', has ? -1 : 1);
      }),
    played: (game: string, score: number) => set((c) => count({ ...c, games: { ...c.games, [game]: Math.max(c.games[game] ?? 0, score) } }, 'games')),
  };
}

// ---------- text ----------
export interface KidAyah {
  n: number;
  words: { id: number; text: string }[];
}
/** The ayahs of a surah, the Bismillah of its first ayah apart. */
export function useKidSurah(surah: number | null) {
  const [got, setGot] = useState<{ surah: number; bismillah: string; ayahs: KidAyah[] } | null>(null);
  const [failed, setFailed] = useState(0);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!surah) return;
    let alive = true;
    setFailed(0);
    loadSurah(surah)
      .then((x) => alive && setGot(x))
      .catch(() => alive && setFailed(surah));
    return () => {
      alive = false;
    };
  }, [surah, attempt]);
  return { text: got?.surah === surah ? got : null, failed: failed === surah, retry: () => setAttempt((a) => a + 1) };
}
export async function loadSurah(surah: number) {
  const { ayahs } = await api.getSurahAyahs(surah);
  const lead = surah === 1 || surah === 9 ? 0 : 4;
  const words = (a: QuranAyah) => a.words.slice(a.ayahNumber === 1 ? lead : 0).map((w) => ({ id: w.id, text: w.tokenCanonical }));
  return {
    surah,
    bismillah: lead ? ayahs[0].words.slice(0, lead).map((w) => w.tokenCanonical).join(' ') : '',
    ayahs: ayahs.map((a) => ({ n: a.ayahNumber, words: words(a) })),
  };
}

// ---------- the letters' own sounds ----------
/** Recorded by Makni Bassem for GCompris (KDE), GPL: public/kids/letters/CREDITS.txt. */
let letterEl: HTMLAudioElement | null = null;
/** Says the letter's name. Call it straight from the tap: phones play sound only then. */
export function sayLetter(ch: string) {
  const code = (ch === 'ا' ? 0x623 : ch.codePointAt(0)!).toString(16).toUpperCase().padStart(4, '0');
  letterEl ??= new Audio();
  letterEl.pause();
  letterEl.src = `/kids/letters/U${code}.mp3`;
  letterEl.currentTime = 0;
  void letterEl.play().catch(() => undefined);
}

// ---------- sound ----------
const RECITER = 'ar.alafasy.hafs';
export interface Sound {
  /** What is being said, to light it up: "w<word id>", "a<surah>:<ayah>" or "s<surah>". */
  key: string | null;
  /** The word being recited. */
  word: number | null;
  /** The ayah being recited. */
  ayah: number | null;
  loading: boolean;
  failed: boolean;
  /** Repetitions still to come, this one included. */
  left: number;
  word1: (surah: number, wordId: number) => void;
  ayah1: (surah: number, ayah: number, times?: number) => void;
  surah1: (surah: number) => void;
  /** Ayahs of a surah, one after the other: key "r<surah>:<from>". */
  range: (surah: number, from: number, to: number) => void;
  /** Two words that meet: key "w<first word id>". */
  words: (surah: number, first: number, last: number) => void;
  setRate: (rate: number) => void;
  stop: () => void;
}

/** Recites a piece of a surah: the recording is the one of the Listen page, the piece is found by its word times. */
export function useSound(): Sound {
  const [el] = useState(() => new Audio());
  const [state, setState] = useState({ key: null as string | null, word: null as number | null, ayah: null as number | null, loading: false, failed: false, left: 0 });
  const now = useRef({ call: 0, from: 0, to: 0, left: 0, words: [] as DiscoverWordTimings['words'], loaded: 0, fallback: null as string | null, unlocked: false });

  const stop = useCallback(() => {
    now.current.call += 1;
    el.pause();
    setState({ key: null, word: null, ayah: null, loading: false, failed: false, left: 0 });
  }, [el]);

  useEffect(() => {
    let raf = 0;
    const follow = () => {
      const n = now.current;
      const ms = el.currentTime * 1000;
      if (!el.seeking && ms >= n.to) {
        if (n.left > 1) {
          n.left -= 1;
          el.currentTime = n.from / 1000;
          setState((s) => ({ ...s, left: n.left, word: null }));
        } else return stop();
      }
      const w = n.words.find((x) => ms >= x.startMs && ms < x.endMs);
      setState((s) => (s.word === (w?.wordId ?? null) ? s : { ...s, word: w?.wordId ?? null, ayah: w?.ayah ?? s.ayah }));
      raf = requestAnimationFrame(follow);
    };
    // The short silence that unlocks the player on iPhones is not what is being recited.
    const unlocking = () => el.src.endsWith('/kids/silence.mp3');
    const playing = () => {
      if (unlocking()) return;
      setState((s) => ({ ...s, loading: false }));
      cancelAnimationFrame(raf);
      follow();
    };
    const paused = () => cancelAnimationFrame(raf);
    const ended = () => !unlocking() && stop();
    el.addEventListener('playing', playing);
    el.addEventListener('pause', paused);
    el.addEventListener('ended', ended);
    return () => {
      now.current.call += 1;
      el.pause();
      cancelAnimationFrame(raf);
      el.removeEventListener('playing', playing);
      el.removeEventListener('pause', paused);
      el.removeEventListener('ended', ended);
    };
  }, [el, stop]);

  const start = async (key: string, surah: number, piece: (words: DiscoverWordTimings['words']) => [number, number] | null, times = 1) => {
    const n = now.current;
    const call = ++n.call;
    el.pause();
    // iPhones let a player sound only if it first played during the tap itself; the recording loads after it.
    if (!n.unlocked) {
      n.unlocked = true;
      n.loaded = 0;
      el.src = '/kids/silence.mp3';
      void el.play().catch(() => undefined);
    }
    setState({ key, word: null, ayah: null, loading: true, failed: false, left: times });
    const ready = (src: string) =>
      new Promise<void>((ok, no) => {
        const end = (f: () => void) => () => {
          el.removeEventListener('loadedmetadata', good);
          el.removeEventListener('error', bad);
          f();
        };
        const good = end(ok);
        const bad = end(() => no(new Error('audio')));
        el.addEventListener('loadedmetadata', good);
        el.addEventListener('error', bad);
        el.src = src;
        // iPhones load nothing until asked.
        el.load();
      });
    try {
      const [t, m] = await Promise.all([api.discover.wordTimings(RECITER, surah), n.loaded === surah ? null : api.discover.audio(RECITER, surah)]);
      if (call !== n.call) return;
      const p = piece(t.words);
      if (!p) throw new Error('no times');
      if (m) {
        const { url, fallback } = pickRecording(m);
        n.loaded = 0;
        await ready(url ?? '').catch(() => (fallback ? ready(fallback) : Promise.reject(new Error('audio'))));
        if (call !== n.call) return;
        n.loaded = surah;
      }
      n.words = t.words;
      [n.from, n.to] = p;
      n.left = times;
      el.currentTime = n.from / 1000;
      await el.play();
    } catch (e) {
      // A newer tap interrupts the one before it: not a failure.
      if (call === n.call && (e as DOMException).name !== 'AbortError') setState({ key: null, word: null, ayah: null, loading: false, failed: true, left: 0 });
    }
  };

  const lead = (s: number) => (s === 1 || s === 9 ? 0 : 4);
  return {
    ...state,
    stop,
    word1: (s, id) => void start(`w${id}`, s, (W) => {
      const w = W.find((x) => x.wordId === id);
      return w ? [w.startMs, w.endMs] : null;
    }),
    ayah1: (s, a, times = 1) => void start(`a${s}:${a}`, s, (W) => {
      const X = W.slice(lead(s)).filter((x) => x.ayah === a);
      return X.length ? [X[0].startMs, X[X.length - 1].endMs] : null;
    }, times),
    range: (s, a, b) => void start(`r${s}:${a}`, s, (W) => {
      const X = W.slice(lead(s)).filter((x) => x.ayah >= a && x.ayah <= b);
      return X.length ? [X[0].startMs, X[X.length - 1].endMs] : null;
    }),
    words: (s, first, last) => void start(`w${first}`, s, (W) => {
      const a = W.find((x) => x.wordId === first);
      const b = W.find((x) => x.wordId === last) ?? a;
      return a && b ? [a.startMs, b.endMs] : null;
    }),
    setRate: (r) => {
      el.defaultPlaybackRate = r;
      el.playbackRate = r;
    },
    surah1: (s) => void start(`s${s}`, s, (W) => (W.length ? [W[0].startMs, W[W.length - 1].endMs] : null)),
  };
}

export const shuffle = <T,>(a: readonly T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
export function useSummary(c: Child) {
  return useMemo(() => summary(c), [c]);
}
