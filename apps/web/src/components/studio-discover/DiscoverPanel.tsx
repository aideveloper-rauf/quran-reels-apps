import { useMemo, useState } from 'react';
import { BookOpen, Headphones, Search, Sparkles } from 'lucide-react';
import { api } from '../../services/api.ts';
import { AyahDetailPanel } from './AyahDetailPanel.tsx';
import { DiscoverBrowseTab } from './DiscoverBrowseTab.tsx';
import { DiscoverListenTab } from './DiscoverListenTab.tsx';
import { DiscoverSearchTab } from './DiscoverSearchTab.tsx';
import { ErrorNote, ProviderFooter, Skeleton, ui, useLoad } from './discoverShared.tsx';

type Tab = 'browse' | 'search' | 'listen';

const TABS: Array<{ key: Tab; label: string; icon: typeof BookOpen }> = [
  { key: 'browse', label: 'Read & Browse', icon: BookOpen },
  { key: 'search', label: 'Search', icon: Search },
  { key: 'listen', label: 'Listen', icon: Headphones },
];

/**
 * Discover: browse, search, tafsir, tajweed and 160+ reciters from the free Qurani.ai APIs,
 * served through our backend. Arabic is always shown from our verified edition when available.
 */
export default function DiscoverPanel() {
  const [tab, setTab] = useState<Tab>('browse');
  const [openAyah, setOpenAyah] = useState<string | null>(null);

  const status = useLoad(() => api.discover.status(), []);
  const surahs = useLoad(() => api.getSurahs(), []);
  const translationsLoad = useLoad(() => api.discover.editions({ type: 'translation' }), []);

  const translations = useMemo(() => {
    const list = translationsLoad.data?.editions ?? [];
    // Common languages first, then the rest alphabetically.
    const priority = ['en', 'ur', 'id', 'tr', 'fr', 'bn', 'ms', 'es', 'de', 'ru', 'fa', 'hi'];
    return list.slice().sort((a, b) => {
      const pa = priority.indexOf(a.language);
      const pb = priority.indexOf(b.language);
      return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb) || a.language.localeCompare(b.language) || a.englishName.localeCompare(b.englishName);
    });
  }, [translationsLoad.data]);

  if (status.loading && !status.data) return <Skeleton rows={4} />;
  if (status.data && !status.data.enabled) {
    return (
      <div className={`${ui.card} p-6 text-center`}>
        <Sparkles className="mx-auto h-6 w-6 text-[#D4AF6A]" />
        <p className="mt-2 text-sm font-semibold text-[#F5F1E8]">Discover is not available right now</p>
        <p className={`${ui.muted} mt-1`}>{status.data.reason}</p>
      </div>
    );
  }

  const surahList = surahs.data?.surahs ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              tab === key ? 'border-[#D4AF6A] bg-[#D4AF6A]/15 text-[#F5F1E8]' : 'border-slate-700 text-[#8FA0B5] hover:border-slate-500'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
        {status.data?.circuitOpen && (
          <span className="ml-auto text-[10px] text-amber-300">Provider is slow or down — showing cached data where possible.</span>
        )}
      </div>

      {(status.error || surahs.error || translationsLoad.error) && (
        <ErrorNote error={status.error ?? surahs.error ?? translationsLoad.error ?? ''} />
      )}

      <div className={`grid gap-4 ${openAyah && tab !== 'listen' ? 'xl:grid-cols-[minmax(0,1fr)_420px]' : ''}`}>
        <div className="min-w-0">
          {tab === 'browse' && <DiscoverBrowseTab surahs={surahList} translations={translations} onOpenAyah={setOpenAyah} />}
          {tab === 'search' && <DiscoverSearchTab surahs={surahList} translations={translations} onOpenAyah={setOpenAyah} />}
          {tab === 'listen' && <DiscoverListenTab surahs={surahList} />}
        </div>
        {openAyah && tab !== 'listen' && (
          <div className="xl:sticky xl:top-4 xl:self-start">
            <AyahDetailPanel reference={openAyah} translations={translations} onClose={() => setOpenAyah(null)} />
          </div>
        )}
      </div>

      <ProviderFooter />
    </div>
  );
}
