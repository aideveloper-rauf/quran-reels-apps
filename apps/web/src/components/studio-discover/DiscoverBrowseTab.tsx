import { useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import type { DiscoverEdition, QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import {
  ArabicAyahText,
  Attribution,
  DEFAULT_TRANSLATION,
  ErrorNote,
  QURAN_EDITION,
  Skeleton,
  ayahRef,
  ui,
  useLoad,
} from './discoverShared.tsx';

type Division = 'surah' | 'juz' | 'hizb' | 'hizb-quarter' | 'page' | 'manzil' | 'ruku' | 'sajdas';

const DIVISIONS: Array<{ key: Division; label: string; max: number }> = [
  { key: 'surah', label: 'Surah', max: 114 },
  { key: 'juz', label: 'Juz', max: 30 },
  { key: 'hizb', label: 'Hizb', max: 60 },
  { key: 'hizb-quarter', label: 'Hizb quarter (Rub‘)', max: 240 },
  { key: 'page', label: 'Mushaf page', max: 604 },
  { key: 'manzil', label: 'Manzil', max: 7 },
  { key: 'ruku', label: 'Ruku', max: 556 },
  { key: 'sajdas', label: 'Sajda ayahs', max: 1 },
];

const RENDER_STEP = 60;

interface Props {
  surahs: QuranSurah[];
  translations: DiscoverEdition[];
  onOpenAyah: (reference: string) => void;
}

/** Read the Quran by surah, juz, hizb, rub‘, page, manzil, ruku or sajda, with a parallel translation. */
export function DiscoverBrowseTab({ surahs, translations, onOpenAyah }: Props) {
  const [division, setDivision] = useState<Division>('juz');
  const [number, setNumber] = useState(30);
  const [translation, setTranslation] = useState(DEFAULT_TRANSLATION);
  const [visible, setVisible] = useState(RENDER_STEP);

  const max = DIVISIONS.find((d) => d.key === division)?.max ?? 1;
  const n = Math.min(Math.max(1, number || 1), max);

  const arabic = useLoad(() => api.discover.passage(division, n, QURAN_EDITION), [division, n]);
  const translated = useLoad(
    () => (translation ? api.discover.passage(division, n, translation) : Promise.resolve(null)),
    [division, n, translation],
  );
  const [randomAyah, setRandomAyah] = useState<Awaited<ReturnType<typeof api.discover.randomAyah>> | null>(null);

  const translationByNumber = useMemo(() => {
    const map = new Map<number, string>();
    for (const a of translated.data?.ayahs ?? []) map.set(a.number, a.text);
    return map;
  }, [translated.data]);

  const ayahs = arabic.data?.ayahs ?? [];
  const translationEdition = translations.find((t) => t.identifier === translation);

  async function surprise() {
    try {
      setRandomAyah(await api.discover.randomAyah([QURAN_EDITION, translation || DEFAULT_TRANSLATION]));
    } catch {
      setRandomAyah(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className={`${ui.card} flex flex-wrap items-center gap-2 p-3`}>
        <select
          className={ui.input}
          value={division}
          onChange={(e) => {
            setDivision(e.target.value as Division);
            setNumber(1);
            setVisible(RENDER_STEP);
          }}
          aria-label="Browse by"
        >
          {DIVISIONS.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
        {division === 'surah' ? (
          <select className={ui.input} value={n} onChange={(e) => setNumber(Number(e.target.value))} aria-label="Surah">
            {surahs.map((s) => (
              <option key={s.surahNumber} value={s.surahNumber}>
                {s.surahNumber}. {s.nameTransliteration} — {s.nameArabic}
              </option>
            ))}
          </select>
        ) : division !== 'sajdas' ? (
          <input
            type="number"
            min={1}
            max={max}
            value={number}
            onChange={(e) => {
              setNumber(Number(e.target.value));
              setVisible(RENDER_STEP);
            }}
            className={`${ui.input} w-24`}
            aria-label={`Number (1–${max})`}
          />
        ) : null}
        {division !== 'sajdas' && division !== 'surah' && <span className={ui.muted}>of {max}</span>}
        <select className={ui.input} value={translation} onChange={(e) => setTranslation(e.target.value)} aria-label="Translation">
          <option value="">No translation</option>
          {translations.map((t) => (
            <option key={t.identifier} value={t.identifier}>
              {t.language.toUpperCase()} · {t.englishName}
            </option>
          ))}
        </select>
        <button type="button" className={`${ui.button} ml-auto`} onClick={surprise}>
          <Shuffle className="h-3.5 w-3.5" /> Random ayah
        </button>
      </div>

      {randomAyah && (
        <div className={`${ui.card} border-[#D4AF6A]/40 p-4`}>
          {randomAyah.ayahs
            .filter((a) => a.edition.type === 'quran')
            .map((a) => (
              <button key="ar" type="button" className="block w-full text-left" onClick={() => onOpenAyah(ayahRef(a))}>
                <p className="mb-1 text-[10px] font-semibold uppercase text-[#D4AF6A]">
                  Random ayah · {a.surah.englishName} {ayahRef(a)}
                </p>
                <ArabicAyahText ayah={a} size="text-2xl" />
              </button>
            ))}
          {randomAyah.ayahs
            .filter((a) => a.edition.type !== 'quran')
            .map((a) => (
              <p key={a.edition.identifier} dir={a.edition.direction ?? 'auto'} className="mt-2 text-sm text-[#E2E8F0]">
                {a.text}
              </p>
            ))}
        </div>
      )}

      {arabic.error && <ErrorNote error={arabic.error} onRetry={arabic.reload} />}
      {arabic.loading && <Skeleton rows={5} />}

      {!arabic.loading && ayahs.length > 0 && (
        <div className="space-y-2">
          <p className={ui.muted}>
            {ayahs.length} ayahs · {ayahs[0].surah.englishName} {ayahRef(ayahs[0])} → {ayahs[ayahs.length - 1].surah.englishName}{' '}
            {ayahRef(ayahs[ayahs.length - 1])}
          </p>
          {ayahs.slice(0, visible).map((a, i) => (
            <div key={a.number}>
              {(i === 0 || ayahs[i - 1].surah.number !== a.surah.number) && (
                <p className="mb-1 mt-3 text-center text-xs font-semibold text-[#D4AF6A]">
                  {a.surah.name} · {a.surah.englishName} ({a.surah.englishNameTranslation})
                </p>
              )}
              <button
                type="button"
                onClick={() => onOpenAyah(ayahRef(a))}
                className={`${ui.card} block w-full p-3 text-left transition hover:border-[#D4AF6A]/60`}
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="rounded-full border border-[#D4AF6A]/40 px-2 py-0.5 text-[10px] text-[#D4AF6A]">{ayahRef(a)}</span>
                  {a.sajda && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">Sajda</span>}
                </div>
                <ArabicAyahText ayah={a} size="text-2xl" />
                {translationByNumber.get(a.number) && (
                  <p dir={translationEdition?.direction ?? 'auto'} className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                    {translationByNumber.get(a.number)}
                  </p>
                )}
              </button>
            </div>
          ))}
          {visible < ayahs.length && (
            <button type="button" className={`${ui.button} w-full justify-center`} onClick={() => setVisible((v) => v + RENDER_STEP)}>
              Show more ({ayahs.length - visible} remaining)
            </button>
          )}
          <Attribution source={arabic.data?.source} />
          {translated.data && <Attribution source={translated.data.source} />}
        </div>
      )}
    </div>
  );
}
