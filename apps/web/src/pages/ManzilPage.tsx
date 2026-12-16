/**
 * Manzil (design "Quran Studio Manzil Dashboard"): the Manzil's surahs, a gold-framed reader with the recited word lit,
 * translation and tafsir, today's progress and the options. Passages and playback: components/manzil/manzil.ts.
 * Progress and choices stay in this browser only.
 */
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AArrowUp, BookOpen, BookOpenText, Bookmark, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Clock, Download, Headphones, Languages, Layers, List, ListVideo, Loader2,
  Maximize, Minimize, Minus, Pause, Play, Plus, Repeat, Settings, Share2, ShieldCheck, Shuffle, SkipBack, SkipForward, Target, Volume2, VolumeX, type LucideIcon,
} from 'lucide-react';
import type { DiscoverEdition, DiscoverReciter, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { api } from '../services/api.ts';
import { ReciterAvatar } from '../components/listen/ListenChrome.tsx';
import { DEFAULT_RECITER, DEFAULT_TAFSIR, arabicNumber, formatClock, listenStorage, type ListenPrefs } from '../components/listen/listenData.ts';
import { ReciterPickerModal } from '../components/quran-explorer/ReciterPicker.tsx';
import { CONTAINER, Failed, Loading, PageShell, Panel, TileRow, todayKey, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { CTL, SectionBanner, THUMB, track } from '../components/site/SectionBanner.tsx';
import { ManzilMeaning, ManzilText } from '../components/manzil/ManzilReader.tsx';
import { MANZIL, TOTAL_AYAHS, VIRTUES, ayahCount, rangesText, useManzilPlayer } from '../components/manzil/manzil.ts';
import { IconBtn } from './DuasPages.tsx';
import { setPageSeo } from '../seo.ts';
import { LANGUAGES, useLang } from '../site/lang.ts';
import arch from '../assets/dua-arch.webp';
import corner from '../assets/dua-corner.webp';

const TILES: Tile[] = [
  { key: 'read', label: 'Read Manzil', arabic: 'قراءة المنزل', icon: BookOpen },
  { key: 'listen', label: 'Listen Manzil', arabic: 'استماع المنزل', icon: Headphones },
  { key: 'translation', label: 'With Translation', arabic: 'مع الترجمة', icon: Languages },
  { key: 'tafsir', label: 'With Tafsir', arabic: 'مع التفسير', icon: Layers },
  { key: 'daily', label: 'Daily Recitation', arabic: 'المداومة اليومية', icon: CalendarDays },
  { key: 'benefits', label: 'Benefits & Virtues', arabic: 'الفضائل والفوائد', icon: ShieldCheck },
  { key: 'download', label: 'Download (PDF)', arabic: 'تحميل (PDF)', icon: Download },
];
/** Surahs shown before "View Complete List". */
const FIRST = 9;
/** Minutes, with Mishary Rashid Alafasy's recording. */
const MINUTES = 18;
const GREEN = 'bg-gradient-to-b from-[#10B981] to-[#047857] text-white border-[#6EE7B7]/70 shadow-[0_0_18px_rgba(16,185,129,0.4)] hover:shadow-[0_0_28px_rgba(16,185,129,0.7)]';
const SMALL = 'flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 hover:border-[#34D399] disabled:opacity-40';

interface Options {
  autoNext: boolean;
  repeat: boolean;
  translation: boolean;
  tafsir: boolean;
  size: number;
  reciter: string;
}

function Switch({ icon: Icon, label, on, onChange }: { icon: LucideIcon; label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 border-b border-white/8 py-2 text-start text-[15px] text-[#E9EEF3]">
      <Icon className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
      <span className="flex-1">{label}</span>
      <span aria-hidden="true" className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${on ? 'justify-end bg-gradient-to-r from-[#10B981] to-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.5)]' : 'justify-start bg-white/20'}`}>
        <span className="h-5 w-5 rounded-full bg-white" />
      </span>
    </button>
  );
}

export function ManzilPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const digits = ar ? arabicNumber : String;
  const [params, setParams] = useSearchParams();
  const index = Math.max(0, MANZIL.findIndex((m) => m.surah === Number(params.get('surah'))));
  const m = MANZIL[index];
  const asked = params.get('view') ?? 'read';
  const view = TILES.some((t) => t.key === asked && t.key !== 'download') ? asked : 'read';

  const [prefs, setPrefs] = useState<ListenPrefs>(() => listenStorage.prefs());
  const [options, setOptions] = useLocalState<Options>('qs.manzil.options', { autoNext: true, repeat: false, translation: true, tafsir: false, size: 28, reciter: '' });
  const set = (o: Partial<Options>) => setOptions((v) => ({ ...v, ...o }));
  const [shuffle, setShuffle] = useState(false);
  const [volume, setVolume] = useState(prefs.volume);
  const [muted, setMuted] = useState(false);
  const [done, setDone] = useLocalState<Record<string, string[]>>('qs.manzil.done', {});
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [reciters, setReciters] = useState<DiscoverReciter[]>([]);
  const [translations, setTranslations] = useState<DiscoverEdition[]>([]);
  const [tafsirs, setTafsirs] = useState<DiscoverEdition[]>([]);
  const [verses, setVerses] = useState<{ surah: number; ayahs: QuranAyah[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [bismillah, setBismillah] = useState<string | null>(null);
  const [chosen, setChosen] = useState<{ surah: number; ayah: number } | null>(null);
  const [picking, setPicking] = useState(false);
  const [all, setAll] = useState(false);
  const [full, setFull] = useState(false);
  const [toast, setToast] = useState('');
  const [marks, setMarks] = useState(() => listenStorage.bookmarks());
  const card = useRef<HTMLElement>(null);

  useEffect(() => setPageSeo({ title: 'Manzil — Ayat for Protection and Healing | Quran Studio', description: 'The Manzil: a collection of ayat from the Quran recited for protection, with translation and recitation.', path: '/manzil' }), []);
  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
    api.getSurahAyahs(1).then((r) => setBismillah(r.ayahs[0]?.textCanonical ?? null)).catch(() => undefined);
    // Only recordings whose ayahs can be found: the passages are parts of whole-surah recordings.
    api.discover
      .reciters()
      .then((r) => setReciters(r.reciters.filter((x) => x.isQuranRecitation && x.wholeSurahAudio && (x.syncReady || x.ayahSync))))
      .catch(() => undefined);
    api.discover.editions({ format: 'text', type: 'translation' }).then((r) => setTranslations(r.editions)).catch(() => undefined);
    api.discover.editions({ format: 'text', type: 'tafsir' }).then((r) => setTafsirs(r.editions)).catch(() => undefined);
    const screen = () => setFull(Boolean(document.fullscreenElement));
    // The header's language menu also switches the translation.
    const language = (e: Event) => setPrefs((p) => ({ ...p, translations: [(e as CustomEvent<string>).detail] }));
    document.addEventListener('fullscreenchange', screen);
    window.addEventListener('qs:translation', language);
    return () => {
      document.removeEventListener('fullscreenchange', screen);
      window.removeEventListener('qs:translation', language);
    };
  }, []);
  useEffect(() => {
    let alive = true;
    setFailed(false);
    api
      .getSurahAyahs(m.surah)
      .then((r) => alive && setVerses({ surah: m.surah, ayahs: r.ayahs }))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [m.surah]);
  const savePrefs = (p: Partial<ListenPrefs>) => {
    const next = { ...listenStorage.prefs(), ...p };
    listenStorage.savePrefs(next);
    setPrefs(next);
  };
  const translation = prefs.translations[0] ?? LANGUAGES.find((l) => l.code === lang)!.translation;
  const tafsir = ar && prefs.tafsir === DEFAULT_TAFSIR ? 'ar.saddi' : prefs.tafsir;
  const usable = (id: string) => !reciters.length || reciters.some((r) => r.identifier === id);
  const reciterId = [options.reciter, prefs.reciter].find((id) => id && usable(id)) ?? DEFAULT_RECITER;
  const reciter = reciters.find((r) => r.identifier === reciterId) ?? null;

  const go = (q: Record<string, string | null>) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        for (const [k, v] of Object.entries(q)) {
          if (v) n.set(k, v);
          else n.delete(k);
        }
        return n;
      },
      { replace: true },
    );
  const select = (i: number) => {
    setChosen(null);
    go({ surah: i ? String(MANZIL[i].surah) : null });
  };

  // ---------- progress ----------
  const days = (day: string) => (done[day] ?? []).filter((k) => MANZIL.some((x) => String(x.surah) === k));
  const today = days(todayKey());
  const isDone = (i: number) => today.includes(String(MANZIL[i].surah));
  const mark = (i: number, on = true) =>
    setDone((d) => {
      const k = String(MANZIL[i].surah);
      const rest = (d[todayKey()] ?? []).filter((x) => x !== k);
      return Object.fromEntries(Object.entries({ ...d, [todayKey()]: on ? [...rest, k] : rest }).sort().slice(-60));
    });
  const percent = Math.round((today.length / MANZIL.length) * 100);
  const nextUp = Math.max(0, MANZIL.findIndex((_, i) => !isDone(i)));

  // ---------- playback ----------
  const play = useManzilPlayer({
    index,
    reciter: reciterId,
    volume: muted ? 0 : volume,
    prefs,
    onSelect: select,
    onDone: (i) => {
      mark(i);
      if (!options.autoNext) return null;
      if (shuffle) {
        const left = MANZIL.map((_, k) => k).filter((k) => k !== i && (options.repeat || !isDone(k)));
        return left.length ? left[Math.floor(Math.random() * left.length)] : null;
      }
      return i + 1 < MANZIL.length ? i + 1 : options.repeat ? 0 : null;
    },
  });
  const { player } = play;
  const on = play.loaded && player.isPlaying;
  const busy = player.loading && !player.isPlaying;
  const open = (i: number) => (player.isPlaying ? play.start(i) : select(i));
  const step = (by: 1 | -1) => open((index + by + MANZIL.length) % MANZIL.length);
  play.setStep(step);

  const nameOf = (n: number) => (ar ? surahs[n - 1]?.nameArabic : surahs[n - 1]?.nameTransliteration) ?? digits(n);
  const surahName = (n: number) => `${ar ? 'سورة' : 'Surah'} ${nameOf(n)}`;
  const refs = (i: number) => rangesText(MANZIL[i], digits, ar ? '، ' : ', ');
  const ayahs = (i: number) => `${ar ? 'الآيات' : 'Ayah'} ${refs(i)}`;
  const artist = reciter ? (ar ? reciter.name : reciter.englishName) : '';
  const heading = surahName(m.surah);
  const { setMediaMeta } = player;
  useEffect(() => {
    if (play.loaded) setMediaMeta({ title: `${heading} — Manzil`, artist, artwork: reciter?.imageUrl });
  }, [play.loaded, heading, artist, reciter, setMediaMeta]);

  const first = m.ranges[0][0];
  const marked = marks.some((b) => b.surah === m.surah && b.ayah === first);
  const bookmark = () => {
    const next = marked
      ? marks.filter((b) => b.surah !== m.surah || b.ayah !== first)
      : [...marks, { surah: m.surah, ayah: first, surahName: surahs[m.surah - 1]?.nameTransliteration ?? '', addedAt: new Date().toISOString() }];
    listenStorage.saveBookmarks(next);
    setMarks(next);
  };
  const share = () => {
    const url = `${location.origin}/manzil${index ? `?surah=${m.surah}` : ''}`;
    if (navigator.share) void navigator.share({ title: `Manzil — ${heading}`, url }).catch(() => undefined);
    else
      void navigator.clipboard?.writeText(url).then(() => {
        setToast('Link copied');
        window.setTimeout(() => setToast(''), 1800);
      });
  };
  const toggleFull = document.fullscreenEnabled ? () => void (full ? document.exitFullscreen() : card.current?.requestFullscreen()) : null;
  const toCard = () => {
    const top = card.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) card.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const pdf = ar ? '/downloads/quran-studio-manzil-ar.pdf' : '/downloads/quran-studio-manzil.pdf';
  const choose = (key: string) => {
    if (key === 'download') {
      const a = document.createElement('a');
      a.href = pdf;
      a.download = '';
      a.click();
      return;
    }
    go({ view: key === 'read' ? null : key });
    if (key === 'translation') set({ translation: true });
    if (key === 'tafsir') set({ tafsir: true });
    if (key === 'listen' && !on) play.toggle();
  };
  const onAyah = (a: number, word: number) => {
    setChosen({ surah: m.surah, ayah: a });
    if (play.unavailable) return;
    play.from(a);
    if (word && play.loaded && player.wordTimings) player.seekToWord(word);
  };
  const current = verses?.surah === m.surah ? verses.ayahs : null;
  const shown = play.loaded ? player : null;
  const week = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 864e5));
  const listenLabel = on ? 'Pause recitation' : 'Listen to these ayahs';
  const fullLabel = full ? 'Exit full screen' : 'Full screen';
  const FullIcon = full ? Minimize : Maximize;

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner crumb="Manzil" en={['Manzil', '(منزل)']} ar={['آيات', 'المنزل']} subtitle="A collection of selected Quranic verses for protection, healing and peace." />
      <TileRow tiles={TILES} value={view} onChange={choose} label="Manzil" wide />

      <div className={`${CONTAINER} grid items-start gap-4 py-4 lg:grid-cols-[290px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)_330px]`}>
        <Panel title={`Manzil Surahs (${MANZIL.length})`} icon={BookOpen} className="order-2 lg:order-none">
          <ol className="flex flex-col">
            {(all ? MANZIL : MANZIL.slice(0, FIRST)).map((x, i) => {
              const here = i === index;
              return (
                <li key={x.surah} className="border-b border-white/8 last:border-0">
                  <button
                    type="button"
                    aria-current={here || undefined}
                    onClick={() => {
                      open(i);
                      toCard();
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border px-2.5 py-1.5 text-start transition ${here ? 'border-[#34D399]/80 bg-gradient-to-b from-[#10B981]/45 to-[#065F46]/40 shadow-[0_0_18px_rgba(16,185,129,0.35)]' : 'border-transparent hover:bg-white/5'}`}
                  >
                    <span data-no-translate className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full tabular-nums text-white ${isDone(i) ? 'bg-[#10B981]' : here ? 'border-2 border-[#34D399]' : 'bg-white/12'}`}>
                      {isDone(i) ? <Check className="h-5 w-5" aria-hidden="true" /> : digits(i + 1)}
                    </span>
                    <span data-no-translate className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-white">{surahName(x.surah)}</span>
                      <span className="block text-[13px] leading-snug text-[#C8D2DC]">{ayahs(i)}</span>
                    </span>
                    <span data-no-translate className="text-[15px] tabular-nums text-[#E3E8EE]">{digits(ayahCount(x))}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-[15px] font-medium text-white hover:border-[#34D399]/70">
            <List className="h-5 w-5" aria-hidden="true" /> <span>{all ? 'Show less' : `View Complete List (${MANZIL.length})`}</span>{' '}
            <ChevronRight className={`h-4 w-4 transition ${all ? '-rotate-90' : ''}`} aria-hidden="true" />
          </button>
        </Panel>

        <div className="order-1 flex min-w-0 flex-col gap-4 lg:order-none">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 px-4 py-3">
            <BookOpenText className="hidden h-12 w-12 shrink-0 text-[#FACC15] drop-shadow-[0_0_12px_rgba(250,204,21,0.45)] sm:block" strokeWidth={1.2} aria-hidden="true" />
            <div className="min-w-0 flex-1 basis-[220px]">
              <h2 className="font-serif text-2xl font-bold text-white">Manzil Recitation</h2>
              <p className="text-sm text-[#D5DCE6]">Recite the complete Manzil or selected passages.</p>
            </div>
            <button type="button" onClick={() => setPicking(true)} aria-label="Choose a reciter" className="flex min-w-0 items-center gap-2.5 rounded-full border border-white/20 bg-[#0B1A26] py-1 pe-4 ps-1 text-[15px] text-white hover:border-[#D4AF6A]/70 max-sm:w-full">
              <ReciterAvatar reciter={reciter} className="h-11 w-11 shrink-0 rounded-full border-2 border-[#D4AF6A]/60" />
              <span className="text-[#C8D2DC]">Reciter:</span>
              <span data-no-translate className="min-w-0 max-w-[200px] flex-1 truncate text-start font-medium">{artist || '…'}</span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <section ref={card} aria-label="Manzil Recitation" className={`relative scroll-mt-24 border-2 border-[#E0B44C]/80 bg-gradient-to-b from-[#0A1B26] to-[#04101A] shadow-[0_0_30px_rgba(233,196,106,0.16)] ${full ? 'flex flex-col overflow-y-auto' : 'overflow-hidden rounded-[22px]'}`}>
            <div className={`relative overflow-hidden ${full ? 'flex flex-1 flex-col' : ''}`}>
              <img src="/images/home/hero-arch.webp" alt="" aria-hidden="true" className="absolute inset-x-0 top-0 h-32 w-full object-cover object-[50%_46%] opacity-45 [mask-image:linear-gradient(to_bottom,#000_30%,transparent)] md:hidden" />
              <img src={arch} alt="" aria-hidden="true" className="absolute start-0 top-0 hidden h-full w-[30%] max-w-[330px] object-cover object-bottom [mask-image:linear-gradient(to_right,#000_76%,transparent)] rtl:-scale-x-100 md:block" />
              <img src={corner} alt="" aria-hidden="true" className="pointer-events-none absolute -end-px -top-px w-[60px] opacity-90 rtl:-scale-x-100 sm:w-[84px]" />
              <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2 px-3 pt-3 sm:px-5 sm:pe-14">
                <h3 data-no-translate className="min-w-0 flex-1 basis-[200px] text-base font-medium text-white [text-shadow:0_1px_6px_#000] sm:text-lg">
                  {heading} ({digits(m.surah)}) — {ayahs(index)}
                </h3>
                <div className="flex items-center gap-2 text-white">
                  <button type="button" aria-label="Previous surah" onClick={() => step(-1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 hover:bg-white/25">
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <span data-no-translate className="min-w-[52px] text-center tabular-nums">{digits(index + 1)} / {digits(MANZIL.length)}</span>
                  <button type="button" aria-label="Next surah" onClick={() => step(1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 hover:bg-white/25">
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <IconBtn label={marked ? 'Remove bookmark' : 'Bookmark'} onClick={bookmark} on={marked}>
                    <Bookmark className="h-4.5 w-4.5 text-[#FACC15]" fill={marked ? 'currentColor' : 'none'} />
                  </IconBtn>
                  <IconBtn label="Share" onClick={share}>
                    <Share2 className="h-4.5 w-4.5" />
                  </IconBtn>
                  <IconBtn label="Text size" onClick={() => set({ size: options.size >= 40 ? 20 : options.size + 4 })}>
                    <span data-no-translate className="text-sm font-semibold">Aa</span>
                  </IconBtn>
                  {toggleFull && (
                    <IconBtn label={fullLabel} onClick={toggleFull}>
                      <FullIcon className="h-4.5 w-4.5" />
                    </IconBtn>
                  )}
                </div>
              </div>
              {failed ? (
                <div className="relative p-5">
                  <Failed message="Could not load these ayahs." retry={() => location.reload()} />
                </div>
              ) : !current ? (
                <div className="relative flex h-[330px] items-center justify-center md:ms-[28%]">
                  <Loading />
                </div>
              ) : (
                <ManzilText player={shown} m={m} verses={current} bismillah={bismillah} size={options.size} inline={view === 'translation' ? translation : null} full={full} onAyah={onAyah} />
              )}
            </div>
            <ManzilMeaning
              player={shown} surah={m.surah} ayah={chosen?.surah === m.surah ? chosen.ayah : first}
              showTranslation={options.translation && view !== 'translation'} showTafsir={options.tafsir}
              translation={translation} tafsir={tafsir} translations={translations} tafsirs={tafsirs}
              onTranslation={(id) => savePrefs({ translations: [id] })} onTafsir={(id) => savePrefs({ tafsir: id })} bare={full}
            />

            <div className="relative flex flex-wrap items-center gap-x-1 gap-y-2 rounded-t-[16px] border-t-2 border-[#E0B44C]/70 bg-[#071723] px-2 py-2.5 sm:flex-nowrap sm:gap-x-2 sm:px-5" role="group" aria-label="Player">
              <button type="button" aria-label="Shuffle" title="Shuffle" aria-pressed={shuffle} onClick={() => setShuffle(!shuffle)} className={`${CTL} ${shuffle ? '!text-[#34D399]' : ''}`}>
                <Shuffle className="h-5 w-5" />
              </button>
              <button type="button" aria-label="Previous surah" title="Previous surah" onClick={() => step(-1)} className={CTL}>
                <SkipBack className="h-5 w-5" fill="currentColor" />
              </button>
              <button
                type="button" onClick={play.toggle} disabled={play.unavailable} aria-label={listenLabel} title={listenLabel}
                className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D27A] disabled:opacity-40 ${GREEN}`}
              >
                {on && <span className="absolute inset-0 animate-ping rounded-full border-2 border-[#34D399]/50 motion-reduce:hidden" aria-hidden="true" />}
                {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : on ? <Pause className="h-6 w-6" fill="currentColor" /> : <Play className="h-6 w-6 translate-x-[6%]" fill="currentColor" />}
              </button>
              <button type="button" aria-label="Next surah" title="Next surah" onClick={() => step(1)} className={CTL}>
                <SkipForward className="h-5 w-5" fill="currentColor" />
              </button>
              <span dir="ltr" className="ms-auto shrink-0 px-1 text-sm tabular-nums text-white sm:ms-2">{formatClock(play.elapsed)} / {play.total ? formatClock(play.total) : '-:--'}</span>
              <input
                type="range" dir="ltr" min={0} max={play.total || 1} step={0.1} value={Math.min(play.elapsed, play.total || 1)} disabled={!play.loaded || !play.total}
                aria-label="Position in the recitation" onChange={(e) => play.seek(Number(e.target.value))}
                className={`order-last h-1.5 w-full min-w-0 cursor-pointer appearance-none rounded-full sm:order-none sm:flex-1 ${THUMB}`}
                style={track(play.total ? play.elapsed / play.total : 0)}
              />
              <button type="button" aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'} onClick={() => setMuted(!muted)} className={`${CTL} max-sm:hidden`}>
                {muted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
              <input
                type="range" dir="ltr" min={0} max={1} step={0.05} value={muted ? 0 : volume} aria-label="Volume"
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
                className={`hidden h-1.5 w-20 cursor-pointer appearance-none rounded-full md:block ${THUMB}`}
                style={track(muted ? 0 : volume)}
              />
              {toggleFull && (
                <button type="button" aria-label={fullLabel} title={fullLabel} onClick={toggleFull} className={CTL}>
                  <FullIcon className="h-5 w-5" />
                </button>
              )}
            </div>
            {play.unavailable ? (
              <p role="alert" className="bg-[#071723] px-5 pb-3 text-sm text-rose-200">These passages cannot be played with this reciter. Please choose another reciter.</p>
            ) : (
              player.error && <p role="alert" className="bg-[#071723] px-5 pb-3 text-sm text-rose-200">{player.error}</p>
            )}
          </section>

          {view === 'benefits' && (
            <Panel title="Benefits & Virtues" icon={ShieldCheck} className="order-first">
              <ul className="grid gap-3 sm:grid-cols-2">
                {VIRTUES.map((v) => (
                  <li key={v.ref} className="rounded-xl border border-white/10 bg-white/4 p-3.5">
                    <h3 className="font-semibold text-[#F5D27A]">{v.title}</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#E3E8EE]">{v.text}</p>
                    <a href={v.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block text-sm text-[#6EE7B7] hover:underline">{v.ref}</a>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm leading-relaxed text-[#C8D2DC]">These hadith are about single surahs and ayahs. The Manzil as a set was compiled by scholars; we know of no hadith that prescribes the whole set.</p>
            </Panel>
          )}

          {view === 'daily' && (
            <Panel title="Daily Recitation" icon={CalendarDays} className="order-first">
              <ul className="grid grid-cols-7 gap-1.5 text-center sm:gap-2">
                {week.map((d) => {
                  const n = days(d.toISOString().slice(0, 10)).length;
                  return (
                    <li key={d.toISOString()} data-no-translate className={`rounded-xl border px-1 py-2.5 ${n === MANZIL.length ? 'border-[#34D399]/80 bg-[#10B981]/30' : n ? 'border-[#E0B44C]/60 bg-[#E0B44C]/10' : 'border-white/10 bg-white/4'}`}>
                      <span className="block truncate text-xs text-[#C8D2DC]">{d.toLocaleDateString(lang, { weekday: 'short' })}</span>
                      <span dir="ltr" className="block text-sm font-semibold tabular-nums text-white sm:text-base">{digits(n)}/{digits(MANZIL.length)}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 grid gap-1 sm:grid-cols-2">
                {MANZIL.map((x, i) => (
                  <button key={x.surah} type="button" role="checkbox" aria-checked={isDone(i)} onClick={() => mark(i, !isDone(i))} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-start text-[15px] text-[#E9EEF3] hover:bg-white/5">
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${isDone(i) ? 'border-[#34D399] bg-[#10B981]' : 'border-white/40'}`}>{isDone(i) && <Check className="h-4 w-4 text-white" aria-hidden="true" />}</span>
                    <span data-no-translate>
                      {surahName(x.surah)} <span className="text-sm text-[#9FB0C2]">{refs(i)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </Panel>
          )}

          <section aria-label="My Manzil Progress" className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4">
            <div className="min-w-0 flex-1 basis-[240px]">
              <h2 className="flex items-center gap-2.5 text-[17px] font-semibold text-white">
                <Target className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> <span>My Manzil Progress</span>
              </h2>
              <div role="progressbar" aria-label="My Manzil Progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2.5 h-4 overflow-hidden rounded-full border border-white/20 bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-[width]" style={{ width: `${percent}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-[#E3E8EE]">
                <p>{`${today.length} / ${MANZIL.length} Surahs Completed (${percent}%)`}</p>
                <button type="button" onClick={() => mark(index, !isDone(index))} className="inline-flex items-center gap-1.5 text-[#6EE7B7] hover:underline">
                  <CircleCheck className="h-4 w-4" aria-hidden="true" /> <span>{isDone(index) ? 'Mark this surah as not read' : 'Mark this surah as read'}</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                set({ autoNext: true });
                setShuffle(false);
                play.start(0);
                toCard();
              }}
              className={`flex min-h-[56px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl border px-5 text-base font-semibold sm:flex-none ${GREEN}`}
            >
              <Headphones className="h-6 w-6" aria-hidden="true" /> <span>Play Full Manzil</span>
            </button>
            <button
              type="button"
              onClick={() => {
                play.start(nextUp);
                toCard();
              }}
              className="flex min-h-[56px] flex-1 items-center justify-center gap-3 rounded-xl border border-white/20 bg-white/6 px-5 text-white hover:border-[#34D399]/70 sm:flex-none"
            >
              <BookOpen className="h-6 w-6" aria-hidden="true" />
              <span className="text-center leading-tight">
                <span className="block text-base font-medium">Continue</span>
                <span data-no-translate className="block text-[13px] text-[#C8D2DC]">({surahName(MANZIL[nextUp].surah)})</span>
              </span>
            </button>
          </section>
        </div>

        <div className="order-3 flex min-w-0 flex-col gap-4 md:grid md:grid-cols-2 md:items-start lg:order-none lg:col-span-2 xl:col-span-1 xl:flex xl:items-stretch">
          <Panel title="About Manzil" icon={ShieldCheck}>
            <p className="text-[15px] leading-relaxed text-[#E3E8EE]">Manzil is a collection of selected verses from the Holy Quran, often recited for protection, healing, and spiritual well-being.</p>
            <dl className="mt-2">
              {(
                [
                  [BookOpen, 'Total Surahs', digits(MANZIL.length)],
                  [Layers, 'Total Verses (Ayahs)', digits(TOTAL_AYAHS)],
                  [Clock, 'Estimated Time', `~ ${digits(MINUTES)} ${ar ? 'دقيقة' : 'min'}`],
                ] as [LucideIcon, string, string][]
              ).map(([Icon, label, value]) => (
                <div key={label} className="flex items-center gap-3 border-b border-white/8 py-2 text-[15px]">
                  <Icon className="h-5 w-5 text-white" aria-hidden="true" />
                  <dt className="flex-1 text-[#E3E8EE]">{label}</dt>
                  <dd data-no-translate className="tabular-nums text-white">{value}</dd>
                </div>
              ))}
            </dl>
            <a href={pdf} target="_blank" rel="noopener" className={`mt-3.5 flex items-center justify-center gap-2.5 rounded-xl border py-2.5 text-[15px] font-semibold ${GREEN}`}>
              <Download className="h-5 w-5" aria-hidden="true" /> <span>View Full Manzil (PDF)</span>
            </a>
          </Panel>
          <Panel title="Recitation Options" icon={Settings}>
            <Switch icon={ListVideo} label="Auto Next Surah" on={options.autoNext} onChange={(v) => set({ autoNext: v })} />
            <Switch icon={Repeat} label="Repeat Manzil" on={options.repeat} onChange={(v) => set({ repeat: v })} />
            <Switch icon={Languages} label="Show Translation" on={options.translation} onChange={(v) => set({ translation: v })} />
            <Switch icon={Layers} label="Show Tafsir" on={options.tafsir} onChange={(v) => set({ tafsir: v })} />
            <div className="flex items-center gap-3 pt-2.5 text-[15px] text-[#E9EEF3]">
              <AArrowUp className="h-5 w-5" aria-hidden="true" /> <span className="flex-1">Arabic Font Size</span>
              <button type="button" aria-label="Smaller text" disabled={options.size <= 18} onClick={() => set({ size: options.size - 2 })} className={SMALL}>
                <Minus className="h-4 w-4" />
              </button>
              <span data-no-translate className="w-6 text-center tabular-nums">{digits(options.size)}</span>
              <button type="button" aria-label="Larger text" disabled={options.size >= 48} onClick={() => set({ size: options.size + 2 })} className={SMALL}>
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </Panel>
        </div>

        <p className="order-4 text-xs leading-relaxed text-[#9FB0C2] lg:order-none lg:col-span-2 xl:col-span-3">
          <span>Arabic: our verified Uthmani text. Selection of ayahs: as compiled in the family of Shaykh Muhammad Zakariyya al-Kandhlawi. Translations and tafsir: Qurani.ai.</span> <span>Recitations:</span>{' '}
          <a href="https://mp3quran.net" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">MP3Quran.net</a>. <span>Your progress is saved on this device only.</span>
        </p>
      </div>
      {picking && (
        <ReciterPickerModal
          reciters={reciters} selectedId={reciterId} onClose={() => setPicking(false)}
          onSelect={(id) => {
            player.pause();
            set({ reciter: id });
          }}
        />
      )}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center">
        {toast && <span className="rounded-full border border-[#34D399]/60 bg-[#06281F] px-4 py-2 text-sm text-white">{toast}</span>}
      </div>
    </PageShell>
  );
}
