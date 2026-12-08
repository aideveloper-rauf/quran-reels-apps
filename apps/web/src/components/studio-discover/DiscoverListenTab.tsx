import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Repeat1, SkipBack, SkipForward, UserRound } from 'lucide-react';
import type { DiscoverReciter, QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { ArabicAyahText, Attribution, ErrorNote, QURAN_EDITION, Skeleton, ui, useLoad } from './discoverShared.tsx';

interface Props {
  surahs: QuranSurah[];
}

const NARRATION_LABEL = (id: string | null) => (id ? id.replace(/^quran-/, '').replace(/^\w/, (c) => c.toUpperCase()) : '—');

/** Reciter directory and a continuous ayah-by-ayah player with follow-along text. */
export function DiscoverListenTab({ surahs }: Props) {
  const reciters = useLoad(() => api.discover.reciters(), []);
  const [filter, setFilter] = useState('');
  const [narration, setNarration] = useState('quran-hafs');
  const [reciter, setReciter] = useState<DiscoverReciter | null>(null);
  const [surah, setSurah] = useState(1);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [repeatAyah, setRepeatAyah] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeRowRef = useRef<HTMLDivElement | null>(null);

  const manifest = useLoad(
    () => (reciter ? api.discover.audio(reciter.identifier, surah) : Promise.resolve(null)),
    [reciter?.identifier, surah],
  );
  const text = useLoad(() => api.discover.passage('surah', surah, QURAN_EDITION), [surah]);

  const narrations = useMemo(
    () => [...new Set((reciters.data?.reciters ?? []).map((r) => r.narratorIdentifier).filter(Boolean) as string[])].sort(),
    [reciters.data],
  );

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (reciters.data?.reciters ?? []).filter(
      (r) =>
        (!narration || r.narratorIdentifier === narration) &&
        (!q || r.englishName.toLowerCase().includes(q) || r.name.includes(filter.trim()) || (r.nationality?.en ?? '').toLowerCase().includes(q)),
    );
  }, [reciters.data, filter, narration]);

  const tracks = manifest.data?.tracks ?? [];
  const perAyah = tracks.length > 0;
  const currentUrl = perAyah ? tracks[index]?.url : manifest.data?.surahAudioUrl ?? null;
  const currentAyah = perAyah ? tracks[index]?.ayahNumber : null;
  const surahMeta = surahs.find((s) => s.surahNumber === surah);

  // Reset when the selection changes.
  useEffect(() => {
    audioRef.current?.pause();
    setPlaying(false);
    setIndex(0);
    setPlayError(null);
  }, [reciter?.identifier, surah]);

  useEffect(() => () => audioRef.current?.pause(), []);

  // Load + play the current track whenever it changes during playback.
  useEffect(() => {
    if (!playing || !currentUrl) return;
    const el = audioRef.current ?? (audioRef.current = new Audio());
    if (el.src !== currentUrl) el.src = currentUrl;
    el.play().catch(() => {
      setPlaying(false);
      setPlayError('The browser blocked playback or the file could not be loaded.');
    });
    el.onended = () => {
      if (perAyah && repeatAyah) {
        el.currentTime = 0;
        void el.play();
      } else if (perAyah && index < tracks.length - 1) {
        setIndex((i) => i + 1);
      } else {
        setPlaying(false);
      }
    };
    activeRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    if ('mediaSession' in navigator && reciter) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${surahMeta?.nameTransliteration ?? `Surah ${surah}`}${currentAyah ? ` · Ayah ${currentAyah}` : ''}`,
        artist: reciter.englishName,
        album: 'Quran',
        artwork: reciter.imageUrl ? [{ src: reciter.imageUrl, sizes: '512x512' }] : [],
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => setIndex((i) => Math.min(i + 1, Math.max(0, tracks.length - 1))));
      navigator.mediaSession.setActionHandler('previoustrack', () => setIndex((i) => Math.max(0, i - 1)));
    }
  }, [playing, currentUrl, index, perAyah, repeatAyah, tracks.length, reciter, surah, surahMeta, currentAyah]);

  function togglePlay() {
    setPlayError(null);
    if (playing) {
      audioRef.current?.pause();
      setPlaying(false);
    } else {
      setPlaying(true);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <input
            className={`${ui.input} flex-1`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Find a reciter or country"
            aria-label="Filter reciters"
          />
          <select className={ui.input} value={narration} onChange={(e) => setNarration(e.target.value)} aria-label="Narration (riwayah)">
            <option value="">All narrations</option>
            {narrations.map((n) => (
              <option key={n} value={n}>
                {NARRATION_LABEL(n)}
              </option>
            ))}
          </select>
        </div>
        {reciters.error && <ErrorNote error={reciters.error} onRetry={reciters.reload} />}
        {reciters.loading && <Skeleton rows={6} />}
        <p className={ui.muted}>{shown.length} reciters</p>
        <div className="grid max-h-[60vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {shown.map((r) => (
            <button
              key={r.identifier}
              type="button"
              onClick={() => setReciter(r)}
              className={`${ui.card} flex items-center gap-3 p-2.5 text-left transition hover:border-[#D4AF6A]/60 ${
                reciter?.identifier === r.identifier ? 'border-[#D4AF6A] bg-[#D4AF6A]/10' : ''
              }`}
            >
              {r.imageUrl ? (
                <img src={r.imageUrl} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800">
                  <UserRound className="h-5 w-5 text-[#8FA0B5]" />
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[#F5F1E8]">{r.englishName}</span>
                <span className="block truncate text-[10px] text-[#8FA0B5]">
                  {r.name} · {NARRATION_LABEL(r.narratorIdentifier)}
                  {r.recitationType ? ` · ${r.recitationType}` : ''}
                  {r.nationality?.en ? ` · ${r.nationality.en}` : ''}
                </span>
              </span>
            </button>
          ))}
        </div>
        <Attribution source={reciters.data?.source} />
      </section>

      <section className={`${ui.card} flex min-h-[420px] flex-col p-4`}>
        {!reciter ? (
          <div className="m-auto text-center">
            <p className="text-sm font-semibold text-[#F5F1E8]">Choose a reciter to start listening</p>
            <p className={ui.muted}>Continuous ayah-by-ayah playback with the verified Arabic text.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <div className="mr-auto">
                <p className="text-sm font-semibold text-[#F5F1E8]">{reciter.englishName}</p>
                {reciter.description?.en && <p className="line-clamp-2 max-w-md text-[11px] text-[#8FA0B5]">{reciter.description.en}</p>}
              </div>
              <select className={ui.input} value={surah} onChange={(e) => setSurah(Number(e.target.value))} aria-label="Surah">
                {surahs.map((s) => (
                  <option key={s.surahNumber} value={s.surahNumber}>
                    {s.surahNumber}. {s.nameTransliteration}
                  </option>
                ))}
              </select>
            </div>

            <div className="my-3 flex items-center gap-2">
              <button type="button" className={ui.button} onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={!perAyah || index === 0} aria-label="Previous ayah">
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button type="button" className={ui.primary} onClick={togglePlay} disabled={!currentUrl || manifest.loading}>
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                className={ui.button}
                onClick={() => setIndex((i) => Math.min(tracks.length - 1, i + 1))}
                disabled={!perAyah || index >= tracks.length - 1}
                aria-label="Next ayah"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className={`${ui.button} ${repeatAyah ? 'border-[#D4AF6A] text-[#D4AF6A]' : ''}`}
                onClick={() => setRepeatAyah((v) => !v)}
                disabled={!perAyah}
                aria-pressed={repeatAyah}
                title="Repeat the current ayah (for memorisation)"
              >
                <Repeat1 className="h-3.5 w-3.5" /> Repeat ayah
              </button>
              {currentAyah && <span className={`${ui.muted} ml-auto`}>Ayah {currentAyah} / {tracks.length}</span>}
            </div>

            {manifest.error && <ErrorNote error={manifest.error} onRetry={manifest.reload} />}
            {playError && <ErrorNote error={playError} />}
            {!perAyah && manifest.data && (
              <p className={ui.muted}>This reciter has whole-surah audio only, so the text isn’t followed ayah by ayah.</p>
            )}

            <div className="flex-1 space-y-2 overflow-y-auto pr-1" style={{ maxHeight: '50vh' }}>
              {text.loading && <Skeleton rows={4} />}
              {text.data?.ayahs.map((a, i) => {
                const active = perAyah && tracks[index]?.ayahNumber === a.numberInSurah;
                return (
                  <div
                    key={a.number}
                    ref={active ? activeRowRef : undefined}
                    onClick={() => {
                      if (!perAyah) return;
                      const t = tracks.findIndex((x) => x.ayahNumber === a.numberInSurah);
                      if (t >= 0) {
                        setIndex(t);
                        setPlaying(true);
                      }
                    }}
                    className={`cursor-pointer rounded-lg border p-2.5 transition ${
                      active ? 'border-[#D4AF6A] bg-[#D4AF6A]/10' : 'border-transparent hover:border-slate-700'
                    }`}
                  >
                    <span className="text-[10px] text-[#8FA0B5]">{i + 1}</span>
                    <ArabicAyahText ayah={a} size="text-xl" />
                  </div>
                );
              })}
            </div>
            <Attribution source={manifest.data?.source} />
          </>
        )}
      </section>
    </div>
  );
}
