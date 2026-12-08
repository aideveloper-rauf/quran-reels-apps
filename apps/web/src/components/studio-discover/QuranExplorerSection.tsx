import { lazy, Suspense, useState } from 'react';
import { BookMarked, Compass } from 'lucide-react';
import { QuranLibrary } from '../QuranLibrary.tsx';

// Discover is loaded on demand so the Studio's first load doesn't grow.
const DiscoverPanel = lazy(() => import('./DiscoverPanel.tsx'));

type View = 'library' | 'discover';

/**
 * Studio → Quran Explorer. "Quran Library" is the existing verified-edition explorer used to build
 * reels; "Discover" adds search, every Mushaf division, translations, tafsir, tajweed and reciters.
 */
export function QuranExplorerSection({ accessToken }: { accessToken: string }) {
  const [view, setView] = useState<View>(() =>
    new URLSearchParams(window.location.search).get('view') === 'discover' ? 'discover' : 'library',
  );

  function choose(next: View) {
    setView(next);
    const url = new URL(window.location.href);
    if (next === 'discover') url.searchParams.set('view', 'discover');
    else url.searchParams.delete('view');
    window.history.replaceState(window.history.state, '', url);
  }

  const tab = (key: View, label: string, Icon: typeof Compass) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === key}
      onClick={() => choose(key)}
      className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold transition ${
        view === key ? 'border-[#D4AF6A] text-[#F5F1E8]' : 'border-transparent text-[#8FA0B5] hover:text-[#F5F1E8]'
      }`}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Quran Explorer views" className="flex gap-1 border-b border-slate-700/60">
        {tab('library', 'Quran Library', BookMarked)}
        {tab('discover', 'Discover', Compass)}
      </div>
      {view === 'library' ? (
        <QuranLibrary accessToken={accessToken} />
      ) : (
        <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-slate-800/40" />}>
          <DiscoverPanel />
        </Suspense>
      )}
    </div>
  );
}
