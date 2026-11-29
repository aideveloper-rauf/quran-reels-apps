import { useEffect, useState } from 'react';
import { BookOpen, Search, Star } from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';

interface SurahExplorerPanelProps {
  surahs: QuranSurah[];
  selectedSurahNumber: number;
  loading: boolean;
  onSelectSurah: (surahNumber: number) => void;
}

const FAV_KEY = 'quran_reels_fav_surahs';

export function SurahExplorerPanel({
  surahs,
  selectedSurahNumber,
  loading,
  onSelectSurah,
}: SurahExplorerPanelProps) {
  const [tab, setTab] = useState<'all' | 'favorites'>('all');
  const [rawSearch, setRawSearch] = useState('');
  const [search, setSearch] = useState('');
  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_KEY);
      return saved ? (JSON.parse(saved) as number[]) : [1, 18, 36, 55, 67, 112];
    } catch {
      return [1, 18, 36, 55, 67, 112];
    }
  });

  // Debounced search
  useEffect(() => {
    const t = window.setTimeout(() => setSearch(rawSearch.trim().toLowerCase()), 150);
    return () => window.clearTimeout(t);
  }, [rawSearch]);

  function toggleFavorite(num: number) {
    setFavorites((prev) => {
      const next = prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num];
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
      return next;
    });
  }

  const filtered = surahs.filter((s) => {
    if (tab === 'favorites' && !favorites.includes(s.surahNumber)) return false;
    if (!search) return true;
    return (
      String(s.surahNumber) === search ||
      s.nameTransliteration.toLowerCase().includes(search) ||
      s.nameEnglish.toLowerCase().includes(search) ||
      s.nameArabic.includes(rawSearch.trim())
    );
  });

  return (
    <section
      aria-label="Surah Explorer"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 lg:h-[640px]"
    >
      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#07111F] p-1">
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'all'
              ? 'border border-[#D4AF6A]/50 bg-[#0D806A]/30 text-[#F5F1E8]'
              : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
          Surah List ({surahs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('favorites')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'favorites'
              ? 'border border-[#D4AF6A]/50 bg-[#0D806A]/30 text-[#F5F1E8]'
              : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
          }`}
        >
          <Star className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
          Favorites
        </button>
      </div>

      {/* Search */}
      <div className="relative mt-3">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#AAB5C3]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={rawSearch}
          onChange={(e) => setRawSearch(e.target.value)}
          placeholder="Search Surah (e.g., Al-Fatihah, 112)"
          aria-label="Search Surahs by number, Arabic name, or transliteration"
          className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] py-2 pl-8 pr-3 text-xs text-[#F5F1E8] placeholder-[#AAB5C3]/70 focus:border-[#D4AF6A] focus:outline-none"
        />
      </div>

      {/* Scrollable List */}
      <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1 max-h-[340px] lg:max-h-none">
        {loading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-[#07111F]/70" />
          ))
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#AAB5C3]">No matching Surahs found.</p>
        ) : (
          filtered.map((s) => {
            const active = s.surahNumber === selectedSurahNumber;
            const isFav = favorites.includes(s.surahNumber);
            return (
              <div
                key={s.surahNumber}
                className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                  active
                    ? 'border-[#D4AF6A] bg-[#0D2129] shadow-[0_0_12px_rgba(212,175,106,0.15)]'
                    : 'border-[#D4AF6A]/15 bg-[#07111F]/60 hover:border-[#D4AF6A]/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSurah(s.surahNumber)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      active
                        ? 'bg-[#0D806A] text-[#F5F1E8]'
                        : 'border border-[#D4AF6A]/35 bg-[#101C2C] text-[#D4AF6A]'
                    }`}
                  >
                    {s.surahNumber}
                  </span>
                  <div className="min-w-0">
                    <p dir="rtl" lang="ar" className="font-quran text-base leading-tight text-[#F5F1E8]">
                      {s.nameArabic}
                    </p>
                    <p className="truncate text-[11px] text-[#AAB5C3]">{s.nameTransliteration}</p>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[10px] text-[#AAB5C3]">{s.ayahCount} Ayahs</span>
                  <button
                    type="button"
                    aria-label={isFav ? `Remove ${s.nameTransliteration} from favorites` : `Favorite ${s.nameTransliteration}`}
                    onClick={() => toggleFavorite(s.surahNumber)}
                    className="p-0.5 text-[#AAB5C3] hover:text-[#D4AF6A]"
                  >
                    <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-[#D4AF6A] text-[#D4AF6A]' : ''}`} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
