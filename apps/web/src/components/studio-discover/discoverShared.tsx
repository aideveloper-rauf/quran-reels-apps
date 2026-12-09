import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ExternalLink, ShieldCheck } from 'lucide-react';
import type { DiscoverAyah, DiscoverSource, DiscoverTajweedWord } from '@quran-reels/shared-types';
import { splitLeadingBismillah } from '../studio-quran/AyahBrowserPanel.tsx';

export const QURAN_EDITION = 'quran-uthmani';
export const DEFAULT_TRANSLATION = 'en.sahih';

export const ui = {
  card: 'rounded-xl border border-slate-700/60 bg-[#0B1726]/80',
  input:
    'rounded-lg border border-slate-700 bg-[#07111F] px-3 py-2 text-sm text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/70',
  button:
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-[#0B1726] px-3 py-2 text-xs font-semibold text-[#F5F1E8] transition hover:border-[#D4AF6A]/70 disabled:cursor-not-allowed disabled:opacity-50',
  primary:
    'inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF6A] px-3 py-2 text-xs font-semibold text-[#07111F] transition hover:bg-[#E5C487] disabled:cursor-not-allowed disabled:opacity-50',
  muted: 'text-xs text-[#8FA0B5]',
  arabic: "font-['Amiri',serif] text-[#F5F1E8] leading-loose",
};

/** Load data with cancellation of stale responses. `deps` re-run the loader. */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps);

  const reload = useCallback(() => {
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    run()
      .then((d) => {
        if (id === seq.current) setData(d);
      })
      .catch((e: unknown) => {
        if (id === seq.current) setError(e instanceof Error ? e.message : 'Something went wrong.');
      })
      .finally(() => {
        if (id === seq.current) setLoading(false);
      });
  }, [run]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, loading, reload };
}

export function ErrorNote({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{error}</div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-semibold underline">
          Retry
        </button>
      )}
    </div>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-800/50" />
      ))}
    </div>
  );
}

export function Attribution({ source }: { source: DiscoverSource | null | undefined }) {
  if (!source) return null;
  return (
    <p className="mt-3 text-[10px] text-[#8FA0B5]">
      Source:{' '}
      <a href={source.providerUrl} target="_blank" rel="noreferrer" className="underline hover:text-[#D4AF6A]">
        {source.providerName}
      </a>
      {source.editionName ? ` · ${source.editionName}` : ''}
      {source.cached ? ' · cached' : ''}
    </p>
  );
}

export const ayahRef = (a: Pick<DiscoverAyah, 'surah' | 'numberInSurah'>) => `${a.surah.number}:${a.numberInSurah}`;

/**
 * Arabic text of an ayah. Shows OUR canonical text whenever the API attached it; the provider's
 * text is only shown (clearly labelled) when we have no canonical edition loaded.
 */
export function ArabicAyahText({
  ayah,
  size = 'text-2xl',
  showBismillah = true,
}: {
  ayah: DiscoverAyah;
  size?: string;
  showBismillah?: boolean;
}) {
  const verified = typeof ayah.canonicalText === 'string' && ayah.canonicalText.length > 0;
  const text = verified ? (ayah.canonicalText as string) : ayah.text;
  const canSplit = ayah.numberInSurah === 1 && ayah.surah.number !== 1 && ayah.surah.number !== 9;
  const { bismillah, rest } = canSplit ? splitLeadingBismillah(text) : { bismillah: null, rest: text };

  return (
    <div>
      {bismillah && showBismillah && (
        <p dir="rtl" className={`${ui.arabic} mb-1 text-center text-lg text-[#D4AF6A]`}>
          {bismillah}
        </p>
      )}
      <p dir="rtl" lang="ar" className={`${ui.arabic} ${size} text-right`}>
        {rest}
      </p>
      {!verified && (
        <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-300/90">
          <AlertTriangle className="h-3 w-3" /> Text from Qurani.ai — not checked against our verified edition
        </p>
      )}
      {verified && ayah.canonicalMatch === false && (
        <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-300/90">
          <ShieldCheck className="h-3 w-3" /> Provider spelling differs here — showing our verified text
        </p>
      )}
    </div>
  );
}

// Order matters: the first match wins (e.g. "idgham_ghunnah_noon" is idgham, not plain ghunnah).
// Class names as served by Qurani.ai (checked on a 60-ayah sample, 35 distinct classes).
const TAJWEED_COLOURS: Array<[RegExp, string, string]> = [
  [/^madd/, '#F87171', 'Madd (prolongation)'],
  [/^idgham/, '#A78BFA', 'Idgham (merging)'],
  [/^ikha?fa/, '#A3E635', 'Ikhfa (concealment)'],
  [/^iqlab/, '#60A5FA', 'Iqlab (conversion)'],
  [/ghunn/, '#34D399', 'Ghunnah (nasalisation)'],
  [/^qalqal/, '#22D3EE', 'Qalqalah (echo)'],
  [/^izhar/, '#FBBF24', 'Izhar (clear)'],
  [/^tafkh/, '#3B82F6', 'Tafkheem (heavy)'],
  [/^tarq/, '#93C5FD', 'Tarqeeq (light)'],
  [/^(ham_wasl|slnt|la+m_shams)/, '#64748B', 'Silent / connecting letter'],
];

export function tajweedStyle(cls: string): { colour: string; label: string } {
  for (const [re, colour, label] of TAJWEED_COLOURS) if (re.test(cls)) return { colour, label };
  return { colour: '#D4AF6A', label: cls.replace(/_/g, ' ') };
}

function colourWord(word: DiscoverTajweedWord): ReactNode[] {
  const rules = word.rules.slice().sort((a, b) => a.offset - b.offset);
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const r of rules) {
    if (r.offset < cursor) continue; // overlapping rule: keep the first
    if (r.offset > cursor) parts.push(word.text.slice(cursor, r.offset));
    const { colour, label } = tajweedStyle(r.cls);
    parts.push(
      <span key={`${r.offset}-${r.cls}`} style={{ color: colour }} title={label}>
        {word.text.slice(r.offset, r.offset + r.len)}
      </span>,
    );
    cursor = r.offset + r.len;
  }
  if (cursor < word.text.length) parts.push(word.text.slice(cursor));
  return parts;
}

export function TajweedText({ words }: { words: DiscoverTajweedWord[] }) {
  const used = new Map<string, string>();
  for (const w of words) for (const r of w.rules) {
    const s = tajweedStyle(r.cls);
    used.set(s.label, s.colour);
  }
  return (
    <div>
      <p dir="rtl" lang="ar" className={`${ui.arabic} text-right text-3xl`}>
        {words.map((w) => (
          <span key={w.position}>
            {colourWord(w)}{' '}
          </span>
        ))}
      </p>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
        {[...used.entries()].map(([label, colour]) => (
          <span key={label} className="inline-flex items-center gap-1 text-[10px] text-[#CBD5E1]">
            <span className="h-2 w-2 rounded-full" style={{ background: colour }} /> {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ProviderFooter() {
  return (
    <p className="flex flex-wrap items-center gap-1 text-[10px] text-[#8FA0B5]">
      Quran data, translations, tafsir, tajweed and recitations in Discover come from the free
      <a href="https://qurani.ai" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline">
        Qurani.ai (QuranHub by Misraj AI) <ExternalLink className="h-2.5 w-2.5" />
      </a>
      APIs. Translations, tafsir and recitations belong to their original authors and publishers.
      <a href="https://qurani.ai/en/terms" target="_blank" rel="noreferrer" className="underline">
        Terms
      </a>
    </p>
  );
}
