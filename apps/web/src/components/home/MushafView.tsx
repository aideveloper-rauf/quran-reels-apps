/**
 * Reading mode of the Play Quran player: the surah laid out like a printed mushaf (pages from the
 * verified edition's page numbers, two-page spreads on wide screens, right page first), with the
 * player kept at the bottom. The page turns with the recitation; highlighting only with verified timing.
 */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Languages, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import type { QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { litBox, QURAN_FONT } from '../quran-text/quranFont.ts';
import { AyahEnd, QWord, QWords, WithEnd } from '../quran-text/QuranWords.tsx';
import layout from './mushaf-pages.json';

/** In our verified text, ayah 1 of most surahs starts with the four words of the Bismillah. */
export function splitBasmala(a: QuranAyah) {
  const w = a.words ?? [];
  if (a.ayahNumber === 1 && a.surahNumber !== 1 && a.surahNumber !== 9 && w.length > 4 && w[0].tokenCanonical.startsWith('بِسْمِ')) return { basmala: w.slice(0, 4), rest: w.slice(4) };
  return { basmala: [], rest: w };
}

/** Page and juz of an ayah in the standard 604-page Madani mushaf (Tanzil metadata, CC BY 3.0). */
function locate(starts: number[][], surah: number, ayah: number) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    const [s, a] = starts[mid];
    if (s < surah || (s === surah && a <= ayah)) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

const AR_DIGITS = (n: number) => n.toLocaleString('ar-EG');
const fmt = (s: number) => (Number.isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

interface Props {
  meta: QuranSurah | null;
  ayahs: QuranAyah[];
  currentAyah: number | null;
  currentWord: number | null;
  highlight: boolean;
  translation: Map<number, string> | null;
  playing: boolean;
  time: number;
  duration: number;
  reciterName: string;
  onToggle: () => void;
  onPrevAyah: () => void;
  onNextAyah: () => void;
  onSeek: (sec: number) => void;
  onAyah: (n: number) => void;
  onClose: () => void;
}

function Page({ page, ayahs, meta, current, currentWord, highlight, onAyah, side }: { page: number; ayahs: QuranAyah[]; meta: QuranSurah | null; current: number | null; currentWord: number | null; highlight: boolean; onAyah: (n: number) => void; side: 'left' | 'right' | 'single' }) {
  const starts = ayahs[0]?.ayahNumber === 1;
  const juz = ayahs[0]?.juzNumber;
  const shadow = side === 'right' ? 'shadow-[inset_18px_0_24px_-18px_rgba(90,60,20,0.45)]' : side === 'left' ? 'shadow-[inset_-18px_0_24px_-18px_rgba(90,60,20,0.45)]' : '';
  return (
    <div className={`relative flex min-h-0 flex-1 flex-col bg-[#FBF5E6] px-4 py-3 text-[#1A1206] sm:px-7 ${shadow}`}>
      <div className="pointer-events-none absolute inset-2 rounded-sm border-[3px] border-double border-[#B8893E]/80" />
      <div className="relative flex items-center justify-between px-2 pt-2 text-[13px] text-[#7A5A22]" dir="rtl">
        <span className="font-quran">سُورَةُ {meta?.nameArabic}</span>
        {juz ? <span className="font-quran">الجُزْءُ {AR_DIGITS(juz)}</span> : <span />}
      </div>
      <div className="relative mt-1 min-h-0 flex-1 overflow-y-auto px-1 [scrollbar-width:thin]">
        {ayahs.length === 0 && <p className="py-20 text-center text-sm text-[#7A5A22]">—</p>}
        {starts && (
          <div className="my-2">
            <div className="mx-auto flex max-w-md items-center justify-center rounded-md border-2 border-[#B8893E] bg-gradient-to-r from-[#E9D7A6] via-[#F7EBC8] to-[#E9D7A6] pb-2 pt-3.5 font-quran text-2xl leading-[1.6] text-[#3B2A0C] shadow-inner" dir="rtl">
              سُورَةُ {meta?.nameArabic}
            </div>
            {splitBasmala(ayahs[0]).basmala.length > 0 && (
              <p className="mt-2 text-center text-[26px] leading-[2.3] text-[#1A1206]" style={{ fontFamily: QURAN_FONT }} dir="rtl" lang="ar">
                <QWords words={splitBasmala(ayahs[0]).basmala} />
              </p>
            )}
          </div>
        )}
        <p dir="rtl" lang="ar" className="q-text q-flow text-justify text-[clamp(19px,min(1.6vw,2.6vh),27px)] leading-[2.3] [text-align-last:center]" style={{ fontFamily: QURAN_FONT }}>
          {ayahs.map((a) => {
            const active = highlight && a.ayahNumber === current;
            return (
              <span key={a.ayahNumber} id={`mushaf-ayah-${a.ayahNumber}`} onClick={() => onAyah(a.ayahNumber)} className={`cursor-pointer rounded-md transition-colors ${active ? 'bg-[#10B981]/20' : 'hover:bg-[#B8893E]/10'}`}>
                {!a.words?.length && a.textCanonical}
                <WithEnd words={a.words?.length
                  ? splitBasmala(a).rest.map((w) => (
                      <Fragment key={w.id}>
                        <span style={active && w.id === currentWord ? litBox([w]) : undefined} className={active && w.id === currentWord ? 'q-lit [--q-bg:rgba(233,196,106,0.75)]' : undefined}>
                          <QWord w={w} />
                        </span>{' '}
                      </Fragment>
                    ))
                  : []}>
                  <AyahEnd surah={a.surahNumber} ayah={a.ayahNumber} className="text-[#8A6420]" />
                </WithEnd>{' '}
              </span>
            );
          })}
        </p>
      </div>
      <p className="relative mt-1 text-center font-quran text-sm text-[#7A5A22]">{AR_DIGITS(page)}</p>
    </div>
  );
}

export function MushafView(props: Props) {
  // Our verified text carries no page numbers: take them from the standard mushaf layout.
  const ayahs = useMemo(
    () =>
      props.ayahs.map((a) => ({
        ...a,
        pageNumber: a.pageNumber ?? locate(layout.pages, a.surahNumber, a.ayahNumber),
        juzNumber: a.juzNumber ?? locate(layout.juz, a.surahNumber, a.ayahNumber),
      })),
    [props.ayahs],
  );
  const p = { ...props, ayahs };
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [wide, setWide] = useState(() => window.innerWidth >= 1024);
  const [showTr, setShowTr] = useState(false);
  const pages = useMemo(() => {
    const m = new Map<number, QuranAyah[]>();
    for (const a of p.ayahs) {
      const pg = a.pageNumber ?? 0;
      m.set(pg, [...(m.get(pg) ?? []), a]);
    }
    return [...m.keys()].sort((x, y) => x - y);
  }, [p.ayahs]);
  const byPage = (pg: number) => p.ayahs.filter((a) => (a.pageNumber ?? 0) === pg);
  const pageOf = (ayah: number | null) => p.ayahs.find((a) => a.ayahNumber === ayah)?.pageNumber ?? pages[0] ?? 0;
  // Spreads as in a printed mushaf: odd page on the right, the next even page on the left.
  const spreadOf = (pg: number) => (wide ? (pg % 2 === 1 ? [pg, pg + 1] : [pg - 1, pg]) : [pg]);
  const [page, setPage] = useState(() => pageOf(p.currentAyah ?? 1));

  useEffect(() => {
    const on = () => setWide(window.innerWidth >= 1024);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  // Turn the page with the recitation.
  useEffect(() => {
    if (p.playing && p.currentAyah) setPage(pageOf(p.currentAyah));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.currentAyah, p.playing]);
  useEffect(() => {
    if (p.currentAyah && p.highlight) document.getElementById(`mushaf-ayah-${p.currentAyah}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [p.currentAyah, p.highlight, page]);
  // Real full screen while reading; Escape or the close button leaves.
  useEffect(() => {
    const el = rootRef.current;
    el?.requestFullscreen?.().catch(() => undefined);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') p.onClose();
      if (e.key === ' ') {
        e.preventDefault();
        p.onToggle();
      }
    };
    const onFs = () => !document.fullscreenElement && p.onClose();
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spread = spreadOf(page).filter((pg) => pages.includes(pg));
  const idx = pages.indexOf(page);
  const turn = (dir: 1 | -1) => {
    const step = wide ? 2 : 1;
    const target = pages[Math.min(pages.length - 1, Math.max(0, idx + dir * step))];
    if (target !== undefined) setPage(target);
  };
  const tr = p.currentAyah ? p.translation?.get(p.currentAyah) : null;

  return (
    <div ref={rootRef} dir="ltr" role="dialog" aria-modal="true" aria-label={`Reading mode: Surah ${p.meta?.nameTransliteration ?? ''}`} className="fixed inset-0 z-[70] flex flex-col bg-[radial-gradient(ellipse_at_center,#3A2714,#140C05)] text-[#F5F1E8]">
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-[calc(8px+env(safe-area-inset-top))]">
        <p className="truncate text-sm text-[#E9D7A6]">
          Surah {p.meta?.nameTransliteration} · {p.meta?.nameEnglish}
        </p>
        <button type="button" onClick={p.onClose} aria-label="Leave reading mode" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E9C46A]/40 text-[#F5D27A] hover:bg-white/10">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-stretch justify-center gap-2 px-2 pb-2 sm:px-12">
        {/* In a mushaf the next page is on the left. */}
        <button type="button" onClick={() => turn(1)} disabled={idx + (wide ? 2 : 1) > pages.length - 1 && spread.includes(pages[pages.length - 1])} aria-label="Next page" className="absolute left-1 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-[#F5D27A] hover:bg-black/60 disabled:opacity-20 sm:left-2">
          <ChevronLeft className="h-6 w-6" />
        </button>
        <div className={`flex min-h-0 w-full ${spread.length === 1 ? 'max-w-[680px]' : 'max-w-[1280px]'} flex-row-reverse overflow-hidden rounded-md border-4 border-[#5B3A16] shadow-[0_30px_80px_rgba(0,0,0,0.7)]`}>
          {spread.map((pg, i) => (
            <Page
              key={pg}
              page={pg}
              ayahs={byPage(pg)}
              meta={p.meta}
              current={p.currentAyah}
              currentWord={p.currentWord}
              highlight={p.highlight}
              onAyah={p.onAyah}
              side={spread.length === 1 ? 'single' : i === 0 ? 'right' : 'left'}
            />
          ))}
        </div>
        <button type="button" onClick={() => turn(-1)} disabled={idx <= 0 || spread.includes(pages[0])} aria-label="Previous page" className="absolute right-1 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-[#F5D27A] hover:bg-black/60 disabled:opacity-20 sm:right-2">
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      {showTr && tr && <p className="mx-auto max-w-4xl px-4 pb-2 text-center text-[15px] leading-relaxed text-[#F1E6CC]">{tr}</p>}

      <div className="border-t border-[#E9C46A]/25 bg-[#0B0A08]/90 px-3 py-2.5 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] items-center gap-2 sm:gap-4">
          <button type="button" aria-label="Previous ayah" onClick={p.onPrevAyah} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10">
            <SkipBack className="h-5 w-5" />
          </button>
          <button type="button" aria-label={p.playing ? 'Pause' : 'Play'} onClick={p.onToggle} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#34D399] to-[#059669] shadow-[0_0_20px_rgba(16,185,129,0.5)]">
            {p.playing ? <Pause className="h-6 w-6" /> : <Play className="ml-0.5 h-6 w-6" />}
          </button>
          <button type="button" aria-label="Next ayah" onClick={p.onNextAyah} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10">
            <SkipForward className="h-5 w-5" />
          </button>
          <span className="hidden w-12 text-end text-sm tabular-nums text-[#C8D2DC] sm:block">{fmt(p.time)}</span>
          <input type="range" min={0} max={Math.max(1, p.duration)} step={0.5} value={Math.min(p.time, p.duration || 0)} onChange={(e) => p.onSeek(Number(e.target.value))} aria-label="Seek" className="h-1.5 min-w-0 flex-1 accent-[#10B981]" />
          <span className="hidden w-12 text-sm tabular-nums text-[#C8D2DC] sm:block">{fmt(p.duration)}</span>
          <span className="hidden max-w-[160px] truncate text-sm text-[#E9D7A6] md:block">{p.reciterName}</span>
          <button type="button" aria-pressed={showTr} onClick={() => setShowTr((v) => !v)} aria-label="Show the translation of the current ayah" className={`flex h-10 w-10 items-center justify-center rounded-full ${showTr ? 'bg-[#E9C46A]/25 text-[#F5D27A]' : 'hover:bg-white/10'}`}>
            <Languages className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
