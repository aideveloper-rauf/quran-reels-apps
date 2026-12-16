import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpenText, Clapperboard, Palette, Pause, Play, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { DiscoverEdition } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { MAX_PREFILL_AYAHS, createReelUrl } from './reelPrefill.ts';
import {
  ArabicAyahText,
  Attribution,
  DEFAULT_TRANSLATION,
  ErrorNote,
  QURAN_EDITION,
  Skeleton,
  TajweedText,
  ui,
  useLoad,
} from './discoverShared.tsx';

interface Props {
  reference: string;
  translations: DiscoverEdition[];
  onClose: () => void;
}

/** Everything about one ayah: verified Arabic, translations, tafsir, tajweed colouring and recitation. */
export function AyahDetailPanel({ reference, translations, onClose }: Props) {
  const [translationIds, setTranslationIds] = useState<string[]>([DEFAULT_TRANSLATION]);
  const [tafsirId, setTafsirId] = useState('en.mukhtasar');
  const [showTafsir, setShowTafsir] = useState(false);
  const [showTajweed, setShowTajweed] = useState(false);
  const [reciter, setReciter] = useState('ar.alafasy.hafs');
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const navigate = useNavigate();
  const [reelTo, setReelTo] = useState<number | null>(null);

  const main = useLoad(() => api.discover.ayah(reference, [QURAN_EDITION, ...translationIds]), [reference, translationIds.join(',')]);
  const tafsirs = useLoad(() => api.discover.editions({ type: 'tafsir' }), []);
  const reciters = useLoad(() => api.discover.reciters(), []);
  const tafsir = useLoad(
    () => (showTafsir ? api.discover.ayah(reference, [tafsirId]) : Promise.resolve(null)),
    [reference, tafsirId, showTafsir],
  );

  const arabic = main.data?.ayahs.find((a) => a.edition.type === 'quran') ?? null;
  // Tajweed colouring uses the provider's letters, so only offer it where they match our verified text.
  const tajweedAllowed = arabic?.canonicalMatch === true;
  const tajweed = useLoad(
    () => (showTajweed && tajweedAllowed ? api.discover.tajweed(reference) : Promise.resolve(null)),
    [reference, showTajweed, tajweedAllowed],
  );

  const verseByVerseReciters = useMemo(
    () => (reciters.data?.reciters ?? []).filter((r) => r.hasVerseByVerseAudio),
    [reciters.data],
  );

  useEffect(() => {
    audioRef.current?.pause();
    setPlaying(false);
    setAudioError(null);
  }, [reference, reciter]);

  useEffect(() => () => audioRef.current?.pause(), []);

  useEffect(() => setReelTo(null), [reference]);

  const reelFrom = arabic?.numberInSurah ?? 1;
  const reelMax = arabic ? Math.min(arabic.surah.numberOfAyahs, reelFrom + MAX_PREFILL_AYAHS - 1) : 1;
  const reelEnd = Math.min(Math.max(reelTo ?? reelFrom, reelFrom), reelMax);

  function makeReel() {
    if (!arabic) return;
    audioRef.current?.pause();
    navigate(createReelUrl({ surah: arabic.surah.number, from: reelFrom, to: reelEnd }));
  }

  async function togglePlay() {
    if (!arabic) return;
    if (playing) {
      audioRef.current?.pause();
      setPlaying(false);
      return;
    }
    setAudioError(null);
    try {
      const manifest = await api.discover.audio(reciter, arabic.surah.number, arabic.numberInSurah, arabic.numberInSurah);
      const track = manifest.tracks[0];
      if (!track) throw new Error('No recitation for this ayah from this reciter.');
      if (!audioRef.current) audioRef.current = new Audio();
      audioRef.current.src = track.url;
      audioRef.current.onended = () => setPlaying(false);
      await audioRef.current.play();
      setPlaying(true);
    } catch (e) {
      setPlaying(false);
      setAudioError(e instanceof Error ? e.message : 'Could not play this recitation.');
    }
  }

  function toggleTranslation(id: string) {
    setTranslationIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 3 ? cur : [...cur, id]));
  }

  return (
    <aside className={`${ui.card} flex max-h-[80vh] flex-col overflow-hidden`} aria-label={`Ayah ${reference}`}>
      <header className="flex items-center justify-between border-b border-slate-700/60 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-[#F5F1E8]">
            {arabic ? `${arabic.surah.englishName} · ${reference}` : reference}
          </p>
          {arabic && (
            <p className={ui.muted}>
              Juz {arabic.juz} · Page {arabic.page} · Hizb quarter {arabic.hizbQuarter}
              {arabic.sajda ? ' · Sajda' : ''}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Close ayah details" className="rounded p-1 text-[#8FA0B5] hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {main.error && <ErrorNote error={main.error} onRetry={main.reload} />}
        {main.loading && !main.data && <Skeleton rows={2} />}

        {arabic &&
          (showTajweed && tajweed.data ? (
            <div>
              <TajweedText words={tajweed.data.words} />
              <p className="mt-1 text-[10px] text-[#8FA0B5]">Tajweed colouring by Qurani.ai (letters match our verified text).</p>
            </div>
          ) : (
            <ArabicAyahText ayah={arabic} size="text-3xl" />
          ))}
        {tajweed.error && <ErrorNote error={tajweed.error} />}

        <div className="flex flex-wrap items-center gap-2">
          <select className={ui.input} value={reciter} onChange={(e) => setReciter(e.target.value)} aria-label="Reciter">
            {verseByVerseReciters.length === 0 && <option value={reciter}>Mishary Alafasy</option>}
            {verseByVerseReciters.map((r) => (
              <option key={r.identifier} value={r.identifier}>
                {r.englishName}
                {r.narratorIdentifier && r.narratorIdentifier !== 'quran-hafs' ? ` (${r.narratorIdentifier.replace('quran-', '')})` : ''}
              </option>
            ))}
          </select>
          <button type="button" className={ui.primary} onClick={togglePlay} disabled={!arabic}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />} {playing ? 'Pause' : 'Listen'}
          </button>
          <button
            type="button"
            className={ui.button}
            onClick={() => setShowTajweed((v) => !v)}
            disabled={!tajweedAllowed}
            title={tajweedAllowed ? 'Colour the tajweed rules' : 'Not available: provider letters differ from our verified text'}
          >
            <Palette className="h-3.5 w-3.5" /> {showTajweed ? 'Plain text' : 'Tajweed colours'}
          </button>
        </div>

        {audioError && <ErrorNote error={audioError} />}

        {arabic && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#D4AF6A]/30 bg-[#D4AF6A]/5 p-2.5">
            <label className="flex items-center gap-1.5 text-xs text-[#CBD5E1]">
              Ayah {reelFrom} through
              <input
                type="number"
                min={reelFrom}
                max={reelMax}
                value={reelEnd}
                onChange={(e) => setReelTo(Number(e.target.value))}
                className={`${ui.input} w-20 py-1`}
                aria-label="Last ayah of the reel"
              />
            </label>
            <button type="button" className={`${ui.primary} ml-auto`} onClick={makeReel}>
              <Clapperboard className="h-3.5 w-3.5" /> Make a reel
            </button>
          </div>
        )}

        <section>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#D4AF6A]">Translations (up to 3)</p>
          <div className="mb-3 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
            {translations.map((t) => (
              <button
                key={t.identifier}
                type="button"
                onClick={() => toggleTranslation(t.identifier)}
                className={`rounded-full border px-2 py-0.5 text-[10px] ${
                  translationIds.includes(t.identifier)
                    ? 'border-[#D4AF6A] bg-[#D4AF6A]/15 text-[#F5F1E8]'
                    : 'border-slate-700 text-[#8FA0B5] hover:border-slate-500'
                }`}
              >
                {t.language.toUpperCase()} · {t.englishName}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {main.data?.ayahs
              .filter((a) => a.edition.type !== 'quran')
              .map((a) => (
                <div key={a.edition.identifier}>
                  <p className={ui.muted}>{a.edition.englishName}</p>
                  <p dir={a.edition.direction ?? 'auto'} className="text-sm leading-relaxed text-[#E2E8F0]">
                    {a.text}
                  </p>
                </div>
              ))}
          </div>
        </section>

        <section>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button type="button" className={ui.button} onClick={() => setShowTafsir((v) => !v)}>
              <BookOpenText className="h-3.5 w-3.5" /> {showTafsir ? 'Hide tafsir' : 'Show tafsir'}
            </button>
            {showTafsir && (
              <select className={ui.input} value={tafsirId} onChange={(e) => setTafsirId(e.target.value)} aria-label="Tafsir">
                {(tafsirs.data?.editions ?? [{ identifier: tafsirId, englishName: tafsirId, language: '' } as DiscoverEdition]).map((t) => (
                  <option key={t.identifier} value={t.identifier}>
                    {t.language ? `${t.language.toUpperCase()} · ` : ''}
                    {t.englishName || t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {showTafsir && tafsir.loading && <Skeleton rows={2} />}
          {showTafsir && tafsir.error && <ErrorNote error={tafsir.error} onRetry={tafsir.reload} />}
          {showTafsir &&
            tafsir.data?.ayahs.map((a) => (
              <div key={a.edition.identifier} className="rounded-lg bg-[#07111F]/70 p-3">
                <p dir={a.edition.direction ?? 'auto'} className="whitespace-pre-line text-sm leading-relaxed text-[#E2E8F0]">
                  {a.text}
                </p>
                <Attribution source={tafsir.data?.source} />
              </div>
            ))}
        </section>

        <Attribution source={main.data?.source} />
      </div>
    </aside>
  );
}
