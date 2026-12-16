/**
 * "Play Quran" on the home page (design 28, spec §1.3C), placed directly below the hero.
 * Visitors start reading straight away, without an account. It shares the player, sync engine,
 * verified text, preferences, bookmarks and reading progress with the full reader at /quran.
 *
 * Hard rule from the spec: the Arabic viewport shows at most three lines at any size. The full
 * text is never cut — the window scrolls, following the recited ayah (and, for long ayahs, the
 * recited word). Highlighting uses verified timing only; without it the page says so.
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
  Clapperboard,
  Download,
  Languages,
  Loader2,
  Maximize,
  Minimize,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Share2,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DiscoverEdition, DiscoverReciter, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { api, ApiError, surahAudioDownloadUrl } from '../../services/api.ts';
import { ShareSheet } from '../listen/ShareSheet.tsx';
import { ReciterAvatar } from '../listen/ListenChrome.tsx';
import { ReciterPickerModal } from '../quran-explorer/ReciterPicker.tsx';
import { BrandSelect, type SelectOption } from '../BrandSelect.tsx';
import { MushafView } from './MushafView.tsx';
import { createReelUrl } from '../studio-discover/reelPrefill.ts';
import { AyahBlock, QURAN_FONT, useBasmalaWords, usePassage } from '../listen/ReaderPanel.tsx';
import { DEFAULT_RECITER, formatClock, LIBRARY_AVAILABLE, listenStorage, type ListenMode, type ListenPrefs } from '../listen/listenData.ts';
import { LIBRARY_RECITER, useClockValue, useCurrentAyah, useCurrentWord, useInBismillah, useListenPlayer, type ListenPlayer } from '../listen/useListenPlayer.ts';
import { PLAY_QURAN_EVENT } from './HomeHero.tsx';

type SyncMode = Exclude<ListenMode, 'audio'>;

const BLOCKED = 'Press play to start listening.';

/** Line height of the Arabic text, in em. The viewport is exactly three of these lines tall. */
const LINE_EM = 2.4;
const VISIBLE_LINES = 3;

/** Gold filigree for the corners of the Mushaf frame. */
const FrameCorner = ({ className }: { className: string }) => (
  <svg viewBox="0 0 80 80" className={`pointer-events-none absolute h-12 w-12 text-[#D4AF6A] sm:h-14 sm:w-14 ${className}`} aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeLinecap="round">
      <path d="M3 77 V12 Q3 3 12 3 H77" strokeWidth="2.2" />
      <path d="M9 77 V16 Q9 9 16 9 H77" strokeWidth="1" opacity="0.6" />
      <path d="M3 36 C16 36 22 28 22 18 C22 10 28 3 36 3" strokeWidth="1.4" />
      <path d="M14 24 C20 20 22 14 24 10 M24 14 C30 16 34 14 40 9 M10 30 C14 34 14 40 9 44" strokeWidth="1.1" opacity="0.85" />
    </g>
    <path d="M18 18 l5 -9 l5 9 l-5 9 z" transform="rotate(-45 23 18)" fill="currentColor" />
  </svg>
);

/*
 * The pane is exactly three lines tall and every line of text is the same height, so scrolling
 * always stops on a line boundary: no part-lines peek in at the top or bottom.
 */
/** Exact line height: the box's fractional height (clientHeight is rounded and would drift). */
const lineHeightOf = (box: HTMLElement) => box.getBoundingClientRect().height / VISIBLE_LINES;

function scrollToLine(box: HTMLElement, y: number, smooth = true) {
  const lineH = lineHeightOf(box);
  if (!lineH) return;
  const max = box.scrollHeight - box.clientHeight;
  const target = Math.max(0, Math.min(max, Math.round(y / lineH) * lineH));
  if (Math.abs(target - box.scrollTop) > 1) box.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'auto' });
}

/** Brings an ayah into view: centred when it fits in three lines, otherwise from its first line. */
function showAyah(box: HTMLElement | null, ayah: number) {
  const el = box?.querySelector<HTMLElement>(`[data-ayah="${ayah}"]`);
  if (!box || !el) return;
  const rects = [...el.getClientRects()].filter((r) => r.height > 0);
  if (!rects.length) return;
  const b = box.getBoundingClientRect();
  const lineH = lineHeightOf(box);
  const top = Math.min(...rects.map((r) => r.top)) - b.top + box.scrollTop;
  const bottom = Math.max(...rects.map((r) => r.bottom)) - b.top + box.scrollTop;
  const lines = Math.max(1, Math.round((bottom - top) / lineH));
  scrollToLine(box, lines >= VISIBLE_LINES ? top : top - Math.floor((VISIBLE_LINES - lines) / 2) * lineH);
}

/** Keeps the recited word's line in view (a long ayah spans many lines), with one line above it. */
function keepWordVisible(box: HTMLElement | null, wordId: number | null) {
  if (!box || wordId === null) return;
  const el = box.querySelector<HTMLElement>(`[data-word="${wordId}"]`);
  if (!el) return;
  const b = box.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (r.top >= b.top - 2 && r.bottom <= b.bottom + 2) return;
  scrollToLine(box, r.top - b.top + box.scrollTop - lineHeightOf(box));
}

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
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const userScrolledAt = useRef(0);
  const snapTimer = useRef<number | undefined>(undefined);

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
      .then((r) => {
        setReciters(r.reciters.filter((x) => x.isQuranRecitation && x.wholeSurahAudio));
        const saved = listenStorage.prefs().reciter;
        if (r.reciters.length > 0 && saved !== LIBRARY_RECITER && !r.reciters.some((x) => x.identifier === saved)) updatePrefs({ reciter: DEFAULT_RECITER });
      })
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
      if (t?.closest?.('header,[role="menu"],[role="dialog"],[role="listbox"]')) return; // site menus are not a request to listen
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
  // The header's language menu also switches the Quran translation shown here.
  useEffect(() => {
    const on = (e: Event) => updatePrefs({ translations: [(e as CustomEvent<string>).detail] });
    window.addEventListener('qs:translation', on);
    return () => window.removeEventListener('qs:translation', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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

  // "Start Listening" in the hero (a click, so the browser allows sound).
  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;
  useEffect(() => {
    const onStart = () => {
      armed.current = false;
      if (!playerRef.current.isPlaying) togglePlayRef.current();
    };
    window.addEventListener(PLAY_QURAN_EVENT, onStart);
    return () => window.removeEventListener(PLAY_QURAN_EVENT, onStart);
  }, []);

  // Previous / next ayah; past either end of the surah, move to the neighbouring surah.
  const stepAyah = (delta: 1 | -1) => {
    const total = meta?.ayahCount ?? ayahs.length;
    const target = hereAyah + delta;
    if (target < 1) {
      if (surahNumber > 1) go(surahNumber - 1);
      return;
    }
    if (total && target > total) {
      if (surahNumber < 114) go(surahNumber + 1);
      return;
    }
    if (player.isPlaying || player.surah !== surahNumber) startFrom(target);
    else {
      setFocusedAyah(target);
      player.seekToAyah(target, false);
      showAyah(scrollRef.current, target);
    }
  };

  // A long ayah spans more than three lines: keep the recited word itself in view.
  useEffect(() => {
    if (!player.isPlaying || Date.now() - userScrolledAt.current < 4000) return;
    keepWordVisible(scrollRef.current, currentWord);
  }, [currentWord, player.isPlaying]);

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent) => moreRef.current && !moreRef.current.contains(e.target as Node) && setMoreOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  // Keep the recited ayah in the middle of the frame, unless the reader just scrolled it.
  useEffect(() => {
    if (!player.isPlaying || currentAyah === null || Date.now() - userScrolledAt.current < 4000) return;
    showAyah(scrollRef.current, currentAyah);
  }, [currentAyah, player.isPlaying]);
  useEffect(() => {
    if (focusedAyah && !player.isPlaying && ayahs.length) showAyah(scrollRef.current, focusedAyah);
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

  // Full screen opens the reading mode (mushaf pages, player at the bottom).
  const [reading, setReading] = useState(false);
  const clockTime = useClockValue(player, (c) => c.time);
  const clockDuration = useClockValue(player, (c) => c.duration);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else setReading(true);
  };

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
        hint: r.syncReady === true ? '✓ Word-by-word highlighting' : r.ayahSync ? 'Ayah-by-ayah highlight' : r.syncReady === false ? 'Audio · highlighting coming soon' : undefined,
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
  const juz = ayahs.find((a) => a.ayahNumber === hereAyah)?.juzNumber ?? ayahs[0]?.juzNumber ?? null;
  // Highlight only with verified timing: words need word timing, otherwise fall back to whole ayahs.
  const shownMode: SyncMode = mode === 'word' && !player.wordTimings ? 'ayah' : mode;
  const syncOk = Boolean(ours && player.ayahTimings);
  const syncNote =
    !ours || player.loading || player.ayahSync === 'loading' || player.ayahSync === 'idle'
      ? null
      : !player.ayahTimings
        ? 'Text synchronization unavailable for this recording — the audio still plays.'
        : mode === 'word' && !player.wordTimings && player.wordSync !== 'loading'
          ? 'Word timing is not verified for this recording, so whole ayahs are highlighted.'
          : null;
  const toolCls =
    'flex min-w-0 items-center gap-2.5 rounded-xl border border-white/10 bg-[#0A1A24]/80 px-3 py-2.5 text-sm font-medium text-[#E3E8EE] transition hover:border-[#D4AF6A]/60 hover:text-white';
  const ctrlCls = 'flex h-10 w-10 items-center justify-center rounded-full text-[#E2E8F0] transition hover:bg-white/5 hover:text-white disabled:opacity-30';
  const menuItemCls = 'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-[#E3E8EE] hover:bg-white/5';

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
    <section ref={sectionRef} id="play-quran" aria-labelledby="play-quran-title" className="scroll-mt-20 bg-[#06101C] px-3 pt-5 sm:px-5">
      <div
        ref={cardRef}
        className={`mx-auto flex max-w-[1680px] flex-col rounded-[22px] border border-[#E9C46A]/55 bg-gradient-to-b from-[#0B1E26] via-[#081822] to-[#07131D] p-3 shadow-[0_0_0_1px_rgba(233,196,106,0.12),0_0_36px_rgba(233,196,106,0.16),0_30px_80px_rgba(0,0,0,0.5)] sm:p-4 ${
          fullscreen ? 'h-full justify-center rounded-none' : ''
        }`}
        style={{ ['--qfs' as string]: fullscreen ? 'clamp(30px, 4.2vw, 64px)' : `calc(clamp(21px, 0.9rem + 1.05vw, 31px) * ${prefsState.fontScale})` }}
      >
        <div className="grid min-w-0 gap-4 lg:grid-cols-[300px_minmax(0,1fr)_196px] xl:grid-cols-[340px_minmax(0,1fr)_212px]">
          {/* ---------------- Left: what is playing ---------------- */}
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#E9C46A] text-[#E9C46A] shadow-[0_0_14px_rgba(233,196,106,0.35)]">
                <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
              </span>
              <div>
                <h2 id="play-quran-title" className="font-display text-2xl font-bold leading-tight text-[#F5F1E8]">Play Quran</h2>
                <p className="text-sm text-[#AAB5C3]">Read &amp; Listen to the Holy Quran</p>
              </div>
            </div>

            <div className="flex min-w-0 gap-3 rounded-2xl border border-white/10 bg-[#06141C]/80 p-2.5">
              <img src="/images/home/arches.webp" alt="" aria-hidden="true" className="hidden h-[84px] w-[92px] shrink-0 rounded-xl object-cover sm:block" />
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
                <BrandSelect
                  ariaLabel="Choose a surah"
                  placeholder="Search surah name or number…"
                  value={String(surahNumber)}
                  onChange={(v) => go(Number(v))}
                  options={surahOptions}
                  className="flex w-full min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-[#0A1E28] px-3 py-2 text-start transition hover:border-[#D4AF6A]/70 focus:outline-none focus-visible:border-[#D4AF6A]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-[#F5F1E8]">Surah {meta?.nameTransliteration ?? surahNumber}</span>
                    <span className="block truncate text-xs text-[#AAB5C3]">{meta?.nameEnglish ?? ' '}</span>
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#CBD5E1]" aria-hidden="true" />
                </BrandSelect>
                <p className="px-1 text-xs text-[#CBD5E1]">
                  {juz ? <>Juz {juz} <span className="mx-1.5 text-white/25">|</span> </> : null}
                  Ayah {hereAyah}
                  {meta ? ` of ${meta.ayahCount}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPickReciter(true)}
              aria-label={`Reciter: ${reciterName}. Change reciter`}
              className="group flex min-w-0 items-center gap-2.5 rounded-2xl border border-[#D4AF6A]/35 bg-[#0A1E1C]/80 py-1.5 ps-1.5 pe-3 text-start transition hover:border-[#D4AF6A]"
            >
              <span className="relative shrink-0">
                <ReciterAvatar reciter={reciter} className="h-9 w-9 rounded-full ring-2 ring-[#D4AF6A]/60" />
                {playing && <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0A1E1C] bg-[#34D399]" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#D4AF6A]">Reciter</span>
                <span className="block truncate text-sm font-semibold text-[#F5F1E8]">{reciterName}</span>
              </span>
              <span className="shrink-0 rounded-full bg-[#D4AF6A]/15 px-2 py-0.5 text-[11px] font-semibold text-[#F5D27A] group-hover:bg-[#D4AF6A]/25">Change</span>
            </button>
            {LIBRARY_AVAILABLE && (
              <BrandSelect
                ariaLabel="Recitation source"
                placeholder="Search reciters…"
                value={prefsState.reciter}
                onChange={(v) => {
                  armed.current = false;
                  updatePrefs({ reciter: v });
                }}
                options={reciterOptions}
                className="-mt-1.5 inline-flex items-center gap-1 self-start px-1 text-xs text-[#AAB5C3] hover:text-white"
              >
                More recitation sources <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </BrandSelect>
            )}
          </div>

          {/* ---------------- Centre: the verses, three lines at a time ---------------- */}
          <div className="flex min-w-0 flex-col justify-center">
            <div className="relative rounded-xl border-2 border-[#D4AF6A]/70 bg-[#040B10] px-4 py-3 shadow-[inset_0_0_40px_rgba(0,0,0,0.6)] sm:px-12">
              <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-[#D4AF6A]/25" />
              <FrameCorner className="left-0 top-0" />
              <FrameCorner className="right-0 top-0 -scale-x-100" />
              <FrameCorner className="bottom-0 left-0 -scale-y-100" />
              <FrameCorner className="bottom-0 right-0 -scale-100" />

              <div
                ref={scrollRef}
                data-testid="quran-viewport"
                onWheel={() => (userScrolledAt.current = Date.now())}
                onTouchMove={() => (userScrolledAt.current = Date.now())}
                onScroll={(e) => {
                  const box = e.currentTarget;
                  window.clearTimeout(snapTimer.current);
                  snapTimer.current = window.setTimeout(() => scrollToLine(box, box.scrollTop), 140);
                }}
                dir="rtl"
                lang="ar"
                aria-label={`Surah ${meta?.nameTransliteration ?? surahNumber}, verses`}
                className="relative overflow-y-auto overflow-x-hidden text-center text-[#F1EBDD] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                style={{ fontFamily: QURAN_FONT, fontSize: 'var(--qfs)', lineHeight: LINE_EM, height: `calc(var(--qfs) * ${LINE_EM * VISIBLE_LINES})` }}
              >
                {versesError ? (
                  <p dir="ltr" className="flex h-full items-center justify-center font-sans text-sm leading-normal text-rose-300">{versesError}</p>
                ) : ayahs.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-[#8FA0B5]">
                    <Loader2 className="h-7 w-7 animate-spin" aria-label="Loading the verses" />
                  </div>
                ) : (
                  <>
                    {basmalaWords.length > 0 && (
                      <p className={`mx-auto w-fit rounded-xl px-3 text-[#F5F1E8] transition ${basmalaActive && prefsState.showWordHighlight ? 'bg-[#D4AF6A]/15 shadow-[0_0_0_1px_#D4AF6A]' : ''}`}>
                        {basmalaWords.map((w) => (
                          <span key={w.id} data-word={w.id} role="button" tabIndex={0} onClick={() => onWord(1, w.id)} onKeyDown={(e) => e.key === 'Enter' && onWord(1, w.id)} className="cursor-pointer px-1">
                            {w.tokenCanonical}
                          </span>
                        ))}
                      </p>
                    )}
                    {ayahs.map((a) => {
                      const active = ours && a.ayahNumber === currentAyah;
                      return (
                        <AyahBlock
                          key={a.ayahNumber}
                          ayah={a}
                          active={active}
                          activeWordId={active ? currentWord : null}
                          mode={shownMode}
                          showNumber
                          showHighlight={prefsState.showWordHighlight && syncOk}
                          hidden={false}
                          timed={Boolean(player.wordTimings)}
                          skipWords={a.ayahNumber === 1 ? basmalaWords.length : 0}
                          onWord={onWord}
                          onAyah={onAyah}
                        />
                      );
                    })}
                  </>
                )}
              </div>

              {blocked && (
                <button
                  type="button"
                  onClick={togglePlay}
                  className="absolute -top-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-[#10B981]/60 bg-[#06231F]/95 px-4 py-2 text-xs font-semibold text-[#A7F3D0] shadow-[0_0_24px_rgba(16,185,129,0.4)]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Tap to start the recitation
                </button>
              )}
            </div>

            <div className="mt-2 min-h-[20px] px-1 text-center text-xs" aria-live="polite">
              {syncNote ? (
                <span className="text-[#F5D27A]">{syncNote}</span>
              ) : prefsState.showTranslation ? (
                <p className="line-clamp-2 text-[13px] leading-snug text-[#D5DCE6]" dir={edition?.direction === 'rtl' ? 'rtl' : 'ltr'}>
                  <span className="font-semibold text-[#E9C46A]">{surahNumber}:{hereAyah}</span> {translation ? translation.get(hereAyah) || '—' : 'Loading translation…'}
                </p>
              ) : null}
            </div>
          </div>

          {/* ---------------- Right: tools ---------------- */}
          <div className="grid min-w-0 grid-cols-2 gap-2 self-center sm:grid-cols-4 lg:grid-cols-1">
            <div className={`${toolCls} col-span-2 sm:col-span-1 ${prefsState.showTranslation ? 'border-[#10B981]/50 bg-[#0D806A]/15' : ''}`}>
              <button type="button" aria-pressed={prefsState.showTranslation} onClick={() => updatePrefs({ showTranslation: !prefsState.showTranslation })} className="flex min-w-0 flex-1 items-center gap-2.5 text-start">
                <Languages className="h-5 w-5 shrink-0 text-[#E3E8EE]" aria-hidden="true" /> Translation
              </button>
              <BrandSelect
                ariaLabel="Translation"
                placeholder="Search language or translator…"
                value={translationId}
                onChange={(v) => updatePrefs({ translations: [v], showTranslation: true })}
                options={translationOptions}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-md border border-white/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#E3E8EE] hover:border-[#D4AF6A]/60"
              >
                {(edition?.language ?? 'en').toUpperCase()} <ChevronDown className="h-3 w-3" aria-hidden="true" />
              </BrandSelect>
            </div>
            <Link to={tafsirHref} className={toolCls}>
              <BookOpenText className="h-5 w-5 shrink-0 text-[#E3E8EE]" aria-hidden="true" /> Tafsir
            </Link>
            <button type="button" aria-pressed={bookmarked} onClick={toggleBookmark} className={`${toolCls} ${bookmarked ? 'border-[#D4AF6A]/60 text-[#FDE68A]' : ''}`}>
              <Bookmark className={`h-5 w-5 shrink-0 ${bookmarked ? 'fill-[#D4AF6A]/40 text-[#FDE68A]' : 'text-[#E3E8EE]'}`} aria-hidden="true" /> {bookmarked ? 'Bookmarked' : 'Bookmark'}
            </button>
            <div className="relative col-span-2 flex gap-2 sm:col-span-1">
              <button type="button" onClick={() => setShareOpen(true)} className={`${toolCls} flex-1`}>
                <Share2 className="h-5 w-5 shrink-0 text-[#E3E8EE]" aria-hidden="true" /> Share
              </button>
              <div ref={moreRef} className="relative">
                <button type="button" aria-label="More options" aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)} className={`${toolCls} h-full px-3`}>
                  <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                </button>
                {moreOpen && (
                  <div role="menu" className="absolute bottom-full right-0 z-30 mb-2 w-64 rounded-2xl border border-[#D4AF6A]/25 bg-[#0A1626] p-2 text-sm shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
                    <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[#9FB0C2]">Highlighting</p>
                    <div className="mb-1 grid grid-cols-2 gap-1 px-1" role="group" aria-label="Highlighting">
                      {(
                        [
                          ['word', 'Word by word', AudioLines],
                          ['ayah', 'Ayah by ayah', BookOpen],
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
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold ${mode === m ? 'bg-[#0D806A] text-white' : 'text-[#CBD5E1] hover:bg-white/5'}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                        </button>
                      ))}
                    </div>
                    <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); download(); }} className={menuItemCls}>
                      <Download className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Download this surah (MP3)
                    </button>
                    <Link role="menuitem" to={reelHref} className={menuItemCls}>
                      <Clapperboard className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Make a video of this ayah
                    </Link>
                    <Link role="menuitem" to={fullHref} className={menuItemCls}>
                      <BookOpen className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Open the full reader
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ---------------- Controls ---------------- */}
        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-white/10 bg-[#06121A]/80 px-3 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-4">
          <div className="flex items-center gap-1 sm:gap-2">
            <button type="button" aria-label="Previous ayah" onClick={() => stepAyah(-1)} disabled={surahNumber <= 1 && hereAyah <= 1} className={ctrlCls}>
              <SkipBack className="h-5 w-5 fill-current" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#34D399] bg-gradient-to-b from-[#10B981] to-[#0D806A] text-white shadow-[0_0_24px_rgba(16,185,129,0.55)] transition hover:scale-105"
            >
              {blocked && <span className="absolute inset-0 animate-ping rounded-full bg-[#10B981]/35" />}
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </button>
            <button type="button" aria-label="Next ayah" onClick={() => stepAyah(1)} disabled={surahNumber >= 114 && hereAyah >= (meta?.ayahCount ?? 6)} className={ctrlCls}>
              <SkipForward className="h-5 w-5 fill-current" />
            </button>
            <button
              type="button"
              aria-label="Repeat this ayah"
              aria-pressed={repeatAyah}
              onClick={() => {
                setRepeatAyah((r) => !r);
                setToast(repeatAyah ? 'Repeat off' : `Repeating ayah ${hereAyah}`);
              }}
              className={`${ctrlCls} ${repeatAyah ? 'text-[#34D399]' : ''}`}
            >
              <Repeat className="h-5 w-5" />
            </button>
          </div>

          <span dir="ltr" className="shrink-0 font-mono text-xs text-[#CBD5E1] sm:order-none">
            {formatClock(ours ? time : 0)} / {ours && duration ? formatClock(duration) : '--:--'}
          </span>
          <div className="relative order-last h-1.5 w-full min-w-0 rounded-full bg-slate-600/60 sm:order-none sm:flex-1">
            <div className="absolute inset-y-0 start-0 rounded-full bg-gradient-to-r from-[#0D806A] to-[#34D399] rtl:bg-gradient-to-l" style={{ width: `${progressPct}%` }} />
            <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#34D399] bg-white shadow rtl:translate-x-1/2" style={{ insetInlineStart: `${progressPct}%` }} />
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
          <div className="ms-auto hidden items-center gap-2 md:flex">
            <button type="button" aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => setMuted((m) => !m)} className={ctrlCls}>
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
          <button type="button" aria-label={fullscreen ? 'Exit full screen' : 'Reading mode (full screen)'} onClick={toggleFullscreen} className={`${ctrlCls} ms-auto hidden sm:flex md:ms-0`}>
            {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </button>
        </div>
        {realError && <p className="mt-2 px-2 text-xs text-rose-300">{realError}</p>}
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
        <div role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#10B981]/50 bg-[#06231F]/95 px-4 py-2 text-sm text-[#A7F3D0] shadow-lg md:bottom-6">
          {toast}
        </div>
      )}
      {reading && (
        <MushafView
          meta={meta}
          ayahs={ayahs}
          currentAyah={currentAyah ?? focusedAyah ?? 1}
          currentWord={currentWord}
          highlight={syncOk && prefsState.showWordHighlight}
          translation={translation}
          playing={player.isPlaying}
          time={clockTime}
          duration={clockDuration}
          reciterName={reciterName}
          onToggle={player.toggle}
          onPrevAyah={() => stepAyah(-1)}
          onNextAyah={() => stepAyah(1)}
          onSeek={player.seek}
          onAyah={(n) => (syncOk ? player.seekToAyah(n, true) : setFocusedAyah(n))}
          onClose={() => setReading(false)}
        />
      )}
    </section>
  );
}
