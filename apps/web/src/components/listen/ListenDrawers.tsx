/** Overlays of the Listen & Read page: search, playlists, bookmarks & progress, and the "more" menu. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bookmark, Clock, History, ListMusic, Loader2, Moon, Play, Plus, Search, Trash2, X } from 'lucide-react';
import type { DiscoverSearchHit, QuranSurah } from '@quran-reels/shared-types';
import { BrandSelect } from '../BrandSelect.tsx';
import { api, ApiError } from '../../services/api.ts';
import type { Bookmark as BookmarkItem, Playlist, ReadingProgress } from './listenData.ts';

export function Drawer({ title, onClose, children, side = 'right' }: { title: string; onClose: () => void; children: ReactNode; side?: 'right' | 'center' }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-sm" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={
          side === 'center'
            ? 'm-auto flex max-h-[85vh] w-[min(720px,94vw)] flex-col overflow-hidden rounded-2xl border border-[#D4AF6A]/30 bg-[#0A1624] shadow-2xl'
            : 'ms-auto flex h-full w-[min(420px,92vw)] flex-col border-s border-[#D4AF6A]/30 bg-[#0A1624] shadow-2xl'
        }
      >
        {/* The side panel is as tall as the screen: its title and close button stay below a phone's status bar. */}
        <div className={`flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 px-4 pb-2 ${side === 'center' ? 'pt-2' : 'pt-[calc(8px+env(safe-area-inset-top))]'}`}>
          <h2 className="min-w-0 truncate text-lg font-bold text-[#F5F1E8]">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 text-white hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(16px,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */

type Hit = { surah: number; ayah: number; title: string; text: string; arabic: boolean };

export function SearchOverlay({ surahs, language, onGo, onClose }: { surahs: QuranSurah[]; language: string; onGo: (surah: number, ayah: number) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // "2:255" / "2 255" jumps straight to an ayah.
  const ref = /^\s*(\d{1,3})\s*[:. ]\s*(\d{1,3})\s*$/.exec(q);
  const refTarget = ref && surahs[Number(ref[1]) - 1] && Number(ref[2]) >= 1 && Number(ref[2]) <= surahs[Number(ref[1]) - 1].ayahCount ? { surah: Number(ref[1]), ayah: Number(ref[2]) } : null;
  const surahMatches = q.trim().length >= 2 ? surahs.filter((s) => `${s.nameTransliteration} ${s.nameEnglish} ${s.nameArabic}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5) : [];

  useEffect(() => {
    const term = q.trim();
    if (term.length < 3 || refTarget) {
      setHits([]);
      setError(null);
      return;
    }
    let alive = true;
    const t = window.setTimeout(async () => {
      setBusy(true);
      setError(null);
      try {
        const arabic = /[؀-ۿ]/.test(term);
        if (arabic) {
          // Arabic: our verified text.
          const res = await api.searchQuran(term);
          if (!alive) return;
          setHits(res.results.slice(0, 40).map((r) => ({ surah: r.surahNumber, ayah: r.ayahNumber, title: `${r.surahNameTransliteration} ${r.surahNumber}:${r.ayahNumber}`, text: r.textCanonical, arabic: true })));
        } else {
          // Other languages: translations (Qurani.ai search).
          const res = await api.discover.search({ q: term, language, exact: false, limit: 40, offset: 0 });
          if (!alive) return;
          setHits(
            res.hits.map((h: DiscoverSearchHit) => ({
              surah: h.surah.number,
              ayah: h.numberInSurah,
              title: `${surahs[h.surah.number - 1]?.nameTransliteration ?? h.surah.englishName} ${h.surah.number}:${h.numberInSurah}`,
              text: h.text,
              arabic: false,
            })),
          );
        }
      } catch (err) {
        if (alive) setError(err instanceof ApiError ? err.message : 'Search is not available right now.');
      } finally {
        if (alive) setBusy(false);
      }
    }, 350);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [q, language, refTarget]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Drawer title="Search the Quran" onClose={onClose} side="center">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8FA0B5]" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search a word, a surah, or go to 2:255"
          className="w-full rounded-xl border border-slate-700 bg-[#07111F] py-3 ps-11 pe-3 text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-[#10B981]/60 focus:outline-none"
          aria-label="Search"
        />
      </div>
      <p className="mt-2 text-xs text-[#8FA0B5]">Arabic searches our verified text; other words search the {language.toUpperCase()} translation.</p>
      <div className="mt-3 space-y-2">
        {refTarget && (
          <button type="button" onClick={() => onGo(refTarget.surah, refTarget.ayah)} className="block w-full rounded-xl border border-[#10B981]/60 bg-[#0D806A]/20 px-3 py-2.5 text-start text-sm text-[#F5F1E8]">
            Go to {surahs[refTarget.surah - 1].nameTransliteration} {refTarget.surah}:{refTarget.ayah}
          </button>
        )}
        {surahMatches.map((s) => (
          <button key={s.surahNumber} type="button" onClick={() => onGo(s.surahNumber, 1)} className="flex w-full items-center justify-between rounded-xl border border-slate-700 px-3 py-2 text-start text-sm text-[#F5F1E8] hover:border-[#D4AF6A]/60">
            <span>
              {s.surahNumber}. {s.nameTransliteration} <span className="text-[#AAB5C3]">— {s.nameEnglish}</span>
            </span>
            <span className="font-['Amiri',serif] text-lg" lang="ar">
              {s.nameArabic}
            </span>
          </button>
        ))}
        {busy && (
          <div className="flex justify-center py-4 text-[#8FA0B5]">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}
        {error && <p className="text-sm text-rose-300">{error}</p>}
        {!busy && q.trim().length >= 3 && !refTarget && hits.length === 0 && !error && <p className="py-4 text-center text-sm text-[#8FA0B5]">No ayah found.</p>}
        {hits.map((h, i) => (
          <button key={`${h.surah}:${h.ayah}:${i}`} type="button" onClick={() => onGo(h.surah, h.ayah)} className="block w-full rounded-xl border border-slate-800 px-3 py-2.5 text-start hover:border-[#D4AF6A]/50">
            <span className="block text-xs font-semibold text-[#D4AF6A]">{h.title}</span>
            <span className={`mt-1 block text-[#E8E2D4] ${h.arabic ? "text-end font-['Amiri',serif] text-xl leading-loose" : 'line-clamp-3 text-sm'}`} dir={h.arabic ? 'rtl' : 'ltr'}>
              {h.text}
            </span>
          </button>
        ))}
      </div>
    </Drawer>
  );
}

/* ------------------------------------------------------------------------------------------ */

export function PlaylistsDrawer({
  playlists,
  surahs,
  currentSurah,
  currentReciter,
  reciterName,
  activePlaylist,
  onChange,
  onPlay,
  onClose,
}: {
  playlists: Playlist[];
  surahs: QuranSurah[];
  currentSurah: number;
  currentReciter: string;
  reciterName: (id: string) => string;
  activePlaylist: { id: string; index: number } | null;
  onChange: (p: Playlist[]) => void;
  onPlay: (playlistId: string, index: number) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [adding, setAdding] = useState<string | null>(null);
  const create = () => {
    const n = name.trim() || `Playlist ${playlists.length + 1}`;
    onChange([...playlists, { id: `pl-${Date.now().toString(36)}`, name: n, items: [{ surah: currentSurah, reciter: currentReciter }] }]);
    setName('');
  };
  const update = (id: string, fn: (p: Playlist) => Playlist) => onChange(playlists.map((p) => (p.id === id ? fn(p) : p)));
  return (
    <Drawer title="Playlists" onClose={onClose}>
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && create()}
          placeholder="New playlist name"
          aria-label="New playlist name"
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-sm text-[#F5F1E8]"
        />
        <button type="button" onClick={create} className="inline-flex items-center gap-1 rounded-xl bg-[#0D806A] px-3 text-sm font-semibold text-white">
          <Plus className="h-4 w-4" /> Create
        </button>
      </div>
      <p className="mt-1.5 text-xs text-[#8FA0B5]">A new playlist starts with the surah you are on. Saved in this browser.</p>
      {playlists.length === 0 && (
        <div className="py-10 text-center text-sm text-[#8FA0B5]">
          <ListMusic className="mx-auto mb-2 h-8 w-8" /> No playlists yet.
        </div>
      )}
      <div className="mt-4 space-y-3">
        {playlists.map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-700/80 p-3">
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-semibold text-[#F5F1E8]">{p.name}</p>
              <button type="button" disabled={p.items.length === 0} onClick={() => onPlay(p.id, 0)} className="inline-flex items-center gap-1 rounded-lg bg-[#0D806A] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-40">
                <Play className="h-3.5 w-3.5 fill-current" /> Play
              </button>
              <button type="button" aria-label={`Delete ${p.name}`} onClick={() => onChange(playlists.filter((x) => x.id !== p.id))} className="rounded-lg p-1 text-[#8FA0B5] hover:text-rose-300">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-2 space-y-1">
              {p.items.map((it, i) => {
                const playing = activePlaylist?.id === p.id && activePlaylist.index === i;
                return (
                  <li key={`${it.surah}-${it.reciter}-${i}`} className={`flex items-center gap-2 rounded-lg px-2 py-1 text-sm ${playing ? 'bg-[#0D806A]/25 text-white' : 'text-[#CBD5E1]'}`}>
                    <button type="button" onClick={() => onPlay(p.id, i)} className="min-w-0 flex-1 truncate text-start">
                      {i + 1}. {surahs[it.surah - 1]?.nameTransliteration ?? `Surah ${it.surah}`} <span className="text-xs text-[#8FA0B5]">· {reciterName(it.reciter)}</span>
                    </button>
                    <button type="button" aria-label="Remove" onClick={() => update(p.id, (x) => ({ ...x, items: x.items.filter((_, k) => k !== i) }))} className="text-[#8FA0B5] hover:text-rose-300">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ol>
            {adding === p.id ? (
              <div className="mt-2">
                <BrandSelect
                  autoOpen
                  value=""
                  ariaLabel="Add surah"
                  placeholder="Search surah name or number…"
                  onChange={(v) => {
                    if (v) update(p.id, (x) => ({ ...x, items: [...x.items, { surah: Number(v), reciter: currentReciter }] }));
                    setAdding(null);
                  }}
                  onClose={() => setAdding(null)}
                  options={surahs.map((s) => ({ value: String(s.surahNumber), label: `${s.surahNumber}. ${s.nameTransliteration}`, hint: s.nameArabic }))}
                />
              </div>
            ) : (
              <div className="mt-2 flex gap-3 text-xs">
                <button type="button" onClick={() => update(p.id, (x) => ({ ...x, items: [...x.items, { surah: currentSurah, reciter: currentReciter }] }))} className="text-[#34D399]">
                  + Add current surah
                </button>
                <button type="button" onClick={() => setAdding(p.id)} className="text-[#34D399]">
                  + Add another surah
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </Drawer>
  );
}

/* ------------------------------------------------------------------------------------------ */

export function LibraryDrawer({
  bookmarks,
  progress,
  surahs,
  onGo,
  onRemoveBookmark,
  onClearProgress,
  onClose,
}: {
  bookmarks: BookmarkItem[];
  progress: ReadingProgress;
  surahs: QuranSurah[];
  onGo: (surah: number, ayah: number) => void;
  onRemoveBookmark: (b: BookmarkItem) => void;
  onClearProgress: () => void;
  onClose: () => void;
}) {
  const started = Object.entries(progress.furthest)
    .map(([s, a]) => ({ surah: Number(s), ayah: a }))
    .filter((x) => surahs[x.surah - 1])
    .sort((a, b) => a.surah - b.surah);
  const totalAyahs = surahs.reduce((n, s) => n + s.ayahCount, 0) || 6236;
  const readAyahs = started.reduce((n, x) => n + Math.min(x.ayah, surahs[x.surah - 1].ayahCount), 0);
  return (
    <Drawer title="Bookmarks & Progress" onClose={onClose}>
      {progress.last && surahs[progress.last.surah - 1] && (
        <button type="button" onClick={() => onGo(progress.last!.surah, progress.last!.ayah)} className="mb-4 flex w-full items-center gap-3 rounded-xl border border-[#10B981]/60 bg-[#0D806A]/20 p-3 text-start">
          <History className="h-5 w-5 text-[#34D399]" />
          <span>
            <span className="block text-xs text-[#AAB5C3]">Continue where you left off</span>
            <span className="block font-semibold text-[#F5F1E8]">
              {surahs[progress.last.surah - 1].nameTransliteration} {progress.last.surah}:{progress.last.ayah}
            </span>
          </span>
        </button>
      )}
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
        <Bookmark className="h-4 w-4 text-[#D4AF6A]" /> Bookmarks
      </h3>
      {bookmarks.length === 0 ? (
        <p className="mb-4 text-sm text-[#8FA0B5]">No bookmarks yet. Use the bookmark button at the top to save the ayah you are on.</p>
      ) : (
        <ul className="mb-4 space-y-1.5">
          {bookmarks.map((b) => (
            <li key={`${b.surah}:${b.ayah}`} className="flex items-center gap-2 rounded-lg border border-slate-800 px-3 py-2">
              <button type="button" onClick={() => onGo(b.surah, b.ayah)} className="min-w-0 flex-1 text-start text-sm text-[#F5F1E8]">
                {b.surahName} {b.surah}:{b.ayah}
                <span className="block text-[11px] text-[#8FA0B5]">{new Date(b.addedAt).toLocaleDateString()}</span>
              </button>
              <button type="button" aria-label="Remove bookmark" onClick={() => onRemoveBookmark(b)} className="text-[#8FA0B5] hover:text-rose-300">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
        <Clock className="h-4 w-4 text-[#D4AF6A]" /> Reading progress
      </h3>
      <div className="mb-2 h-2 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full bg-gradient-to-r from-[#0D806A] to-[#D4AF6A] rtl:bg-gradient-to-l" style={{ width: `${(readAyahs / totalAyahs) * 100}%` }} />
      </div>
      <p className="mb-3 text-xs text-[#AAB5C3]">
        {readAyahs.toLocaleString()} of {totalAyahs.toLocaleString()} ayahs reached ({((readAyahs / totalAyahs) * 100).toFixed(1)}%)
      </p>
      <ul className="space-y-1">
        {started.map((x) => {
          const s = surahs[x.surah - 1];
          const pct = Math.min(100, Math.round((x.ayah / s.ayahCount) * 100));
          return (
            <li key={x.surah}>
              <button type="button" onClick={() => onGo(x.surah, Math.min(x.ayah, s.ayahCount))} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm text-[#CBD5E1] hover:bg-white/5">
                <span className="w-32 truncate">
                  {x.surah}. {s.nameTransliteration}
                </span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <span className="block h-full bg-[#D4AF6A]" style={{ width: `${pct}%` }} />
                </span>
                <span className="w-10 text-end text-xs">{pct}%</span>
              </button>
            </li>
          );
        })}
      </ul>
      {started.length > 0 && (
        <button type="button" onClick={onClearProgress} className="mt-3 text-xs text-[#8FA0B5] hover:text-rose-300">
          Reset reading progress
        </button>
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------------------------------ */

export function MoreMenu({
  sleepEndsAt,
  onSleep,
  onLibrary,
  onPlaylists,
  onSearch,
  onAddToPlaylist,
  playlists,
  onInstall,
  canInstall,
  onClose,
}: {
  sleepEndsAt: number | 'surah' | null;
  onSleep: (m: number | 'surah' | null) => void;
  onLibrary: () => void;
  onPlaylists: () => void;
  onSearch?: () => void;
  onAddToPlaylist: (playlistId: string) => void;
  playlists: Playlist[];
  onInstall: () => void;
  canInstall: boolean;
  onClose: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const remaining = typeof sleepEndsAt === 'number' ? Math.max(0, Math.round((sleepEndsAt - now) / 60000)) : null;
  const btn = 'rounded-xl border border-slate-700 px-3 py-2 text-sm text-[#CBD5E1] hover:border-[#D4AF6A]/60 hover:text-white';
  return (
    <Drawer title="More" onClose={onClose}>
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
        <Moon className="h-4 w-4 text-[#D4AF6A]" /> Sleep timer
      </h3>
      <p className="mb-2 text-xs text-[#AAB5C3]">
        {sleepEndsAt === null ? 'Off' : sleepEndsAt === 'surah' ? 'Stops at the end of this surah' : `Stops in about ${remaining} min`}
      </p>
      <div className="mb-5 flex flex-wrap gap-2">
        {[5, 15, 30, 45, 60].map((m) => (
          <button key={m} type="button" onClick={() => onSleep(m)} className={btn}>
            {m} min
          </button>
        ))}
        <button type="button" onClick={() => onSleep('surah')} className={btn}>
          End of surah
        </button>
        {sleepEndsAt !== null && (
          <button type="button" onClick={() => onSleep(null)} className={`${btn} text-rose-300`}>
            Turn off
          </button>
        )}
      </div>
      <h3 className="mb-2 text-sm font-bold text-[#F5F1E8]">Your Quran</h3>
      <div className="mb-5 flex flex-wrap gap-2">
        <button type="button" onClick={onLibrary} className={btn}>
          Bookmarks &amp; progress
        </button>
        <button type="button" onClick={onPlaylists} className={btn}>
          Playlists
        </button>
        {onSearch && (
          <button type="button" onClick={onSearch} className={btn}>
            Search the Quran
          </button>
        )}
      </div>
      {playlists.length > 0 && (
        <>
          <h3 className="mb-2 text-sm font-bold text-[#F5F1E8]">Add this surah to a playlist</h3>
          <div className="mb-5 flex flex-wrap gap-2">
            {playlists.map((p) => (
              <button key={p.id} type="button" onClick={() => onAddToPlaylist(p.id)} className={btn}>
                + {p.name}
              </button>
            ))}
          </div>
        </>
      )}
      {canInstall && (
        <>
          <h3 className="mb-2 text-sm font-bold text-[#F5F1E8]">App</h3>
          <button type="button" onClick={onInstall} className={btn}>
            Install Al Quran app
          </button>
        </>
      )}
      <p className="mt-6 text-[11px] leading-relaxed text-[#7E8EA1]">
        Arabic text: our verified Uthmani edition (unaltered). Recitations and ayah timings: MP3Quran.net. Translations, tafsir, tajweed and reciter photos: Qurani.ai. Word timings are made automatically, by MP3Quran.net and our synchronization engine, and can be slightly off.
      </p>
    </Drawer>
  );
}
