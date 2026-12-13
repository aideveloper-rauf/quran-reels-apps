/**
 * The listening layout of /listen (design 31): a large now-playing card, the ayah being recited with
 * its translation, a playlist of ayah ranges, and on the right the reciter chooser and listening
 * options. Uses the same player engine as the reader; highlighting uses verified timing only.
 */
import { useMemo, useState } from 'react';
import { BadgeCheck, BookOpen, Clock, Heart, Landmark, ListMusic, Mic2, Pause, Play, Repeat, Repeat1, Search, Settings2, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import type { DiscoverReciter, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { ReciterAvatar } from './ListenChrome.tsx';
import { usePassage } from './ReaderPanel.tsx';
import { splitBasmala } from '../home/MushafView.tsx';
import { useClockValue, useCurrentAyah, type ListenPlayer } from './useListenPlayer.ts';
import type { ListenPrefs } from './listenData.ts';

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
};

const card = 'rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 shadow-[0_10px_40px_rgba(0,0,0,0.35)]';

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-[#10B981]' : 'bg-white/15'}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

export function ListenStage({
  player,
  meta,
  reciter,
  reciterLabel,
  verses,
  prefs,
  setPrefs,
  onPrev,
  onNext,
  onReciters,
}: {
  player: ListenPlayer;
  meta: QuranSurah | null;
  reciter: DiscoverReciter | null;
  reciterLabel: string;
  verses: QuranAyah[];
  prefs: ListenPrefs;
  setPrefs: (p: Partial<ListenPrefs>) => void;
  onPrev: () => void;
  onNext: () => void;
  onReciters: () => void;
}) {
  const time = useClockValue(player, (s) => s.time);
  const duration = useClockValue(player, (s) => s.duration);
  const current = useCurrentAyah(player);
  const translation = usePassage(meta?.surahNumber ?? 1, prefs.showTranslation ? (prefs.translations[0] ?? 'en.sahih') : null);
  const ayah = verses.find((v) => v.ayahNumber === (current ?? 1));

  // Playlist: the surah in ranges of 50 ayahs (or one range for short surahs).
  const chunks = useMemo(() => {
    const n = meta?.ayahCount ?? 0;
    const size = n > 60 ? 50 : n || 1;
    const out: { from: number; to: number; ms: number | null }[] = [];
    for (let from = 1; from <= n; from += size) {
      const to = Math.min(n, from + size - 1);
      const t = player.ayahTimings?.ayahs;
      const a = t?.find((x) => x.ayah === from);
      const b = t?.find((x) => x.ayah === to);
      out.push({ from, to, ms: a && b ? b.endMs - a.startMs : null });
    }
    return out;
  }, [meta, player.ayahTimings]);

  const RepeatIcon = prefs.repeat === 'ayah' ? Repeat1 : Repeat;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <section className={`${card} overflow-hidden p-4`}>
        <div className="flex flex-col gap-4 sm:flex-row">
          <img src="/images/home/night.webp" alt="" aria-hidden="true" className="h-40 w-full shrink-0 rounded-xl object-cover sm:h-44 sm:w-64" />
          <div className="min-w-0 flex-1">
            <p lang="ar" dir="rtl" className="text-right font-quran text-4xl text-[#F5D27A] sm:text-left">
              سُورَةُ {meta?.nameArabic}
            </p>
            <h2 className="mt-1 text-2xl font-semibold text-white">Surah {meta?.nameTransliteration}</h2>
            <p className="text-[#C8D2DC]">{meta?.nameEnglish}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#C8D2DC]">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {meta?.ayahCount} Ayahs
              </span>
              <span className="inline-flex items-center gap-1.5 capitalize">
                <Landmark className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {meta?.revelationPlace === 'madinah' ? 'Madani' : 'Makki'}
              </span>
              {duration > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {fmt(duration)}
                </span>
              )}
            </p>
            <button type="button" onClick={onReciters} className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left hover:border-[#D4AF6A]/60">
              <ReciterAvatar reciter={reciter} className="h-10 w-10 rounded-full ring-2 ring-[#D4AF6A]/60" />
              <span>
                <span className="block text-xs text-[#9FB0C2]">Recitation by</span>
                <span className="block font-semibold text-white">{reciterLabel}</span>
              </span>
              {player.ayahTimings && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-[#34D399]/60 bg-[#10B981]/20 px-2 py-0.5 text-xs text-[#A7F3D0]">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified timing
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 text-sm tabular-nums text-[#C8D2DC]">
          <span className="w-16 text-right">{fmt(time)}</span>
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            step={0.5}
            value={Math.min(time, duration || 0)}
            onChange={(e) => player.seek(Number(e.target.value))}
            aria-label="Seek"
            className="h-1.5 flex-1 cursor-pointer accent-[#10B981]"
          />
          <span className="w-16">{fmt(duration)}</span>
        </div>
        <div className="mt-3 flex items-center justify-center gap-3 sm:gap-5">
          <button
            type="button"
            aria-label={`Repeat: ${prefs.repeat}`}
            onClick={() => setPrefs({ repeat: prefs.repeat === 'none' ? 'surah' : prefs.repeat === 'surah' ? 'ayah' : 'none' })}
            className={`flex h-10 w-10 items-center justify-center rounded-full ${prefs.repeat !== 'none' ? 'text-[#34D399]' : 'text-[#C8D2DC]'} hover:bg-white/5`}
          >
            <RepeatIcon className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Previous surah" onClick={onPrev} className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/5">
            <SkipBack className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label={player.isPlaying ? 'Pause' : 'Play'}
            onClick={player.toggle}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-b from-[#34D399] to-[#059669] text-white shadow-[0_0_28px_rgba(16,185,129,0.55)]"
          >
            {player.isPlaying ? <Pause className="h-7 w-7" /> : <Play className="ml-1 h-7 w-7" />}
          </button>
          <button type="button" aria-label="Next surah" onClick={onNext} className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/5">
            <SkipForward className="h-6 w-6" />
          </button>
          <label className="hidden items-center gap-2 text-[#C8D2DC] sm:flex">
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            <input type="range" min={0} max={1} step={0.05} value={prefs.volume} onChange={(e) => setPrefs({ volume: Number(e.target.value) })} aria-label="Volume" className="w-24 accent-[#10B981]" />
          </label>
        </div>
      </section>

      {ayah && (
        <section className={`${card} p-4`} aria-live="polite">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#E9C46A]">
            Now reciting · {meta?.surahNumber}:{ayah.ayahNumber}
          </p>
          <p lang="ar" dir="rtl" className="font-quran text-[26px] leading-[2] text-[#F5F1E8] sm:text-[30px]">
            {ayah.words?.length ? splitBasmala(ayah).rest.map((w) => w.tokenCanonical).join(' ') : ayah.textCanonical}
          </p>
          {prefs.showTranslation && translation.map?.get(ayah.ayahNumber) && <p className="mt-2 text-[15px] leading-relaxed text-[#C8D2DC]">{translation.map.get(ayah.ayahNumber)}</p>}
          {!player.ayahTimings && <p className="mt-2 text-xs text-[#9FB0C2]">This recording has no verified timing, so the ayah shown here does not follow the audio.</p>}
        </section>
      )}

      <section className={`${card} p-4`}>
        <h3 className="mb-2 flex items-center gap-2 font-semibold text-white">
          <ListMusic className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Playlist — Surah {meta?.nameTransliteration}
          <span className="ml-auto text-sm font-normal text-[#9FB0C2]">{meta?.ayahCount} Ayahs</span>
        </h3>
        <ul className="flex flex-col gap-1">
          {chunks.map((c) => {
            const on = current !== null && current >= c.from && current <= c.to;
            return (
              <li key={c.from}>
                <button
                  type="button"
                  onClick={() => player.seekToAyah(c.from, true)}
                  disabled={!player.ayahTimings && c.from > 1}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm disabled:opacity-40 ${on ? 'border-[#34D399]/70 bg-[#10B981]/20 text-white' : 'border-transparent text-[#D5DCE6] hover:bg-white/5'}`}
                >
                  <Play className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
                  <span className="flex-1">{c.from === c.to ? `Ayah ${c.from}` : `Ayah ${c.from} – ${c.to}`}</span>
                  {c.ms !== null && <span className="tabular-nums text-[#9FB0C2]">{fmt(c.ms / 1000)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function ListenSidePanel({
  reciters,
  selected,
  onPick,
  prefs,
  setPrefs,
  player,
}: {
  reciters: DiscoverReciter[];
  selected: string;
  onPick: (id: string) => void;
  prefs: ListenPrefs;
  setPrefs: (p: Partial<ListenPrefs>) => void;
  player: ListenPlayer;
}) {
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'sync' | 'az'>('all');
  const [favs, setFavs] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('qs.reciters.fav') ?? '[]');
    } catch {
      return [];
    }
  });
  const toggleFav = (id: string) => {
    const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
    setFavs(next);
    localStorage.setItem('qs.reciters.fav', JSON.stringify(next));
  };
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = reciters.filter((r) => !s || `${r.englishName} ${r.name}`.toLowerCase().includes(s));
    if (tab === 'sync') l = l.filter((r) => (r as DiscoverReciter & { syncReady?: boolean }).syncReady);
    if (tab === 'az') l = [...l].sort((a, b) => a.englishName.localeCompare(b.englishName));
    return [...l.filter((r) => favs.includes(r.identifier)), ...l.filter((r) => !favs.includes(r.identifier))];
  }, [reciters, q, tab, favs]);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <section className={`${card} p-4`}>
        <h3 className="mb-3 flex items-center gap-2 text-[17px] font-semibold text-white">
          <Mic2 className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Choose Reciter
        </h3>
        <label className="relative block">
          <span className="sr-only">Search reciters</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0C2]" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reciter…" className="w-full rounded-full border border-white/15 bg-[#0A1626] py-2 pl-9 pr-3 text-sm text-white" />
        </label>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-sm">
          {(
            [
              ['all', 'All'],
              ['sync', 'Highlighting'],
              ['az', 'A–Z'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-full py-1 ${tab === k ? 'bg-[#10B981]/30 text-white ring-1 ring-[#34D399]/70' : 'text-[#C8D2DC] hover:bg-white/5'}`}>
              {l}
            </button>
          ))}
        </div>
        <ul className="mt-2 flex max-h-[340px] flex-col gap-1 overflow-y-auto pr-1">
          {list.map((r) => (
            <li key={r.identifier} className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 ${r.identifier === selected ? 'border-[#34D399]/70 bg-[#10B981]/15' : 'border-transparent hover:bg-white/5'}`}>
              <button type="button" onClick={() => onPick(r.identifier)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                <ReciterAvatar reciter={r} className="h-9 w-9 shrink-0 rounded-full" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-white">{r.englishName}</span>
                  <span lang="ar" dir="rtl" className="block truncate text-xs text-[#9FB0C2]">
                    {r.name}
                  </span>
                </span>
              </button>
              <button type="button" aria-label={favs.includes(r.identifier) ? 'Remove from favourites' : 'Add to favourites'} onClick={() => toggleFav(r.identifier)} className="p-1">
                <Heart className={`h-4 w-4 ${favs.includes(r.identifier) ? 'fill-[#F43F5E] text-[#F43F5E]' : 'text-[#9FB0C2]'}`} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} p-4`}>
        <h3 className="mb-2 flex items-center gap-2 text-[17px] font-semibold text-white">
          <Settings2 className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Listening Options
        </h3>
        <ul className="flex flex-col gap-2.5 text-sm text-[#D5DCE6]">
          <li className="flex items-center justify-between gap-2">
            Continue to the next surah <Toggle label="Continue to the next surah" on={prefs.autoNext} onChange={(v) => setPrefs({ autoNext: v })} />
          </li>
          <li className="flex items-center justify-between gap-2">
            Repeat surah <Toggle label="Repeat surah" on={prefs.repeat === 'surah'} onChange={(v) => setPrefs({ repeat: v ? 'surah' : 'none' })} />
          </li>
          <li className="flex items-center justify-between gap-2">
            Show translation <Toggle label="Show translation" on={prefs.showTranslation} onChange={(v) => setPrefs({ showTranslation: v })} />
          </li>
          <li className="flex items-center justify-between gap-2">
            Sleep timer
            <select
              aria-label="Sleep timer"
              value={player.sleepEndsAt === null ? 'off' : player.sleepEndsAt === 'surah' ? 'surah' : 'on'}
              onChange={(e) => player.setSleep(e.target.value === 'off' ? null : e.target.value === 'surah' ? 'surah' : Number(e.target.value))}
              className="rounded-lg border border-white/15 bg-[#0A1626] px-2 py-1 text-white"
            >
              <option value="off">Off</option>
              <option value="surah">End of surah</option>
              <option value="15">15 min</option>
              <option value="30">30 min</option>
              <option value="60">60 min</option>
              {player.sleepEndsAt !== null && player.sleepEndsAt !== 'surah' && <option value="on">On</option>}
            </select>
          </li>
        </ul>
      </section>
    </div>
  );
}
