/** Left column: all 114 surahs or the 30 Juz', with search, filters and reading progress. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, Filter, Pause, Play, Search, X } from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { card } from './ListenChrome.tsx';
import { JUZ_STARTS, type Bookmark as BookmarkItem, type ReadingProgress } from './listenData.ts';

type Tab = 'surah' | 'juz';
type Place = 'all' | 'makkah' | 'madinah' | 'started' | 'bookmarked';
type Sort = 'number' | 'name' | 'length';

interface Props {
  surahs: QuranSurah[];
  current: number;
  progress: ReadingProgress;
  bookmarks: BookmarkItem[];
  onSelectSurah: (surah: number) => void;
  onSelectAyah: (surah: number, ayah: number) => void;
  /** Mobile drawer close. */
  onClose?: () => void;
  /** Listening page: the open surah's row becomes a play / pause button. */
  onPlay?: () => void;
  playing?: boolean;
}

/** Latin search key: "Al-Fātiḥah" -> "alfatihah". */
const key = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]/g, '');

export function SurahSidebar({ surahs, current, progress, bookmarks, onSelectSurah, onSelectAyah, onClose, onPlay, playing = false }: Props) {
  const [tab, setTab] = useState<Tab>('surah');
  const [query, setQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [place, setPlace] = useState<Place>('all');
  const [sort, setSort] = useState<Sort>('number');
  const listRef = useRef<HTMLDivElement | null>(null);

  const bookmarked = useMemo(() => new Set(bookmarks.map((b) => b.surah)), [bookmarks]);

  const shown = useMemo(() => {
    const q = key(query);
    let list = surahs.filter((s) => {
      if (place === 'makkah' && s.revelationPlace !== 'makkah') return false;
      if (place === 'madinah' && s.revelationPlace !== 'madinah') return false;
      if (place === 'started' && !progress.furthest[String(s.surahNumber)]) return false;
      if (place === 'bookmarked' && !bookmarked.has(s.surahNumber)) return false;
      if (!q) return true;
      return (
        String(s.surahNumber) === q ||
        key(s.nameTransliteration).includes(q) ||
        key(s.nameEnglish).includes(q) ||
        s.nameArabic.includes(query.trim())
      );
    });
    if (sort === 'name') list = [...list].sort((a, b) => a.nameTransliteration.localeCompare(b.nameTransliteration));
    if (sort === 'length') list = [...list].sort((a, b) => b.ayahCount - a.ayahCount);
    return list;
  }, [surahs, query, place, sort, progress.furthest, bookmarked]);

  const juzShown = useMemo(() => {
    const q = query.trim();
    return JUZ_STARTS.map(([s, a], i) => ({ juz: i + 1, surah: s, ayah: a })).filter(
      (j) => !q || String(j.juz) === q || key(surahs[j.surah - 1]?.nameTransliteration ?? '').includes(key(q)),
    );
  }, [query, surahs]);

  // Keep the open surah visible in the list.
  useEffect(() => {
    if (tab !== 'surah') return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-surah="${current}"]`);
    const box = listRef.current;
    if (el && box && (el.offsetTop < box.scrollTop || el.offsetTop > box.scrollTop + box.clientHeight - el.clientHeight)) {
      box.scrollTo({ top: el.offsetTop - box.clientHeight / 3 });
    }
  }, [current, tab, shown.length]);

  const tabBtn = (t: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(t)}
      aria-pressed={tab === t}
      className={`flex-1 rounded-xl py-2 text-sm font-semibold transition ${
        tab === t ? 'bg-gradient-to-b from-[#10B981] to-[#0D806A] text-white shadow-[0_0_16px_rgba(16,185,129,0.35)]' : 'border border-slate-700/70 text-[#CBD5E1] hover:text-white'
      }`}
    >
      {label}
    </button>
  );

  return (
    <aside className={`${card} flex h-full min-h-0 flex-col p-3`}>
      <div className="flex gap-2">
        {tabBtn('surah', 'Surah')}
        {tabBtn('juz', "Juz'")}
        {onClose && (
          <button type="button" aria-label="Close list" onClick={onClose} className="rounded-xl border border-slate-700/70 px-2 text-[#CBD5E1]">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="relative mt-3 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8FA0B5]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === 'surah' ? 'Search Surah...' : "Search Juz' or surah..."}
            aria-label="Search surah"
            className="w-full rounded-xl border border-slate-700/80 bg-[#07111F] py-2 ps-9 pe-3 text-sm text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-[#10B981]/60 focus:outline-none"
          />
        </div>
        <button
          type="button"
          aria-label="Filter and sort"
          aria-expanded={filterOpen}
          onClick={() => setFilterOpen((v) => !v)}
          className={`rounded-xl border px-2.5 ${place !== 'all' || sort !== 'number' ? 'border-[#D4AF6A]/70 text-[#D4AF6A]' : 'border-slate-700/80 text-[#CBD5E1]'}`}
        >
          <Filter className="h-4 w-4" />
        </button>
        {filterOpen && (
          <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-[#D4AF6A]/30 bg-[#0B1726] p-2 text-sm shadow-2xl">
            <p className="px-2 pb-1 text-[10px] uppercase tracking-wide text-[#8FA0B5]">Show</p>
            {(
              [
                ['all', 'All surahs'],
                ['makkah', 'Makki'],
                ['madinah', 'Madani'],
                ['started', 'Started reading'],
                ['bookmarked', 'With bookmarks'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" onClick={() => setPlace(v)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-start text-[#CBD5E1] hover:bg-white/5">
                {l} {place === v && <Check className="h-3.5 w-3.5 text-[#34D399]" />}
              </button>
            ))}
            <p className="mt-1 px-2 pb-1 text-[10px] uppercase tracking-wide text-[#8FA0B5]">Sort</p>
            {(
              [
                ['number', 'Mushaf order'],
                ['name', 'Name (A–Z)'],
                ['length', 'Longest first'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" onClick={() => setSort(v)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-start text-[#CBD5E1] hover:bg-white/5">
                {l} {sort === v && <Check className="h-3.5 w-3.5 text-[#34D399]" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={listRef} className="relative mt-3 min-h-0 flex-1 space-y-1.5 overflow-y-auto pe-1 [scrollbar-color:#0D806A_transparent]">
        {tab === 'surah' ? (
          shown.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#8FA0B5]">No surah matches.</p>
          ) : (
            shown.map((s) => {
              const active = s.surahNumber === current;
              const read = progress.furthest[String(s.surahNumber)] ?? 0;
              const pct = Math.min(100, Math.round((read / s.ayahCount) * 100));
              return (
                <button
                  key={s.surahNumber}
                  type="button"
                  data-surah={s.surahNumber}
                  onClick={() => (active && onPlay ? onPlay() : onSelectSurah(s.surahNumber))}
                  aria-current={active ? 'true' : undefined}
                  aria-label={active && onPlay ? `${playing ? 'Pause' : 'Play'} ${s.nameTransliteration}` : undefined}
                  className={`relative block w-full overflow-hidden rounded-xl border px-3 py-2.5 text-start transition ${
                    active ? 'border-[#10B981]/80 bg-gradient-to-r from-[#0D806A]/45 to-[#0A1624] shadow-[0_0_18px_rgba(16,185,129,0.2)]' : 'border-transparent hover:border-slate-700 hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${active ? 'border-[#34D399] text-white' : 'border-slate-600 text-[#CBD5E1]'}`}>
                      {s.surahNumber}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-[#F5F1E8]">{s.nameTransliteration}</span>
                      <span className="block truncate text-xs text-[#AAB5C3]">{s.nameEnglish}</span>
                    </span>
                    <span className="shrink-0 text-end">
                      <span className="block text-start font-['Amiri',serif] text-lg leading-6 text-[#F5F1E8]" dir="rtl" lang="ar">
                        {s.nameArabic}
                      </span>
                      <span className="flex items-center justify-end gap-1 text-xs text-[#AAB5C3]">
                        {bookmarked.has(s.surahNumber) && <Bookmark className="h-3 w-3 fill-[#D4AF6A] text-[#D4AF6A]" />}
                        {s.ayahCount} Ayahs
                      </span>
                    </span>
                    {active && onPlay && (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-white shadow-[0_0_12px_rgba(16,185,129,0.6)]" aria-hidden="true">
                        {playing ? <Pause className="h-4 w-4" /> : <Play className="ms-0.5 h-4 w-4" />}
                      </span>
                    )}
                  </div>
                  {pct > 0 && (
                    <span className="absolute inset-x-3 bottom-1 h-0.5 overflow-hidden rounded-full bg-slate-700/60" title={`${pct}% read`}>
                      <span className="block h-full bg-[#D4AF6A]" style={{ width: `${pct}%` }} />
                    </span>
                  )}
                </button>
              );
            })
          )
        ) : (
          juzShown.map((j) => {
            const s = surahs[j.surah - 1];
            const active = j.surah === current;
            return (
              <button
                key={j.juz}
                type="button"
                onClick={() => onSelectAyah(j.surah, j.ayah)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start transition ${
                  active ? 'border-[#10B981]/50 bg-[#0D806A]/20' : 'border-transparent hover:border-slate-700 hover:bg-white/[0.03]'
                }`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/60 text-sm font-bold text-[#D4AF6A]">{j.juz}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[#F5F1E8]">Juz&apos; {j.juz}</span>
                  <span className="block truncate text-xs text-[#AAB5C3]">
                    Starts at {s?.nameTransliteration ?? `Surah ${j.surah}`} {j.surah}:{j.ayah}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
