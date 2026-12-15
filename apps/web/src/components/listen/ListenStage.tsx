/**
 * The listening layout of /listen (design "Emerald Quran Listening Studio"): a banner, a now-playing
 * card, the ayah being recited with transliteration and translation, a playlist of ayah ranges, and
 * on the right the reciter chooser and listening options. Uses the same player engine as the reader;
 * the ayah shown follows the audio only with verified timing.
 */
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import {
  AudioLines,
  BadgeCheck,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  GraduationCap,
  Headphones,
  Heart,
  Landmark,
  Languages,
  ListMusic,
  Mic2,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Search,
  Settings2,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Timer,
  Type,
  Volume2,
} from 'lucide-react';
import type { DiscoverEdition, DiscoverReciter, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { surahAudioDownloadUrl } from '../../services/api.ts';
import { ReciterAvatar } from './ListenChrome.tsx';
import { usePassage } from './ReaderPanel.tsx';
import { splitBasmala } from '../home/MushafView.tsx';
import { useClockValue, useCurrentAyah, useCurrentWord, type ListenPlayer } from './useListenPlayer.ts';
import type { ListenPrefs } from './listenData.ts';
import { useLocalState } from '../site/PageKit.tsx';
import { useLang } from '../../site/lang.ts';
import banner from '../../assets/listen-banner.webp';
import bannerRtl from '../../assets/listen-banner-rtl.webp';

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
};

const card = 'rounded-2xl border border-[#1F5A47]/60 bg-gradient-to-b from-[#0B2420]/95 to-[#071713]/95 shadow-[0_10px_40px_rgba(0,0,0,0.35)]';
const iconBtn = 'flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.03] text-[#E5ECEA] transition hover:border-[#D4AF6A]/60 hover:text-white';
const FAV_KEY = 'qs.reciters.fav';

/** A cover per surah: its own picture where we have one, otherwise one of our scenes, with the surah's name on it. */
const OWN: Record<number, string> = { 1: 'm/surah-fatihah.webp', 18: 'm/surah-kahf.webp', 36: 'm/surah-yasin.webp', 55: 'm/surah-rahman.webp', 56: 'm/surah-waqiah.webp', 67: 'm/surah-mulk.webp' };
const SCENES = ['home/mosque.webp', 'home/night.webp', 'home/desert.webp', 'home/arches.webp', 'home/sunrise.webp', 'home/waterfall.webp', 'home/colonnade.webp', 'home/blossom.webp', 'home/arches2.webp', 'home/quran.webp', 'hero-mosque.jpg', 'tpl-kaaba.jpg', 'tpl-night-moon.jpg', 'tpl-desert.jpg', 'tpl-waterfall.jpg', 'tpl-blossom.jpg', 'quran-rehal.jpg', 'phone-sunrise.jpg', 'hero-arch-mosque.jpg', 'm/hero-mosque.webp'];
const coverFor = (n: number) => `/images/${OWN[n] ?? SCENES[(n * 7) % SCENES.length]}`;

/** Page banner: breadcrumb, headphones, title and line, over the mosque-and-mushaf picture. */
/** The ayah's words with the one being recited lit; its own component so only this re-renders per word. */
function RecitedWords({ ayah, fallback, player, highlight }: { ayah: QuranAyah; fallback: string; player: ListenPlayer; highlight: boolean }) {
  const current = useCurrentWord(player);
  const words = splitBasmala(ayah).rest;
  if (!words.length) return <>{fallback}</>;
  return (
    <>
      {words.map((w, i) => {
        const on = highlight && w.id === current;
        return (
          <Fragment key={w.id}>
            {i > 0 && ' '}
            <span
              data-reciting={on || undefined}
              className={`rounded-lg transition-colors duration-150 ${on ? 'bg-[#10B981]/30 text-[#6EE7B7] [text-shadow:0_0_18px_rgba(52,211,153,0.75)]' : ''}`}
            >
              {w.tokenCanonical}
            </span>
          </Fragment>
        );
      })}
    </>
  );
}

export function ListenBanner({ title, subtitle }: { title: string; subtitle: string }) {
  const { rtl } = useLang();
  return (
    <section className="relative overflow-hidden border-b border-[#1F5A47]/40 bg-[#06140F]">
      <img src={rtl ? bannerRtl : banner} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-[70%_50%] sm:object-center" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06140F]/80 via-transparent to-transparent rtl:bg-gradient-to-l" />
      <div className="relative mx-auto flex min-h-[132px] max-w-[1680px] items-center gap-4 px-4 py-5 sm:px-8 lg:min-h-[148px]">
        <Headphones className="hidden h-12 w-12 shrink-0 text-[#34D399] drop-shadow-[0_0_14px_rgba(52,211,153,0.55)] sm:block" aria-hidden="true" />
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold text-white sm:text-[40px] sm:leading-tight">{title}</h1>
          <p className="mt-1 max-w-xl text-sm text-[#E5ECEA] sm:text-base">{subtitle}</p>
        </div>
      </div>
    </section>
  );
}

/** Small gold ayah medallion (eight-point star) with the ayah number. */
function AyahMark({ n }: { n: number }) {
  return (
    <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center text-sm font-bold text-[#F5D27A]" aria-label={`Ayah ${n}`}>
      <span className="absolute inset-1 rotate-45 rounded-[4px] border-2 border-[#D4AF6A]" aria-hidden="true" />
      <span className="absolute inset-1 rounded-[4px] border-2 border-[#D4AF6A]" aria-hidden="true" />
      <span className="relative">{n}</span>
    </span>
  );
}

/** Gold corner flourishes for the framed "now reciting" card. */
function Corners() {
  const c = 'pointer-events-none absolute h-8 w-8 border-[#D4AF6A]/70';
  return (
    <>
      <span className={`${c} start-2 top-2 rounded-ss-xl border-s-2 border-t-2`} aria-hidden="true" />
      <span className={`${c} end-2 top-2 rounded-se-xl border-e-2 border-t-2`} aria-hidden="true" />
      <span className={`${c} bottom-2 start-2 rounded-es-xl border-b-2 border-s-2`} aria-hidden="true" />
      <span className={`${c} bottom-2 end-2 rounded-ee-xl border-b-2 border-e-2`} aria-hidden="true" />
    </>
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
  bookmarked,
  onBookmark,
  onShare,
  onMore,
  onShuffle,
  translationEditions,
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
  bookmarked: boolean;
  onBookmark: () => void;
  onShare: () => void;
  onMore: () => void;
  onShuffle: () => void;
  translationEditions: DiscoverEdition[];
}) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const num = (n: number) => (ar ? n.toLocaleString('ar-EG') : String(n));
  const [revealed, setRevealed] = useState<string>('');
  const time = useClockValue(player, (s) => s.time);
  const duration = useClockValue(player, (s) => s.duration);
  const current = useCurrentAyah(player);
  const surah = meta?.surahNumber ?? 1;
  const edition = prefs.translations[0] ?? 'en.sahih';
  const translation = usePassage(surah, prefs.showTranslation ? edition : null);
  const translit = usePassage(surah, 'en.transliteration');
  const [favs, setFavs] = useLocalState<string[]>(FAV_KEY, []);
  const [size, setSize] = useLocalState<number>('qs.listen.size', 1);
  const shownAyah = current ?? 1;
  const ayah = verses.find((v) => v.ayahNumber === shownAyah);
  const ayahText = ayah ? (ayah.words?.length ? splitBasmala(ayah).rest.map((w) => w.tokenCanonical).join(' ') : ayah.textCanonical) : '';
  const fav = reciter ? favs.includes(reciter.identifier) : false;
  const timed = Boolean(player.ayahTimings);

  // Playlist: the surah in ranges of 50 ayahs (or one range for short surahs).
  const chunks = useMemo(() => {
    const n = meta?.ayahCount ?? 0;
    const step = n > 60 ? 50 : n || 1;
    const out: { from: number; to: number; ms: number | null }[] = [];
    for (let from = 1; from <= n; from += step) {
      const to = Math.min(n, from + step - 1);
      const t = player.ayahTimings?.ayahs;
      const a = t?.find((x) => x.ayah === from);
      const b = t?.find((x) => x.ayah === to);
      out.push({ from, to, ms: a && b ? b.endMs - a.startMs : null });
    }
    return out;
  }, [meta, player.ayahTimings]);

  // English first, then the visitor's language, then the rest by language.
  const sortedEditions = useMemo(() => {
    const rank = (e: DiscoverEdition) => (e.language === 'en' ? 0 : e.language === lang ? 1 : 2);
    return [...translationEditions].sort((a, b) => rank(a) - rank(b) || a.language.localeCompare(b.language) || a.englishName.localeCompare(b.englishName));
  }, [translationEditions, lang]);
  const RepeatIcon = prefs.repeat === 'ayah' ? Repeat1 : Repeat;
  // Long ayahs get a smaller size so the card keeps its shape.
  const len = ayahText.length;
  const arSize = [
    ['text-[26px] sm:text-[30px]', 'text-[32px] sm:text-[40px]', 'text-[38px] sm:text-[48px]'],
    ['text-[22px] sm:text-[26px]', 'text-[26px] sm:text-[32px]', 'text-[30px] sm:text-[38px]'],
    ['text-[20px] sm:text-[22px]', 'text-[22px] sm:text-[26px]', 'text-[26px] sm:text-[30px]'],
  ][len > 260 ? 2 : len > 90 ? 1 : 0][size] ?? 'text-[32px]';
  const goAyah = (n: number) => player.seekToAyah(n, true);
  const playChunk = (from: number) => {
    if (timed) return player.seekToAyah(from, true);
    player.seek(0);
    if (!player.isPlaying) player.toggle();
  };
  const hideText = prefs.memorize && prefs.memorizeHide && revealed !== `${surah}:${shownAyah}`;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* Now playing */}
      <section className={`${card} p-4`}>
        <div className="flex flex-col gap-4 md:flex-row">
          <button
            type="button"
            onClick={player.toggle}
            aria-label={player.isPlaying ? 'Pause' : 'Play'}
            className="group relative h-44 w-full shrink-0 overflow-hidden rounded-xl md:h-[168px] md:w-[210px]"
          >
            <img src={coverFor(surah)} alt="" aria-hidden="true" className="h-full w-full object-cover" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/30" aria-hidden="true" />
            <span className="absolute start-2 top-2 rounded-full border border-[#D4AF6A]/70 bg-black/50 px-2 py-0.5 text-xs font-bold text-[#F5D27A]" aria-hidden="true">
              {num(surah)}
            </span>
            <span lang="ar" dir="rtl" className="absolute inset-x-2 bottom-1.5 text-center font-quran text-2xl text-[#F5D27A] [text-shadow:0_2px_8px_rgba(0,0,0,0.9)]" aria-hidden="true" data-no-translate>
              {meta?.nameArabic}
            </span>
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/80 bg-black/45 text-white backdrop-blur-sm transition group-hover:scale-105">
                {player.isPlaying ? <Pause className="h-6 w-6" /> : <Play className="ms-1 h-6 w-6" />}
              </span>
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <h2 className="font-display text-[26px] font-bold leading-tight text-white sm:text-[30px]">Surah {meta?.nameTransliteration}</h2>
                <p className="mt-0.5 text-[#C8D2DC]">{meta?.nameEnglish}</p>
              </div>
              <div className="flex flex-col items-center pt-1">
                <p lang="ar" dir="rtl" className="font-quran text-[30px] leading-[1.5] text-[#F5D27A] sm:text-[34px]" data-no-translate>
                  سُورَةُ {meta?.nameArabic}
                </p>
                <span className="flex items-center gap-1.5 text-[#D4AF6A]" aria-hidden="true">
                  <span className="h-px w-10 bg-gradient-to-l from-[#D4AF6A] to-transparent" />
                  <span className="h-1.5 w-1.5 rotate-45 border border-[#D4AF6A]" />
                  <span className="h-px w-10 bg-gradient-to-r from-[#D4AF6A] to-transparent" />
                </span>
              </div>
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-[#E5ECEA]">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {meta?.ayahCount} Ayahs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Landmark className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {meta?.revelationPlace === 'madinah' ? 'Madani' : 'Makki'}
              </span>
              {duration > 0 && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {fmt(duration)}
                </span>
              )}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={onReciters} className="flex min-w-0 max-w-full flex-1 items-center gap-3 rounded-xl border border-white/15 bg-white/[0.03] px-3 py-2 text-start hover:border-[#D4AF6A]/60 sm:max-w-[400px]">
                <ReciterAvatar reciter={reciter} className="h-10 w-10 shrink-0 rounded-full ring-2 ring-[#D4AF6A]/60" />
                <span className="min-w-0 flex-1">
                  <span className="block whitespace-nowrap text-xs text-[#9FB0C2]">Recitation by</span>
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold text-white">
                    <span className="truncate">{reciterLabel}</span>
                    {timed && <BadgeCheck className="h-4 w-4 shrink-0 text-[#6EE7B7]" aria-label="Verified timing: the ayah follows the audio" />}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[#C8D2DC]" aria-hidden="true" />
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label={fav ? 'Remove reciter from favourites' : 'Add reciter to favourites'}
                  aria-pressed={fav}
                  onClick={() => reciter && setFavs(fav ? favs.filter((x) => x !== reciter.identifier) : [...favs, reciter.identifier])}
                  className={iconBtn}
                >
                  <Heart className={`h-5 w-5 ${fav ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} />
                </button>
                <button type="button" aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark this ayah'} aria-pressed={bookmarked} onClick={onBookmark} className={iconBtn}>
                  <Bookmark className={`h-5 w-5 ${bookmarked ? 'fill-[#D4AF6A] text-[#D4AF6A]' : ''}`} />
                </button>
                <button type="button" aria-label="Share" onClick={onShare} className={iconBtn}>
                  <Share2 className="h-5 w-5" />
                </button>
                {reciter && (
                  <a href={surahAudioDownloadUrl(reciter.identifier, surah)} download aria-label="Download this recitation" title="Download this recitation (MP3)" className={iconBtn}>
                    <Download className="h-5 w-5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 text-sm tabular-nums text-[#E5ECEA]">
          <span className="w-14 text-end">{fmt(time)}</span>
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
          <span className="w-14">{fmt(duration)}</span>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2 sm:gap-5">
          <button type="button" aria-label={prefs.shuffle ? 'Shuffle on' : 'Shuffle off'} aria-pressed={prefs.shuffle} onClick={onShuffle} className={`flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/5 ${prefs.shuffle ? 'text-[#34D399]' : 'text-[#E5ECEA]'}`}>
            <Shuffle className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Previous surah" onClick={onPrev} className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/5">
            <SkipBack className="h-6 w-6 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            aria-label={player.isPlaying ? 'Pause' : 'Play'}
            onClick={player.toggle}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#6EE7B7] bg-gradient-to-b from-[#10B981] to-[#047857] text-white shadow-[0_0_28px_rgba(16,185,129,0.6)]"
          >
            {player.isPlaying ? <Pause className="h-7 w-7" /> : <Play className="ms-1 h-7 w-7" />}
          </button>
          <button type="button" aria-label="Next surah" onClick={onNext} className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/5">
            <SkipForward className="h-6 w-6 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            aria-label={`Repeat: ${prefs.repeat}`}
            onClick={() => setPrefs({ repeat: prefs.repeat === 'none' ? 'surah' : prefs.repeat === 'surah' ? 'ayah' : 'none' })}
            className={`flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/5 ${prefs.repeat !== 'none' ? 'text-[#34D399]' : 'text-[#E5ECEA]'}`}
          >
            <RepeatIcon className="h-5 w-5" />
          </button>
          <label className="ms-1 hidden items-center gap-2 text-[#E5ECEA] sm:flex">
            <Volume2 className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
            <input type="range" min={0} max={1} step={0.05} value={prefs.volume} onChange={(e) => setPrefs({ volume: Number(e.target.value) })} aria-label="Volume" className="w-28 accent-[#10B981]" />
          </label>
        </div>
      </section>

      {/* Now reciting */}
      {ayah && (
        <section className={`${card} relative px-4 pb-5 pt-4 sm:px-8`} aria-live="polite">
          <Corners />
          <div className="relative flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/50 bg-[#10B981]/15 px-3 py-1 text-sm text-[#E5ECEA]">
              <span className="font-semibold text-[#6EE7B7]" data-no-translate>
                {ar ? 'يُتلى الآن' : 'Now Reciting'}
              </span>
              <span data-no-translate>· {ar ? `الآية ${num(shownAyah)}` : `Ayah ${shownAyah}`}</span>
            </span>
            <div className="flex gap-1.5">
              <button type="button" aria-label="Arabic text size" title="Arabic text size" onClick={() => setSize((size + 1) % 3)} className="flex h-9 items-center gap-0.5 rounded-full border border-white/15 px-3 text-sm text-[#E5ECEA] hover:border-[#D4AF6A]/60">
                <Type className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs tabular-nums">{size + 1}</span>
              </button>
              <button
                type="button"
                aria-label={prefs.showTranslation ? 'Hide translation' : 'Show translation'}
                aria-pressed={prefs.showTranslation}
                onClick={() => setPrefs({ showTranslation: !prefs.showTranslation })}
                className={`flex h-9 w-9 items-center justify-center rounded-full border hover:border-[#D4AF6A]/60 ${prefs.showTranslation ? 'border-[#34D399]/60 text-[#6EE7B7]' : 'border-white/15 text-[#E5ECEA]'}`}
              >
                <Languages className="h-4 w-4" />
              </button>
              <button type="button" aria-label="More" onClick={onMore} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-[#E5ECEA] hover:border-[#D4AF6A]/60">
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative mt-3 flex items-center gap-2">
            <button type="button" aria-label="Previous ayah" disabled={!timed || shownAyah <= 1} onClick={() => goAyah(shownAyah - 1)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 text-white hover:border-[#D4AF6A]/60 disabled:opacity-30">
              <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
            </button>
            <div className="min-w-0 flex-1 text-center">
              <p
                lang="ar"
                dir="rtl"
                className={`font-quran leading-[1.9] text-[#F5F1E8] transition ${arSize} ${hideText ? 'cursor-pointer select-none blur-md' : ''}`}
                onClick={hideText ? () => setRevealed(`${surah}:${shownAyah}`) : undefined}
                data-no-translate
              >
                <RecitedWords ayah={ayah} fallback={ayahText} player={player} highlight={prefs.mode === 'word' && prefs.showWordHighlight} /> <AyahMark n={shownAyah} />
              </p>
              {hideText && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#9FB0C2]">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" /> {ar ? 'اضغط على الآية لإظهارها' : 'Recite from memory, then tap the ayah to check'}
                </p>
              )}
              {!hideText && translit.map?.get(shownAyah) && (
                <p className="mt-1 text-[15px] italic text-[#E5ECEA]" dir="ltr" data-no-translate>
                  {translit.map.get(shownAyah)}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label="Next ayah"
              disabled={!timed || shownAyah >= (meta?.ayahCount ?? 1)}
              onClick={() => goAyah(shownAyah + 1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 text-white hover:border-[#D4AF6A]/60 disabled:opacity-30"
            >
              <ChevronRight className="h-5 w-5 rtl:-scale-x-100" />
            </button>
          </div>

          {prefs.showTranslation && translation.map?.get(shownAyah) && (
            <p className="relative mx-auto mt-3 flex max-w-3xl items-start gap-3 rounded-full border border-white/10 bg-black/25 px-4 py-2 text-[15px] leading-relaxed text-[#F5D27A]">
              <label className="relative mt-0.5 inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-full border border-[#D4AF6A]/70 py-0 pe-1 ps-2 text-xs font-bold uppercase text-[#F5D27A] hover:bg-[#D4AF6A]/15">
                <span className="sr-only">Translation</span>
                <span aria-hidden="true">{edition.split('.')[0]}</span>
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
                <select
                  value={edition}
                  onChange={(e) => setPrefs({ translations: [e.target.value] })}
                  title="Choose the translation"
                  className="absolute inset-0 w-full cursor-pointer opacity-0"
                  data-no-translate
                >
                  {!translationEditions.some((e) => e.identifier === edition) && <option value={edition}>{edition.split('.')[0]}</option>}
                  {sortedEditions.map((e) => (
                    <option key={e.identifier} value={e.identifier} className="bg-[#06140F] normal-case text-white">
                      {e.language.toUpperCase()} — {e.englishName}
                    </option>
                  ))}
                </select>
              </label>
              <span className="min-w-0" dir="auto" data-no-translate>
                {translation.map.get(shownAyah)}
              </span>
            </p>
          )}
          {!timed && player.ayahSync !== 'loading' && (
            <p className="relative mt-2 text-center text-xs text-[#F5D27A]/90">
              This reciter is not synced yet, so the ayah here does not follow the audio. For ayah-by-ayah sync, choose a reciter from the Highlighting list.
            </p>
          )}
        </section>
      )}

      {/* Playlist */}
      <section className={`${card} p-4`}>
        <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-semibold text-[#F5D27A]">
          <ListMusic className="h-5 w-5" aria-hidden="true" />
          <span data-no-translate>{ar ? 'قائمة التشغيل' : 'Playlist'}</span>
          <span className={`text-white ${ar ? "font-['Tajawal']" : ''}`} data-no-translate>
            — {ar ? `سورة ${meta?.nameArabic ?? ''}` : `Surah ${meta?.nameTransliteration ?? ''}`}
          </span>
          <span className="ms-auto font-sans text-sm font-normal text-[#C8D2DC]">{meta?.ayahCount} Ayahs</span>
        </h3>
        <ul className="flex max-h-[220px] flex-col overflow-y-auto">
          {chunks.map((c) => {
            const on = current !== null && current >= c.from && current <= c.to;
            return (
              <li key={c.from} className="border-b border-white/5 last:border-0">
                <button
                  type="button"
                  onClick={() => playChunk(c.from)}
                  disabled={!timed && c.from > 1}
                  className={`my-0.5 flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start text-[15px] disabled:opacity-40 ${on ? 'border-[#34D399]/60 bg-gradient-to-r from-[#10B981]/30 to-[#10B981]/5 text-white rtl:bg-gradient-to-l' : 'border-transparent text-[#E5ECEA] hover:bg-white/5'}`}
                >
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${on ? 'border-[#6EE7B7] bg-[#10B981] text-white' : 'border-white/30 text-white'}`}>
                    <Play className="ms-0.5 h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="flex-1">{c.from === c.to ? `Ayah ${c.from}` : `Ayah ${c.from} – ${c.to}`}</span>
                  {c.ms !== null && (
                    <span className="inline-flex items-center gap-1.5 tabular-nums text-[#C8D2DC]">
                      <AudioLines className="h-4 w-4" aria-hidden="true" /> {fmt(c.ms / 1000)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-[#10B981]' : 'bg-white/15'}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'start-[22px]' : 'start-0.5'}`} />
    </button>
  );
}

function Option({ children, control }: { children: ReactNode; control: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-2 border-b border-white/5 py-2.5 last:border-0">
      <span className="flex items-center gap-2">{children}</span>
      {control}
    </li>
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
  const [tab, setTab] = useState<'all' | 'fav' | 'sync' | 'az'>('all');
  const [favs, setFavs] = useLocalState<string[]>(FAV_KEY, []);
  const toggleFav = (id: string) => setFavs(favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = reciters.filter((r) => !s || `${r.englishName} ${r.name}`.toLowerCase().includes(s));
    if (tab === 'fav') l = l.filter((r) => favs.includes(r.identifier));
    if (tab === 'sync') l = l.filter((r) => (r as DiscoverReciter & { syncReady?: boolean }).syncReady);
    if (tab === 'az') l = [...l].sort((a, b) => a.englishName.localeCompare(b.englishName));
    return [...l.filter((r) => favs.includes(r.identifier)), ...l.filter((r) => !favs.includes(r.identifier))];
  }, [reciters, q, tab, favs]);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <section className={`${card} p-4`}>
        <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-white">
          <Mic2 className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Choose Reciter
        </h3>
        <label className="relative block">
          <span className="sr-only">Search reciters</span>
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0C2]" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reciter…" className="w-full rounded-full border border-white/15 bg-[#06140F] py-2 pe-3 ps-9 text-sm text-white placeholder:text-[#9FB0C2]" />
        </label>
        <div className="mt-2.5 flex flex-wrap gap-1 text-sm">
          {(
            [
              ['all', 'All'],
              ['fav', 'Favourites'],
              ['sync', 'Highlighting'],
              ['az', 'A–Z'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={tab === k} className={`rounded-full border px-2.5 py-1 text-[13px] ${tab === k ? 'border-[#34D399]/70 bg-[#10B981] font-semibold text-white' : 'border-white/15 text-[#E5ECEA] hover:bg-white/5'}`}>
              {l}
            </button>
          ))}
        </div>
        <ul className="mt-2.5 flex max-h-[300px] flex-col gap-1 overflow-y-auto pe-1">
          {list.length === 0 && <li className="py-4 text-center text-sm text-[#9FB0C2]">{tab === 'fav' ? 'Tap the heart on a reciter to keep them here.' : 'No reciter matches.'}</li>}
          {list.map((r) => {
            const on = r.identifier === selected;
            return (
              <li key={r.identifier} className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 ${on ? 'border-[#34D399]/70 bg-gradient-to-r from-[#10B981]/25 to-[#10B981]/5 rtl:bg-gradient-to-l' : 'border-transparent hover:bg-white/5'}`}>
                <button type="button" onClick={() => onPick(r.identifier)} aria-pressed={on} className="flex min-w-0 flex-1 items-center gap-2.5 text-start">
                  <ReciterAvatar reciter={r} className="h-10 w-10 shrink-0 rounded-full" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-white">{r.englishName}</span>
                    <span lang="ar" dir="rtl" className="block truncate text-xs text-[#9FB0C2]" data-no-translate>
                      {r.name}
                    </span>
                  </span>
                </button>
                {on ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 fill-[#10B981] text-[#06140F]" aria-label="Selected" />
                ) : (
                  <button type="button" aria-label={favs.includes(r.identifier) ? 'Remove from favourites' : 'Add to favourites'} onClick={() => toggleFav(r.identifier)} className="p-1">
                    <Heart className={`h-4 w-4 ${favs.includes(r.identifier) ? 'fill-[#F43F5E] text-[#F43F5E]' : 'text-[#C8D2DC]'}`} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`${card} p-4`}>
        <h3 className="mb-1 flex items-center gap-2 font-display text-lg font-semibold text-white">
          <Settings2 className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Listening Options
        </h3>
        <ul className="flex flex-col text-[15px] text-[#E5ECEA]">
          <Option control={<Toggle label="Continue to the next surah" on={prefs.autoNext} onChange={(v) => setPrefs({ autoNext: v })} />}>Continue to the next surah</Option>
          <Option control={<Toggle label="Repeat ayah" on={prefs.repeat === 'ayah'} onChange={(v) => setPrefs({ repeat: v ? 'ayah' : 'none' })} />}>Repeat ayah</Option>
          <Option control={<Toggle label="Repeat surah" on={prefs.repeat === 'surah'} onChange={(v) => setPrefs({ repeat: v ? 'surah' : 'none' })} />}>Repeat surah</Option>
          <Option control={<Toggle label="Show translation" on={prefs.showTranslation} onChange={(v) => setPrefs({ showTranslation: v })} />}>Show translation</Option>
          <li className="pt-3">
            <p className="flex items-center gap-2 font-display text-[16px] font-semibold text-white">
              <GraduationCap className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Memorize
            </p>
            {!player.ayahTimings && <p className="mt-1 text-xs text-[#9FB0C2]">Memorization repeats each ayah, so it needs a synced reciter (Highlighting list).</p>}
          </li>
          <Option control={<Toggle label="Memorization mode" on={prefs.memorize} onChange={(v) => setPrefs({ memorize: v })} />}>Memorization mode</Option>
          <Option
            control={
              <select
                aria-label="Times to repeat each ayah"
                value={prefs.memorizeRepeats}
                onChange={(e) => setPrefs({ memorizeRepeats: Number(e.target.value), memorize: true })}
                className="rounded-lg border border-white/15 bg-[#06140F] px-3 py-1.5 text-white"
              >
                {[2, 3, 5, 7, 10, 20].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            }
          >
            Repeat each ayah
          </Option>
          <Option control={<Toggle label="Hide the text (test yourself)" on={prefs.memorizeHide} onChange={(v) => setPrefs({ memorizeHide: v, memorize: v ? true : prefs.memorize })} />}>Hide the text (test yourself)</Option>
          <Option
            control={
              <select
                aria-label="Sleep timer"
                value={player.sleepEndsAt === null ? 'off' : player.sleepEndsAt === 'surah' ? 'surah' : 'on'}
                onChange={(e) => player.setSleep(e.target.value === 'off' ? null : e.target.value === 'surah' ? 'surah' : Number(e.target.value))}
                className="rounded-lg border border-white/15 bg-[#06140F] px-3 py-1.5 text-white"
              >
                <option value="off">Off</option>
                <option value="surah">End of surah</option>
                <option value="15">15 min</option>
                <option value="30">30 min</option>
                <option value="60">60 min</option>
                {player.sleepEndsAt !== null && player.sleepEndsAt !== 'surah' && <option value="on">On</option>}
              </select>
            }
          >
            <Timer className="h-4 w-4 text-[#C8D2DC]" aria-hidden="true" /> Sleep timer
          </Option>
        </ul>
      </section>
    </div>
  );
}
