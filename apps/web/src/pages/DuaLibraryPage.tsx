/**
 * Dua Library (design "Quran Studio Dua Library Dashboard"): categories, a gold-framed dua with its recitation
 * and the recited word lit, the rest of the category, favourites, history and the dua of the day.
 * Content: components/duas/library.ts. Favourites, history and text size stay in this browser only.
 */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BookOpen, BookOpenText, Bookmark, BookmarkCheck, CalendarDays, Check, ChevronDown, Clock, Coins, Compass, Copy, Ellipsis, Feather, HeartPulse, House, Languages, LayoutGrid,
  Loader2, Maximize, Minimize, Pause, Plane, Play, Search, Share2, ShieldCheck, Shuffle, SkipBack, SkipForward, Sparkles, Star, Tags, Users, Volume2, VolumeX, createLucideIcon, type LucideIcon,
} from 'lucide-react';
import { CONTAINER, Failed, ListButton, Loading, PageShell, Panel, TileRow, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { IconBtn, shareDua, useFavourites, useFollowWord } from './DuasPages.tsx';
import { HISN_CREDIT, HISN_URL, HisnArabic, Words, previewArabic, useHisnTimings, wordAt } from '../components/adhkar/hisn.tsx';
import { HISN_ID_BASE, MEANINGS, duaOfTheDay, useDuaLibrary, useMeanings, type LibraryDua } from '../components/duas/library.ts';
import { REPEATS, useDuaPlayer } from '../components/duas/useDuaPlayer.ts';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import banner from '../assets/dua-banner.webp';
import bannerRtl from '../assets/dua-banner-rtl.webp';
import arch from '../assets/dua-arch.webp';
import corner from '../assets/dua-corner.webp';

const DuaHands = createLucideIcon('dua-hands', [
  ['path', { d: 'M11 21v-5.2c0-.8-.2-1.5-.6-2.2L9 11.2V4.4a1.1 1.1 0 0 0-2.2 0V9', key: 'a' }],
  ['path', { d: 'M6.8 9V5.2a1.1 1.1 0 0 0-2.2 0V10M4.6 10V7.4a1.1 1.1 0 0 0-2.2 0v5.2c0 1.5.5 3 1.5 4.1L6 19v2', key: 'b' }],
  ['path', { d: 'M13 21v-5.2c0-.8.2-1.5.6-2.2l1.4-2.4V4.4a1.1 1.1 0 0 1 2.2 0V9', key: 'c' }],
  ['path', { d: 'M17.2 9V5.2a1.1 1.1 0 0 1 2.2 0V10M19.4 10V7.4a1.1 1.1 0 0 1 2.2 0v5.2c0 1.5-.5 3-1.5 4.1L18 19v2', key: 'd' }],
]);
const Mosque = createLucideIcon('mosque', [
  ['path', { d: 'M12 2.2v2.2M12 4.4c-2.6 1.9-5 3.4-5 6.1h10c0-2.7-2.4-4.2-5-6.1Z', key: 'a' }],
  ['path', { d: 'M5.5 10.5h13V21h-13zM2.5 21V8.5M21.5 21V8.5M1.5 21h21', key: 'b' }],
  ['path', { d: 'M9.8 21v-3.6a2.2 2.2 0 0 1 4.4 0V21', key: 'c' }],
]);

const TILES: Tile[] = [
  { key: 'all', label: 'All Duas', arabic: 'جميع الأدعية', icon: DuaHands },
  { key: 'quranic', label: 'Quranic Duas', arabic: 'أدعية قرآنية', icon: BookOpenText },
  { key: 'daily', label: 'Daily Life', arabic: 'أدعية الحياة اليومية', icon: CalendarDays },
  { key: 'worship', label: 'Worship', arabic: 'أدعية العبادات', icon: Mosque },
  { key: 'family', label: 'Family & Home', arabic: 'الأسرة والمنزل', icon: Users },
  { key: 'health', label: 'Health & Healing', arabic: 'الصحة والشفاء', icon: HeartPulse },
  { key: 'protection', label: 'Protection', arabic: 'الحفظ والحماية', icon: ShieldCheck },
  { key: 'travel', label: 'Travel', arabic: 'أدعية السفر', icon: Plane },
  { key: 'forgiveness', label: 'Forgiveness', arabic: 'الاستغفار والتوبة', icon: Feather },
  { key: 'others', label: 'Others', arabic: 'أدعية متنوعة', icon: LayoutGrid },
];
const CATEGORIES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: 'all', label: 'All Duas', icon: DuaHands },
  { key: 'quranic', label: 'Quranic Duas', icon: BookOpenText },
  { key: 'daily', label: 'Daily Life', icon: CalendarDays },
  { key: 'worship', label: 'Worship & Ibadah', icon: Mosque },
  { key: 'family', label: 'Family & Home', icon: Users },
  { key: 'health', label: 'Health & Healing', icon: HeartPulse },
  { key: 'protection', label: 'Protection & Safety', icon: ShieldCheck },
  { key: 'travel', label: 'Travel', icon: Plane },
  { key: 'forgiveness', label: 'Forgiveness & Repentance', icon: Feather },
  { key: 'rizq', label: 'Sustenance (Rizq)', icon: Coins },
  { key: 'guidance', label: 'Knowledge & Guidance', icon: Compass },
  { key: 'others', label: 'Others', icon: LayoutGrid },
];
const TAGS: [string, string][] = [['quranic', '#Quran'], ['sunnah', '#Sunnah'], ['protection', '#Protection'], ['health', '#Healing'], ['family', '#Family'], ['travel', '#Travel']];
const VIEWS = [...CATEGORIES.map((c) => c.key), 'sunnah', 'favorites', 'history'];
const LABEL: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));
const SIZES = ['text-[22px] sm:text-[25px]', 'text-[26px] sm:text-[31px]', 'text-[31px] sm:text-[38px]', 'text-[37px] sm:text-[47px]'];
const PAGE = 8;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const titleOf = (d: LibraryDua, ar: boolean) => (ar && d.titleAr) || d.title;
const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯؐ-ؚـً-ٰٟۖ-ۭ'’]/g, '').replace(/[ٱأإآ]/g, 'ا');
const matches = (d: LibraryDua, q: string) => {
  const text = plain(`${d.title} ${d.titleAr} ${d.translation} ${d.transliteration} ${d.arabic}`);
  return plain(q).split(/\s+/).every((w) => text.includes(w));
};
type Player = ReturnType<typeof useDuaPlayer>;

/** Our green play button. */
function PlayButton({ dua, player, size }: { dua: LibraryDua; player: Player; size: 'lg' | 'md' | 'sm' }) {
  const on = player.isOn(dua) && player.playing;
  const busy = player.isOn(dua) && player.waiting;
  const box = { lg: 'h-14 w-14', md: 'h-11 w-11', sm: 'h-8 w-8' }[size];
  const icon = { lg: 'h-6 w-6', md: 'h-5 w-5', sm: 'h-3.5 w-3.5' }[size];
  const label = on ? 'Pause recitation' : 'Listen to this dua';
  if (!dua.audio) return <span className={`${box} shrink-0`} aria-hidden="true" />;
  return (
    <button
      type="button"
      onClick={() => player.toggle(dua)}
      aria-label={label}
      title={label}
      className={`relative flex ${box} shrink-0 items-center justify-center rounded-full border-2 border-[#6EE7B7] bg-gradient-to-b from-[#10B981] to-[#047857] text-white shadow-[0_0_18px_rgba(16,185,129,0.5)] transition hover:scale-105 hover:shadow-[0_0_28px_rgba(16,185,129,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D27A]`}
    >
      {on && size === 'lg' && <span className="absolute inset-0 animate-ping rounded-full border-2 border-[#34D399]/50 motion-reduce:hidden" aria-hidden="true" />}
      {busy ? <Loader2 className={`${icon} animate-spin`} /> : on ? <Pause className={icon} fill="currentColor" /> : <Play className={`${icon} translate-x-[6%]`} fill="currentColor" />}
    </button>
  );
}

/** A button with a small panel under it; closes on a click elsewhere or Escape. */
function Drop({ label, button, className, children }: { label: string; button: ReactNode; className: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen((o) => !o)} className={className}>
        {button}
      </button>
      {open && <div className="absolute end-0 top-full z-30 mt-1.5 min-w-[190px] rounded-xl border border-[#D4AF6A]/40 bg-[#0B1A26] p-1.5 shadow-[0_16px_50px_rgba(0,0,0,0.65)]">{children(() => setOpen(false))}</div>}
    </div>
  );
}

function MenuItem({ icon: Icon, onClick, children }: { icon: LucideIcon; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm text-[#E3E8EE] hover:bg-white/8">
      <Icon className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> <span>{children}</span>
    </button>
  );
}

/** The dua's Arabic with the recited word in gold; its own component so only this re-renders for each word. */
function DuaArabic({ dua, el, className }: { dua: LibraryDua; el: HTMLAudioElement | null; className: string }) {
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
  const box = useFollowWord(word);
  let from = 0;
  return (
    <p ref={box} lang="ar" dir="rtl" className={`text-center font-quran leading-[2.05] text-[#F5F1E8] ${className}`}>
      {dua.ayahs
        ? dua.ayahs.map((words, i) => {
            const at = from;
            from += words.length;
            return (
              <Fragment key={i}>
                {i > 0 && <span className="mx-2 inline-block h-[0.28em] w-[0.28em] rotate-45 bg-[#D4AF6A] align-middle" aria-hidden="true" />}
                <Words text={words.join(' ')} part={0} from={at} active={word} gold />{' '}
              </Fragment>
            );
          })
        : dua.hisn
          ? <HisnArabic ar={dua.arabic} q={dua.quran} active={word} gold />
          : dua.arabic}
    </p>
  );
}

function SourceLine({ dua }: { dua: LibraryDua }) {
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

function Banner() {
  const { rtl, lang } = useLang();
  return (
    <section className="relative overflow-hidden border-b border-[#D4AF6A]/30 bg-[#04101A]">
      <img src={rtl ? bannerRtl : banner} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-[78%_50%] xl:object-left rtl:object-[22%_50%] rtl:xl:object-right" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#04101A] via-[#04101A]/70 to-transparent rtl:bg-gradient-to-l xl:hidden" />
      <div className="relative flex min-h-[142px] items-center px-4 py-3 sm:px-8 xl:min-h-[max(142px,9.3vw)] xl:ps-[21.5%]">
        <div>
          <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1.5 text-sm text-white">
            <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#F5D27A]">
              <House className="h-4 w-4" aria-hidden="true" /> Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#FACC15]">Dua Library</span>
          </nav>
          <h1 data-no-translate className={`font-bold leading-tight text-white ${lang === 'ar' ? 'py-1 font-quran text-[34px] sm:text-[44px]' : 'font-serif text-[34px] sm:text-[42px]'}`}>
            {lang === 'ar' ? 'مكتبة ' : 'Dua '}
            <span className="bg-gradient-to-b from-[#FDE68A] to-[#E0A82E] bg-clip-text text-transparent">{lang === 'ar' ? 'الأدعية' : 'Library'}</span>
          </h1>
          <p className="mt-1 max-w-[360px] text-[15px] leading-snug text-[#F1F5F9] [text-shadow:0_1px_8px_rgba(0,0,0,0.8)] sm:text-base">Authentic duas from the Quran and Sunnah for every situation in life.</p>
        </div>
      </div>
    </section>
  );
}

const CTL = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/10';
const THUMB = '[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4';
const track = (part: number) => ({ background: `linear-gradient(to right, #22C55E ${part * 100}%, rgba(255,255,255,0.2) 0)` });

function PlayerBar({ dua, player, full, onFull }: { dua: LibraryDua; player: Player; full: boolean; onFull: (() => void) | null }) {
  const on = player.isOn(dua);
  const at = on ? player.time : 0;
  return (
    <div className="relative flex flex-wrap items-center gap-x-1 gap-y-2 rounded-[16px] border-t border-white/15 bg-[#071723]/95 px-2 py-2 sm:flex-nowrap sm:gap-x-2 sm:px-4" role="group" aria-label="Player">
      <button type="button" aria-label="Shuffle" title="Shuffle" aria-pressed={player.shuffle} onClick={() => player.setShuffle(!player.shuffle)} className={`${CTL} ${player.shuffle ? '!text-[#34D399]' : ''}`}>
        <Shuffle className="h-5 w-5" />
      </button>
      <button type="button" aria-label="Previous dua" title="Previous dua" onClick={() => player.step(-1)} className={CTL}>
        <SkipBack className="h-5 w-5 rtl:rotate-180" fill="currentColor" />
      </button>
      <PlayButton dua={dua} player={player} size="lg" />
      <button type="button" aria-label="Next dua" title="Next dua" onClick={() => player.step(1)} className={CTL}>
        <SkipForward className="h-5 w-5 rtl:rotate-180" fill="currentColor" />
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

export function DuasPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const site = useLang().lang;
  const ar = site === 'ar';
  // The meaning follows the site's language until the visitor picks another; changing the site's language starts over.
  const [picked, setPicked] = useLocalState<{ site: string; lang: string } | null>('qs.duas.meaning', null);
  const meaningLang = picked?.site === site ? picked.lang : site;
  const meaningOf = useMeanings(meaningLang);
  const [params, setParams] = useSearchParams();
  const { duas: library, failed } = useDuaLibrary();
  const { favs, isFav, toggle: toggleFav } = useFavourites();
  const [recent, setRecent] = useLocalState<{ id: number }[]>('qs.duas.recent', []);
  const [size, setSize] = useLocalState('qs.duas.size', 1);
  const [translit, setTranslit] = useLocalState('qs.duas.transliteration', true);
  const [query, setQuery] = useState('');
  const [count, setCount] = useState(PAGE);
  const [copied, setCopied] = useState(false);
  const [full, setFull] = useState(false);
  const card = useRef<HTMLElement>(null);

  useEffect(() => setPageSeo({ title: 'Dua Library — Authentic Duas from the Quran and Sunnah | Quran Studio', description: 'Authentic duas for every situation in life, with Arabic, transliteration, meaning and source reference.', path: '/duas' }), []);

  // `g` was the category in earlier links.
  const asked = params.get('c') ?? params.get('g') ?? 'all';
  const view = VIEWS.includes(asked) ? asked : 'all';
  const byId = useMemo(() => new Map((library ?? []).map((d) => [d.id, d])), [library]);
  // Saved duas are shown from the library; ones saved from Daily Adhkar's other sets, as they were saved.
  const favourites = favs.map((f): LibraryDua => byId.get(f.id) ?? { ...f, cats: [], slug: '', titleAr: '', audio: undefined });
  const history = recent.map((r) => byId.get(r.id)).filter((d): d is LibraryDua => Boolean(d));
  const list = view === 'favorites' ? favourites : view === 'history' ? history : (library ?? []).filter((d) => view === 'all' || d.cats.includes(view));
  const counts = useMemo(() => {
    const n: Record<string, number> = { all: library?.length ?? 0 };
    for (const d of library ?? []) for (const c of d.cats) n[c] = (n[c] ?? 0) + 1;
    return n;
  }, [library]);

  const [openId, setOpenId] = useState<number | null>(null);
  const slug = params.get('d');
  const dua: LibraryDua | undefined =
    (openId !== null ? byId.get(openId) ?? favourites.find((f) => f.id === openId) : undefined) ?? (slug ? library?.find((d) => d.slug === slug) : undefined) ?? list.find((d) => d.audio) ?? list[0] ?? library?.[0];
  const select = (d: LibraryDua) => {
    setOpenId(d.id);
    setParams({ ...(view !== 'all' && { c: view }), ...(d.slug && { d: d.slug }) }, { replace: true });
    if (byId.has(d.id)) setRecent((r) => [{ id: d.id }, ...r.filter((x) => x.id !== d.id)].slice(0, 30));
  };
  const player = useDuaPlayer(list, dua, select);
  const toCard = () => {
    const top = card.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) card.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const open = (d: LibraryDua) => {
    select(d);
    toCard();
  };
  const setView = (c: string) => {
    setOpenId(null);
    setQuery('');
    setCount(PAGE);
    setParams(c === 'all' ? {} : { c }, { replace: true });
  };
  useEffect(() => {
    const change = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);

  const share = (d: LibraryDua) => void shareDua({ ...d, title: titleOf(d, ar), arabic: previewArabic(d.arabic) });
  const copy = (d: LibraryDua) =>
    void navigator.clipboard?.writeText([previewArabic(d.arabic), d.translation, d.source].filter(Boolean).join('\n\n')).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  const saveLabel = (d: LibraryDua) => (isFav(d) ? 'Remove from favourites' : 'Save to favourites');
  const more = (d: LibraryDua) => (
    <Drop label="More" button={<Ellipsis className="h-5 w-5" aria-hidden="true" />} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#E3E8EE] hover:bg-white/8">
      {(close) => {
        const then = (f: () => void) => () => {
          close();
          f();
        };
        return (
          <>
            <MenuItem icon={BookOpen} onClick={then(() => open(d))}>Open</MenuItem>
            <MenuItem icon={isFav(d) ? BookmarkCheck : Bookmark} onClick={then(() => toggleFav(d))}>{saveLabel(d)}</MenuItem>
            <MenuItem icon={Copy} onClick={then(() => copy(d))}>Copy</MenuItem>
            <MenuItem icon={Share2} onClick={then(() => share(d))}>Share</MenuItem>
          </>
        );
      }}
    </Drop>
  );
  const name = (d: LibraryDua) => (
    <span data-no-translate>
      {titleOf(d, ar)}
      {d.part && <span className="text-xs text-[#9FB0C2]"> · <bdi dir="ltr" className="inline-block">{d.part[0]}/{d.part[1]}</bdi></span>}
    </span>
  );
  const mini = (items: LibraryDua[], empty: string) =>
    items.length ? (
      <ul className="divide-y divide-white/8">
        {items.slice(0, 3).map((d) => (
          <li key={d.id} className="flex items-center gap-3 py-1.5">
            <PlayButton dua={d} player={player} size="sm" />
            <button type="button" onClick={() => open(d)} className="min-w-0 flex-1 truncate text-start text-[15px] text-[#E9EEF3] hover:text-white">
              {name(d)}
            </button>
            {more(d)}
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-sm text-[#9FB0C2]">{empty}</p>
    );
  const pick = (c: string) => {
    setView(c);
    toCard();
  };
  const wide = 'flex w-full items-center justify-center gap-2 rounded-xl border border-[#34D399]/35 bg-[#0B2A26]/70 py-2 text-sm font-medium text-white hover:border-[#34D399]/80';
  const allButton = (label: string, to: string) => (
    <button type="button" onClick={() => pick(to)} className={`mt-2.5 ${wide}`}>
      <span>{label}</span> <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
    </button>
  );

  const daily = library && duaOfTheDay(library);
  const meaning = dua ? meaningOf(dua) : null;
  const dailyMeaning = daily ? meaningOf(daily) : null;
  const found = query.trim() ? list.filter((d) => matches(d, query.trim())) : list.filter((d) => d.id !== dua?.id);
  const long = (dua?.arabic.length ?? 0) > 230;
  const theme = LABEL[dua?.cats.find((c) => c !== 'quranic') ?? ''];
  const toggleFull = () => void (full ? document.exitFullscreen() : card.current?.requestFullscreen());

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <Banner />
      <TileRow tiles={TILES} value={view} onChange={setView} label="Dua groups" />

      <div className={`${CONTAINER} grid items-start gap-4 py-4 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_330px]`}>
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-none">
          <Panel title="Dua Categories" icon={LayoutGrid}>
            <div className="flex flex-col gap-1">
              {CATEGORIES.map((c) => (
                <ListButton key={c.key} active={c.key === view} onClick={() => pick(c.key)} icon={c.icon} label={c.label} count={library ? counts[c.key] ?? 0 : '…'} />
              ))}
            </div>
          </Panel>
          <Panel title="Popular Tags" icon={Tags}>
            <div className="flex flex-wrap gap-2">
              {TAGS.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={view === key} onClick={() => pick(key)} className={`rounded-full border px-3 py-1 text-sm transition ${view === key ? 'border-[#6EE7B7] bg-[#10B981]/45 text-white' : 'border-[#34D399]/40 bg-[#10B981]/15 text-[#E6FFF6] hover:border-[#34D399]'}`}>
                  {label}
                </button>
              ))}
            </div>
          </Panel>
        </div>

        <div className="order-1 flex min-w-0 flex-col gap-4 lg:order-none">
          {failed && <Failed message="The duas could not be loaded. Please try again." retry={() => location.reload()} />}
          {!library && !failed && <Loading />}
          {library && list.length === 0 && (
            <p className="rounded-2xl border border-white/10 bg-[#0B1A26]/80 p-6 text-center text-[#C8D2DC]">{view === 'favorites' ? 'Tap the bookmark on a dua to save it here.' : 'Duas you open will appear here.'}</p>
          )}
          {library && dua && (
            <section ref={card} aria-label="Dua" className={`relative scroll-mt-24 border-2 border-[#E0B44C]/80 bg-gradient-to-b from-[#0A1B26] to-[#04101A] shadow-[0_0_30px_rgba(233,196,106,0.16)] ${full ? 'overflow-y-auto p-6' : 'rounded-[22px] p-2.5 sm:p-3'}`}>
              <div className="flex flex-wrap items-start gap-x-3 gap-y-2 px-1.5 pb-3 pt-1 sm:flex-nowrap">
                <DuaHands className="hidden h-12 w-12 shrink-0 text-[#FACC15] sm:block" strokeWidth={1.2} aria-hidden="true" />
                <div className="min-w-0 flex-1 max-sm:basis-full">
                  <h2 data-no-translate className="font-serif text-xl font-bold leading-snug text-white sm:text-2xl">{titleOf(dua, ar)}</h2>
                  <p className="text-sm text-[#D5DCE6]">
                    <span>{dua.ayahs ? 'Quranic Dua' : dua.hisn ? 'From the Sunnah' : 'Saved dua'}</span>
                    {theme && (
                      <>
                        {' · '}
                        <span>{theme}</span>
                      </>
                    )}
                    {dua.part && <> · <bdi dir="ltr" className="inline-block tabular-nums">{`${dua.part[0]}/${dua.part[1]}`}</bdi></>}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <IconBtn label={saveLabel(dua)} onClick={() => toggleFav(dua)} on={isFav(dua)}>
                    <Bookmark className="h-4.5 w-4.5 text-[#FACC15]" fill={isFav(dua) ? 'currentColor' : 'none'} />
                  </IconBtn>
                  <IconBtn label="Share" onClick={() => share(dua)}>
                    <Share2 className="h-4.5 w-4.5" />
                  </IconBtn>
                  <Drop label="Text size" button={<><span data-no-translate>Aa</span> <ChevronDown className="h-4 w-4" aria-hidden="true" /></>} className="flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 text-sm font-semibold text-white hover:border-[#D4AF6A]/60">
                    {() => (
                      <div className="w-[220px] p-2">
                        <p className="mb-1.5 text-xs text-[#9FB0C2]">Text size</p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {SIZES.map((_, i) => (
                            <button key={i} type="button" aria-pressed={size === i} aria-label={`Text size ${i + 1}`} onClick={() => setSize(i)} className={`flex h-11 items-center justify-center rounded-lg border font-quran ${size === i ? 'border-[#34D399] bg-[#10B981]/25 text-white' : 'border-white/15 text-[#E3E8EE]'}`} style={{ fontSize: 14 + i * 4 }}>
                              ع
                            </button>
                          ))}
                        </div>
                        <div className="en-only mt-2">
                          <button type="button" role="switch" aria-checked={translit} onClick={() => setTranslit((v) => !v)} className="flex w-full items-center justify-between rounded-lg px-1.5 py-2 text-sm text-[#E3E8EE] hover:bg-white/8">
                            Transliteration <Check className={`h-4 w-4 ${translit ? 'text-[#34D399]' : 'opacity-0'}`} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </Drop>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-[18px] border border-[#E0B44C]/60 bg-[#04101A]">
                <img src="/images/home/hero-arch.webp" alt="" aria-hidden="true" className="h-32 w-full object-cover object-[50%_46%] [mask-image:linear-gradient(to_bottom,#000_55%,transparent)] md:hidden" />
                <img src={arch} alt="" aria-hidden="true" className={`absolute start-0 top-0 hidden w-[30%] max-w-[330px] object-cover object-bottom rtl:-scale-x-100 md:block ${long || full ? 'h-auto [mask-image:linear-gradient(to_bottom,#000_80%,transparent)]' : 'h-full [mask-image:linear-gradient(to_right,#000_76%,transparent)]'}`} />
                <img src={corner} alt="" aria-hidden="true" className="pointer-events-none absolute -end-px -top-px w-[76px] opacity-90 rtl:-scale-x-100 sm:w-[104px]" />
                <div className={`relative flex min-h-[260px] flex-col justify-center px-4 pb-4 pt-3 sm:px-6 md:ms-[28%] md:min-h-[320px] md:pt-6 ${full ? 'md:min-h-[65vh]' : ''}`}>
                  <DuaArabic key={dua.id} dua={dua} el={player.isOn(dua) && player.playing ? player.el : null} className={`${SIZES[Math.max(0, size - (long ? 1 : 0))]} md:px-8`} />
                  <div className={`mt-3 flex gap-4 ${long ? 'items-start' : 'items-center'} ${ar || !translit || !dua.transliteration ? 'justify-center' : ''}`}>
                    <PlayButton dua={dua} player={player} size="md" />
                    {translit && dua.transliteration && <p className="en-only min-w-0 flex-1 whitespace-pre-line text-[15px] leading-relaxed text-[#E3E8EE] sm:text-base">{dua.transliteration}</p>}
                  </div>
                  <label className="mt-4 flex items-center gap-2 text-[15px] text-[#E3E8EE]">
                    <Languages className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> <span>Translation:</span>
                    <select data-no-translate aria-label="Translation" value={meaningLang} onChange={(e) => setPicked({ site, lang: e.target.value })} className="h-9 rounded-lg border border-[#34D399]/50 bg-[#0B1A26] px-2 text-sm text-white">
                      {MEANINGS.map((m) => (
                        <option key={m.code} value={m.code}>{m.label}</option>
                      ))}
                      <option value="off">{ar ? 'إخفاء' : 'Hide'}</option>
                    </select>
                  </label>
                  {meaning && (
                    <blockquote className="mt-2 rounded-xl border border-[#34D399]/70 bg-gradient-to-r from-[#065F46]/75 to-[#0B3B2E]/60 px-4 py-3 text-[15px] leading-relaxed text-white shadow-[0_0_18px_rgba(16,185,129,0.2)] sm:text-base">
                      <div dir={meaning.rtl ? 'rtl' : 'ltr'} className="flex gap-3">
                        <span className="font-serif text-5xl leading-[0.95] text-[#34D399]" aria-hidden="true">“</span>
                        <p lang={meaning.lang} data-no-translate className={`min-w-0 whitespace-pre-line ${meaning.rtl ? 'text-[17px] leading-loose' : ''}`}>{meaning.text}</p>
                      </div>
                      {meaning.by && (
                        <p className="mt-1.5 text-xs text-[#A7F3D0]">
                          <span data-no-translate>{meaning.by}</span>
                          {meaning.whole && <> · <span>Meaning of the whole verse</span></>}
                        </p>
                      )}
                      {meaning.englishOnly && <p className="mt-1.5 text-xs text-[#A7F3D0]">Hisn al-Muslim is available to us in Arabic and English only.</p>}
                    </blockquote>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[15px] text-[#E3E8EE]">
                    <p className="flex items-center gap-2">
                      <BookOpenText className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> <span>Source:</span> <SourceLine dua={dua} />
                    </p>
                    {dua.audio && (
                      <label className="flex items-center gap-2">
                        <span>Repeat:</span>
                        <select value={player.repeat} onChange={(e) => player.setRepeat(Number(e.target.value))} className="h-9 rounded-lg border border-white/20 bg-[#0B1A26] px-2 text-sm text-white">
                          {REPEATS.map((r) => (
                            <option key={r} value={r}>{r === 0 ? 'Until stopped' : r === -1 ? 'Play all in turn' : `${r}×`}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  {(dua.repeat ?? 1) > 1 && <p className="mt-1 text-sm text-[#A7F3D0]">{`Recite ${dua.repeat} times`}</p>}
                  {player.failed && player.isOn(dua) && <p role="alert" className="mt-2 text-sm text-rose-200">The recitation could not be played. Please check your connection and try again.</p>}
                </div>
                {dua.audio && <PlayerBar dua={dua} player={player} full={full} onFull={document.fullscreenEnabled ? toggleFull : null} />}
              </div>
            </section>
          )}

          {list.length > 1 && (
            <Panel
              title="More Duas in this Category"
              icon={Sparkles}
              className="relative"
            >
              <label className="flex h-9 mb-2 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 focus-within:border-[#34D399] sm:absolute sm:end-4 sm:top-3 sm:mb-0 sm:w-[220px]">
                <Search className="h-4 w-4 shrink-0 text-[#9FB0C2]" aria-hidden="true" />
                <input
                  type="search" value={query} placeholder="Search duas" aria-label="Search duas"
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setCount(PAGE);
                  }}
                  className="w-full min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-[#9FB0C2]"
                />
              </label>
              <ul className="divide-y divide-white/8">
                {found.slice(0, count).map((d) => (
                  <li key={d.id} className={`flex items-center gap-3 px-1 py-1.5 ${d.id === dua?.id ? 'rounded-lg bg-[#10B981]/12' : ''}`}>
                    <PlayButton dua={d} player={player} size="sm" />
                    <button type="button" onClick={() => open(d)} className="flex min-w-0 flex-1 items-center gap-4 text-start">
                      <span className="line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug text-[#F1F5F9]">{name(d)}</span>
                      <span lang="ar" dir="rtl" className="hidden w-[44%] truncate font-quran text-xl leading-[1.9] text-[#F5F1E8] sm:block">
                        {previewArabic(d.arabic)}
                      </span>
                    </button>
                    <button type="button" aria-label={saveLabel(d)} title={saveLabel(d)} onClick={() => toggleFav(d)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#FACC15] hover:bg-white/8">
                      <Bookmark className="h-5 w-5" fill={isFav(d) ? 'currentColor' : 'none'} />
                    </button>
                    {more(d)}
                  </li>
                ))}
              </ul>
              {found.length === 0 && <p className="py-4 text-center text-sm text-[#9FB0C2]">No dua matches your search.</p>}
              {found.length > count && (
                <button type="button" onClick={() => setCount((n) => n + 20)} className={`mt-3 ${wide}`}>
                  <span>Show more</span> <span className="tabular-nums text-[#A7F3D0]">({found.length - count})</span>
                </button>
              )}
            </Panel>
          )}
        </div>

        <div className="order-3 flex min-w-0 flex-col gap-4 md:grid md:grid-cols-3 lg:order-none lg:col-span-2 xl:col-span-1 xl:flex">
          <Panel title="My Favorites" icon={Star} right={<span className="text-sm text-[#E3E8EE]">{favs.length === 1 ? '1 dua' : `${favs.length} duas`}</span>}>
            {mini(favourites, 'Tap the bookmark on a dua to save it here.')}
            {favourites.length > 0 && allButton('View All Favorites', 'favorites')}
          </Panel>
          <Panel title="Recently Viewed" icon={Clock}>
            {mini(history, 'Duas you open will appear here.')}
            {history.length > 0 && allButton('View History', 'history')}
          </Panel>
          {daily && (
            <Panel title="Dua of the Day" icon={CalendarDays} className="!border-[#E0B44C]/60">
              <div className="rounded-xl bg-gradient-to-b from-[#E9FCEB] to-[#BBF7C9] p-4 text-[#06281F] shadow-[0_0_24px_rgba(110,231,183,0.25)]">
                <div className="flex items-center gap-3">
                  <PlayButton dua={daily} player={player} size="sm" />
                  <button type="button" onClick={() => open(daily)} lang="ar" dir="rtl" className="min-w-0 flex-1 text-center font-quran text-[23px] leading-[1.9]">
                    {daily.arabic}
                  </button>
                </div>
                {dailyMeaning && (
                  <p lang={dailyMeaning.lang} dir={dailyMeaning.rtl ? 'rtl' : 'ltr'} data-no-translate className="mt-1.5 whitespace-pre-line text-center text-[15px] leading-snug">“{dailyMeaning.text}”</p>
                )}
              </div>
              <p className="mt-3 flex items-center gap-2 text-[15px] text-[#E3E8EE]">
                <BookOpenText className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> <span>Source:</span> <SourceLine dua={daily} />
              </p>
            </Panel>
          )}
        </div>

        <p className="order-4 text-xs leading-relaxed text-[#9FB0C2] lg:order-none lg:col-span-2 xl:col-span-3">
          <span>Quranic duas: verified Quran text, meaning by Saheeh International, recited by Mishary Rashid Alafasy</span> (<a href="https://mp3quran.net" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">MP3Quran.net</a>).{' '}
          <span>Other duas:</span>{' '}
          <a href={HISN_URL} target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">{HISN_CREDIT}</a>.
        </p>
      </div>
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center">
        {copied && <span className="rounded-full border border-[#34D399]/60 bg-[#06281F] px-4 py-2 text-sm text-white">Copied</span>}
      </div>
    </PageShell>
  );
}
