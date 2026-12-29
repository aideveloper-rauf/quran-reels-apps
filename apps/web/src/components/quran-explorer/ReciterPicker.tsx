import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Library, Search, X } from 'lucide-react';
import { initials } from '../listen/ListenChrome.tsx';
import type { DiscoverReciter } from '@quran-reels/shared-types';
import { LIBRARY_AVAILABLE } from '../listen/listenData.ts';

function Avatar({ reciter, size = 'h-10 w-10' }: { reciter: DiscoverReciter | null; size?: string }) {
  if (reciter?.imageUrl) {
    return <img src={reciter.imageUrl} alt="" loading="lazy" className={`${size} shrink-0 rounded-full border-2 border-[#D4AF6A]/60 object-cover`} />;
  }
  return (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full border-2 border-[#D4AF6A]/40 bg-[#0B1726]`}>
      {reciter ? <span className="text-sm font-bold text-[#D4AF6A]" data-no-translate>{initials(reciter.englishName)}</span> : <Library className="h-1/2 w-1/2 text-[#D4AF6A]" />}
    </span>
  );
}

function CoverageBadge({ reciter }: { reciter: DiscoverReciter }) {
  // Public edge site: timings are prepared per reciter (see apps/edge).
  if (reciter.syncReady === true) {
    return (
      <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
        Word-by-word highlight
      </span>
    );
  }
  if (reciter.ayahSync) {
    return <span className="rounded-full border border-sky-400/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">Ayah-by-ayah highlight</span>;
  }
  if (reciter.syncReady === false) {
    return <span className="rounded-full border border-sky-400/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">Audio · highlight coming soon</span>;
  }
  return reciter.perAyahAudio ? (
    <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
      Exact ayah highlight
    </span>
  ) : (
    <span className="rounded-full border border-sky-400/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">Whole surah</span>
  );
}

/** The prominent "who is reciting" control in the Quran Explorer player. */
export function ReciterPickerButton({ reciter, onClick }: { reciter: DiscoverReciter | null; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-3 rounded-2xl border-2 border-[#D4AF6A]/70 bg-gradient-to-r from-[#D4AF6A]/20 to-[#D4AF6A]/5 py-1.5 ps-1.5 pe-3 text-start shadow-[0_0_20px_rgba(212,175,106,0.2)] transition hover:border-[#D4AF6A] hover:shadow-[0_0_26px_rgba(212,175,106,0.35)]"
      aria-label="Choose reciter"
    >
      <Avatar reciter={reciter} size="h-11 w-11" />
      <span className="min-w-0">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#D4AF6A]">Reciter</span>
        <span className="block max-w-[180px] truncate text-sm font-bold text-[#F5F1E8]">{reciter ? reciter.englishName : 'Library recitation'}</span>
        <span className="block text-[10px] text-[#AAB5C3]">
          {!reciter ? 'Tap to choose from 170+ reciters' : reciter.syncReady ? 'Word-by-word highlight' : reciter.ayahSync ? 'Ayah-by-ayah highlight' : 'Audio only'}
        </span>
      </span>
      <ChevronDown className="h-4 w-4 shrink-0 text-[#D4AF6A] transition group-hover:translate-y-0.5" />
    </button>
  );
}

type Filter = 'all' | 'exact' | 'murattal' | 'mujawwad';

interface ModalProps {
  reciters: DiscoverReciter[];
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** Searchable grid of real reciters (photo, country, style, what highlighting they support). */
export function ReciterPickerModal({ reciters, selectedId, onSelect, onClose }: ModalProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reciters
      .filter((r) => filter === 'all' || (filter === 'exact' ? r.syncReady || r.ayahSync : (r.recitationType ?? '').toLowerCase() === filter))
      .filter(
        (r) => !q || r.englishName.toLowerCase().includes(q) || r.name.includes(query.trim()) || (r.nationality?.en ?? '').toLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          Number(b.syncReady ?? false) - Number(a.syncReady ?? false) ||
          a.englishName.localeCompare(b.englishName),
      );
  }, [reciters, query, filter]);

  const chip = (key: Filter, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setFilter(key)}
      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
        filter === key ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#F5F1E8]' : 'border-slate-700 text-[#AAB5C3] hover:text-white'
      }`}
    >
      {label}
    </button>
  );

  const card = (id: string, r: DiscoverReciter | null) => {
    const active = selectedId === id;
    return (
      <button
        key={id || 'library'}
        type="button"
        onClick={() => {
          onSelect(id);
          onClose();
        }}
        className={`relative flex items-center gap-3 rounded-xl border p-2.5 text-start transition ${
          active ? 'border-[#D4AF6A] bg-[#D4AF6A]/15' : 'border-slate-800 bg-[#07111F] hover:border-[#D4AF6A]/50'
        }`}
      >
        <Avatar reciter={r} size="h-12 w-12" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[#F5F1E8]">{r ? r.englishName : 'Library recitation'}</span>
          <span dir="auto" className="block truncate text-[11px] text-[#D4AF6A]">
            {r ? r.name : 'Our verified recording'}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-[#8FA0B5]">
            {r ? (
              <>
                <CoverageBadge reciter={r} />
                {r.recitationType && <span className="capitalize">{r.recitationType}</span>}
                {r.nationality?.en && <span>· {r.nationality.en}</span>}
              </>
            ) : (
              <span>Timing estimated from ayah length</span>
            )}
          </span>
        </span>
        {active && <Check className="absolute right-2 top-2 h-4 w-4 text-[#D4AF6A]" />}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Choose a reciter">
      <div
        className="flex max-h-[min(88vh,calc(100dvh-2*max(16px,env(safe-area-inset-top))))] w-full max-w-4xl flex-col rounded-2xl border border-[#D4AF6A]/50 bg-[#0B1726] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#F5F1E8]">Choose a reciter</h2>
            <p className="text-xs text-[#AAB5C3]">
              Every reciter here has the complete Quran. The ayah being recited is highlighted as you listen.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-700 p-1.5 text-[#AAB5C3] hover:text-white" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8FA0B5]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or country…"
              className="w-full rounded-xl border border-slate-700 bg-[#07111F] py-2 ps-9 pe-3 text-sm text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-[#D4AF6A] focus:outline-none"
            />
          </div>
          {chip('all', `All (${reciters.length})`)}
          {chip('exact', `Highlighting (${reciters.filter((r) => r.syncReady || r.ayahSync).length})`)}
          {chip('murattal', 'Murattal')}
          {chip('mujawwad', 'Mujawwad')}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto pe-1 sm:grid-cols-2 lg:grid-cols-3">
          {LIBRARY_AVAILABLE && !query && filter === 'all' && card('', null)}
          {shown.map((r) => card(r.identifier, r))}
          {shown.length === 0 && <p className="col-span-full p-6 text-center text-sm text-[#8FA0B5]">No reciter matches.</p>}
        </div>
        <p className="mt-3 text-[10px] text-[#8FA0B5]">
          Recitations via{' '}
          <a href="https://www.mp3quran.net" target="_blank" rel="noreferrer" className="underline hover:text-[#D4AF6A]">
            MP3Quran.net
          </a>{' '}
          · Reciter photos: QuranHub by Qurani.ai
        </p>
      </div>
    </div>
  );
}
