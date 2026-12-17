/**
 * One dua or dhikr in the gold frame, for the Dua Library and Daily Adhkar: the Arabic with the recited word lit,
 * its transliteration and meaning, source, repeat and the player. A long text scrolls inside the frame.
 */
import { Fragment, useEffect, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookOpenText, Check, ChevronLeft, ChevronRight, Languages, Loader2, Maximize, Minimize, Pause, Play, Share2, Shuffle, SkipBack, SkipForward, Type, Volume2, VolumeX, createLucideIcon } from 'lucide-react';
import { useLocalState } from '../site/PageKit.tsx';
import { SCROLL } from '../site/Board.tsx';
import { CTL, THUMB, track } from '../site/SectionBanner.tsx';
import { HISN_CREDIT, HISN_URL, HisnArabic, Words, useHisnTimings, wordAt } from '../adhkar/hisn.tsx';
import { IconBtn } from '../site/IconBtn.tsx';
import { HISN_ID_BASE, MEANINGS, useMeanings, type LibraryDua } from './library.ts';
import { REPEATS, useDuaPlayer } from './useDuaPlayer.ts';
import { useLang } from '../../site/lang.ts';
import arch from '../../assets/dua-arch.webp';
import corner from '../../assets/dua-corner.webp';

export const DuaHands = createLucideIcon('dua-hands', [
  ['path', { d: 'M11 21v-5.2c0-.8-.2-1.5-.6-2.2L9 11.2V4.4a1.1 1.1 0 0 0-2.2 0V9', key: 'a' }],
  ['path', { d: 'M6.8 9V5.2a1.1 1.1 0 0 0-2.2 0V10M4.6 10V7.4a1.1 1.1 0 0 0-2.2 0v5.2c0 1.5.5 3 1.5 4.1L6 19v2', key: 'b' }],
  ['path', { d: 'M13 21v-5.2c0-.8.2-1.5.6-2.2l1.4-2.4V4.4a1.1 1.1 0 0 1 2.2 0V9', key: 'c' }],
  ['path', { d: 'M17.2 9V5.2a1.1 1.1 0 0 1 2.2 0V10M19.4 10V7.4a1.1 1.1 0 0 1 2.2 0v5.2c0 1.5-.5 3-1.5 4.1L18 19v2', key: 'd' }],
]);

const SIZES = [24, 30, 37, 46];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const titleOf = (d: LibraryDua, ar: boolean) => (ar && d.titleAr) || d.title;
/** The meaning follows the site's language until the visitor picks another; changing the site's language starts over. */
export function useMeaningLanguage() {
  const site = useLang().lang;
  const [picked, setPicked] = useLocalState<{ site: string; lang: string } | null>('qs.duas.meaning', null);
  return [picked?.site === site ? picked.lang : site, (lang: string) => setPicked({ site, lang })] as const;
}

export type Player = ReturnType<typeof useDuaPlayer>;

/** Our green play button. */
export function PlayButton({ dua, player, size, onPlay }: { dua: LibraryDua; player: Player; size: 'lg' | 'md' | 'sm'; onPlay?: () => void }) {
  const on = player.isOn(dua) && player.playing;
  const busy = player.isOn(dua) && player.waiting;
  const box = { lg: 'h-14 w-14', md: 'h-11 w-11', sm: 'h-8 w-8' }[size];
  const icon = { lg: 'h-6 w-6', md: 'h-5 w-5', sm: 'h-3.5 w-3.5' }[size];
  const label = on ? 'Pause recitation' : 'Listen to this dua';
  if (!dua.audio) return <span className={`${box} shrink-0`} aria-hidden="true" />;
  return (
    <button
      type="button"
      onClick={() => {
        if (!on) onPlay?.();
        player.toggle(dua);
      }}
      aria-label={label}
      title={label}
      className={`relative flex ${box} shrink-0 items-center justify-center rounded-full border-2 border-[#6EE7B7] bg-gradient-to-b from-[#10B981] to-[#047857] text-white shadow-[0_0_18px_rgba(16,185,129,0.5)] transition hover:scale-105 hover:shadow-[0_0_28px_rgba(16,185,129,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D27A]`}
    >
      {on && size === 'lg' && <span className="absolute inset-0 animate-ping rounded-full border-2 border-[#34D399]/50 motion-reduce:hidden" aria-hidden="true" />}
      {busy ? <Loader2 className={`${icon} animate-spin`} /> : on ? <Pause className={icon} fill="currentColor" /> : <Play className={`${icon} translate-x-[6%]`} fill="currentColor" />}
    </button>
  );
}


export function SourceLine({ dua }: { dua: LibraryDua }) {
  const { lang } = useLang();
  if (dua.surah && dua.ref) {
    const [s, a] = dua.ref.split(/[:-]/);
    return (
      <Link to={`/quran/${s}?ayah=${a}`} data-no-translate className="text-[#F5D27A] hover:underline">
        {lang === 'ar' ? `سورة ${dua.surahAr} (\u2066${dua.ref}\u2069)` : `Surah ${dua.surah} (${dua.ref})`}
      </Link>
    );
  }
  return dua.hisn ? (
    <a href={HISN_URL} target="_blank" rel="noopener noreferrer" title={HISN_CREDIT} data-no-translate className="text-[#F5D27A] hover:underline">
      {lang === 'ar' ? 'حصن المسلم' : 'Hisn al-Muslim'} {dua.id - HISN_ID_BASE}
    </a>
  ) : (
    <span className="text-[#F5D27A]">{dua.reference || dua.source}</span>
  );
}


function PlayerBar({ dua, player, full, onFull }: { dua: LibraryDua; player: Player; full: boolean; onFull: (() => void) | null }) {
  const on = player.isOn(dua);
  const at = on ? player.time : 0;
  return (
    <div className="relative flex flex-wrap items-center gap-x-1 gap-y-2 rounded-t-[16px] border-t-2 border-[#E0B44C]/70 bg-[#071723] px-2 py-2.5 sm:flex-nowrap sm:gap-x-2 sm:px-5" role="group" aria-label="Player">
      <button type="button" aria-label="Shuffle" title="Shuffle" aria-pressed={player.shuffle} onClick={() => player.setShuffle(!player.shuffle)} className={`${CTL} ${player.shuffle ? '!text-[#34D399]' : ''}`}>
        <Shuffle className="h-5 w-5" />
      </button>
      <button type="button" aria-label="Previous dua" title="Previous dua" onClick={() => player.step(-1)} className={CTL}>
        <SkipBack className="h-5 w-5" fill="currentColor" />
      </button>
      <PlayButton dua={dua} player={player} size="lg" />
      <button type="button" aria-label="Next dua" title="Next dua" onClick={() => player.step(1)} className={CTL}>
        <SkipForward className="h-5 w-5" fill="currentColor" />
      </button>
      <span dir="ltr" className="ms-auto shrink-0 px-1 text-sm tabular-nums text-white sm:ms-2">
        {clock(at)} / {on && player.duration ? clock(player.duration) : '-:--'}
      </span>
      <input
        type="range" dir="ltr" min={0} max={player.duration || 1} step={0.05} value={at} disabled={!on || !player.duration}
        aria-label="Position in the recitation" onChange={(e) => player.seek(Number(e.target.value))}
        className={`order-last h-1.5 w-full min-w-0 cursor-pointer appearance-none rounded-full sm:order-none sm:flex-1 ${THUMB}`}
        style={track(on && player.duration ? at / player.duration : 0)}
      />
      <button type="button" aria-label={player.muted ? 'Unmute' : 'Mute'} title={player.muted ? 'Unmute' : 'Mute'} onClick={player.toggleMute} className={`${CTL} max-sm:hidden`}>
        {player.muted || player.volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>
      <input
        type="range" dir="ltr" min={0} max={1} step={0.05} value={player.muted ? 0 : player.volume} aria-label="Volume" onChange={(e) => player.setVolume(Number(e.target.value))}
        className={`hidden h-1.5 w-20 cursor-pointer appearance-none rounded-full md:block ${THUMB}`}
        style={track(player.muted ? 0 : player.volume)}
      />
      {onFull && (
        <button type="button" aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'} onClick={onFull} className={CTL}>
          {full ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
        </button>
      )}
    </div>
  );
}


/** The word being recited; null while `el` is null. */
export function useRecited(dua: LibraryDua, el: HTMLAudioElement | null) {
  const hisn = useHisnTimings();
  const t = dua.hisn ? hisn?.[dua.id - HISN_ID_BASE] : dua.t;
  const [word, setWord] = useState<string | null>(null);
  useEffect(() => {
    if (!el || !t?.length) return setWord(null);
    let raf = 0;
    const follow = () => {
      setWord(wordAt(t, el.currentTime * 1000));
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, [el, t]);
  return word;
}
export function DuaWords({ dua, word }: { dua: LibraryDua; word: string | null }) {
  let from = 0;
  if (!dua.ayahs) return dua.hisn ? <HisnArabic ar={dua.arabic} q={dua.quran} active={word} gold /> : dua.arabic;
  return dua.ayahs.map((words, i) => {
    const at = from;
    from += words.length;
    return (
      <Fragment key={i}>
        {i > 0 && <span className="mx-2 inline-block h-[0.28em] w-[0.28em] rotate-45 bg-[#D4AF6A] align-middle" aria-hidden="true" />}
        <Words text={words.join(' ')} part={0} from={at} active={word} gold />{' '}
      </Fragment>
    );
  });
}

/** The dua's Arabic with the recited word in gold; its own component so only this re-renders for each word. */
function DuaArabic({ dua, el, size }: { dua: LibraryDua; el: HTMLAudioElement | null; size: number }) {
  const word = useRecited(dua, el);
  const pane = useRef<HTMLDivElement>(null);
  const touchedAt = useRef(0);
  // The recited word stays in sight, unless the visitor has just scrolled.
  useEffect(() => {
    const lit = word && Date.now() - touchedAt.current > 4000 && pane.current?.querySelector('[data-reciting]');
    if (!lit || !pane.current) return;
    const a = lit.getBoundingClientRect();
    const b = pane.current.getBoundingClientRect();
    if (a.top < b.top + 8 || a.bottom > b.bottom - 8) pane.current.scrollBy({ top: a.top - b.top - b.height / 3, behavior: 'smooth' });
  }, [word]);
  const touched = () => {
    touchedAt.current = Date.now();
  };
  return (
    <div
      ref={pane} onWheel={touched} onTouchMove={touched} tabIndex={0} role="region" aria-label="Arabic text"
      className={`relative flex max-h-[52vh] min-h-[220px] flex-1 flex-col overflow-y-auto px-4 py-4 outline-none md:mt-3 focus-visible:ring-1 focus-visible:ring-[#E9C46A]/60 sm:px-6 md:ms-[28%] md:h-[320px] md:max-h-none md:flex-auto md:pe-12 ${SCROLL}`}
    >
      <p lang="ar" dir="rtl" className="my-auto text-center font-quran leading-[2.1] text-[#F5F1E8]" style={{ fontSize: size }}>
        <DuaWords dua={dua} word={word} />
      </p>
    </div>
  );
}

interface ReaderProps {
  dua: LibraryDua;
  player: Player;
  /** Place in the open list, from 0. */
  at: number;
  total: number;
  onStep: (by: 1 | -1) => void;
  saved: boolean;
  onSave: () => void;
  onShare: () => void;
  cardRef: RefObject<HTMLElement | null>;
}
const ROUND = 'flex h-8 w-8 items-center justify-center rounded-full bg-white/12 hover:bg-white/25 disabled:opacity-30';
const SELECT = 'h-9 min-w-0 rounded-lg border border-white/20 bg-[#0B1A26] px-2 text-sm text-white';

export function DuaReader({ dua, player, at, total, onStep, saved, onSave, onShare, cardRef }: ReaderProps) {
  const ar = useLang().lang === 'ar';
  const [meaningLang, setMeaningLang] = useMeaningLanguage();
  const meaning = useMeanings(meaningLang)(dua);
  const [size, setSize] = useLocalState('qs.duas.size', 1);
  const [translit, setTranslit] = useLocalState('qs.duas.transliteration', true);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const change = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  const toggleFull = document.fullscreenEnabled ? () => void (full ? document.exitFullscreen() : cardRef.current?.requestFullscreen()) : null;
  const FullIcon = full ? Minimize : Maximize;
  const long = dua.arabic.length > 230;
  const num = (n: number) => (ar ? n.toLocaleString('ar-EG') : String(n));
  return (
    <section ref={cardRef} aria-label="Dua" className={`relative flex flex-1 scroll-mt-24 flex-col border-2 border-[#E0B44C]/80 bg-gradient-to-b from-[#0A1B26] to-[#04101A] shadow-[0_0_30px_rgba(233,196,106,0.16)] ${full ? 'overflow-y-auto' : 'overflow-hidden rounded-[22px]'}`}>
      <div className="relative flex flex-1 flex-col overflow-hidden">
        <img src="/images/home/hero-arch.webp" alt="" aria-hidden="true" className="absolute inset-x-0 top-0 h-32 w-full object-cover object-[50%_46%] opacity-45 [mask-image:linear-gradient(to_bottom,#000_30%,transparent)] md:hidden" />
        <img src={arch} alt="" aria-hidden="true" className="absolute start-0 top-0 hidden h-full w-[30%] max-w-[330px] object-cover object-bottom [mask-image:linear-gradient(to_right,#000_76%,transparent)] rtl:-scale-x-100 md:block" />
        <img src={corner} alt="" aria-hidden="true" className="pointer-events-none absolute -end-px -top-px w-[60px] opacity-90 rtl:-scale-x-100 sm:w-[84px]" />
        <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2 px-3 pt-3 sm:px-5 sm:pe-14 md:ps-[96px]">
          <h3 data-no-translate className="line-clamp-2 min-w-0 flex-1 basis-[200px] text-base font-medium leading-snug text-white [text-shadow:0_1px_6px_#000] sm:text-lg">
            {titleOf(dua, ar)}
            {dua.part && <span className="text-sm text-[#C8D2DC]"> · <bdi dir="ltr" className="inline-block tabular-nums">{num(dua.part[0])}/{num(dua.part[1])}</bdi></span>}
          </h3>
          <div className="flex items-center gap-2 text-white">
            <button type="button" aria-label="Previous" disabled={total < 2} onClick={() => onStep(-1)} className={ROUND}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span data-no-translate className="min-w-[60px] text-center tabular-nums">{num(at + 1)} / {num(total)}</span>
            <button type="button" aria-label="Next" disabled={total < 2} onClick={() => onStep(1)} className={ROUND}>
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <IconBtn label={saved ? 'Remove from favourites' : 'Save to favourites'} onClick={onSave} on={saved}>
              <Bookmark className="h-4.5 w-4.5 text-[#FACC15]" fill={saved ? 'currentColor' : 'none'} />
            </IconBtn>
            <IconBtn label="Share" onClick={onShare}>
              <Share2 className="h-4.5 w-4.5" />
            </IconBtn>
            <IconBtn label="Text size" onClick={() => setSize((size + 1) % SIZES.length)}>
              <span data-no-translate className="text-sm font-semibold">Aa</span>
            </IconBtn>
            {toggleFull && (
              <IconBtn label={full ? 'Exit full screen' : 'Full screen'} onClick={toggleFull}>
                <FullIcon className="h-4.5 w-4.5" />
              </IconBtn>
            )}
          </div>
        </div>
        <DuaArabic key={dua.id} dua={dua} el={player.isOn(dua) && player.playing ? player.el : null} size={SIZES[Math.max(0, Math.min(SIZES.length - 1, size) - (long ? 1 : 0))]} />
      </div>

      <div className="relative flex flex-col gap-3 border-t border-white/10 bg-[#071723]/80 px-3 py-3 sm:px-5">
        {translit && dua.transliteration && (
          <p className={`en-only max-h-[5em] overflow-y-auto whitespace-pre-line text-[15px] italic leading-relaxed text-[#C8D2DC] ${SCROLL}`}>{dua.transliteration}</p>
        )}
        {meaning && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
            <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-[#34D399]/40 bg-[#10B981]/15 px-3 py-1 text-[15px] font-medium text-[#34D399]">
              <Languages className="h-4 w-4" aria-hidden="true" /> <span>Translation</span>
            </span>
            <div className={`max-h-[8em] min-w-0 flex-1 overflow-y-auto pt-0.5 text-base leading-relaxed text-[#F1F5F9] ${SCROLL}`}>
              <p lang={meaning.lang} dir={meaning.rtl ? 'rtl' : 'ltr'} data-no-translate className={`whitespace-pre-line ${meaning.rtl ? 'text-[17px] leading-loose' : ''}`}>{meaning.text}</p>
              {(meaning.by || meaning.englishOnly) && (
                <p className="mt-1 text-xs text-[#A7F3D0]">
                  {meaning.by && <span data-no-translate>{meaning.by}</span>}
                  {meaning.whole && <> · <span>Meaning of the whole verse</span></>}
                  {meaning.englishOnly && <span>Hisn al-Muslim is available to us in Arabic and English only.</span>}
                </p>
              )}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-[#E3E8EE]">
          <label className="flex items-center gap-2">
            <Languages className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> <span>Translation:</span>
            <select data-no-translate aria-label="Translation" value={meaningLang} onChange={(e) => setMeaningLang(e.target.value)} className={SELECT}>
              {MEANINGS.map((m) => (
                <option key={m.code} value={m.code}>{m.label}</option>
              ))}
              <option value="off">{ar ? 'إخفاء' : 'Hide'}</option>
            </select>
          </label>
          {dua.audio && (
            <label className="flex items-center gap-2">
              <span>Repeat:</span>
              <select value={player.repeat} onChange={(e) => player.setRepeat(Number(e.target.value))} className={SELECT}>
                {REPEATS.map((r) => (
                  <option key={r} value={r}>{r === 0 ? 'Until stopped' : r === -1 ? 'Play all in turn' : `${r}×`}</option>
                ))}
              </select>
            </label>
          )}
          {dua.transliteration && (
            <button type="button" aria-pressed={translit} onClick={() => setTranslit((v) => !v)} className={`en-only flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-sm ${translit ? 'border-[#34D399]/60 bg-[#10B981]/15 text-white' : 'border-white/20 text-[#C8D2DC]'}`}>
              <Type className="h-4 w-4" aria-hidden="true" /> <span>Transliteration</span> {translit && <Check className="h-4 w-4 text-[#34D399]" aria-hidden="true" />}
            </button>
          )}
          <p className="flex items-center gap-2 sm:ms-auto">
            <BookOpenText className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> <span>Source:</span> <SourceLine dua={dua} />
          </p>
        </div>
        {player.failed && player.isOn(dua) && <p role="alert" className="text-sm text-rose-200">The recitation could not be played. Please check your connection and try again.</p>}
      </div>
      {dua.audio ? (
        <PlayerBar dua={dua} player={player} full={full} onFull={toggleFull} />
      ) : (
        <p className="rounded-t-[16px] border-t-2 border-[#E0B44C]/70 bg-[#071723] px-5 py-5 text-sm text-[#C8D2DC]">{dua.ayahs ? 'The recitation of this dua is being prepared.' : 'There is no recitation of this dua.'}</p>
      )}
    </section>
  );
}
