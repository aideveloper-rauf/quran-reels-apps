import { useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { DiscoverEdition, DiscoverSearchResult, QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { ArabicAyahText, Attribution, ErrorNote, Skeleton, ayahRef, ui } from './discoverShared.tsx';

const PAGE_SIZE = 10;

interface Props {
  surahs: QuranSurah[];
  translations: DiscoverEdition[];
  onOpenAyah: (reference: string) => void;
}

/** Exact or fuzzy keyword search over the Arabic text or any translation (free Qurani.ai search). */
export function DiscoverSearchTab({ surahs, translations, onOpenAyah }: Props) {
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState('ar'); // 'ar' = Arabic text; otherwise a translation edition id
  const [exact, setExact] = useState(false);
  const [surah, setSurah] = useState(0);
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<DiscoverSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function run(nextOffset: number) {
    const q = query.trim();
    if (q.length < 2) {
      setError('Type at least 2 characters.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.discover.search({
        q,
        ...(target === 'ar' ? { language: 'ar' } : { edition: target }),
        surah: surah || undefined,
        exact,
        limit: PAGE_SIZE,
        offset: nextOffset,
      });
      setResult(res);
      setOffset(nextOffset);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(0);
  }

  const hasNext = result ? result.hits.length === PAGE_SIZE : false;

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className={`${ui.card} grid gap-2 p-3 md:grid-cols-[1fr_auto_auto_auto_auto]`}>
        <input
          className={ui.input}
          dir="auto"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the Quran — e.g. رحمة, mercy, patience"
          aria-label="Search text"
          maxLength={100}
        />
        <select className={ui.input} value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Search in">
          <option value="ar">Arabic text</option>
          {translations.map((t) => (
            <option key={t.identifier} value={t.identifier}>
              {t.language.toUpperCase()} · {t.englishName}
            </option>
          ))}
        </select>
        <select className={ui.input} value={surah} onChange={(e) => setSurah(Number(e.target.value))} aria-label="Surah filter">
          <option value={0}>All surahs</option>
          {surahs.map((s) => (
            <option key={s.surahNumber} value={s.surahNumber}>
              {s.surahNumber}. {s.nameTransliteration}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 px-1 text-xs text-[#CBD5E1]">
          <input type="checkbox" checked={exact} onChange={(e) => setExact(e.target.checked)} />
          Exact match
        </label>
        <button type="submit" className={ui.primary} disabled={loading}>
          <Search className="h-3.5 w-3.5" /> Search
        </button>
      </form>

      {error && <ErrorNote error={error} />}
      {loading && <Skeleton rows={3} />}

      {result && !loading && (
        <div className="space-y-2">
          <p className={ui.muted}>
            {result.hits.length === 0
              ? `No results for “${result.keyword}”.`
              : `Results ${offset + 1}–${offset + result.hits.length} for “${result.keyword}” (${result.searchType} search${
                  result.edition ? ` in ${result.edition.englishName}` : ''
                })`}
          </p>
          {result.hits.map((hit) => (
            <button
              key={`${hit.number}`}
              type="button"
              onClick={() => onOpenAyah(ayahRef(hit))}
              className={`${ui.card} block w-full p-3 text-left transition hover:border-[#D4AF6A]/60`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="rounded-full bg-[#D4AF6A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D4AF6A]">
                  {hit.surah.englishName} {ayahRef(hit)}
                </span>
                {hit.relevanceScore !== null && <span className={ui.muted}>relevance {Math.round(hit.relevanceScore)}</span>}
              </div>
              {result.isArabic || result.edition?.type === 'quran' ? (
                <ArabicAyahText ayah={hit} size="text-xl" showBismillah={false} />
              ) : (
                <p dir={result.edition?.direction ?? 'auto'} className="text-sm text-[#E2E8F0]">
                  {hit.text}
                </p>
              )}
            </button>
          ))}
          <div className="flex items-center justify-between">
            <button type="button" className={ui.button} disabled={offset === 0 || loading} onClick={() => run(Math.max(0, offset - PAGE_SIZE))}>
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <button type="button" className={ui.button} disabled={!hasNext || loading} onClick={() => run(offset + PAGE_SIZE)}>
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <Attribution source={result.source} />
        </div>
      )}
    </div>
  );
}
