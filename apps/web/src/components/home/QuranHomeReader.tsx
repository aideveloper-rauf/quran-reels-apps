/**
 * The Quran on the home page (design: .doc/UI UX design proposal/Quran Studio_ Read and Listen.png).
 * Visitors start reading straight away, without an account, and the recitation starts by itself
 * (or, where the browser blocks sound until the visitor interacts, on their first tap or key press
 * anywhere on the page). It shares the player, sync engine, verified text, preferences, bookmarks
 * and reading progress with the full reader at /quran.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AudioLines,
  BookOpen,
  BookOpenText,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  Languages,
  Layers,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  Repeat,
  Share2,
  Users,
  CheckCircle2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DiscoverEdition, DiscoverReciter, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { api, ApiError, surahAudioDownloadUrl } from '../../services/api.ts';
import { ShareSheet } from '../listen/ShareSheet.tsx';
import { ReciterAvatar } from '../listen/ListenChrome.tsx';
import { ReciterPickerModal } from '../quran-explorer/ReciterPicker.tsx';
import { BrandSelect, type SelectOption } from '../BrandSelect.tsx';
import { createReelUrl } from '../studio-discover/reelPrefill.ts';
import { AyahBlock, centerAyah, QURAN_FONT, useBasmalaWords, usePassage } from '../listen/ReaderPanel.tsx';
import { formatClock, LIBRARY_AVAILABLE, listenStorage, type ListenMode, type ListenPrefs } from '../listen/listenData.ts';
import { LIBRARY_RECITER, useClockValue, useCurrentAyah, useCurrentWord, useInBismillah, useListenPlayer, type ListenPlayer } from '../listen/useListenPlayer.ts';

type SyncMode = Exclude<ListenMode, 'audio'>;

const BLOCKED = 'Press play to start listening.';

const FEATURES = [
  { icon: AudioLines, title: 'Multiple Reciters', text: 'High quality verified recitations' },
  { icon: BookOpen, title: 'Synchronized Reading', text: 'Word by word or ayah by ayah' },
  { icon: Languages, title: 'Multilingual Translation', text: 'Understand in your language' },
  { icon: BookOpenText, title: 'Tafsir & Explanation', text: 'Learn the deeper meaning' },
  { icon: Layers, title: 'Reading Tools', text: 'Bookmarks, repeat, speed & more' },
];

/* ---------------------------------------------------------------------------------------------
 * Scenery (all drawn here, no extra downloads): gold arches, a crescent moon, hanging lanterns.
 * ------------------------------------------------------------------------------------------- */

const Lantern = ({ className, delay = 0, scale = 1 }: { className: string; delay?: number; scale?: number }) => (
  <div className={`pointer-events-none absolute -z-10 hidden origin-top md:block ${className}`} style={{ animation: `qs-swing 5.5s ease-in-out ${delay}s infinite`, transform: `scale(${scale})` }} aria-hidden="true">
    <div className="absolute left-1/2 top-[58%] h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFB347]/35 blur-2xl" />
    <svg viewBox="0 0 60 170" className="relative h-[170px] w-[60px]">
      <defs>
        <radialGradient id="lantern-glow" cx="50%" cy="55%" r="60%">
          <stop offset="0" stopColor="#FFF4CC" />
          <stop offset="0.45" stopColor="#FFC56B" />
          <stop offset="1" stopColor="#B86A1C" />
        </radialGradient>
      </defs>
      <line x1="30" y1="0" x2="30" y2="44" stroke="#C9A55E" strokeWidth="1.5" />
      <circle cx="30" cy="46" r="3.5" fill="none" stroke="#C9A55E" strokeWidth="1.5" />
      <path d="M17 58 Q30 44 43 58 Z" fill="#B8893E" />
      <rect x="15" y="57" width="30" height="5" rx="1" fill="#D4AF6A" />
      <path d="M16 62 H44 L48 104 L40 122 H20 L12 104 Z" fill="url(#lantern-glow)" stroke="#D4AF6A" strokeWidth="1.6" />
      <path d="M30 62 V122 M21 62 L18 104 L24 122 M39 62 L42 104 L36 122 M12 104 H48" stroke="#8A6526" strokeWidth="1.1" fill="none" opacity="0.8" />
      <rect x="18" y="122" width="24" height="5" rx="1" fill="#D4AF6A" />
      <path d="M22 127 H38 L30 146 Z" fill="#B8893E" />
      <circle cx="30" cy="150" r="2.5" fill="#D4AF6A" />
    </svg>
  </div>
);

/** Gold filigree for the corners of the Mushaf frame. */
const FrameCorner = ({ className }: { className: string }) => (
  <svg viewBox="0 0 80 80" className={`pointer-events-none absolute h-16 w-16 text-[#D4AF6A] sm:h-20 sm:w-20 ${className}`} aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeLinecap="round">
      <path d="M3 77 V12 Q3 3 12 3 H77" strokeWidth="2.2" />
      <path d="M9 77 V16 Q9 9 16 9 H77" strokeWidth="1" opacity="0.6" />
      <path d="M3 36 C16 36 22 28 22 18 C22 10 28 3 36 3" strokeWidth="1.4" />
      <path d="M14 24 C20 20 22 14 24 10 M24 14 C30 16 34 14 40 9 M10 30 C14 34 14 40 9 44" strokeWidth="1.1" opacity="0.85" />
    </g>
    <path d="M18 18 l5 -9 l5 9 l-5 9 z" transform="rotate(-45 23 18)" fill="currentColor" />
    <circle cx="44" cy="6" r="1.8" fill="currentColor" />
    <circle cx="6" cy="44" r="1.8" fill="currentColor" />
  </svg>
);

const Ornament = ({ className = '' }: { className?: string }) => (
  <div className={`flex items-center justify-center gap-2 text-[#D4AF6A] ${className}`} aria-hidden="true">
    <span className="h-px w-24 bg-gradient-to-r from-transparent to-[#D4AF6A] sm:w-40" />
    <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF6A]" />
    <span className="h-2.5 w-2.5 rotate-45 border border-[#D4AF6A]" />
    <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF6A]" />
    <span className="h-px w-24 bg-gradient-to-l from-transparent to-[#D4AF6A] sm:w-40" />
  </div>
);

/* ------------------------------------------------------------------------------------------- */

function languageLabel(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export default function QuranHomeReader() {
  const [prefsState, setPrefsState] = useState<ListenPrefs>(() => listenStorage.prefs());
  const resume = useMemo(() => listenStorage.progress().last, []);
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [reciters, setReciters] = useState<DiscoverReciter[]>([]);
  const [pickReciter, setPickReciter] = useState(false);
  const [editions, setEditions] = useState<DiscoverEdition[]>([]);
  const [surahNumber, setSurahNumber] = useState(resume?.surah ?? 1);
  const [verses, setVerses] = useState<{ surah: number; ayahs: QuranAyah[] } | null>(null);
  const [versesError, setVersesError] = useState<string | null>(null);
  const [bismillah, setBismillah] = useState<string | null>(null);
  const [mode, setMode] = useState<SyncMode>(prefsState.mode === 'ayah' ? 'ayah' : 'word');
  const [repeatAyah, setRepeatAyah] = useState(false);
  const [muted, setMuted] = useState(false);
  const [focusedAyah, setFocusedAyah] = useState<number | null>(resume?.ayah ?? null);
  const [bookmarks, setBookmarks] = useState(() => listenStorage.bookmarks());
  const [toast, setToast] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const userScrolledAt = useRef(0);

  // Choices made here (reciter, translation, volume, highlighting) are the visitor's own settings,
  // shared with the full reader.
  const updatePrefs = useCallback((patch: Partial<ListenPrefs>) => {
    setPrefsState((p) => {
      const next = { ...p, ...patch };
      listenStorage.savePrefs(next);
      return next;
    });
  }, []);

  const prefs: ListenPrefs = useMemo(
    () => ({ ...prefsState, mode, volume: muted ? 0 : prefsState.volume, repeat: repeatAyah ? 'ayah' : 'none', memorize: false, autoNext: false, shuffle: false }),
    [prefsState, mode, muted, repeatAyah],
  );

  // When a surah finishes, the recitation carries on with the next one.
  const continueNext = useRef(false);
  const player = useListenPlayer({
    prefs,
    onSurahEnd: () => {
      setSurahNumber((n) => {
        if (n >= 114) return n;
        continueNext.current = true;
        setFocusedAyah(null);
        scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        return n + 1;
      });
    },
    onNextTrack: () => setSurahNumber((n) => Math.min(114, n + 1)),
    onPrevTrack: () => setSurahNumber((n) => Math.max(1, n - 1)),
  });
  const playerRef = useRef<ListenPlayer>(player);
  playerRef.current = player;
  const currentAyah = useCurrentAyah(player);
  const currentWord = useCurrentWord(player);
  const inBismillah = useInBismillah(player);
  const time = useClockValue(player, (c) => c.time);
  const duration = useClockValue(player, (c) => c.duration);

  /* ---------------- data ---------------- */

  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
    // The Bismillah line is Al-Fatihah 1:1 in our verified edition.
    api.getSurahAyahs(1).then((r) => setBismillah(r.ayahs[0]?.textCanonical ?? null)).catch(() => undefined);
    api.discover
      .reciters()
      .then((r) => setReciters(r.reciters.filter((x) => x.isQuranRecitation && x.wholeSurahAudio)))
      .catch(() => undefined);
    api.discover.editions({ format: 'text', type: 'translation' }).then((r) => setEditions(r.editions)).catch(() => undefined);
  }, []);

  useEffect(() => {
    let alive = true;
    setVersesError(null);
    api
      .getSurahAyahs(surahNumber)
      .then((r) => alive && setVerses({ surah: surahNumber, ayahs: r.ayahs }))
      .catch((err) => alive && setVersesError(err instanceof ApiError ? err.message : 'The verses could not be loaded. Please refresh the page.'));
    return () => {
      alive = false;
    };
  }, [surahNumber]);

  /* ---------------- autoplay ---------------- */

  // Start the recitation as soon as the page opens.
  const armed = useRef(true);
  useEffect(() => {
    const ayah = resume && resume.surah === surahNumber && resume.ayah > 1 ? resume.ayah : undefined;
    void playerRef.current.load(surahNumber, prefsState.reciter, { autoplay: true, ayah });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browsers allow sound only after the visitor interacts with the page: start on the first tap,
  // click or key press anywhere (controls in this section handle their own clicks).
  useEffect(() => {
    const events = ['click', 'touchend', 'keydown'] as const;
    const stop = () => events.forEach((e) => window.removeEventListener(e, start, true));
    function start(e: Event) {
      const p = playerRef.current;
      if (!armed.current || p.isPlaying) {
        armed.current = false;
        stop();
        return;
      }
      const t = e.target as Element | null;
      if (t?.closest?.('a[href]')) return; // leaving the page
      armed.current = false;
      stop();
      if (sectionRef.current && t && sectionRef.current.contains(t) && t.closest('button,select,input,[role="button"]')) return; // that control decides
      p.play();
    }
    events.forEach((e) => window.addEventListener(e, start, true));
    return stop;
  }, []);

  useEffect(() => {
    if (player.isPlaying) armed.current = false;
  }, [player.isPlaying]);

  /* ---------------- playback ---------------- */

  // Changing surah or reciter moves the recitation along with it.
  const loadedFor = useRef({ surah: surahNumber, reciter: prefsState.reciter });
  useEffect(() => {
    const prev = loadedFor.current;
    if (prev.surah === surahNumber && prev.reciter === prefsState.reciter) return;
    loadedFor.current = { surah: surahNumber, reciter: prefsState.reciter };
    const p = playerRef.current;
    const keepAyah = prev.surah === surahNumber ? (p.isPlaying ? currentAyah : focusedAyah) : null;
    const autoplay = p.isPlaying || armed.current || continueNext.current;
    continueNext.current = false;
    void p.load(surahNumber, prefsState.reciter, { autoplay, ayah: keepAyah && keepAyah > 1 ? keepAyah : undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber, prefsState.reciter]);

  const ayahs = verses?.surah === surahNumber ? verses.ayahs : [];
  const meta = surahs.find((s) => s.surahNumber === surahNumber) ?? null;
  const basmalaWords = useBasmalaWords(ayahs, bismillah, surahNumber);
  const basmalaActive = inBismillah || basmalaWords.some((w) => w.id === currentWord);
  const hereAyah = (player.isPlaying && currentAyah) || focusedAyah || currentAyah || 1;
  const translationId = prefsState.translations[0] ?? 'en.sahih';
  const { map: translation } = usePassage(surahNumber, translationId);

  const togglePlay = useCallback(() => {
    armed.current = false;
    if (player.surah === surahNumber && !(player.error && player.error !== BLOCKED)) {
      player.toggle();
      return;
    }
    void player.load(surahNumber, prefsState.reciter, { autoplay: true, ayah: focusedAyah && focusedAyah > 1 ? focusedAyah : undefined });
  }, [player, surahNumber, prefsState.reciter, focusedAyah]);

  const startFrom = useCallback(
    (ayah: number, wordId?: number) => {
      armed.current = false;
      setFocusedAyah(ayah);
      if (player.surah !== surahNumber) {
        void player.load(surahNumber, prefsState.reciter, { autoplay: true, ayah });
        return;
      }
      if (wordId && player.wordTimings) {
        player.seekToWord(wordId);
        if (!player.isPlaying) player.play();
      } else player.seekToAyah(ayah, true);
    },
    [player, surahNumber, prefsState.reciter],
  );
  const onWord = useCallback((ayah: number, wordId: number) => startFrom(ayah, wordId), [startFrom]);
  const onAyah = useCallback((ayah: number) => startFrom(ayah), [startFrom]);

  // Keep the recited ayah in the middle of the frame, unless the reader just scrolled it.
  useEffect(() => {
    if (!player.isPlaying || currentAyah === null || Date.now() - userScrolledAt.current < 4000) return;
    centerAyah(scrollRef.current, currentAyah);
  }, [currentAyah, player.isPlaying]);
  useEffect(() => {
    if (focusedAyah && !player.isPlaying && ayahs.length) centerAyah(scrollRef.current, focusedAyah);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ayahs.length]);

  // Shared reading progress, so "continue reading" works here and in the full reader.
  useEffect(() => {
    if (!player.isPlaying || !currentAyah) return;
    const prev = listenStorage.progress();
    const key = String(surahNumber);
    listenStorage.saveProgress({
      last: { surah: surahNumber, ayah: currentAyah, at: new Date().toISOString() },
      furthest: { ...prev.furthest, [key]: Math.max(prev.furthest[key] ?? 0, currentAyah) },
    });
  }, [currentAyah, player.isPlaying, surahNumber]);

  useEffect(() => {
    const on = () => setFullscreen(document.fullscreenElement === cardRef.current);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  /* ---------------- actions ---------------- */

  const go = (n: number) => {
    setFocusedAyah(null);
    scrollRef.current?.scrollTo({ top: 0 });
    setSurahNumber(Math.max(1, Math.min(114, n)));
  };

  const bookmarked = bookmarks.some((b) => b.surah === surahNumber && b.ayah === hereAyah);
  const toggleBookmark = () => {
    const next = bookmarked
      ? bookmarks.filter((b) => !(b.surah === surahNumber && b.ayah === hereAyah))
      : [{ surah: surahNumber, ayah: hereAyah, surahName: meta?.nameTransliteration ?? `Surah ${surahNumber}`, addedAt: new Date().toISOString() }, ...bookmarks];
    setBookmarks(next);
    listenStorage.saveBookmarks(next);
    setToast(bookmarked ? 'Bookmark removed' : `Bookmarked ${meta?.nameTransliteration ?? 'Surah'} ${surahNumber}:${hereAyah}`);
  };

  const fullHref = `/quran/${surahNumber}${hereAyah > 1 ? `?ayah=${hereAyah}` : ''}`;
  const tafsirHref = `/quran/${surahNumber}?${hereAyah > 1 ? `ayah=${hereAyah}&` : ''}tab=tafsir`;
  const reelHref = createReelUrl({ surah: surahNumber, from: hereAyah, to: Math.min(meta?.ayahCount ?? hereAyah, hereAyah + 4) });

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void cardRef.current?.requestFullscreen?.().catch(() => undefined);
  };

  const fontPx = Math.round((fullscreen ? 38 : 30) * prefsState.fontScale);
  const ours = player.surah === surahNumber;
  const playing = player.isPlaying && ours;
  const busy = player.loading && !player.isPlaying;
  const blocked = player.error === BLOCKED && !player.isPlaying;
  const realError = player.error && player.error !== BLOCKED ? player.error : null;
  const reciter = reciters.find((r) => r.identifier === prefsState.reciter) ?? null;
  const reciterName = prefsState.reciter === LIBRARY_RECITER ? 'Recitation Library' : (reciter?.englishName ?? 'Mishary Alafasy');
  const progressPct = duration > 0 && ours ? Math.min(100, (time / duration) * 100) : 0;
  const volume = muted ? 0 : prefsState.volume;
  const sortedEditions = useMemo(() => [...editions].sort((a, b) => a.language.localeCompare(b.language) || a.englishName.localeCompare(b.englishName)), [editions]);
  const surahOptions = useMemo<SelectOption[]>(
    () =>
      (surahs.length ? surahs : Array.from({ length: 114 }, (_, i) => ({ surahNumber: i + 1 }) as QuranSurah)).map((s) => ({
        value: String(s.surahNumber),
        label: `${s.surahNumber}. ${s.nameTransliteration ?? `Surah ${s.surahNumber}`}${s.nameEnglish ? ` – ${s.nameEnglish}` : ''}`,
        hint: s.nameArabic,
      })),
    [surahs],
  );
  const reciterOptions = useMemo<SelectOption[]>(() => {
    const list: SelectOption[] = [...reciters]
      .sort((a, b) => Number(b.syncReady ?? false) - Number(a.syncReady ?? false) || a.englishName.localeCompare(b.englishName))
      .map((r) => ({
        value: r.identifier,
        label: `${r.englishName}${r.recitationType === 'mujawwad' ? ' (Mujawwad)' : ''}`,
        hint: r.syncReady === true ? '✓ Word-by-word highlighting' : r.syncReady === false ? 'Audio · highlighting coming soon' : undefined,
      }));
    if (!reciter && prefsState.reciter !== LIBRARY_RECITER) list.unshift({ value: prefsState.reciter, label: reciterName });
    if (LIBRARY_AVAILABLE) list.unshift({ value: LIBRARY_RECITER, label: 'Recitation Library', hint: 'Our own verified recordings' });
    return list;
  }, [reciters, reciter, prefsState.reciter, reciterName]);
  const edition = editions.find((e) => e.identifier === translationId);
  const translationOptions = useMemo<SelectOption[]>(() => {
    const list: SelectOption[] = sortedEditions.map((x) => ({ value: x.identifier, label: `${languageLabel(x.language)} — ${x.englishName}` }));
    if (!edition) list.push({ value: translationId, label: translationId });
    return list;
  }, [sortedEditions, edition, translationId]);
  const quick = (label: string, Icon: typeof Bookmark, onClick: () => void, on = false) => (
    <button
      key={label}
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`group flex flex-col items-center justify-center gap-2 rounded-2xl px-1 py-1 text-xs font-semibold transition ${on ? 'text-[#FDE68A]' : 'text-[#CBD5E1] hover:text-white'}`}
    >
      <span
        className={`flex h-14 w-14 items-center justify-center rounded-2xl border transition duration-200 group-hover:-translate-y-0.5 ${
          on
            ? 'border-[#D4AF6A] bg-gradient-to-b from-[#D4AF6A]/30 to-[#D4AF6A]/10 shadow-[0_0_20px_rgba(212,175,106,0.4)]'
            : 'border-[#D4AF6A]/25 bg-gradient-to-b from-[#0E2A2E] to-[#07161A] shadow-[0_8px_20px_rgba(0,0,0,0.35)] group-hover:border-[#D4AF6A]/70 group-hover:shadow-[0_0_18px_rgba(212,175,106,0.25)]'
        }`}
      >
        <Icon className={`h-6 w-6 ${on ? 'fill-[#D4AF6A]/30 text-[#FDE68A]' : 'text-[#E8D3A0]'}`} />
      </span>
      {label}
    </button>
  );

  // A hidden frame receives the file, so the page never navigates away (no blank screen).
  const download = () => {
    const url = surahAudioDownloadUrl(prefsState.reciter, surahNumber);
    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    frame.src = url;
    document.body.appendChild(frame);
    window.setTimeout(() => frame.remove(), 120_000);
    setToast(`Preparing Surah ${meta?.nameTransliteration ?? surahNumber} (${reciterName}) — your download starts in a moment…`);
  };

  return (
    <section ref={sectionRef} id="listen" aria-labelledby="listen-title" className="relative isolate overflow-hidden bg-[#050C16] pb-10 pt-8 md:pt-10">
      <style>{'@keyframes qs-swing{0%,100%{rotate:-2.5deg}50%{rotate:2.5deg}}'}</style>

      {/* Scenery */}
      <img
        src="/images/hero-mosque.jpg"
        alt=""
        aria-hidden="true"
        className="absolute bottom-0 left-0 -z-30 h-[88%] w-[44%] object-cover [mask-image:linear-gradient(to_right,black_45%,transparent_95%),linear-gradient(to_top,black_55%,transparent)] [mask-composite:intersect]"
        style={{ objectPosition: '24% 60%' }}
      />
      <img
        src="/images/hero-mosque.jpg"
        alt=""
        aria-hidden="true"
        className="absolute bottom-0 right-0 -z-30 h-[80%] w-[40%] -scale-x-100 object-cover opacity-85 [mask-image:linear-gradient(to_right,black_40%,transparent_95%),linear-gradient(to_top,black_55%,transparent)] [mask-composite:intersect]"
        style={{ objectPosition: '96% 62%' }}
      />
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_44%_62%_at_50%_48%,rgba(7,26,30,0.97)_0%,rgba(5,12,22,0.86)_58%,rgba(5,12,22,0.12)_100%)]" />
      <div className="absolute inset-x-0 top-0 -z-20 h-56 bg-gradient-to-b from-[#050C16] via-[#050C16]/80 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 -z-20 h-48 bg-gradient-to-t from-[#06141A] to-transparent" />
      <Lantern className="left-[6%] top-0" delay={0} />
      <Lantern className="right-[8%] top-0" delay={1.2} scale={1.05} />
      <Lantern className="right-[3%] top-12" delay={0.6} scale={0.8} />

      <div className="relative mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        {/* Heading — the Arabic below is the user-supplied text, kept exactly as given. */}
        <div className="mx-auto max-w-3xl text-center">
          <p dir="rtl" lang="ar" className="text-2xl leading-[1.8] text-[#E9C46A] drop-shadow-[0_0_18px_rgba(233,196,106,0.35)] sm:text-3xl" style={{ fontFamily: QURAN_FONT }}>
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
          <h1 id="listen-title" className="mt-2 font-display text-3xl font-bold leading-tight text-[#F5F1E8] sm:text-4xl lg:text-5xl">
            Let Your Heart Find Peace in the{' '}
            <span className="bg-gradient-to-b from-[#FDE68A] via-[#E9C46A] to-[#C9962E] bg-clip-text text-transparent">Words of Allah</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
            Read, listen and reflect upon the Holy Quran — all 114 Surahs in authentic Uthmani script, with beautiful recitations, word-by-word synchronization, translations and Tafsir. Discover the divine guidance, embrace its wisdom and let every Ayah bring you closer to Allah.
          </p>
          <figure className="mx-auto mt-5 max-w-xl">
            <blockquote>
              <p dir="rtl" lang="ar" className="text-2xl leading-[1.9] text-[#F5F1E8] sm:text-[28px]" style={{ fontFamily: QURAN_FONT }}>
                ﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾
              </p>
              <p className="mt-1 text-sm italic text-[#E8D3A0]">&ldquo;Unquestionably, by the remembrance of Allah hearts are assured.&rdquo;</p>
            </blockquote>
            <figcaption className="mt-1 text-xs font-semibold tracking-wide text-[#34D399]">— Surah Ar-Ra&rsquo;d (13:28)</figcaption>
          </figure>
          <ul className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {['Free Forever', 'No Sign-up Required', 'Authentic Quran Text'].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/40 bg-[#0D806A]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#FDE68A]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-7 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* ---------------- Reader card ---------------- */}
          <div
            ref={cardRef}
            className={`relative flex min-w-0 flex-col rounded-[26px] border border-[#10B981]/35 bg-gradient-to-b from-[#0A2226]/95 via-[#071A1E]/95 to-[#06151A]/95 p-3 shadow-[0_0_40px_rgba(16,185,129,0.12),0_30px_80px_rgba(0,0,0,0.5)] backdrop-blur sm:p-4 ${fullscreen ? 'h-full rounded-none' : ''}`}
          >
            {/* Top bar */}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" aria-label="Previous surah" onClick={() => go(surahNumber - 1)} disabled={surahNumber <= 1} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-500/70 text-[#E2E8F0] transition hover:border-[#D4AF6A] disabled:opacity-30">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1 sm:max-w-[300px]">
                <BrandSelect
                  ariaLabel="Choose a surah"
                  placeholder="Search surah name or number…"
                  value={String(surahNumber)}
                  onChange={(v) => go(Number(v))}
                  options={surahOptions}
                  className="flex w-full min-w-0 items-center gap-2 rounded-full border border-slate-500/70 bg-[#06141A] py-2.5 pl-5 pr-4 text-left text-sm font-semibold text-[#F5F1E8] transition hover:border-[#D4AF6A] focus:outline-none focus-visible:border-[#D4AF6A]"
                />
              </div>
              <button type="button" aria-label="Next surah" onClick={() => go(surahNumber + 1)} disabled={surahNumber >= 114} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-500/70 text-[#E2E8F0] transition hover:border-[#D4AF6A] disabled:opacity-30">
                <ChevronRight className="h-5 w-5" />
              </button>
              <div className="grid w-full grid-cols-2 gap-1 rounded-full border border-slate-600/70 bg-[#06141A] p-1 text-xs sm:ml-auto sm:flex sm:w-auto" role="group" aria-label="Highlighting">
                {(
                  [
                    ['word', 'Word by Word', AudioLines],
                    ['ayah', 'Ayah by Ayah', BookOpen],
                  ] as const
                ).map(([m, label, Icon]) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      updatePrefs({ mode: m });
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 font-semibold transition ${mode === m ? 'bg-gradient-to-b from-[#10B981] to-[#0D806A] text-white shadow-[0_0_14px_rgba(16,185,129,0.45)]' : 'text-[#CBD5E1] hover:text-white'}`}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mushaf frame */}
            <div className={`relative mt-3 flex min-h-0 flex-col rounded-md border-2 border-[#D4AF6A]/70 bg-[#040B10] shadow-[inset_0_0_40px_rgba(0,0,0,0.6)] ${fullscreen ? 'flex-1' : 'lg:min-h-[300px] lg:flex-1'}`}>
              <div className="pointer-events-none absolute inset-1.5 rounded-sm border border-[#D4AF6A]/30" />
              <FrameCorner className="left-0 top-0" />
              <FrameCorner className="right-0 top-0 -scale-x-100" />
              <FrameCorner className="bottom-0 left-0 -scale-y-100" />
              <FrameCorner className="bottom-0 right-0 -scale-100" />
              <span className="pointer-events-none absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border border-[#D4AF6A] bg-[#040B10]" />

              <div
                ref={scrollRef}
                onWheel={() => (userScrolledAt.current = Date.now())}
                onTouchMove={() => (userScrolledAt.current = Date.now())}
                className={`relative flex flex-col overflow-y-auto px-5 pb-5 pt-3 [scrollbar-color:#D4AF6A55_transparent] sm:px-14 [&>*:first-child]:mt-auto [&>*:last-child]:mb-auto ${fullscreen ? 'flex-1' : 'max-h-[58vh] min-h-[220px] sm:max-h-[440px] lg:absolute lg:inset-0 lg:max-h-none lg:min-h-0'}`}
              >
                <p className="text-center text-2xl leading-[1.9] text-[#E9C46A] sm:text-[28px]" dir="rtl" lang="ar" style={{ fontFamily: QURAN_FONT }}>
                  سُورَةُ {meta?.nameArabic ?? ''}
                </p>
                {versesError ? (
                  <p className="py-16 text-center text-sm text-rose-300">{versesError}</p>
                ) : ayahs.length === 0 ? (
                  <div className="flex justify-center py-16 text-[#8FA0B5]">
                    <Loader2 className="h-7 w-7 animate-spin" />
                  </div>
                ) : (
                  <>
                    {basmalaWords.length > 0 && (
                      <div className="text-center">
                        <p
                          dir="rtl"
                          lang="ar"
                          className={`inline-block rounded-xl px-4 pb-2 text-[#F5F1E8] transition ${basmalaActive && prefsState.showWordHighlight ? 'bg-[#D4AF6A]/15 shadow-[0_0_0_1px_#D4AF6A]' : ''}`}
                          style={{ fontFamily: QURAN_FONT, fontSize: fontPx * 1.05 }}
                        >
                          {basmalaWords.map((w) => (
                            <span key={w.id} role="button" tabIndex={0} onClick={() => onWord(1, w.id)} onKeyDown={(e) => e.key === 'Enter' && onWord(1, w.id)} className="inline-block cursor-pointer px-1">
                              {w.tokenCanonical}
                            </span>
                          ))}
                        </p>
                        <Ornament className="mb-1 mt-2" />
                      </div>
                    )}
                    <div dir="rtl" lang="ar" className="text-center leading-[2.8] text-[#F1EBDD]" style={{ fontFamily: QURAN_FONT, fontSize: fontPx }}>
                      {ayahs.map((a) => {
                        const active = ours && a.ayahNumber === currentAyah;
                        return (
                          <AyahBlock
                            key={a.ayahNumber}
                            ayah={a}
                            active={active}
                            activeWordId={active ? currentWord : null}
                            mode={mode}
                            showNumber
                            showHighlight={prefsState.showWordHighlight}
                            hidden={false}
                            timed={Boolean(player.wordTimings)}
                            skipWords={a.ayahNumber === 1 ? basmalaWords.length : 0}
                            onWord={onWord}
                            onAyah={onAyah}
                          />
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {blocked && (
                <button
                  type="button"
                  onClick={togglePlay}
                  className="absolute bottom-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-[#10B981]/60 bg-[#06231F]/95 px-4 py-2 text-xs font-semibold text-[#A7F3D0] shadow-[0_0_24px_rgba(16,185,129,0.4)]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Tap anywhere to start the recitation
                </button>
              )}
            </div>

            {/* Player bar */}
            <div className="mt-3 flex items-center gap-3 px-1 sm:gap-4">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? 'Pause' : 'Play'}
                className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#34D399] via-[#10B981] to-[#0D806A] text-white shadow-[0_0_26px_rgba(16,185,129,0.55)] transition hover:scale-105"
              >
                {blocked && <span className="absolute inset-0 animate-ping rounded-full bg-[#10B981]/35" />}
                {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : playing ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-1 h-6 w-6 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => setPickReciter(true)}
                aria-label={`Reciter: ${reciterName}. Change reciter`}
                title="Choose a reciter"
                className="group flex min-w-0 max-w-[260px] shrink-0 items-center gap-2.5 rounded-2xl border border-[#D4AF6A]/45 bg-gradient-to-b from-[#13302B]/95 to-[#0A1E1C]/95 py-1.5 pl-1.5 pr-2.5 text-left shadow-[0_0_18px_rgba(212,175,106,0.12)] transition hover:border-[#D4AF6A] hover:shadow-[0_0_22px_rgba(212,175,106,0.3)]"
              >
                <span className="relative shrink-0">
                  <ReciterAvatar reciter={reciter} className="h-11 w-11 rounded-full ring-2 ring-[#D4AF6A]/70" />
                  {playing && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0A1E1C] bg-[#34D399]" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#D4AF6A]">Reciter</span>
                  <span className="block truncate text-sm font-bold text-[#F5F1E8]">{reciterName}</span>
                  <span className="block truncate text-[10px] text-[#9FB2AB]">
                    {reciter?.syncReady === false ? 'Audio only for now' : 'Word-by-word sync'}
                  </span>
                </span>
                <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#D4AF6A]/15 px-2 py-1 text-[11px] font-semibold text-[#F5D27A] group-hover:bg-[#D4AF6A]/25 lg:inline-flex">
                  <Users className="h-3.5 w-3.5" /> Change
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    {LIBRARY_AVAILABLE && (
                      <BrandSelect
                        ariaLabel="Reciter"
                        placeholder="Search reciters…"
                        value={prefsState.reciter}
                        onChange={(v) => {
                          armed.current = false;
                          updatePrefs({ reciter: v });
                        }}
                        options={reciterOptions}
                        className="flex min-w-0 items-center gap-1 rounded-lg text-xs text-[#CBD5E1] hover:text-white"
                      >
                        <span className="truncate">More sources</span>
                        <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                      </BrandSelect>
                    )}
                    <span className="truncate font-semibold text-[#F5F1E8]">{meta?.nameTransliteration ?? `Surah ${surahNumber}`}</span>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-[#CBD5E1]">
                    {formatClock(ours ? time : 0)} / {ours && duration ? formatClock(duration) : '--:--'}
                  </span>
                </div>
                <div className="relative mt-2 h-1.5 rounded-full bg-slate-600/60">
                  <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#0D806A] to-[#34D399]" style={{ width: `${progressPct}%` }} />
                  <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#34D399] bg-white shadow" style={{ left: `${progressPct}%` }} />
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.1}
                    value={ours ? Math.min(time, duration || 0) : 0}
                    disabled={!ours || !duration}
                    onChange={(e) => player.seek(Number(e.target.value))}
                    aria-label="Seek"
                    className="absolute -inset-y-2 inset-x-0 h-[calc(100%+16px)] w-full cursor-pointer opacity-0"
                  />
                </div>
                {realError && <p className="mt-1 text-xs text-rose-300">{realError}</p>}
              </div>
              <div className="hidden items-center gap-2 md:flex">
                <button type="button" aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => setMuted((m) => !m)} className="rounded-full p-1.5 text-[#E2E8F0] hover:text-white">
                  {volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  onChange={(e) => {
                    setMuted(false);
                    updatePrefs({ volume: Number(e.target.value) });
                  }}
                  aria-label="Volume"
                  className="w-24 accent-[#10B981]"
                />
              </div>
              <button type="button" aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={toggleFullscreen} className="hidden rounded-full p-1.5 text-[#E2E8F0] hover:text-white sm:block">
                {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* ---------------- Side panel ---------------- */}
          <div className="flex min-w-0 flex-col gap-4">
            <div className="rounded-[22px] border border-[#10B981]/30 bg-gradient-to-b from-[#0A2226]/95 to-[#06151A]/95 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.4)] backdrop-blur">
              <div className="flex items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-2 text-sm text-[#F5F1E8]">
                  <BookOpen className="h-5 w-5 shrink-0 text-[#E9C46A]" />
                  <span className="truncate">
                    <span className="font-bold text-[#E9C46A]">{meta?.nameTransliteration ?? `Surah ${surahNumber}`}</span> • Ayah {hereAyah}
                    {meta ? ` of ${meta.ayahCount}` : ''}
                  </span>
                </p>
                <Link to={fullHref} aria-label="Open in the full reader" className="rounded-full p-1 text-[#CBD5E1] hover:text-white">
                  <ChevronRight className="h-5 w-5" />
                </Link>
              </div>
              <div className="mt-3 rounded-2xl border border-slate-700/60 bg-[#06141A]/80 p-4">
                <p className="min-h-[72px] text-[15px] leading-relaxed text-[#F5F1E8]" dir={edition?.direction === 'rtl' ? 'rtl' : 'ltr'}>
                  {translation ? translation.get(hereAyah) || '—' : <span className="text-sm text-[#8FA0B5]">Loading translation…</span>}
                </p>
                <BrandSelect
                  ariaLabel="Translation"
                  placeholder="Search language or translator…"
                  value={translationId}
                  onChange={(v) => updatePrefs({ translations: [v], showTranslation: true })}
                  options={translationOptions}
                  className="mt-3 inline-flex max-w-full items-center gap-1 rounded-md text-left text-xs text-[#AAB5C3] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]/50"
                >
                  <span className="truncate">
                    — {edition ? `${languageLabel(edition.language)} (${edition.englishName})` : 'English (Saheeh International)'}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                </BrandSelect>
              </div>
              <div className="mt-4 grid gap-2.5">
                <Link to={tafsirHref} className="flex items-center gap-3 rounded-xl bg-gradient-to-b from-[#10B981] to-[#0D806A] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_20px_rgba(16,185,129,0.3)] transition hover:brightness-110">
                  <BookOpenText className="h-5 w-5" /> Tafsir &amp; Explanation <ChevronRight className="ml-auto h-4 w-4" />
                </Link>
                <Link to={reelHref} className="flex items-center gap-3 rounded-xl border border-slate-600/70 bg-[#06141A]/80 px-4 py-3 text-sm font-semibold text-[#F5F1E8] transition hover:border-[#D4AF6A]/60">
                  <Clapperboard className="h-5 w-5 text-[#E9C46A]" /> Make a Video of this Ayah <ChevronRight className="ml-auto h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="flex flex-col rounded-[22px] border border-[#10B981]/30 bg-gradient-to-b from-[#0A2226]/95 to-[#06151A]/95 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.4)] backdrop-blur lg:flex-1">
              <p className="flex items-center gap-2 text-sm font-bold text-[#E9C46A]">
                <Sparkles className="h-4 w-4" /> Quick Actions
              </p>
              <div className="mt-3 grid flex-1 grid-cols-4 content-center gap-1">
                {quick(bookmarked ? 'Saved' : 'Bookmark', Bookmark, toggleBookmark, bookmarked)}
                {quick(
                  'Repeat',
                  Repeat,
                  () => {
                    setRepeatAyah((r) => !r);
                    setToast(repeatAyah ? 'Repeat off' : `Repeating ayah ${hereAyah}`);
                  },
                  repeatAyah,
                )}
                {quick('Download', Download, download)}
                {quick('Share', Share2, () => setShareOpen(true))}
              </div>
            </div>
          </div>
        </div>

        {/* Features */}
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/30 bg-[#0A2226] text-[#E9C46A] shadow-[0_0_16px_rgba(212,175,106,0.15)]">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-[#F5F1E8]">{title}</span>
                <span className="block text-xs text-[#AAB5C3]">{text}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {pickReciter &&
        createPortal(
        <ReciterPickerModal
          reciters={reciters}
          selectedId={prefsState.reciter}
          onSelect={(id) => {
            armed.current = false;
            updatePrefs({ reciter: id });
          }}
          onClose={() => setPickReciter(false)}
        />,
          document.body,
        )}
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={`${window.location.origin}${fullHref}`}
        title="Quran Studio"
        text={`Surah ${meta?.nameTransliteration ?? surahNumber} ${surahNumber}:${hereAyah} — read & listen`}
      />
      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#10B981]/50 bg-[#06231F]/95 px-4 py-2 text-sm text-[#A7F3D0] shadow-lg">
          {toast}
        </div>
      )}
    </section>
  );
}
