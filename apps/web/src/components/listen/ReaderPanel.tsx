/**
 * Centre column: the verified Arabic text (our database, exact diacritics) with word-by-word or
 * ayah-by-ayah highlighting driven by the sync engine, and the Translation / Tafsir /
 * Word-by-Word / Tajweed panel for the ayah being recited or selected.
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpenText, ChevronDown, Eye, EyeOff, Info, Languages, List, Loader2, Sparkles } from 'lucide-react';
import type { DiscoverEdition, DiscoverReciter, DiscoverTajweedWord, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { BrandSelect } from '../BrandSelect.tsx';
import { api, ApiError } from '../../services/api.ts';
import { TajweedText } from '../studio-discover/discoverShared.tsx';
import { card, ReciterAvatar } from './ListenChrome.tsx';
import { TRANSLITERATION_EDITION, type ListenPrefs } from './listenData.ts';
import { useCurrentAyah, useCurrentWord, useInBismillah, type ListenPlayer } from './useListenPlayer.ts';

export const QURAN_FONT = "'Amiri Quran','Amiri',serif";

/* ------------------------------------------------------------------------------------------ */

/** Ornamental ayah-end marker (8-point star), like the printed Mushaf. */
const AyahMarker = ({ n, active }: { n: number; active: boolean }) => (
  <span className="relative mx-1.5 inline-flex h-10 w-10 shrink-0 translate-y-1.5 items-center justify-center align-middle" aria-label={`Ayah ${n}`}>
    <svg viewBox="0 0 40 40" className={`absolute inset-0 h-full w-full ${active ? 'drop-shadow-[0_0_8px_rgba(212,175,106,0.8)]' : ''}`} aria-hidden="true">
      <g fill={active ? 'rgba(212,175,106,0.22)' : 'none'} stroke="#D4AF6A" strokeWidth="1.6">
        <rect x="8" y="8" width="24" height="24" rx="2" />
        <rect x="8" y="8" width="24" height="24" rx="2" transform="rotate(45 20 20)" />
      </g>
      <circle cx="20" cy="20" r="9.5" fill="#081321" stroke="#D4AF6A" strokeWidth="1.2" />
    </svg>
    <span className={`relative font-sans text-[12px] font-bold ${active ? 'text-[#FDE68A]' : 'text-[#D4AF6A]'}`}>{n}</span>
  </span>
);

interface AyahProps {
  ayah: QuranAyah;
  active: boolean;
  activeWordId: number | null;
  mode: ListenPrefs['mode'];
  showNumber: boolean;
  showHighlight: boolean;
  hidden: boolean;
  timed: boolean;
  /** Leading words shown in the Bismillah line above (Ayah 1 of surahs 2–114 except 9). */
  skipWords: number;
  onWord: (ayah: number, wordId: number) => void;
  onAyah: (ayah: number) => void;
}

export const AyahBlock = memo(function AyahBlock({ ayah, active, activeWordId, mode, showNumber, showHighlight, hidden, timed, skipWords, onWord, onAyah }: AyahProps) {
  const ayahHighlight = active && showHighlight && (mode !== 'word' || !timed); // no word timings: the ayah lights up instead
  return (
    <span
      id={`listen-ayah-${ayah.ayahNumber}`}
      data-ayah={ayah.ayahNumber}
      className={`rounded-xl px-1.5 pb-[0.28em] pt-0 transition-colors duration-300 [-webkit-box-decoration-break:clone] [box-decoration-break:clone] ${ayahHighlight ? 'bg-[#0D806A]/25 shadow-[0_0_0_1px_rgba(16,185,129,0.35)]' : ''} ${
        hidden ? 'blur-md hover:blur-sm' : ''
      }`}
    >
      {ayah.words.length > 0
        ? ayah.words.slice(skipWords).map((w) => {
            const on = showHighlight && mode === 'word' && w.id === activeWordId;
            return (
              <span
                key={w.id}
                data-word={w.id}
                role={timed ? 'button' : undefined}
                tabIndex={timed ? 0 : undefined}
                onClick={() => onWord(ayah.ayahNumber, w.id)}
                onKeyDown={(e) => e.key === 'Enter' && onWord(ayah.ayahNumber, w.id)}
                className={`inline-block cursor-pointer rounded-lg px-1 pb-[0.3em] pt-[0.05em] leading-[1.75] transition-all duration-150 ${
                  on ? 'bg-[#D4AF6A]/25 text-[#FDE68A] shadow-[0_0_0_2px_#D4AF6A,0_0_18px_rgba(212,175,106,0.55)]' : active && mode === 'word' ? 'text-[#F5F1E8]' : 'hover:text-[#FDE68A]'
                }`}
              >
                {w.tokenCanonical}
              </span>
            );
          })
        : ayah.textCanonical}
      {showNumber && (
        <button type="button" onClick={() => onAyah(ayah.ayahNumber)} className="inline" aria-label={`Play from ayah ${ayah.ayahNumber}`}>
          <AyahMarker n={ayah.ayahNumber} active={active} />
        </button>
      )}{' '}
    </span>
  );
});

/**
 * Our verified text opens Ayah 1 (surahs 2–114, not 9) with the Bismillah. Those leading words
 * (same ids, so they highlight with the recitation) are shown as the heading line instead.
 */
export function useBasmalaWords(verses: QuranAyah[], bismillahText: string | null, surahNumber: number) {
  return useMemo(() => {
    const first = verses[0];
    if (!bismillahText || surahNumber === 1 || surahNumber === 9 || !first || first.ayahNumber !== 1) return [];
    const tokens = bismillahText.split(/\s+/);
    const lead = first.words.slice(0, tokens.length);
    return lead.length === tokens.length && first.words.length > tokens.length && lead.every((w, i) => w.tokenCanonical === tokens[i]) ? lead : [];
  }, [verses, bismillahText, surahNumber]);
}

/**
 * Scrolls the reading pane so the ayah sits in the middle of it. An ayah taller than the pane is
 * aligned to the top instead, so its first words stay visible.
 */
export function centerAyah(box: HTMLElement | null, ayah: number) {
  const el = box?.querySelector<HTMLElement>(`[data-ayah="${ayah}"]`);
  if (!box || !el) return;
  const boxRect = box.getBoundingClientRect();
  // An inline ayah can wrap over several lines: measure the union of its line boxes.
  const rects = [...el.getClientRects()];
  if (rects.length === 0) return;
  const top = Math.min(...rects.map((r) => r.top)) - boxRect.top + box.scrollTop;
  const bottom = Math.max(...rects.map((r) => r.bottom)) - boxRect.top + box.scrollTop;
  const height = bottom - top;
  const margin = 24;
  const target = height + margin * 2 > box.clientHeight ? top - margin : top - (box.clientHeight - height) / 2;
  const max = box.scrollHeight - box.clientHeight;
  const next = Math.max(0, Math.min(max, target));
  if (Math.abs(next - box.scrollTop) > 4) box.scrollTo({ top: next, behavior: 'smooth' });
}

/* ------------------------------------------------------------------------------------------ */

interface ReaderProps {
  meta: QuranSurah | null;
  verses: QuranAyah[];
  versesError: string | null;
  bismillahText: string | null;
  player: ListenPlayer;
  prefs: ListenPrefs;
  focusedAyah: number | null;
  revealed: Set<number>;
  reciter: DiscoverReciter | null;
  reciterLabel: string;
  translationEditions: DiscoverEdition[];
  tafsirEditions: DiscoverEdition[];
  /** Phone layout: the surah title lives in the page header, panels are tighter. */
  compact?: boolean;
  onFocusAyah: (ayah: number) => void;
  onToggleReveal: (ayah: number) => void;
  onPrevSurah: () => void;
  onNextSurah: () => void;
  onOpenList: () => void;
  onPrefs: (patch: Partial<ListenPrefs>) => void;
}

export function ReaderPanel(props: ReaderProps) {
  const { meta, verses, player, prefs } = props;
  const currentAyah = useCurrentAyah(player);
  const currentWord = useCurrentWord(player);
  const inBismillah = useInBismillah(player);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const userScrolledAt = useRef(0);
  const timed = Boolean(player.ayahTimings);
  const wordTimed = Boolean(player.wordTimings);
  const surahNumber = meta?.surahNumber ?? 1;
  const panelAyah = (player.isPlaying && currentAyah) || props.focusedAyah || currentAyah || 1;

  // Follow the recitation (unless the reader scrolled away in the last few seconds).
  useEffect(() => {
    if (!player.isPlaying || currentAyah === null || Date.now() - userScrolledAt.current < 4000) return;
    centerAyah(scrollRef.current, currentAyah);
  }, [currentAyah, player.isPlaying]);

  // Jump to an ayah chosen from Juz', search or a bookmark.
  useEffect(() => {
    if (!props.focusedAyah || player.isPlaying) return;
    centerAyah(scrollRef.current, props.focusedAyah);
  }, [props.focusedAyah, verses.length, player.isPlaying]);

  const onWord = useMemo(
    () => (ayah: number, wordId: number) => {
      props.onFocusAyah(ayah);
      if (player.wordTimings) {
        player.seekToWord(wordId);
        if (!player.isPlaying) player.play();
      } else player.seekToAyah(ayah, true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [player.wordTimings, player.isPlaying, player.seekToWord, player.seekToAyah, player.play, props.onFocusAyah],
  );
  const onAyah = useMemo(
    () => (ayah: number) => {
      props.onFocusAyah(ayah);
      player.seekToAyah(ayah, true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [player.seekToAyah, props.onFocusAyah],
  );

  const compact = Boolean(props.compact);
  const fontPx = Math.round((compact ? 28 : 30) * prefs.fontScale);
  // Our verified text opens Ayah 1 (surahs 2–114, not 9) with the Bismillah; it is shown as the
  // heading line, word for word from that ayah (same ids, so it highlights with the recitation).
  const basmalaWords = useBasmalaWords(verses, props.bismillahText, surahNumber);
  const basmalaActive = inBismillah || basmalaWords.some((w) => w.id === currentWord);

  return (
    <section className={compact ? 'relative flex min-h-0 flex-1 flex-col overflow-hidden' : `${card} relative flex min-h-0 flex-col overflow-hidden`}>
      {/* Ornamental corners */}
      {!compact && (
      <>
      <span className="pointer-events-none absolute left-0 top-0 h-16 w-16 rounded-tl-2xl border-s-2 border-t-2 border-[#D4AF6A]/50" />
      <span className="pointer-events-none absolute right-0 top-0 h-16 w-16 rounded-tr-2xl border-e-2 border-t-2 border-[#D4AF6A]/50" />

      </>
      )}
      {/* Title cartouche */}
      <div className={`relative items-center justify-between gap-2 px-3 pt-3 sm:px-6 ${compact ? 'hidden' : 'flex'}`}>
        <button type="button" aria-label="Previous surah" onClick={props.onPrevSurah} disabled={surahNumber <= 1} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-600 text-[#CBD5E1] hover:border-[#D4AF6A] hover:text-white disabled:opacity-30">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="relative -mt-1 min-w-0 flex-1 rounded-[28px] sm:flex-none border-2 border-[#D4AF6A]/80 bg-gradient-to-b from-[#0E1D30] to-[#081321] px-6 py-2 text-center shadow-[0_0_24px_rgba(212,175,106,0.2)] sm:px-12">
          <p className="pb-1 text-2xl leading-[1.9] text-[#F5F1E8] sm:text-3xl" dir="rtl" lang="ar" style={{ fontFamily: QURAN_FONT }}>
            سُورَةُ {meta?.nameArabic ?? ''}
          </p>
          <p className="truncate text-xs text-[#CBD5E1] sm:text-sm">
            Surah {meta?.nameTransliteration ?? '…'} — {meta?.nameEnglish ?? ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Next surah" onClick={props.onNextSurah} disabled={surahNumber >= 114} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-600 text-[#CBD5E1] hover:border-[#D4AF6A] hover:text-white disabled:opacity-30">
            <ArrowRight className="h-4 w-4" />
          </button>
          <button type="button" onClick={props.onOpenList} className="hidden items-center gap-2 rounded-xl border border-slate-600 px-3 py-2 text-xs text-[#CBD5E1] hover:text-white sm:inline-flex" aria-label="Open surah list">
            {surahNumber} of 114 <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Sync status */}
      <div className={`flex flex-wrap items-center justify-center gap-2 px-4 text-[11px] ${compact ? 'pt-0' : 'pt-2'}`}>
        <SyncBadge player={player} mode={prefs.mode} />
        {prefs.memorize && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF6A]/15 px-2 py-0.5 text-[#F5E6BE]">
            <Sparkles className="h-3 w-3" /> Memorization: each ayah ×{prefs.memorizeRepeats}
            {prefs.memorizeHide ? ' · text hidden (tap to reveal)' : ''}
          </span>
        )}
      </div>

      {/* Verses */}
      <div
        ref={scrollRef}
        onWheel={() => (userScrolledAt.current = Date.now())}
        onTouchMove={() => (userScrolledAt.current = Date.now())}
        className={`relative flex-1 overflow-y-auto pb-4 pt-2 ${compact ? 'min-h-[160px] px-2' : 'min-h-[260px] px-4 sm:px-8'}`}
      >
        {prefs.mode === 'audio' ? (
          <AudioOnlyCard meta={meta} player={player} reciter={props.reciter} reciterLabel={props.reciterLabel} currentAyah={currentAyah} />
        ) : !prefs.showArabic ? (
          <p className="py-16 text-center text-sm text-[#8FA0B5]">Arabic text is hidden. Turn on “Show Arabic Text” in Display Options.</p>
        ) : props.versesError ? (
          <p className="py-16 text-center text-sm text-rose-300">{props.versesError}</p>
        ) : verses.length === 0 ? (
          <div className="flex justify-center py-16 text-[#8FA0B5]">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <>
            {basmalaWords.length > 0 && (
              <div className="mb-2 text-center">
                <p
                  dir="rtl"
                  lang="ar"
                  className={`inline-block rounded-xl px-4 py-1 text-[#F5F1E8] transition ${basmalaActive && prefs.showWordHighlight ? 'bg-[#D4AF6A]/15 shadow-[0_0_0_1px_#D4AF6A]' : ''}`}
                  style={{ fontFamily: QURAN_FONT, fontSize: fontPx * 1.05 }}
                >
                  {basmalaWords.map((w) => (
                    <span
                      key={w.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onWord(1, w.id)}
                      onKeyDown={(e) => e.key === 'Enter' && onWord(1, w.id)}
                      className={`inline-block cursor-pointer rounded-lg px-1 ${prefs.mode === 'word' && prefs.showWordHighlight && w.id === currentWord ? 'text-[#FDE68A] shadow-[0_0_0_2px_#D4AF6A]' : ''}`}
                    >
                      {w.tokenCanonical}
                    </span>
                  ))}
                </p>
                <div className="mx-auto mt-1 h-px w-2/3 bg-gradient-to-r from-transparent via-[#D4AF6A]/70 to-transparent" />
              </div>
            )}
            <div dir="rtl" lang="ar" className="text-center leading-[2.8] text-[#E8E2D4]" style={{ fontFamily: QURAN_FONT, fontSize: fontPx }}>
              {verses.map((a) => {
                const active = a.ayahNumber === currentAyah;
                return (
                  <AyahBlock
                    key={a.ayahNumber}
                    ayah={a}
                    active={active}
                    activeWordId={active ? currentWord : null}
                    mode={prefs.mode}
                    showNumber={prefs.showAyahNumber}
                    showHighlight={prefs.showWordHighlight}
                    hidden={prefs.memorize && prefs.memorizeHide && !props.revealed.has(a.ayahNumber)}
                    timed={wordTimed}
                    skipWords={a.ayahNumber === 1 ? basmalaWords.length : 0}
                    onWord={prefs.memorize && prefs.memorizeHide && !props.revealed.has(a.ayahNumber) ? (ay) => props.onToggleReveal(ay) : onWord}
                    onAyah={onAyah}
                  />
                );
              })}
            </div>
            {!timed && player.ayahSync === 'failed' && (
              <p className="mt-3 text-center text-xs text-[#8FA0B5]">Sync timings are not available for this recording; the text is shown without highlighting.</p>
            )}
          </>
        )}
      </div>

      <StudyTabs
        surah={surahNumber}
        ayah={panelAyah}
        verse={verses.find((v) => v.ayahNumber === panelAyah) ?? null}
        prefs={prefs}
        player={player}
        revealed={props.revealed.has(panelAyah)}
        onToggleReveal={() => props.onToggleReveal(panelAyah)}
        translationEditions={props.translationEditions}
        tafsirEditions={props.tafsirEditions}
        onPrefs={props.onPrefs}
        compact={compact}
      />
    </section>
  );
}

function SyncBadge({ player, mode }: { player: ListenPlayer; mode: ListenPrefs['mode'] }) {
  if (player.ayahSync === 'loading') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[#CBD5E1]">
        <Loader2 className="h-3 w-3 animate-spin" /> Syncing ayahs…
      </span>
    );
  }
  if (!player.ayahTimings) return null;
  const ayahLabel = player.ayahTimings.method === 'exact' ? 'Exact ayah sync' : player.ayahTimings.method === 'aligned' ? 'Ayah sync' : 'Approximate ayah sync';
  const wordLabel =
    mode !== 'word'
      ? null
      : player.wordSync === 'loading'
        ? 'Syncing words…'
        : player.wordTimings
          ? player.wordTimings.method === 'aligned'
            ? 'Word-by-word sync'
            : 'Approximate word timing'
          : player.wordSync === 'failed'
            ? 'Word timing unavailable'
            : null;
  return (
    <>
      <span
        className={`rounded-full px-2 py-0.5 ${player.ayahTimings.method === 'estimated' ? 'bg-slate-800 text-[#CBD5E1]' : 'bg-[#0D806A]/25 text-[#A7F3D0]'}`}
        title={player.ayahTimings.method === 'exact' ? "From the reciter's own ayah-by-ayah files" : 'From the pauses in the recording'}
      >
        {ayahLabel}
      </span>
      {wordLabel && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF6A]/15 px-2 py-0.5 text-[#F5E6BE]">
          {player.wordSync === 'loading' && <Loader2 className="h-3 w-3 animate-spin" />}
          {wordLabel}
        </span>
      )}
    </>
  );
}

function AudioOnlyCard({
  meta,
  player,
  reciter,
  reciterLabel,
  currentAyah,
}: {
  meta: QuranSurah | null;
  player: ListenPlayer;
  reciter: DiscoverReciter | null;
  reciterLabel: string;
  currentAyah: number | null;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
      <div className="relative">
        <span className={`absolute -inset-3 rounded-full bg-[#10B981]/20 blur-xl ${player.isPlaying ? 'animate-pulse' : ''}`} />
        <ReciterAvatar reciter={reciter} className="relative h-36 w-36 rounded-full border-4 border-[#D4AF6A]/70" />
      </div>
      <div>
        <p className="text-xl font-bold text-[#F5F1E8]">{reciterLabel}</p>
        <p className="text-sm text-[#CBD5E1]">
          Surah {meta?.nameTransliteration} {currentAyah ? `· Ayah ${currentAyah} of ${meta?.ayahCount}` : ''}
        </p>
      </div>
      <p className="max-w-sm text-xs text-[#8FA0B5]">Audio-only listening keeps playing in the background and on your lock screen.</p>
      <button type="button" onClick={player.toggle} className="rounded-full bg-gradient-to-b from-[#10B981] to-[#0D806A] px-6 py-2.5 text-sm font-semibold text-white">
        {player.isPlaying ? 'Pause' : 'Listen'}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */

type StudyTab = 'translation' | 'tafsir' | 'words' | 'tajweed';

/** Text of a whole surah in one edition, cached for the visit. */
const passageCache = new Map<string, Promise<Map<number, string>>>();
function loadPassage(surah: number, edition: string) {
  const key = `${edition}:${surah}`;
  let p = passageCache.get(key);
  if (!p) {
    p = api.discover.passage('surah', surah, edition).then((res) => new Map(res.ayahs.map((a) => [a.numberInSurah, a.text])));
    p.catch(() => passageCache.delete(key));
    passageCache.set(key, p);
  }
  return p;
}

export function usePassage(surah: number, edition: string | null) {
  const [state, setState] = useState<{ key: string; map: Map<number, string> | null; error: string | null }>({ key: '', map: null, error: null });
  useEffect(() => {
    if (!edition) return;
    const key = `${edition}:${surah}`;
    let alive = true;
    setState((s) => (s.key === key ? s : { key, map: null, error: null }));
    loadPassage(surah, edition)
      .then((map) => alive && setState({ key, map, error: null }))
      .catch((err) => alive && setState({ key, map: null, error: err instanceof ApiError ? err.message : 'Could not load this text.' }));
    return () => {
      alive = false;
    };
  }, [surah, edition]);
  return state;
}

function StudyTabs({
  surah,
  ayah,
  verse,
  prefs,
  player,
  revealed,
  onToggleReveal,
  translationEditions,
  tafsirEditions,
  onPrefs,
  compact = false,
}: {
  surah: number;
  ayah: number;
  verse: QuranAyah | null;
  prefs: ListenPrefs;
  player: ListenPlayer;
  revealed: boolean;
  onToggleReveal: () => void;
  translationEditions: DiscoverEdition[];
  tafsirEditions: DiscoverEdition[];
  onPrefs: (patch: Partial<ListenPrefs>) => void;
  compact?: boolean;
}) {
  // ?tab=tafsir (e.g. from the home page's "Tafsir & Explanation") opens that tab first.
  const [tab, setTab] = useState<StudyTab>(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    return t === 'tafsir' || t === 'words' || t === 'tajweed' ? t : 'translation';
  });
  const tabBtn = (t: StudyTab, label: string, Icon: typeof Info) => (
    <button
      key={t}
      type="button"
      onClick={() => setTab(t)}
      aria-pressed={tab === t}
      className={
        compact
          ? `shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${tab === t ? 'bg-gradient-to-b from-[#16A57B] to-[#0B6B52] text-white' : 'bg-[#0F3328] text-[#D5DDD9]'}`
          : `inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:px-4 sm:py-2 sm:text-sm ${
              tab === t ? 'border-[#10B981]/80 bg-[#0D806A]/35 text-white' : 'border-slate-700/80 text-[#CBD5E1] hover:text-white'
            }`
      }
    >
      {!compact && <Icon className="h-4 w-4" />} {compact ? label.replace(' (Explanation)', '') : label}
    </button>
  );
  return (
    <div className={compact ? 'mx-1 mb-1 rounded-2xl border border-[#1F5C49]/70 bg-[#082520]/95 p-2.5' : 'm-2 rounded-2xl border border-slate-700/60 bg-[#081320]/95 p-2.5 sm:m-3 sm:p-3'}>
      <div className={`flex items-center gap-2 ${compact ? 'overflow-x-auto [scrollbar-width:none]' : 'flex-wrap'}`}>
        {tabBtn('translation', 'Translation', Languages)}
        {tabBtn('tafsir', 'Tafsir (Explanation)', Info)}
        {tabBtn('words', 'Word by Word', BookOpenText)}
        {tabBtn('tajweed', 'Tajweed', Sparkles)}
        <div className={`ms-auto items-center gap-1.5 text-sm text-[#CBD5E1] ${compact ? 'hidden' : 'flex'}`}>
          <span className="hidden sm:inline">Font</span>
          <button type="button" aria-label="Smaller text" onClick={() => onPrefs({ fontScale: Math.max(0.7, +(prefs.fontScale - 0.1).toFixed(2)) })} className="h-8 w-8 rounded-lg border border-slate-700 text-sm hover:text-white">
            A
          </button>
          <button type="button" aria-label="Larger text" onClick={() => onPrefs({ fontScale: Math.min(1.8, +(prefs.fontScale + 0.1).toFixed(2)) })} className="h-8 w-8 rounded-lg border border-slate-700 text-base font-bold hover:text-white">
            A+
          </button>
        </div>
      </div>
      <div className={`mt-2.5 overflow-y-auto ${compact ? 'max-h-[118px]' : 'max-h-[220px]'}`}>
        {tab === 'translation' && <TranslationTab surah={surah} ayah={ayah} prefs={prefs} editions={translationEditions} onPrefs={onPrefs} revealed={revealed} onToggleReveal={onToggleReveal} />}
        {tab === 'tafsir' && <TafsirTab surah={surah} ayah={ayah} prefs={prefs} editions={tafsirEditions} onPrefs={onPrefs} />}
        {tab === 'words' && <WordsTab surah={surah} ayah={ayah} verse={verse} player={player} />}
        {tab === 'tajweed' && <TajweedTab surah={surah} ayah={ayah} />}
      </div>
    </div>
  );
}

const AyahBadge = ({ n }: { n: number }) => (
  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#D4AF6A] text-sm font-bold text-[#D4AF6A]">{n}</span>
);

const languageNames = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['en'], { type: 'language' }) : null;
export function languageName(code: string) {
  try {
    return languageNames?.of(code) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function editionLabel(editions: DiscoverEdition[], id: string) {
  const e = editions.find((x) => x.identifier === id);
  return e ? `${e.englishName} (${e.language})` : id;
}

function TranslationTab({ surah, ayah, prefs, editions, onPrefs, revealed, onToggleReveal }: { surah: number; ayah: number; prefs: ListenPrefs; editions: DiscoverEdition[]; onPrefs: (p: Partial<ListenPrefs>) => void; revealed: boolean; onToggleReveal: () => void }) {
  const edition = prefs.translations[0] ?? 'en.sahih';
  const { map, error } = usePassage(surah, prefs.showTranslation ? edition : null);
  if (!prefs.showTranslation) {
    return <p className="py-3 text-center text-xs text-[#8FA0B5]">Translation is hidden. Turn on “Show Translation” in Display Options.</p>;
  }
  const e = editions.find((x) => x.identifier === edition);
  return (
    <div className="rounded-xl bg-[#0A1624] p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <AyahBadge n={ayah} />
        <span className="min-w-0 max-w-[240px] sm:max-w-[320px]">
          <BrandSelect
            value={edition}
            onChange={(v) => onPrefs({ translations: [v] })}
            ariaLabel="Translation"
            placeholder="Search language or translator…"
            options={[
              ...[...editions]
                .sort((a, b) => a.language.localeCompare(b.language) || a.englishName.localeCompare(b.englishName))
                .map((x) => ({ value: x.identifier, label: `${languageName(x.language)} — ${x.englishName}` })),
              ...(e ? [] : [{ value: edition, label: edition }]),
            ]}
            className={MINI_SELECT}
          />
        </span>
        {prefs.memorize && prefs.memorizeHide && (
          <button type="button" onClick={onToggleReveal} className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/40 px-2 py-1 text-xs text-[#F5E6BE]">
            {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {revealed ? 'Hide' : 'Reveal'} ayah {ayah}
          </button>
        )}
      </div>
      <p className="text-base leading-relaxed text-[#F5F1E8] sm:text-lg" dir={e?.direction === 'rtl' ? 'rtl' : 'ltr'}>
        {error ? <span className="text-xs text-rose-300">{error}</span> : map ? map.get(ayah) || '—' : <span className="text-xs text-[#8FA0B5]">Loading…</span>}
      </p>
      <p className="mt-2 text-[10px] text-[#7E8EA1]">Translation by Qurani.ai. The Arabic above is our verified text.</p>
    </div>
  );
}

function TafsirTab({ surah, ayah, prefs, editions, onPrefs }: { surah: number; ayah: number; prefs: ListenPrefs; editions: DiscoverEdition[]; onPrefs: (p: Partial<ListenPrefs>) => void }) {
  const { map, error } = usePassage(surah, prefs.tafsir);
  const e = editions.find((x) => x.identifier === prefs.tafsir);
  return (
    <div className="rounded-xl bg-[#0A1624] p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <AyahBadge n={ayah} />
        <span className="min-w-0 max-w-[260px] sm:max-w-[340px]">
          <BrandSelect
            value={prefs.tafsir}
            onChange={(v) => onPrefs({ tafsir: v })}
            ariaLabel="Tafsir"
            placeholder="Search tafsir…"
            options={[
              ...[...editions]
                .sort((a, b) => a.language.localeCompare(b.language) || a.englishName.localeCompare(b.englishName))
                .map((x) => ({ value: x.identifier, label: `${x.language.toUpperCase()} — ${x.englishName}` })),
              ...(e ? [] : [{ value: prefs.tafsir, label: editionLabel(editions, prefs.tafsir) }]),
            ]}
            className={MINI_SELECT}
          />
        </span>
      </div>
      {error ? (
        <p className="text-xs text-rose-300">{error}</p>
      ) : !map ? (
        <p className="text-xs text-[#8FA0B5]">Loading tafsir…</p>
      ) : (
        <p className="whitespace-pre-line text-sm leading-relaxed text-[#CBD5E1]" dir={e?.direction === 'rtl' ? 'rtl' : 'ltr'}>
          {map.get(ayah) || 'This edition explains this ayah together with the ayahs around it — see the neighbouring ayahs.'}
        </p>
      )}
      <p className="mt-2 text-[10px] text-[#7E8EA1]">Tafsir by Qurani.ai.</p>
    </div>
  );
}

function WordsTab({ surah, ayah, verse, player }: { surah: number; ayah: number; verse: QuranAyah | null; player: ListenPlayer }) {
  const { map } = usePassage(surah, TRANSLITERATION_EDITION);
  const currentWord = useCurrentWord(player);
  const timing = useMemo(() => new Map([...(player.wordTimings?.words ?? [])].reverse().map((w) => [w.wordId, w])) /* a repeated word: its first time */, [player.wordTimings]);
  if (!verse) return <p className="py-3 text-center text-xs text-[#8FA0B5]">Loading…</p>;
  return (
    <div className="rounded-xl bg-[#0A1624] p-3">
      <div className="flex flex-wrap justify-end gap-2" dir="rtl">
        {verse.words.map((w) => {
          const t = timing.get(w.id);
          const on = w.id === currentWord;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => (t ? player.seekToWord(w.id) : player.seekToAyah(ayah, true))}
              className={`flex min-w-[64px] flex-col items-center gap-1 rounded-xl border px-3 pb-2 pt-1 text-center transition ${on ? 'border-[#D4AF6A] bg-[#D4AF6A]/15' : 'border-slate-700 hover:border-[#D4AF6A]/50'}`}
            >
              <span className="block pb-1 text-2xl leading-[2] text-[#F5F1E8]" style={{ fontFamily: QURAN_FONT }} lang="ar" dir="rtl">
                {w.tokenCanonical}
              </span>
              <span className="block whitespace-nowrap border-t border-slate-700/70 pt-1 text-[10px] leading-none text-[#8FA0B5]" dir="ltr">
                Word {w.wordPosition}
                {t ? ` · ${(t.startMs / 1000).toFixed(1)}s` : ''}
              </span>
            </button>
          );
        })}
      </div>
      {map?.get(ayah) && (
        <p className="mt-3 text-sm italic text-[#CBD5E1]">
          <span className="not-italic text-[#8FA0B5]">Transliteration: </span>
          {map.get(ayah)}
        </p>
      )}
      <p className="mt-2 text-[10px] text-[#7E8EA1]">Tap a word to hear it. Words are our verified text; timings are made automatically (MP3Quran.net and our sync engine).</p>
    </div>
  );
}

const MINI_SELECT =
  'flex w-full min-w-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#07111F] py-1 ps-2 pe-2 text-start text-xs text-[#CBD5E1] transition hover:border-[#D4AF6A]/60 focus:outline-none focus-visible:border-[#D4AF6A]';

function TajweedTab({ surah, ayah }: { surah: number; ayah: number }) {
  const ref = `${surah}:${ayah}`;
  const [state, setState] = useState<{ ref: string; words: DiscoverTajweedWord[] | null; allowed: boolean | null; error: string | null }>({ ref: '', words: null, allowed: null, error: null });
  useEffect(() => {
    let alive = true;
    setState({ ref, words: null, allowed: null, error: null });
    // Colouring is shown only when the provider's letters match our verified text exactly.
    api.discover
      .ayah(ref, ['quran-uthmani'])
      .then(async (res) => {
        const ok = res.ayahs[0]?.canonicalMatch === true;
        if (!ok) return alive && setState({ ref, words: null, allowed: false, error: null });
        const t = await api.discover.tajweed(ref);
        if (alive) setState({ ref, words: t.words, allowed: true, error: null });
      })
      .catch((err) => alive && setState({ ref, words: null, allowed: null, error: err instanceof ApiError ? err.message : 'Tajweed is not available right now.' }));
    return () => {
      alive = false;
    };
  }, [ref]);
  return (
    <div className="rounded-xl bg-[#0A1624] p-3">
      {state.error ? (
        <p className="text-xs text-rose-300">{state.error}</p>
      ) : state.allowed === false ? (
        <p className="text-xs text-[#8FA0B5]">Tajweed colouring is not shown for this ayah because the provider&apos;s letters differ from our verified text.</p>
      ) : !state.words ? (
        <p className="text-xs text-[#8FA0B5]">Loading tajweed…</p>
      ) : (
        <>
          <div className="text-center text-3xl leading-[2.4]" style={{ fontFamily: QURAN_FONT }}>
            <TajweedText words={state.words} />
          </div>
          <p className="mt-2 text-[10px] text-[#7E8EA1]">Tajweed rules by Qurani.ai; letters verified against our text.</p>
        </>
      )}
    </div>
  );
}
