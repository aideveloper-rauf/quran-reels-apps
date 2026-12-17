/**
 * Daily Adhkar: the sets of Hisn al-Muslim that fold out to their adhkar, the open dhikr in the shared gold frame
 * (components/duas/DuaReader.tsx), its repeat count, today's progress and a tasbeeh counter.
 * Favourites, progress and the tasbeeh counter stay in this browser only.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bed, Check, Circle, CircleCheck, Clock, Feather, Hand, Home, LayoutGrid, Library, Minus, Moon, Plane, Plus, Repeat, RotateCcw, Shield, Star, Sunrise, Target } from 'lucide-react';
import { Failed, Loading, PageShell, Panel, TileRow, todayKey, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { BAR, Board, FoldList, GREEN, ListPanel, ProgressLine, SearchBox } from '../components/site/Board.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import { DuaReader, PlayButton, titleOf } from '../components/duas/DuaReader.tsx';
import { HISN_ID_BASE, useDuaLibrary, type LibraryDua } from '../components/duas/library.ts';
import { useDuaPlayer } from '../components/duas/useDuaPlayer.ts';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import { ChapterPicker, HISN_CREDIT, HISN_SETS, HISN_URL, previewArabic, useHisn, type QuranRef } from '../components/adhkar/hisn.tsx';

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

export function useFavourites() {
  const [favs, setFavs] = useLocalState<Dua[]>('qs.duas.favourites', []);
  const isFav = (d: Dua) => favs.some((f) => f.id === d.id);
  const toggle = (d: Dua) => setFavs((list) => (list.some((f) => f.id === d.id) ? list.filter((f) => f.id !== d.id) : [d, ...list].slice(0, 200)));
  return { favs, isFav, toggle };
}

export async function shareDua(d: Dua) {
  const text = `${d.title}\n\n${d.arabic}\n\n${d.translation ?? ''}\n${d.reference || d.source ? `— ${d.reference || d.source}` : ''}\n\nQuran Studio`;
  try {
    if (navigator.share) await navigator.share({ title: d.title, text, url: location.href });
    else await navigator.clipboard.writeText(`${text}\n${location.href}`);
  } catch {
    /* cancelled */
  }
}

export const ADHKAR_TILES: Tile[] = [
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
export const DAILY_SETS = ['morning', 'evening', 'after_prayer', 'sleep'];

const IDS = ADHKAR_TILES.map((t) => t.key);

type DoneLog = Record<string, Record<string, number[]>>; // date -> category -> dua ids done

export function useDoneLog() {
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

export function TasbeehCounter() {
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

interface AdhkarRow {
  key: string;
  d: LibraryDua;
  i: number;
}

function Week({ log, totals }: { log: DoneLog; totals: Record<string, number> }) {
  const { lang } = useLang();
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now);
    day.setDate(now.getDate() - ((now.getDay() + 6) % 7) + i);
    const entry = log[day.toISOString().slice(0, 10)] ?? {};
    // A day counts when at least one daily set was completed.
    return { day, done: DAILY_SETS.some((c) => totals[c] && (entry[c]?.length ?? 0) >= totals[c]), future: day > now };
  });
  return (
    <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-[#C8D2DC]">
      {days.map((w) => (
        <div key={w.day.getTime()} className="rounded-lg border border-white/10 bg-white/[0.03] py-1.5">
          <span data-no-translate className="block truncate">{w.day.toLocaleDateString(lang, { weekday: lang === 'ar' ? 'narrow' : 'short' })}</span>
          <span className="mt-1 flex justify-center">
            {w.done ? <CircleCheck className="h-4 w-4 text-[#34D399]" aria-label="done" /> : <Circle className={`h-4 w-4 ${w.future ? 'text-white/15' : 'text-white/35'}`} aria-label="not done" />}
          </span>
        </div>
      ))}
    </div>
  );
}

const AdhkarPhone = lazy(() => import('../components/app/Remember.tsx').then((m) => ({ default: m.AdhkarPhone })));
export function AdhkarPage(p: { isAuthenticated: boolean }) {
  return useIsMobile() ? (
    <Suspense fallback={<Loading />}>
      <AdhkarPhone />
    </Suspense>
  ) : (
    <AdhkarDesk {...p} />
  );
}
function AdhkarDesk({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const [params, setParams] = useSearchParams();
  const cat = IDS.includes(params.get('c') ?? '') ? params.get('c')! : 'morning';
  const chapterId = Number(params.get('h')) || 27;
  const hisn = useHisn();
  const { duas: library, failed } = useDuaLibrary();
  const { favs, isFav, toggle: toggleFav } = useFavourites();
  const { log, doneToday, mark } = useDoneLog();
  const [, setTotals] = useLocalState<Record<string, number>>('qs.adhkar.totals', {});
  const [openId, setOpenId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const card = useRef<HTMLElement>(null);

  useEffect(() => setPageSeo({ title: 'Daily Adhkar — Morning, Evening and After Salah | Quran Studio', description: 'Authentic remembrances of Allah for every moment of the day, with Arabic, transliteration, meaning and source.', path: '/daily-adhkar' }), []);

  const byId = useMemo(() => new Map((library ?? []).map((d) => [d.id, d])), [library]);
  const ofChapters = (ids: number[]) =>
    ids.flatMap((id) => hisn.data?.chapters.find((c) => c.id === id)?.items ?? []).flatMap((id) => byId.get(HISN_ID_BASE + id) ?? []);
  const inSet = (key: string): LibraryDua[] =>
    key === 'favorites' ? favs.map((f) => byId.get(f.id) ?? { ...f, cats: [], slug: '', titleAr: '', audio: undefined }) : ofChapters(key === 'hisn' ? [chapterId] : HISN_SETS[key]);
  const list = inSet(cat);
  const totals = useMemo(() => {
    const count = (c: number) => hisn.data?.chapters.find((x) => x.id === c)?.items.length ?? 0;
    return Object.fromEntries(Object.entries(HISN_SETS).map(([k, ids]) => [k, ids.reduce((n, c) => n + count(c), 0)]));
  }, [hisn.data]);
  // The home page shows today's progress from these sizes.
  useEffect(() => {
    if (hisn.data) setTotals(Object.fromEntries(DAILY_SETS.map((c) => [c, totals[c]])));
  }, [hisn.data, totals, setTotals]);

  const dua = list.find((d) => d.id === openId) ?? list[0];
  const at = list.findIndex((d) => d.id === dua?.id);
  const player = useDuaPlayer(list, dua, (d) => setOpenId(d.id));
  const [reps, setReps] = useState(0);
  useEffect(() => setReps(dua?.repeat ?? 1), [dua?.id, dua?.repeat]);

  const stop = () => player.el?.pause();
  const setCat = (c: string) => {
    if (c !== cat) stop();
    setOpenId(null);
    setParams(c === 'hisn' ? { c, h: String(chapterId) } : { c }, { replace: true });
  };
  const toCard = () => {
    const top = card.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) card.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const open = (key: string, d: LibraryDua) => {
    if (key !== cat) setParams(key === 'hisn' ? { c: key, h: String(chapterId) } : { c: key }, { replace: true });
    if (!player.isOn(d)) stop();
    setOpenId(d.id);
    toCard();
  };
  const step = (by: 1 | -1) => {
    const next = list[(at + by + list.length) % list.length];
    if (!next) return;
    if (player.playing && next.audio) return player.toggle(next);
    stop();
    setOpenId(next.id);
  };

  const doneIn = (c: string) => doneToday[c] ?? [];
  const isDone = dua ? doneIn(cat).includes(dua.id) : false;
  const finish = () => {
    if (!dua) return;
    mark(cat, dua.id, !isDone);
    if (!isDone && at < list.length - 1) window.setTimeout(() => step(1), 450);
  };
  const countDown = () => {
    const left = Math.max(0, reps - 1);
    setReps(left);
    if (left === 0 && reps > 0 && cat !== 'favorites' && !isDone) finish();
  };
  const setsDone = DAILY_SETS.filter((c) => totals[c] && doneIn(c).length >= totals[c]).length;
  const hour = new Date().getHours();
  const nowSet = hour >= 3 && hour < 12 ? 'morning' : hour >= 15 && hour < 20 ? 'evening' : hour >= 20 || hour < 3 ? 'sleep' : null;
  const tile = ADHKAR_TILES.find((t) => t.key === cat)!;
  const ready = Boolean(library && hisn.data);

  const row = (key: string, d: LibraryDua, i?: number) => {
    const here = key === cat && d.id === dua?.id;
    return (
      <div className={`flex items-center gap-2.5 rounded-lg px-1 py-1 ${here ? 'bg-[#10B981]/20' : 'hover:bg-white/5'}`}>
        {d.audio ? <PlayButton dua={d} player={player} size="sm" onPlay={() => open(key, d)} /> : <span className="w-8" />}
        <button type="button" data-no-translate aria-current={here || undefined} onClick={() => open(key, d)} className="min-w-0 flex-1 py-0.5 text-start">
          <span lang="ar" dir="rtl" className="block truncate font-quran text-[17px] leading-[1.8] text-[#F5F1E8]">{previewArabic(d.arabic).replace(/^[\s(]+/, '')}</span>
          <span className="block truncate text-xs text-[#9FB0C2]">
            {i !== undefined && `${(i + 1).toLocaleString(ar ? 'ar-EG' : 'en')}. `}
            {ar ? titleOf(d, true) : d.translation?.replace(/[()[\]]/g, '').slice(0, 70) || d.title}
          </span>
        </button>
        <span className="shrink-0 text-xs tabular-nums text-[#C8D2DC]">{d.repeat ?? 1}×</span>
        {doneIn(key).includes(d.id) && <CircleCheck className="h-4 w-4 shrink-0 text-[#34D399]" aria-label="done" />}
      </div>
    );
  };
  const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯؐ-ؚـً-ٰٟۖ-ۭ]/g, '').replace(/[ٱأإآ]/g, 'ا');
  const q = norm(query.trim());
  const found = q ? (library ?? []).filter((d) => d.hisn && norm(`${d.title} ${d.titleAr} ${d.translation} ${d.arabic}`).includes(q)).slice(0, 60) : null;
  /** A search result opens in its own chapter. */
  const openFound = (d: LibraryDua) => {
    const chapter = hisn.data?.chapters.find((c) => c.items.includes(d.id - HISN_ID_BASE));
    stop();
    if (chapter) setParams({ c: 'hisn', h: String(chapter.id) }, { replace: true });
    setOpenId(d.id);
    toCard();
  };

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner crumb="Daily Adhkar" en={['Daily', 'Adhkar']} ar={['أذكار', 'اليوم']} subtitle="Authentic remembrances of Allah for every moment of your day." />
      <TileRow tiles={ADHKAR_TILES} value={cat} onChange={setCat} label="Adhkar sets" />

      <Board
        left={
          <>
            <ListPanel title="Adhkar Categories" icon={LayoutGrid} top={<SearchBox value={query} onChange={setQuery} label="Search adhkar" />}>
              {found ? (
                <ul>
                  {found.length === 0 && <li className="py-4 text-center text-sm text-[#9FB0C2]">No dhikr matches your search.</li>}
                  {found.map((d) => (
                    <li key={d.id}>
                      <button type="button" data-no-translate onClick={() => openFound(d)} className="w-full rounded-lg px-2 py-1.5 text-start hover:bg-white/5">
                        <span className="block text-sm text-[#E9EEF3]">{titleOf(d, ar)}</span>
                        <span lang="ar" dir="rtl" className="block truncate font-quran text-base leading-[1.8] text-[#C8D2DC]">{previewArabic(d.arabic)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <FoldList
                  groups={ADHKAR_TILES.map((t) => ({ key: t.key, label: t.label, icon: t.icon, count: t.key === 'favorites' ? favs.length : t.key === 'hisn' ? (hisn.data?.chapters.length ?? '…') : (totals[t.key] ?? '…') }))}
                  active={cat} onPick={setCat} keyOf={(x: AdhkarRow) => x.d.id} empty="Tap the bookmark on a dua to save it here."
                  items={(key) => inSet(key).map((d, i) => ({ key, d, i }))} row={(x: AdhkarRow) => row(x.key, x.d, x.i)}
                />
              )}
            </ListPanel>
            <Panel title="My Progress" icon={Target}>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#C8D2DC]">Daily adhkar sets</span>
                <span className="font-semibold text-white">{setsDone} / {DAILY_SETS.length} sets</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-all" style={{ width: `${(setsDone / DAILY_SETS.length) * 100}%` }} />
              </div>
              <Week log={log} totals={totals} />
              <p className="mt-2 text-[11px] text-[#9FB0C2]">Saved on this device only.</p>
            </Panel>
          </>
        }
        right={
          <>
            <TasbeehCounter />
            <Panel title="Today's Adhkar" icon={Clock}>
              <ul className="flex flex-col gap-2.5">
                {DAILY_SETS.map((c) => {
                  const t = ADHKAR_TILES.find((x) => x.key === c)!;
                  const n = doneIn(c).length;
                  const total = totals[c] ?? 0;
                  const complete = Boolean(total && n >= total);
                  return (
                    <li key={c}>
                      <button type="button" onClick={() => setCat(c)} aria-current={cat === c || undefined} className={`flex w-full items-center gap-3 rounded-xl border px-2.5 py-4 text-start transition hover:bg-white/5 ${cat === c ? 'border-[#D4AF6A]/50 bg-white/[0.04]' : 'border-transparent'}`}>
                        <t.icon className="h-6 w-6 shrink-0 text-[#E9C46A]" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 text-[15px] text-white">
                            <span>{t.label}</span>
                            {c === nowSet && !complete && <span className="rounded-full bg-[#D4AF6A]/20 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#F5D27A]" data-no-translate>{ar ? 'الآن' : 'Now'}</span>}
                          </span>
                          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                            <span className={`block h-full rounded-full ${complete ? 'bg-[#34D399]' : 'bg-[#D4AF6A]'}`} style={{ width: `${total ? Math.min(100, (n / total) * 100) : 0}%` }} />
                          </span>
                        </span>
                        {complete ? <CircleCheck className="h-5 w-5 shrink-0 text-[#34D399]" aria-label="Completed" /> : <span className="shrink-0 text-xs tabular-nums text-[#C8D2DC]">{total ? `${n} / ${total}` : '…'}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          </>
        }
        foot={
          <p>
            <span>Source:</span> <a href={HISN_URL} target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">{HISN_CREDIT}</a>. <span>Quran verses inside the adhkar are shown from our verified Quran text.</span>
          </p>
        }
      >
        {(failed || hisn.error) && <Failed message="The adhkar could not be loaded. Please try again." retry={() => location.reload()} />}
        {!ready && !failed && !hisn.error && <Loading />}
        {ready && (
          <div className={`${BAR} px-4 py-3`}>
            <tile.icon className="hidden h-12 w-12 shrink-0 text-[#FACC15] drop-shadow-[0_0_12px_rgba(250,204,21,0.45)] sm:block" strokeWidth={1.2} aria-hidden="true" />
            <div className="min-w-0 flex-1 basis-[200px]">
              <h2 className="font-serif text-2xl font-bold text-white">{tile.label}</h2>
              <p className="text-sm text-[#D5DCE6]">{cat === 'favorites' ? 'The adhkar and duas you saved on this device.' : 'Press + beside a category to see its adhkar.'}</p>
            </div>
            <span className="hidden shrink-0 items-center gap-2 rounded-full border border-white/20 bg-[#0B1A26] px-4 py-2 text-[15px] text-white sm:flex">
              <Library className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> <span>{cat === 'favorites' ? 'Favorites' : 'Hisn al-Muslim'}</span>
            </span>
          </div>
        )}
        {ready && cat === 'hisn' && (
          <div className="-mb-4">
            <ChapterPicker
              chapters={hisn.data!.chapters} value={chapterId} lang={lang}
              onChange={(h) => {
                stop();
                setOpenId(null);
                setParams({ c: 'hisn', h: String(h) }, { replace: true });
              }}
            />
          </div>
        )}
        {ready && !dua && <p className="rounded-2xl border border-white/10 bg-[#0B1A26]/80 p-6 text-center text-[#C8D2DC]">Tap the bookmark on any dua to keep it here.</p>}
        {ready && dua && (
          <>
            <DuaReader dua={dua} player={player} at={at} total={list.length} onStep={step} saved={isFav(dua)} onSave={() => toggleFav(dua)} onShare={() => void shareDua({ ...dua, title: titleOf(dua, ar), arabic: previewArabic(dua.arabic) })} cardRef={card} />
            <section aria-label="My Progress" className={`${BAR} p-4`}>
              <ProgressLine icon={Target} title={tile.label} value={cat === 'favorites' ? at + 1 : list.filter((d) => doneIn(cat).includes(d.id)).length} of={list.length}>
                <p>{cat === 'favorites' ? `${at + 1} / ${list.length}` : `${list.filter((d) => doneIn(cat).includes(d.id)).length} / ${list.length} done today`}</p>
              </ProgressLine>
              <button type="button" onClick={countDown} aria-label={`Count one recitation. ${reps} left`} className="flex min-h-[56px] flex-1 items-center justify-center gap-3 rounded-xl border border-[#34D399]/60 bg-[#10B981]/15 px-5 text-white hover:border-[#34D399] sm:flex-none">
                <Repeat className="h-5 w-5 text-[#6EE7B7]" aria-hidden="true" />
                <span className="text-center leading-tight">
                  <span className="block text-xl font-bold tabular-nums" aria-live="polite">{reps}</span>
                  <span className="block text-xs text-[#A7F3D0]">times left</span>
                </span>
              </button>
              {cat !== 'favorites' && (
                <button type="button" onClick={finish} className={`flex min-h-[56px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl border px-5 text-base font-semibold sm:flex-none ${GREEN}`}>
                  {isDone ? <CircleCheck className="h-6 w-6" aria-hidden="true" /> : <Check className="h-6 w-6" aria-hidden="true" />} <span>{isDone ? 'Done' : 'Mark as Done'}</span>
                </button>
              )}
            </section>
          </>
        )}
      </Board>
    </PageShell>
  );
}
