/**
 * Hisn al-Muslim (Fortress of the Muslim, by Sa'id ibn Wahf al-Qahtani) from HisnMuslim.com:
 * 132 chapters, 267 adhkar with Arabic, transliteration, English, repeat count and audio.
 * The text is republished as given, with one exception: wherever a dhikr quotes the Quran
 * (marked ﴿…﴾ in the book), the verses are shown from our verified Quran text, never retyped.
 */
import { Fragment, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import type { QuranAyah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { splitBasmala } from '../home/MushafView.tsx';

/** One Quran passage: surah s, ayah a (to b), or words w[0]..w[1] of a single ayah. */
export interface QuranRef {
  s: number;
  a: number;
  b?: number;
  w?: [number, number];
}
export interface HisnItem {
  id: number;
  c: number;
  ar: string;
  tr: string;
  en: string;
  r: number;
  au: string;
  q?: QuranRef[][];
}
export interface HisnChapter {
  id: number;
  en: string;
  ar: string;
  au: string;
  items: number[];
}
export interface HisnData {
  source: string;
  chapters: HisnChapter[];
  items: HisnItem[];
}

export const HISN_CREDIT = 'Hisn al-Muslim (Fortress of the Muslim) by Sa‘id ibn Wahf al-Qahtani — text, translation and audio from HisnMuslim.com';
export const HISN_URL = 'https://www.hisnmuslim.com/';

/** Daily Adhkar sets → Hisn al-Muslim chapters. */
export const HISN_SETS: Record<string, number[]> = {
  morning: [27],
  evening: [27],
  after_prayer: [25],
  sleep: [28, 29, 30, 31, 1],
  travel: [95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105],
  home: [10, 11, 2, 3, 5, 69, 70, 47, 48, 81],
  dhikr: [130, 131, 129, 107, 84, 85],
  protection: [45, 128, 88, 125, 39, 40, 126, 122, 94],
};

let loading: Promise<HisnData> | null = null;
export function loadHisn(): Promise<HisnData> {
  loading ??= import('../../data/hisn-muslim.json').then((m) => m.default as unknown as HisnData);
  return loading;
}
export function useHisn() {
  const [data, setData] = useState<HisnData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadHisn()
      .then((d) => alive && setData(d))
      .catch(() => alive && setError('The adhkar could not be loaded. Please try again.'));
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}

/**
 * Word timings of the recitations, made by aligning each recording with its text
 * (two independent models; only words on which both agree are kept). Per dhikr id, a flat list of
 * [part, word, startMs, endMs]: part = piece of the text split at its {{qN}} passages, word = index
 * among that piece's words that contain Arabic letters (see `isWord`).
 */
export type HisnTimings = Record<string, number[]>;
let timingsLoading: Promise<HisnTimings> | null = null;
export function useHisnTimings() {
  const [timings, setTimings] = useState<HisnTimings | null>(null);
  useEffect(() => {
    let alive = true;
    timingsLoading ??= import('../../data/hisn-timings.json').then((m) => m.default as unknown as HisnTimings);
    timingsLoading.then((t) => alive && setTimings(t)).catch(() => {
      timingsLoading = null; // the recitation still plays, without highlighting
    });
    return () => {
      alive = false;
    };
  }, []);
  return timings;
}
/** The word being recited at `ms` as "part:word", or null in a pause or where no timing was verified. */
export function wordAt(t: number[] | undefined, ms: number): string | null {
  if (!t) return null;
  let lo = 0;
  let hi = t.length / 4 - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (ms < t[mid * 4 + 2]) hi = mid - 1;
    else if (ms >= t[mid * 4 + 3]) lo = mid + 1;
    else return `${t[mid * 4]}:${t[mid * 4 + 1]}`;
  }
  return null;
}
const isWord = (s: string) => /[\u0621-\u063A\u0641-\u064A\u0671]/.test(s);

/** Text with each word in its own element, so the recited one can be lit without moving the line. */
export function Words({ text, part, from = 0, active, gold = false }: { text: string; part: number; from?: number; active: string | null; gold?: boolean }) {
  const lit = gold
    ? 'bg-[#E9C46A]/20 text-[#FFC629] [text-shadow:0_0_20px_rgba(255,198,41,0.6)]'
    : 'bg-[#10B981]/30 text-[#6EE7B7] [text-shadow:0_0_18px_rgba(52,211,153,0.75)]';
  let n = from;
  return (
    <>
      {text.split(/(\s+)/).map((w, i) => {
        if (!isWord(w)) return w;
        const on = active === `${part}:${n++}`;
        return (
          <span key={i} data-reciting={on || undefined} className={`rounded-md transition-colors duration-150 ${on ? lit : ''}`}>
            {w}
          </span>
        );
      })}
    </>
  );
}
const countWords = (text: string) => text.split(/\s+/).filter(isWord).length;

/** The Arabic without the Quran passages, for short previews in lists. */
export const previewArabic = (ar: string) => ar.replace(/﴿\{\{q\d+\}\}﴾/g, '﴿…﴾');

const surahCache = new Map<number, Promise<QuranAyah[]>>();
function surahAyahs(n: number) {
  let p = surahCache.get(n);
  if (!p) {
    p = api.getSurahAyahs(n).then((r) => r.ayahs);
    surahCache.set(n, p);
    p.catch(() => surahCache.delete(n));
  }
  return p;
}

const arNum = (n: number) => n.toLocaleString('ar-EG');

/** Verified words for one reference, as [ayah number, text] pairs. */
async function resolve(ref: QuranRef): Promise<[number, string][]> {
  const ayahs = await surahAyahs(ref.s);
  const out: [number, string][] = [];
  for (let n = ref.a; n <= (ref.b ?? ref.a); n += 1) {
    const ayah = ayahs.find((x) => x.ayahNumber === n);
    if (!ayah) continue;
    let words = splitBasmala(ayah).rest;
    if (ref.w) words = (ayah.words ?? []).filter((w) => w.wordPosition >= ref.w![0] && w.wordPosition <= ref.w![1]);
    out.push([n, words.length ? words.map((w) => w.tokenCanonical).join(' ') : ayah.textCanonical]);
  }
  return out;
}

/** A Quran passage drawn from our verified text, with ayah numbers. */
function VerifiedPassage({ refs, part, active, gold }: { refs: QuranRef[]; part: number; active: string | null; gold: boolean }) {
  const [parts, setParts] = useState<{ ref: QuranRef; ayahs: [number, string][] }[] | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(refs);
  useEffect(() => {
    let alive = true;
    setParts(null);
    Promise.all(refs.map(async (ref) => ({ ref, ayahs: await resolve(ref) })))
      .then((p) => alive && setParts(p))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (failed) return <span className="text-base text-[#9FB0C2]">[{refs.map((r) => `${r.s}:${r.a}${r.b ? `–${r.b}` : ''}`).join(', ')}]</span>;
  if (!parts) return <span className="inline-block h-6 w-24 animate-pulse rounded bg-white/10 align-middle" aria-label="Loading the verses" />;
  let count = 0;
  return (
    <span className="text-[#FDE9B0]" title={`Quran ${refs.map((r) => `${r.s}:${r.a}${r.b ? `–${r.b}` : ''}`).join(', ')} — verified text`}>
      {parts.map(({ ref, ayahs }) =>
        ayahs.map(([n, text]) => {
          const from = count;
          count += countWords(text);
          return (
          <Fragment key={`${ref.s}:${n}`}>
            <Words text={text} part={part} from={from} active={active} gold={gold} />
            {!ref.w && (
              <span className="mx-1 inline-flex h-[1.35em] min-w-[1.35em] items-center justify-center rounded-full border border-[#D4AF6A]/70 px-1 align-middle text-[0.55em] text-[#F5D27A]" aria-label={`Ayah ${n}`}>
                {arNum(n)}
              </span>
            )}{' '}
          </Fragment>
          );
        }),
      )}
    </span>
  );
}

/** The Arabic of a dhikr, with its Quran passages from the verified text; `active` is the recited word. */
export function HisnArabic({ ar, q, active = null, gold = false }: { ar: string; q?: QuranRef[][]; active?: string | null; gold?: boolean }) {
  const parts = ar.split(/\{\{q(\d+)\}\}/);
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <VerifiedPassage key={i} refs={q?.[Number(p)] ?? []} part={i} active={active} gold={gold} /> : <Words key={i} text={p} part={i} active={active} gold={gold} />))}
    </>
  );
}

// ---------- chapter picker ----------

const GROUPS: { en: string; ar: string; ids: number[] }[] = [
  { en: 'Day & night', ar: 'اليوم والليلة', ids: [27, 1, 28, 29, 30, 31, 2, 3, 4, 5, 6, 7, 10, 11] },
  { en: 'Purification & prayer', ar: 'الطهارة والصلاة', ids: [8, 9, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 32, 33, 42] },
  { en: 'Worry & protection', ar: 'الهم والتحصين', ids: [34, 35, 36, 37, 38, 39, 40, 41, 43, 44, 45, 46, 88, 92, 94, 122, 124, 125, 126, 128] },
  { en: 'Family, illness & death', ar: 'الأسرة والمرض والموت', ids: [47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60] },
  { en: 'Weather & nature', ar: 'الطقس والطبيعة', ids: [61, 62, 63, 64, 65, 66, 67, 110, 111] },
  { en: 'Food & fasting', ar: 'الطعام والصيام', ids: [68, 69, 70, 71, 72, 73, 74, 75, 76] },
  { en: 'People & manners', ar: 'الناس والآداب', ids: [77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 89, 90, 91, 93, 106, 108, 109, 112, 113, 114, 123, 132] },
  { en: 'Travel', ar: 'السفر', ids: [95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105] },
  { en: 'Hajj & Umrah', ar: 'الحج والعمرة', ids: [115, 116, 117, 118, 119, 120, 121, 127] },
  { en: 'Remembrance & repentance', ar: 'الذكر والتوبة', ids: [130, 131, 129, 107] },
];
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[ً-ٰٟ̀-ͯ]/g, '');

export function ChapterPicker({ chapters, value, onChange, lang }: { chapters: HisnChapter[]; value: number; onChange: (id: number) => void; lang: string }) {
  const ar = lang === 'ar';
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const byId = new Map(chapters.map((c) => [c.id, c]));
  const current = byId.get(value);
  const groups = [...GROUPS, { en: 'More', ar: 'أخرى', ids: chapters.map((c) => c.id).filter((id) => !GROUPS.some((g) => g.ids.includes(id))) }].filter((g) => g.ids.length);
  // Reading order: the book's order inside the themed groups.
  const order = groups.flatMap((g) => g.ids);
  const pos = order.indexOf(value);
  const num = (n: number) => (ar ? n.toLocaleString('ar-EG') : String(n));
  const title = (c: HisnChapter) => (ar ? c.ar : c.en);

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const down = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  const nq = norm(q.trim());
  const shown = groups
    .map((g, gi) => ({ ...g, gi, list: g.ids.map((id) => byId.get(id)).filter((c): c is HisnChapter => Boolean(c)).filter((c) => !nq || norm(c.en).includes(nq) || norm(c.ar).includes(nq) || String(c.id) === nq) }))
    .filter((g) => (group === null || g.gi === group || nq) && g.list.length);
  const pick = (id: number) => {
    onChange(id);
    setOpen(false);
    setQ('');
  };
  const step = (d: number) => {
    const next = order[pos + d];
    if (next) onChange(next);
  };

  return (
    <div ref={box} className="relative mb-4" data-no-translate>
      <div className="flex items-stretch gap-2">
        <button type="button" onClick={() => step(-1)} disabled={pos <= 0} aria-label={ar ? 'الباب السابق' : 'Previous chapter'} title={ar ? 'الباب السابق' : 'Previous chapter'} className="flex w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white transition hover:border-[#D4AF6A]/60 disabled:opacity-30">
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl border px-3 py-2 text-start transition ${open ? 'border-[#34D399]/70 bg-[#10B981]/10' : 'border-[#D4AF6A]/40 bg-[#07111F] hover:border-[#D4AF6A]/80'}`}
        >
          <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/60 bg-[#D4AF6A]/10 px-1 text-xs font-semibold tabular-nums text-[#F5D27A]">{current ? num(current.id) : '–'}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-white">{current ? title(current) : ''}</span>
            <span className="block truncate text-xs text-[#9FB0C2]">
              {ar ? `${num(current?.items.length ?? 0)} ذكر · ${num(chapters.length)} بابًا` : `${current?.items.length ?? 0} adhkar · ${chapters.length} chapters`}
            </span>
          </span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-[#F5D27A] transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => step(1)} disabled={pos < 0 || pos >= order.length - 1} aria-label={ar ? 'الباب التالي' : 'Next chapter'} title={ar ? 'الباب التالي' : 'Next chapter'} className="flex w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white transition hover:border-[#D4AF6A]/60 disabled:opacity-30">
          <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </button>
      </div>

      {open && (
        <div role="dialog" aria-label={ar ? 'اختر بابًا' : 'Choose a chapter'} className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-[#0A1824] shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
          <div className="border-b border-white/10 p-3">
            <label className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#07111F] px-3 py-2 focus-within:border-[#34D399]/70">
              <Search className="h-4 w-4 shrink-0 text-[#9FB0C2]" aria-hidden="true" />
              <input
                ref={search}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={ar ? 'ابحث في الأبواب… (السفر، المطر، الهم)' : 'Search chapters… (travel, rain, worry, sleep)'}
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-[#7F8FA3] focus:outline-none"
              />
              {q && (
                <button type="button" onClick={() => setQ('')} aria-label={ar ? 'مسح' : 'Clear'} className="text-[#9FB0C2] hover:text-white">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </label>
            {!nq && (
              <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
                {[{ gi: null as number | null, label: ar ? 'الكل' : 'All' }, ...groups.map((g, gi) => ({ gi: gi as number | null, label: ar ? g.ar : g.en }))].map((g) => (
                  <button
                    key={String(g.gi)}
                    type="button"
                    onClick={() => setGroup(g.gi)}
                    className={`shrink-0 rounded-full border px-3 py-1 text-xs transition ${group === g.gi ? 'border-[#34D399]/70 bg-[#10B981]/20 text-white' : 'border-white/15 text-[#C8D2DC] hover:border-[#D4AF6A]/60'}`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="max-h-[min(60vh,460px)] overflow-y-auto p-2 [scrollbar-width:thin]">
            {!shown.length && <p className="py-8 text-center text-sm text-[#9FB0C2]">{ar ? 'لا يوجد باب بهذا الاسم.' : 'No chapter matches your search.'}</p>}
            {shown.map((g) => (
              <section key={g.gi} className="mb-2">
                <h3 className="sticky top-0 z-10 bg-[#0A1824]/95 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#E9C46A]">
                  {ar ? g.ar : g.en} <span className="font-normal text-[#7F8FA3]">· {num(g.list.length)}</span>
                </h3>
                <ul className="grid gap-1 sm:grid-cols-2">
                  {g.list.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => pick(c.id)}
                        aria-current={c.id === value ? 'true' : undefined}
                        className={`flex w-full items-start gap-2.5 rounded-xl border px-2.5 py-2 text-start transition ${c.id === value ? 'border-[#34D399]/70 bg-[#10B981]/15' : 'border-transparent hover:border-[#D4AF6A]/40 hover:bg-white/[0.04]'}`}
                      >
                        <span className="mt-0.5 flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.06] px-1 text-[11px] tabular-nums text-[#C8D2DC]">{num(c.id)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm leading-snug text-white">{title(c)}</span>
                          {!ar && (
                            <span lang="ar" dir="rtl" className="mt-0.5 inline-block max-w-full truncate align-top font-quran text-xs text-[#9FB0C2]">
                              {c.ar}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 shrink-0 text-[11px] tabular-nums text-[#9FB0C2]">{num(c.items.length)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
