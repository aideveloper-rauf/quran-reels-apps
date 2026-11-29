import { useEffect, useState } from 'react';
import type { QuranAyah, QuranEdition, QuranSurah } from '@quran-reels/shared-types';
import { api, ApiError } from '../services/api.ts';

export function QuranLibrary() {
  const [editions, setEditions] = useState<QuranEdition[]>([]);
  const [selectedEditionId, setSelectedEditionId] = useState<string>('');
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [ayahs, setAyahs] = useState<QuranAyah[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{
      ayahId: number;
      surahNumber: number;
      ayahNumber: number;
      surahNameArabic: string;
      surahNameTransliteration: string;
      textCanonical: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        const [edRes, surahRes] = await Promise.all([api.getEditions(), api.getSurahs()]);
        setEditions(edRes.editions);
        setSurahs(surahRes.surahs);
        if (edRes.editions[0]) {
          setSelectedEditionId(edRes.editions[0].id);
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? `${err.message} (Ensure MySQL is configured and run npm --workspace=@quran-reels/api run db:migrate && db:seed)`
            : 'Failed to load Quran library.',
        );
      } finally {
        setLoading(false);
      }
    }
    void loadInitial();
  }, []);

  useEffect(() => {
    if (!selectedEditionId) return;
    async function loadAyahs() {
      try {
        const res = await api.getSurahAyahs(selectedSurah, selectedEditionId);
        setAyahs(res.ayahs);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load Ayahs.');
      }
    }
    void loadAyahs();
  }, [selectedSurah, selectedEditionId]);

  async function handleSearch() {
    if (searchQuery.trim().length < 2) return;
    try {
      const res = await api.searchQuran(searchQuery);
      setSearchResults(res.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed.');
    }
  }

  const activeEdition = editions.find((e) => e.id === selectedEditionId);

  if (loading) {
    return <p className="text-sm text-slate-400">Loading canonical Quran library...</p>;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 text-sm text-amber-200">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {activeEdition?.isDemoSample && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 text-xs text-amber-200">
          <strong>Development Sample Edition Active:</strong> {activeEdition.name} (Source:{' '}
          {activeEdition.sourceName} · License: {activeEdition.licenseName}). Only sample Surahs (1 &amp;
          112) are seeded in dev; canonical Arabic text is read-only.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Approved Edition</label>
          <select
            value={selectedEditionId}
            onChange={(e) => setSelectedEditionId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          >
            {editions.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {ed.name} ({ed.reading})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Surah (1–114)</label>
          <select
            value={selectedSurah}
            onChange={(e) => setSelectedSurah(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          >
            {surahs.map((s) => (
              <option key={s.surahNumber} value={s.surahNumber}>
                {s.surahNumber}. {s.nameTransliteration} — {s.nameArabic} ({s.ayahCount} Ayahs)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">
            Search Canonical Arabic
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              dir="rtl"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => void handleSearch()}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500"
            >
              Search
            </button>
          </div>
        </div>
      </div>

      {searchResults.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-emerald-300">
              Search Results ({searchResults.length})
            </h3>
            <button
              type="button"
              onClick={() => setSearchResults([])}
              className="text-xs text-slate-400 hover:text-white"
            >
              Clear
            </button>
          </div>
          {searchResults.map((r) => (
            <button
              key={r.ayahId}
              type="button"
              onClick={() => {
                setSelectedSurah(r.surahNumber);
                setSearchResults([]);
              }}
              className="w-full text-left rounded-lg border border-slate-800 bg-slate-950/70 p-3 hover:border-emerald-500/40"
            >
              <span className="text-xs text-slate-400">
                Surah {r.surahNumber}:{r.ayahNumber} ({r.surahNameTransliteration})
              </span>
              <p dir="rtl" className="mt-1 text-lg text-white font-serif">
                {r.textCanonical}
              </p>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-4">
        {ayahs.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
            No Ayahs seeded for Surah {selectedSurah} in this dev sample edition. Select Surah 1
            (Al-Fatihah) or Surah 112 (Al-Ikhlas) to inspect canonical word tokens.
          </div>
        ) : (
          ayahs.map((ayah) => (
            <div
              key={ayah.id}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Surah {ayah.surahNumber} · Ayah {ayah.ayahNumber}
                </span>
                <span>{ayah.words.length} canonical tokens (read-only)</span>
              </div>
              <p dir="rtl" className="text-2xl leading-loose text-white font-serif">
                {ayah.textCanonical}
              </p>
              <div dir="rtl" className="flex flex-wrap gap-1.5 pt-1">
                {ayah.words.map((w) => (
                  <span
                    key={w.id}
                    className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-xs text-emerald-300"
                    title={`Word #${w.wordPosition} (ID: ${w.id})`}
                  >
                    {w.tokenCanonical}
                  </span>
                ))}
              </div>
              {ayah.translationText && (
                <p className="border-t border-slate-800 pt-2 text-sm text-slate-300">
                  {ayah.translationText}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
