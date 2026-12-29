/**
 * The Quran on a phone (app designs, pages 2 and 3): the reading page on paper, word by word, ayah by ayah, translation,
 * tafsir and word meaning. One surah and one player for all of them; which one is shown stands in the address (?view=).
 */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, BookOpenText, Bookmark, ChevronDown, ChevronLeft, ChevronRight, Headphones, Heart, Languages, Layers, Loader2, MoreVertical, Pause, Play, Quote, Repeat1, Settings, SlidersHorizontal, Type } from 'lucide-react';
import type { QuranAyah } from '@quran-reels/shared-types';
import pagesOf from '../home/mushaf-pages.json';
import { splitBasmala } from '../home/MushafView.tsx';
import { languageName, QURAN_FONT, TajweedTab, usePassage } from '../listen/ReaderPanel.tsx';
import { litBox } from '../quran-text/quranFont.ts';
import { AyahEnd, QWord, QWords } from '../quran-text/QuranWords.tsx';
import { QuranTextButton } from '../quran-text/QuranTextSettings.tsx';
import { arabicNumber, juzOf, TRANSLITERATION_EDITION } from '../listen/listenData.ts';
import { useCurrentAyah, useCurrentWord, useInBismillah, type ListenPlayer } from '../listen/useListenPlayer.ts';
import { OrnateCorners } from '../site/OrnateCorners.tsx';
import kaaba from '../../assets/app/kaaba.webp';
import { AyahMenu, Controls, editionDir, SayButton, SpeedButton, tool, TranslationPick, useAwake, useReading, type ReaderContext, type ReadView } from './readerParts.tsx';
import { CARD, FIELD, GOLD_CARD, Header, Line, ON, Pills, ROUND, Star, Toggle, useSay, type Two } from './ui.tsx';
import { editionName } from './store.ts';
import { groupsOf, latinRoot, useMeanings, useRootInfo, useWordInfo } from './words.ts';

const STARTS = pagesOf.pages as number[][];
/** The surah's ayahs as they stand on the pages of the Madani mushaf. */
export function pagesFor(surah: number, count: number) {
  const out: Array<{ page: number; from: number; to: number }> = [];
  STARTS.forEach(([s, a], i) => {
    if (s > 114) return;
    const next = STARTS[i + 1] ?? [115, 1];
    const from = s < surah ? 1 : s === surah ? a : 0;
    if (!from || next[0] < surah || (next[0] === surah && next[1] <= from)) return;
    out.push({ page: i + 1, from, to: next[0] === surah ? next[1] - 1 : count });
  });
  return out;
}
const PAPER = {
  cream: { page: 'bg-[linear-gradient(180deg,#FDF6E0,#F3E3B8)] text-[#1B1408]', lit: 'bg-[#B9E7C5]', word: 'text-white [--q-bg:#15803D]', strip: 'bg-[#E4EBD8] text-[#16301F]', line: 'border-[#C9A24D]/50', mark: 'text-[#8A6420]' },
  white: { page: 'bg-white text-[#101413]', lit: 'bg-[#D5F3DF]', word: 'text-white [--q-bg:#15803D]', strip: 'bg-[#EEF4F0] text-[#16301F]', line: 'border-[#C9A24D]/50', mark: 'text-[#8A6420]' },
  dark: { page: 'bg-[#0A0D0C] text-[#F5F1E8]', lit: 'bg-[#0F3B2C]', word: 'text-[#04140C] [--q-bg:#22C55E]', strip: 'bg-[#13211C] text-[#E3ECE9]', line: 'border-[#C9A24D]/40', mark: 'text-[#E9C46A]' },
} as const;
const SPACING = [2.1, 2.4, 2.8];
const code = (id: string) => id.split('.')[0].toUpperCase();

export function Reader({ view, ...c }: ReaderContext & { view: ReadView }) {
  useAwake(c.prefs.keepAwake);
  if (c.versesError) return <p className="px-6 py-24 text-center text-[16px] text-rose-200">{c.versesError}</p>;
  if (!c.verses.length || !c.meta)
    return (
      <div role="status" className="flex justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-[#FACC15]" aria-hidden="true" />
      </div>
    );
  return (
    // The switches stand right under each screen's title (its first child): order puts them there.
    <div data-no-translate className="flex flex-col pb-2 [&>*]:order-2 [&>header]:order-0">
      <ViewBar view={view} c={c} />
      {view === 'word' ? <WordView {...c} /> : view === 'ayah' ? <AyahView {...c} /> : view === 'tafsir' ? <TafsirView {...c} /> : view === 'meaning' ? <MeaningView {...c} /> : <PageView {...c} translated={view === 'translation'} />}
    </div>
  );
}

/** Always in sight: the Mushaf, translation, word by word, tafsir and tajweed. */
function ViewBar({ view, c }: { view: ReadView; c: ReaderContext }) {
  const { say } = useSay();
  const [params] = useSearchParams();
  const tajweed = view === 'tafsir' && params.get('tab') === 'tajweed';
  const items: [string, Two, () => void, boolean][] = [
    ['read', ['Mushaf', 'المصحف'], () => c.setView('read'), view === 'read'],
    ['translation', ['Translation', 'الترجمة'], () => c.setView('translation'), view === 'translation'],
    ['word', ['Words', 'الكلمات'], () => c.setView('word'), view === 'word'],
    ['tafsir', ['Tafsir', 'التفسير'], () => c.setView('tafsir', { ayah: String(c.here) }), view === 'tafsir' && !tajweed],
    ['tajweed', ['Tajweed', 'التجويد'], () => c.setView('tafsir', { ayah: String(c.here), tab: 'tajweed' }), tajweed],
  ];
  return (
    <div role="tablist" aria-label={say(['Reading view', 'طريقة العرض'])} className="order-1 mb-2.5 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none]">
      {items.map(([k, label, onClick, on]) => (
        <button key={k} type="button" role="tab" aria-selected={on} onClick={onClick} className={`flex h-10 min-w-fit flex-1 items-center justify-center whitespace-nowrap rounded-full border px-2 text-[13.5px] font-semibold ${on ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)] text-[#E3ECE9]'}`}>
          {say(label)}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------ the reading page ---- */

/** The top of a FRAME: the surah's name between two corners. */
export const FRAME = 'overflow-hidden rounded-[22px] border-2 border-[#C9A24D]';
export function SurahPlate({ name }: { name: string }) {
  return (
    <div className="relative flex h-[72px] items-center justify-center overflow-hidden border-b-2 border-[#C9A24D] bg-gradient-to-b from-[#06261F] to-[#0B3A2E]">
      <OrnateCorners className="w-[58px]" />
      <p lang="ar" dir="rtl" className="relative rounded-full border border-[#C9A24D] bg-[#06261F] px-8 text-[24px] leading-[2] text-white" style={{ fontFamily: QURAN_FONT }}>
        سُورَةُ {name}
      </p>
    </div>
  );
}

function PageView(c: ReaderContext & { translated: boolean }) {
  const { player, meta, verses, prefs, translated } = c;
  const { say, ar } = useSay();
  const surah = meta!.surahNumber;
  const pages = useMemo(() => pagesFor(surah, meta!.ayahCount), [surah, meta]);
  const indexOf = (a: number) => Math.max(0, pages.findIndex((p) => a >= p.from && a <= p.to));
  const [i, setI] = useState(() => indexOf(c.here));
  const current = useCurrentAyah(player);
  const inBismillah = useInBismillah(player);
  const page = pages[Math.min(i, pages.length - 1)];
  const [open, setOpen] = useState(true);
  const [menu, setMenu] = useState<number | null>(null);
  const paper = PAPER[prefs.pageStyle] ?? PAPER.cream;
  const shown = verses.slice(page.from - 1, page.to);
  const edition = prefs.translations[0] ?? 'en.sahih';
  const { map } = usePassage(surah, edition);
  const dir = editionDir(c.translationEditions, edition);
  const words = shown.reduce((n, v) => n + v.words.length, 0);
  useReading(surah, page.from, page.to, words, !player.isPlaying);

  // The page turns with the recitation, unless the reader is looking at another page.
  const was = useRef<number | null>(null);
  useEffect(() => {
    if (!player.isPlaying || !current) return;
    const before = was.current;
    was.current = current;
    if (before !== null && (before < page.from || before > page.to)) return;
    setI(indexOf(current));
    window.setTimeout(() => document.getElementById(`ayah-${current}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, player.isPlaying]);
  const first = useRef(true);
  useEffect(() => {
    setI(indexOf(c.here));
    was.current = null;
    if (c.here > 1) window.setTimeout(() => document.getElementById(`ayah-${c.here}`)?.scrollIntoView({ block: 'center' }), 60);
    else if (!first.current) window.scrollTo(0, 0);
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surah]);

  const turn = (d: 1 | -1) => {
    const n = i + d;
    if (n < 0) return surah > 1 && c.goTo(surah - 1, null);
    if (n >= pages.length) return surah < 114 && c.goTo(surah + 1, null);
    setI(n);
    if (!player.isPlaying) c.onFocusAyah(pages[n].from);
    window.scrollTo({ top: 0 });
  };
  const here = c.here >= page.from && c.here <= page.to ? c.here : page.from;
  const bismillah = page.from === 1 ? splitBasmala(verses[0]).basmala : [];
  const px = Math.round(27 * prefs.fontScale);
  const line = SPACING[prefs.lineSpacing] ?? SPACING[1];
  const small = Math.round(15.5 * prefs.fontScale);
  const btn = 'flex h-11 min-w-[104px] items-center justify-center gap-1.5 rounded-full border border-[#C9A24D]/60 bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)] px-3 text-[14.5px] font-semibold text-white active:scale-95 disabled:opacity-40';
  const lit = (v: QuranAyah) => prefs.showWordHighlight && v.ayahNumber === current && !inBismillah && player.clock.get().time > 0;
  const concealed = (v: QuranAyah) => prefs.memorize && prefs.memorizeHide && !c.revealed.has(v.ayahNumber);
  const onPage = current !== null && current >= page.from && current <= page.to;

  return (
    <>
      <Header
        back="/quran"
        title={translated ? say(['Quran Translation', 'ترجمة القرآن']) : ar ? `سورة ${meta!.nameArabic}` : meta!.nameTransliteration}
        sub={translated ? `${ar ? meta!.nameArabic : meta!.nameTransliteration} • ${say(['Ayah', 'الآيات'])} ${page.from} – ${page.to}` : `${say(['Surah', 'السورة'])} ${surah} • ${meta!.ayahCount} ${say(['Ayahs', 'آية'])}`}
        right={
          translated ? (
            <TranslationPick {...c}>
              <Languages className="h-5 w-5" aria-hidden="true" />
            </TranslationPick>
          ) : (
            <>
              <button type="button" aria-pressed={c.isMarked(here)} aria-label={say(['Bookmark', 'إشارة مرجعية'])} onClick={() => c.onBookmark(here)} className={ROUND}>
                <Bookmark className={`h-5 w-5 text-[#FACC15] ${c.isMarked(here) ? 'fill-current' : ''}`} aria-hidden="true" />
              </button>
              <QuranTextButton prefs={prefs} setPrefs={c.setPrefs} className={ROUND}>
                <Type className="h-5 w-5" aria-hidden="true" />
              </QuranTextButton>
              <button type="button" aria-label={say(['More', 'المزيد'])} onClick={c.onMore} className={ROUND}>
                <MoreVertical className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          )
        }
      />
      <div className="px-2.5">
        <div className={FRAME}>
        <SurahPlate name={meta!.nameArabic} />
        <div className={`px-4 pb-4 pt-3 ${paper.page}`}>
          {bismillah.length > 0 && (
            <p lang="ar" dir="rtl" className={`mb-1 rounded-xl text-center ${inBismillah ? paper.lit : ''}`} style={{ fontFamily: QURAN_FONT, fontSize: px, lineHeight: 2.4 }}>
              <QWords words={bismillah} />
            </p>
          )}
          {/* The Mushaf runs on, each number after the last word of its ayah. */}
          {!translated && (
            <p lang="ar" dir="rtl" className={`q-text q-flow ${prefs.fontScale > 1.15 ? 'text-center' : 'text-justify [text-align-last:center]'}`} style={{ fontFamily: QURAN_FONT, fontSize: px, lineHeight: line }}>
              {shown.map((v) => {
                const on = lit(v);
                return (
                  <Fragment key={v.ayahNumber}>
                    <span
                      id={`ayah-${v.ayahNumber}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => setMenu(v.ayahNumber)}
                      onKeyDown={(e) => e.key === 'Enter' && setMenu(v.ayahNumber)}
                      className={`cursor-pointer rounded-lg [-webkit-box-decoration-break:clone] [box-decoration-break:clone] ${on ? paper.lit : ''}`}
                    >
                      <span className={concealed(v) ? 'blur-md' : ''}>{on && player.wordTimings ? <LitWords ayah={v} player={player} lit={paper.word} /> : <QWords words={splitBasmala(v).rest} />}</span>
                      {prefs.showAyahNumber && <AyahEnd surah={surah} ayah={v.ayahNumber} className={paper.mark} />}
                    </span>{' '}
                  </Fragment>
                );
              })}
            </p>
          )}
          {translated && shown.map((v) => {
            const on = lit(v);
            return (
              <div key={v.ayahNumber} id={`ayah-${v.ayahNumber}`} className={`mb-3 border-b pb-3 last:mb-0 last:border-0 ${paper.line}`}>
                <button type="button" lang="ar" dir="rtl" onClick={() => setMenu(v.ayahNumber)} className={`q-text block w-full rounded-xl px-1.5 text-right ${on ? paper.lit : ''}`} style={{ fontFamily: QURAN_FONT, fontSize: px, lineHeight: line }}>
                  <span className={concealed(v) ? 'blur-md' : ''}>{on && player.wordTimings ? <LitWords ayah={v} player={player} lit={paper.word} /> : <QWords words={splitBasmala(v).rest} />}</span>
                  {prefs.showAyahNumber && <AyahEnd surah={surah} ayah={v.ayahNumber} className={paper.mark} />}
                </button>
                  <div className={`mt-1.5 flex items-start gap-2.5 rounded-xl px-3 py-2.5 leading-relaxed ${paper.strip}`} style={{ fontSize: small }}>
                    <span className="mt-0.5 rounded-md bg-[#15803D] px-1.5 text-[13px] font-bold text-white">{code(edition)}</span>
                    <p dir={dir} className="min-w-0 flex-1 text-start">
                      {map?.get(v.ayahNumber) ?? '…'}
                    </p>
                  </div>
              </div>
            );
          })}
          {!translated && prefs.showTranslation && (
            <section className={`${CARD} mt-3 px-3.5 py-3 text-white`}>
              <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2.5 text-start text-[16px] font-semibold">
                <BookOpen className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
                <span className="flex-1">
                  {say(['Translation', 'الترجمة'])} ({languageName(edition.split('.')[0])})
                </span>
                <ChevronDown className={`h-5 w-5 text-[#FACC15] transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {open && (
                <ol className="mt-2.5 space-y-2 leading-relaxed text-[#E3ECE9]" style={{ fontSize: small }} dir={dir}>
                  {shown.map((v) => (
                    <li key={v.ayahNumber} className="flex gap-2">
                      <span className="tabular-nums">{v.ayahNumber}.</span>
                      <span className="min-w-0 flex-1">{map?.get(v.ayahNumber) ?? '…'}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
          <p className="mt-3 text-center text-[13px] opacity-75">
            {say(['Page', 'صفحة'])} {page.page} • {say(['Juz', 'الجزء'])} {juzOf(surah, page.from)}
          </p>
        </div>
        </div>
      </div>
      <div className="h-[64px]" />
      <div className="fixed inset-x-0 bottom-[calc(66px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[640px] items-center justify-between gap-2 border-t border-[#C9A24D]/50 bg-[var(--ap-bg)] px-3 py-2">
        <button type="button" onClick={() => turn(-1)} disabled={i === 0 && surah === 1} className={btn}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {say(['Previous', 'السابق'])}
        </button>
        <button type="button" onClick={() => (player.isPlaying ? player.pause() : onPage && player.clock.get().time > 0 ? player.play() : page.from === 1 ? (player.seek(0), player.play()) : player.seekToAyah(page.from, true))} aria-label={player.isPlaying ? say(['Pause', 'إيقاف مؤقت']) : say(['Play this page', 'تشغيل هذه الصفحة'])} className="flex min-w-0 items-center gap-2 text-[13px] leading-tight text-white">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[var(--ap-on1)] to-[var(--ap-on2)]">
            {player.loading && !player.isPlaying ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : player.isPlaying ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="ms-0.5 h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" />}
          </span>
          <span className="text-center">
            {say(['Ayah', 'الآيات'])} <bdi className="whitespace-nowrap">{page.from}–{page.to}</bdi>
            <br />
            {say(['of', 'من'])} {meta!.ayahCount}
          </span>
        </button>
        <button type="button" onClick={() => turn(1)} disabled={i === pages.length - 1 && surah === 114} className={btn}>
          {say(['Next', 'التالي'])} <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {menu !== null && <AyahMenu {...c} ayah={menu} onClose={() => setMenu(null)} />}
    </>
  );
}

function LitWords({ ayah, player, lit }: { ayah: QuranAyah; player: ListenPlayer; lit: string }) {
  const current = useCurrentWord(player);
  return (
    <>
      {splitBasmala(ayah).rest.map((w, i) => (
        <span key={w.id}>
          {i > 0 && ' '}
          <span data-reciting={w.id === current || undefined} style={w.id === current ? litBox([w]) : undefined} className={w.id === current ? `q-lit ${lit}` : undefined}>
            <QWord w={w} />
          </span>
        </span>
      ))}
    </>
  );
}

function Translated({ c, title, quote = false, onOpen }: { c: ReaderContext; title: string; quote?: boolean; onOpen: () => void }) {
  const edition = c.prefs.translations[0] ?? 'en.sahih';
  const { map, error } = usePassage(c.meta!.surahNumber, edition);
  return (
    <section className={`${GOLD_CARD} mb-3 px-4 py-3`}>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-2.5 text-start text-[16.5px] font-semibold text-white">
        <BookOpen className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
        <span className="flex-1">{title}</span>
        <ChevronRight className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
      </button>
      <div className="mt-1.5 flex gap-2.5 leading-relaxed text-[#E9F0ED]" style={{ fontSize: Math.round(16 * c.prefs.fontScale) }}>
        {quote && <Quote className="h-5 w-5 shrink-0 rotate-180 fill-[#FACC15] text-[#FACC15]" aria-hidden="true" />}
        <p dir={editionDir(c.translationEditions, edition)} className="min-w-0 flex-1">
          {error ?? map?.get(c.here) ?? '…'}
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------ word by word ---- */

/** The word lit in the ayah: the one being recited, or the one that was tapped. */
export function useChosen(c: ReaderContext) {
  const meanings = useMeanings(c.meta!.surahNumber);
  const ayah = c.verses[c.here - 1];
  const groups = useMemo(() => (ayah ? groupsOf(ayah, meanings) : []), [ayah, meanings]);
  const current = useCurrentWord(c.player);
  const [picked, setPicked] = useState<{ ayah: number; at: number }>({ ayah: c.here, at: c.word });
  const playing = c.player.isPlaying ? groups.findIndex((g) => g.words.some((w) => w.id === current)) : -1;
  const chosen = picked.ayah === c.here ? Math.max(0, groups.findIndex((g) => picked.at >= g.position && picked.at < g.position + g.words.length)) : 0;
  return { ayah, groups, index: playing >= 0 ? playing : chosen, pick: (at: number) => setPicked({ ayah: c.here, at }) };
}

/** Latin letters of the ayah's words, when the source has one for each of them. */
export function useSpelling(c: ReaderContext) {
  const { map } = usePassage(c.meta!.surahNumber, TRANSLITERATION_EDITION);
  const t = map?.get(c.here)?.trim().split(/\s+/);
  const v = c.verses[c.here - 1];
  return t && v && t.length === splitBasmala(v).rest.length ? t : null;
}

export function WordRow({ c, groups, index, pick, big = true, meanings = true, end = false }: { c: ReaderContext; groups: ReturnType<typeof groupsOf>; index: number; pick: (n: number) => void; big?: boolean; meanings?: boolean; end?: boolean }) {
  const { ar } = useSay();
  const hidden = c.prefs.memorize && c.prefs.memorizeHide && !c.revealed.has(c.here);
  const px = Math.round((big ? (groups.length > 24 ? 25 : 30) : 25) * c.prefs.fontScale);
  return (
    <div dir="rtl" className="flex flex-wrap justify-center gap-x-1.5 gap-y-1">
      {groups.map((g, i) => {
        const on = i === index;
        return (
          <button
            key={g.position}
            type="button"
            aria-pressed={on}
            onClick={() => {
              if (hidden) return c.onReveal(c.here);
              pick(g.position);
              if (c.player.isPlaying && c.player.wordTimings) c.player.seekToWord(g.words[0].id);
            }}
            className="flex max-w-full flex-col items-center px-0.5"
          >
            <span lang="ar" data-reciting={(on && c.player.isPlaying) || undefined} className={`rounded-2xl border px-2.5 leading-[2.15] ${on ? ON : 'border-transparent text-white'} ${hidden ? 'blur-md' : ''}`} style={{ fontFamily: QURAN_FONT, fontSize: px }}>
              <QWords words={g.words} />
            </span>
            {meanings && !ar && g.meaning && (
              <span dir="ltr" style={{ fontSize: Math.round(13.5 * c.prefs.fontScale) }} className={`max-w-[11em] leading-snug ${on ? 'text-[#FDE68A]' : 'text-[#D5E2DE]'} ${hidden ? 'blur-md' : ''}`}>
                {g.meaning}
              </span>
            )}
          </button>
        );
      })}
      {end && (
        <span lang="ar" className="self-start leading-[2.15]" style={{ fontFamily: QURAN_FONT, fontSize: px }}>
          <AyahEnd surah={c.meta!.surahNumber} ayah={c.here} />
        </span>
      )}
    </div>
  );
}

function WordView(c: ReaderContext) {
  const { say, ar } = useSay();
  const { meta, prefs, setPrefs, player } = c;
  const { groups, index, pick } = useChosen(c);
  const spelling = useSpelling(c);
  const g = groups[index];
  const { info } = useWordInfo(meta!.surahNumber, c.here, g?.position ?? 1, g?.words[0].tokenCanonical);
  useReading(meta!.surahNumber, c.here, c.here, groups.length * 2, !player.isPlaying);
  return (
    <>
      <Header
        back={`/quran/${meta!.surahNumber}`}
        title={say(['Word-by-Word', 'كلمة بكلمة'])}
        sub={`${ar ? meta!.nameArabic : meta!.nameTransliteration} • ${say(['Ayah', 'الآية'])} ${c.here}`}
        right={
          <Link to="/my/quran" aria-label={say(['Quran settings', 'إعدادات القرآن'])} className={ROUND}>
            <Settings className="h-5 w-5" aria-hidden="true" />
          </Link>
        }
      />
      <div className="px-4">
        <div className="min-h-[140px] py-2">
          <WordRow c={c} groups={groups} index={index} pick={pick} />
        </div>
        <div className="mb-3 flex items-center gap-2" aria-hidden="true">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D4AF6A]/70" />
          <span className="h-2.5 w-2.5 rotate-45 border border-[#EAB93C]" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D4AF6A]/70" />
        </div>
        {g && (
          <section className={`${GOLD_CARD} mb-3 px-4 py-3`}>
            <button type="button" onClick={() => c.setView('meaning', { ayah: String(c.here), word: String(g.position) })} className="flex w-full items-center gap-2.5 text-start text-[16.5px] font-semibold text-white">
              <BookOpen className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
              <span className="flex-1">{say(['Word Meaning', 'معنى الكلمة'])}</span>
              <ChevronRight className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            </button>
            <div className="mt-1 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p dir="rtl" className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span lang="ar" dir="rtl" className="text-[27px] leading-[2.1] text-white" style={{ fontFamily: QURAN_FONT }}>
                    <QWords words={g.words} />
                  </span>
                  {!ar && spelling && <span dir="ltr" className="text-[15.5px] text-[#CFDDD8]">({spelling.slice(g.position - 1, g.position - 1 + g.words.length).join(' ')})</span>}
                </p>
                {ar
                  ? info && <p className="text-[16px] text-[#E9F0ED]">{[info.kind?.[1], info.root && `الجذر ${[...info.root].join(' ')}`].filter(Boolean).join(' • ')}</p>
                  : g.meaning && <p className="text-[16px] text-[#E9F0ED]">{g.meaning}</p>}
              </div>
              {info && <SayButton url={info.audio} />}
            </div>
          </section>
        )}
        <Translated c={c} title={say(['Ayah Translation', 'ترجمة الآية'])} quote onOpen={() => c.setView('translation', { ayah: String(c.here) })} />
        <Controls {...c} />
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          <TranslationPick {...c} className={tool()}>
            <Languages className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Translation', 'الترجمة'])}
          </TranslationPick>
          <button type="button" onClick={() => c.setView('tafsir', { ayah: String(c.here) })} className={tool()}>
            <Layers className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Tafsir', 'التفسير'])}
          </button>
          <SpeedButton prefs={prefs} setPrefs={setPrefs} />
          <button type="button" aria-pressed={prefs.repeat === 'ayah'} onClick={() => setPrefs({ repeat: prefs.repeat === 'ayah' ? 'none' : 'ayah' })} className={tool(prefs.repeat === 'ayah')}>
            <Repeat1 className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Repeat Ayah', 'كرّر الآية'])}
          </button>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------ ayah by ayah ---- */

function AyahView(c: ReaderContext) {
  const { say, ar } = useSay();
  const { meta, prefs, setPrefs, player } = c;
  const ayah = c.verses[c.here - 1];
  const tafsir = usePassage(meta!.surahNumber, prefs.tafsir);
  const { groups, index } = useChosen(c);
  const edition = c.tafsirEditions.find((e) => e.identifier === prefs.tafsir);
  const n = ayah?.textCanonical.length ?? 0;
  useReading(meta!.surahNumber, c.here, c.here, groups.length * 2, !player.isPlaying);
  if (!ayah) return null;
  return (
    <>
      <Header
        back={`/quran/${meta!.surahNumber}`}
        title={say(['Ayah-by-Ayah', 'آية بآية'])}
        sub={
          <>
            {ar ? meta!.nameArabic : meta!.nameTransliteration} • <bdi dir="ltr">{c.here} / {meta!.ayahCount}</bdi>
          </>
        }
        right={
          <button type="button" aria-label={say(['Repeat and range', 'التكرار والنطاق'])} onClick={c.onRange} className={ROUND}>
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        }
      />
      <div className="px-4">
        <div className="-mx-2 h-[104px] overflow-hidden rounded-t-2xl">
          <img src={kaaba} alt="" className="h-full w-full object-cover" />
        </div>
        <div className="relative -mx-2 -mt-3 rounded-2xl border-2 border-[#C9A24D]/80 bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)] px-3.5 pb-3 pt-4">
          <p lang="ar" dir="rtl" className="q-text mb-3 text-center text-white" style={{ fontFamily: QURAN_FONT, fontSize: Math.round((n > 260 ? 21 : n > 90 ? 25 : 31) * prefs.fontScale), lineHeight: 2.4 }}>
            {groups.map((g, i) => (
              <span key={g.position}>
                {i > 0 && ' '}
                <span style={i === index ? litBox(g.words) : undefined} className={player.isPlaying && prefs.showWordHighlight && player.wordTimings && i === index ? 'q-lit text-white [--q-bg:var(--ap-on2)]' : undefined}><QWords words={g.words} /></span>
              </span>
            ))}
            <AyahEnd surah={meta!.surahNumber} ayah={c.here} />
          </p>
          <Translated c={c} title={`${say(['Translation', 'الترجمة'])} (${languageName((prefs.translations[0] ?? 'en').split('.')[0])})`} onOpen={() => c.setView('translation', { ayah: String(c.here) })} />
          <section className={`${GOLD_CARD} px-4 py-3`}>
            <button type="button" onClick={() => c.setView('tafsir', { ayah: String(c.here) })} className="flex w-full items-center gap-2.5 text-start text-[16.5px] font-semibold text-white">
              <BookOpenText className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">
                {say(['Tafsir', 'التفسير'])} {edition && <span className="text-[14px] font-normal text-[#C3D4CE]">({editionName(edition, ar)})</span>}
              </span>
              <ChevronRight className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            </button>
            <p dir={editionDir(c.tafsirEditions, prefs.tafsir)} className="mt-1.5 line-clamp-3 text-[15px] leading-relaxed text-[#D5E2DE]">
              {tafsir.error ?? (tafsir.map ? tafsir.map.get(c.here) || say(['Explained together with the ayahs around it.', 'شُرحت مع الآيات المجاورة لها.']) : '…')}
            </p>
          </section>
        </div>
        <Controls {...c} />
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          <div className={tool()}>
            <span>{say(['Auto Play', 'تشغيل تلقائي'])}</span>
            <Toggle on={prefs.ayahAuto} onChange={(v) => setPrefs({ ayahAuto: v, mode: 'ayah' })} label={say(['Auto play the next ayah', 'تشغيل الآية التالية تلقائيًا'])} />
          </div>
          <div className={tool()}>
            <span>{say(['Repeat Ayah', 'كرّر الآية'])}</span>
            <Toggle on={prefs.repeat === 'ayah'} onChange={(v) => setPrefs({ repeat: v ? 'ayah' : 'none' })} label={say(['Repeat this ayah', 'كرّر هذه الآية'])} />
          </div>
          <label className={`relative ${tool()}`}>
            <span>{say(['Next Ayah', 'الآية التالية'])}</span>
            <span className="flex items-center gap-1 text-[#FDE68A]">
              {prefs.ayahPause ? say([`after ${prefs.ayahPause}s`, `بعد ${prefs.ayahPause} ث`]) : say(['at once', 'فورًا'])} <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </span>
            <select value={prefs.ayahPause} onChange={(e) => setPrefs({ ayahPause: Number(e.target.value), mode: 'ayah' })} aria-label={say(['Pause before the next ayah', 'مهلة قبل الآية التالية'])} className="absolute inset-0 h-full w-full opacity-0">
              {[0, 2, 3, 5, 10, 20].map((s) => (
                <option key={s} value={s}>
                  {s ? say([`after ${s} seconds`, `بعد ${s} ثوانٍ`]) : say(['at once', 'فورًا'])}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------ tafsir ---- */

function AyahFrame({ c, children }: { c: ReaderContext; children?: ReactNode }) {
  const v = c.verses[c.here - 1];
  return (
    <div className="relative mb-3 overflow-hidden rounded-2xl border-2 border-[#C9A24D]/80 bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)] px-5 pb-4 pt-12 text-center">
      <OrnateCorners className="w-[52px]" />
      <div className="relative">
        {children ?? (
          <p lang="ar" dir="rtl" className="text-white" style={{ fontFamily: QURAN_FONT, fontSize: Math.round((v.textCanonical.length > 200 ? 21 : 26) * c.prefs.fontScale), lineHeight: 2.4 }}>
            <QWords words={splitBasmala(v).rest} /><AyahEnd surah={c.meta!.surahNumber} ayah={c.here} />
          </p>
        )}
      </div>
    </div>
  );
}

/** Below an ayah's own screen: the ayah before and after. */
function AyahSteps(c: ReaderContext) {
  const { say } = useSay();
  const b = 'flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full border border-[color:var(--ap-line)] bg-[var(--ap-c1)] text-[15px] font-semibold text-white disabled:opacity-40';
  const go = (n: number) => {
    c.onFocusAyah(n);
    if (c.player.isPlaying) c.player.seekToAyah(n, true);
    window.scrollTo({ top: 0 });
  };
  return (
    <div className="mt-3 flex gap-3">
      <button type="button" disabled={c.here <= 1} onClick={() => go(c.here - 1)} className={b}>
        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {say(['Previous ayah', 'الآية السابقة'])}
      </button>
      <button type="button" disabled={c.here >= c.meta!.ayahCount} onClick={() => go(c.here + 1)} className={b}>
        {say(['Next ayah', 'الآية التالية'])} <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function TafsirView(c: ReaderContext) {
  const { say, ar, lang } = useSay();
  const { meta, prefs, setPrefs } = c;
  const brief = c.tafsirEditions.find((e) => e.identifier === `${lang}.mukhtasar`)?.identifier ?? 'en.mukhtasar';
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'tafsir' | 'brief' | 'tajweed' | 'sources'>(params.get('tab') === 'tajweed' ? 'tajweed' : 'tafsir');
  useEffect(() => setTab(params.get('tab') === 'tajweed' ? 'tajweed' : 'tafsir'), [params]);
  const id = tab === 'brief' ? brief : prefs.tafsir;
  const { map, error } = usePassage(meta!.surahNumber, tab === 'tafsir' || tab === 'brief' ? id : null);
  const edition = c.tafsirEditions.find((e) => e.identifier === id);
  const [language, setLanguage] = useState(ar ? 'ar' : prefs.tafsir.split('.')[0]);
  const languages = useMemo(() => [...new Set(c.tafsirEditions.map((e) => e.language))].sort((a, b) => languageName(a).localeCompare(languageName(b))), [c.tafsirEditions]);
  useReading(meta!.surahNumber, c.here, c.here, 30, !c.player.isPlaying);
  return (
    <>
      <Header
        back={`/quran/${meta!.surahNumber}`}
        title={say(['Tafsir (Explanation)', 'التفسير'])}
        sub={`${ar ? meta!.nameArabic : meta!.nameTransliteration} • ${say(['Ayah', 'الآية'])} ${c.here}`}
        right={
          <button type="button" aria-pressed={c.isMarked(c.here)} aria-label={say(['Bookmark', 'إشارة مرجعية'])} onClick={() => c.onBookmark(c.here)} className={ROUND}>
            <Bookmark className={`h-5 w-5 text-[#FACC15] ${c.isMarked(c.here) ? 'fill-current' : ''}`} aria-hidden="true" />
          </button>
        }
      />
      <div className="px-4">
        <AyahFrame c={c} />
        <Pills label={say(['Tafsir', 'التفسير'])} value={tab} onChange={setTab} items={[['tafsir', say(['Tafsir', 'التفسير'])], ['brief', say(['Summary', 'المختصر'])], ['tajweed', say(['Tajweed', 'التجويد'])], ['sources', say(['Sources', 'المصادر'])]]} />
        {tab === 'tajweed' ? (
          <TajweedTab surah={meta!.surahNumber} ayah={c.here} />
        ) : tab === 'sources' ? (
          <section className={`${GOLD_CARD} px-4 py-3`}>
            <label className="mb-2 block text-[15px] text-[#C3D4CE]">
              {say(['Language', 'اللغة'])}
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className={`${FIELD} mt-1`}>
                {languages.map((l) => (
                  <option key={l} value={l}>
                    {languageName(l)}
                  </option>
                ))}
              </select>
            </label>
            {c.tafsirEditions
              .filter((e) => e.language === language)
              .map((e) => (
                <button
                  key={e.identifier}
                  type="button"
                  onClick={() => {
                    setPrefs({ tafsir: e.identifier });
                    setTab('tafsir');
                  }}
                  className={`flex min-h-[50px] w-full items-center gap-3 border-b border-white/8 text-start text-[16px] last:border-0 ${e.identifier === prefs.tafsir ? 'text-[#FDE68A]' : 'text-white'}`}
                >
                  <BookOpen className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{editionName(e)}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ))}
          </section>
        ) : (
          <section className={`${GOLD_CARD} px-4 py-3.5`}>
            <h2 className="mb-2 flex items-center gap-2.5 border-b border-white/10 pb-2.5 text-[18px] font-bold text-white">
              <BookOpen className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" /> {edition ? editionName(edition) : say(['Tafsir', 'التفسير'])}
            </h2>
            <p dir={editionDir(c.tafsirEditions, id)} className="whitespace-pre-line text-[16.5px] leading-[1.75] text-[#E9F0ED]">
              {error ?? (map ? map.get(c.here) || say(['This tafsir explains this ayah together with the ayahs around it.', 'يشرح هذا التفسير الآية مع الآيات المجاورة لها.']) : '…')}
            </p>
            <p className="mt-3 text-[13px] text-[#9FB5AE]">{say(['Text from Qurani.ai', 'النص من Qurani.ai'])}</p>
          </section>
        )}
        <AyahSteps {...c} />
        <button type="button" onClick={() => c.player.seekToAyah(c.here, true)} className="mx-auto mt-3 flex h-11 items-center gap-2 rounded-full px-5 text-[15px] text-[#FDE68A]">
          <Headphones className="h-5 w-5" aria-hidden="true" /> {say(['Listen to this ayah', 'استمع إلى هذه الآية'])}
        </button>
      </div>
    </>
  );
}

/* ------------------------------------------------ word meaning ---- */

function MeaningView(c: ReaderContext) {
  const { say, ar } = useSay();
  const { meta } = c;
  const { groups, index, pick } = useChosen(c);
  const [tab, setTab] = useState<'word' | 'all' | 'root'>('word');
  const spelling = useSpelling(c);
  const g = groups[index];
  const { info, failed } = useWordInfo(meta!.surahNumber, c.here, g?.position ?? 1, g?.words[0].tokenCanonical);
  const root = useRootInfo(info?.root);
  const { map } = usePassage(meta!.surahNumber, c.prefs.translations[0] ?? 'en.sahih');
  const place = (loc: string) => {
    const [s, a] = loc.split(':').map(Number);
    const m = c.surahs[s - 1];
    return { s, a, label: `${ar ? m?.nameArabic : m?.nameTransliteration} ${s}:${a}` };
  };
  const forms = (root.data?.forms ?? []).filter((f) => f.text !== info?.text);
  const line = (label: Two, value: ReactNode) => (
    <Line label={<span className="font-semibold">{say(label)}</span>}>
      <span className="max-w-[60%] text-end text-[15.5px] text-[#E3ECE9]">{value}</span>
    </Line>
  );
  if (!g) return null;
  return (
    <>
      <Header
        back={`/quran/${meta!.surahNumber}?view=word&ayah=${c.here}`}
        title={say(['Word Meaning', 'معنى الكلمة'])}
        sub={`${ar ? meta!.nameArabic : meta!.nameTransliteration} • ${say(['Ayah', 'الآية'])} ${c.here}`}
        right={
          <button type="button" aria-pressed={c.isMarked(c.here)} aria-label={say(['Keep this ayah', 'احفظ هذه الآية'])} onClick={() => c.onBookmark(c.here)} className={ROUND}>
            <Heart className={`h-5 w-5 ${c.isMarked(c.here) ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" />
          </button>
        }
      />
      <div className="px-4">
        <AyahFrame c={c}>
          <WordRow c={c} groups={groups} index={index} pick={pick} big={false} meanings={false} />
          {!ar && <p className="mt-2 line-clamp-4 text-[15.5px] leading-relaxed text-[#E3ECE9]">{map?.get(c.here) ?? '…'}</p>}
        </AyahFrame>
        <Pills label={say(['Word', 'الكلمة'])} value={tab} onChange={setTab} items={[['word', say(['Word Analysis', 'تحليل الكلمة'])], ['all', say(['Vocabulary', 'المفردات'])], ['root', say(['Root', 'الجذر'])]]} />
        {tab === 'all' ? (
          <section className={`${GOLD_CARD} px-4 py-1`}>
            {groups.map((x) => (
              <button
                key={x.position}
                type="button"
                onClick={() => {
                  pick(x.position);
                  setTab('word');
                }}
                className="flex min-h-[58px] w-full items-center gap-3 border-b border-white/8 last:border-0"
              >
                <span className="min-w-0 flex-1 text-start text-[16px] text-[#E9F0ED]">{ar ? x.position : (x.meaning ?? '—')}</span>
                <span lang="ar" dir="rtl" className="text-[24px] leading-[2.1] text-white" style={{ fontFamily: QURAN_FONT }}>
                  <QWords words={x.words} />
                </span>
              </button>
            ))}
          </section>
        ) : (
          <>
            {tab === 'word' && (
              <section className={`${GOLD_CARD} mb-3 px-4 py-3`}>
                <div className="flex items-center gap-4 border-b border-white/10 pb-3">
                  <BookOpenText className="h-12 w-12 shrink-0 text-[#FACC15]" strokeWidth={1.3} aria-hidden="true" />
                  <div className="min-w-0 flex-1 text-center">
                    <p lang="ar" dir="rtl" className="text-[32px] leading-[2.1] text-white" style={{ fontFamily: QURAN_FONT }}>
                      <QWords words={g.words} />
                    </p>
                    {!ar && spelling && <p className="text-[16px] text-[#CFDDD8]">{spelling.slice(g.position - 1, g.position - 1 + g.words.length).join(' ')}</p>}
                  </div>
                  {info ? <SayButton url={info.audio} /> : <span className="w-12" />}
                </div>
                {!ar && g.meaning && line(['Meaning', 'المعنى'], g.meaning)}
                {info?.root &&
                  line(
                    ['Root Letters', 'حروف الجذر'],
                    <>
                      <bdi lang="ar" className="text-[19px]">{[...info.root].join(' ')}</bdi> {!ar && <bdi>({latinRoot(info.root)})</bdi>}
                    </>,
                  )}
                {info?.kind && line(['Word Type', 'نوع الكلمة'], ar ? info.kind[1] : <>{info.kind[0]} <bdi lang="ar">({info.kind[1]})</bdi></>)}
                {info && info.features.length > 0 && line(['Form', 'الصيغة'], info.features.map((f) => f[ar ? 1 : 0]).join(ar ? '، ' : ', '))}
                {info?.pattern && line(['Pattern', 'الوزن'], <bdi lang="ar" className="text-[19px]">{info.pattern}</bdi>)}
                {root.data && (
                  <button type="button" onClick={() => setTab('root')} className="flex min-h-[52px] w-full items-center gap-3 text-start text-[16px] text-white">
                    <span className="flex-1 font-semibold">{say(['Root in the Quran', 'ورود الجذر في القرآن'])}</span>
                    {say([`${root.data.total} times`, `${root.data.total} مرة`])} <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
                {failed && <p className="py-2 text-[15px] text-[#C3D4CE]">{say(['The analysis of this word is not available right now.', 'تحليل هذه الكلمة غير متاح الآن.'])}</p>}
              </section>
            )}
            {tab === 'root' && !info?.root && (
              <p className={`${CARD} mb-3 px-4 py-5 text-[16px] text-[#D5E2DE]`}>{info ? say(['No root is given for this word.', 'لا يُذكر جذر لهذه الكلمة.']) : failed ? say(['Not available right now.', 'غير متاح الآن.']) : '…'}</p>
            )}
            {root.data && forms.length > 0 && (
              <section className={`${GOLD_CARD} mb-3 px-4 py-3`}>
                <h2 className="mb-2.5 flex items-center gap-2.5 text-[17px] font-bold text-white">
                  <Layers className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Other Forms from Same Root', 'كلمات أخرى من الجذر نفسه'])}
                </h2>
                <div className="grid grid-cols-3 gap-2.5">
                  {forms.slice(0, tab === 'root' ? 24 : 3).map((f) => {
                    const p = place(f.location);
                    return (
                      <button key={f.location} type="button" onClick={() => c.goTo(p.s, p.a)} className={`${CARD} flex min-w-0 flex-col items-center px-1 pb-2`}>
                        <span lang="ar" dir="rtl" className="text-[23px] leading-[2.1] text-white" style={{ fontFamily: QURAN_FONT }}>
                          {f.text}
                        </span>
                        <span className="w-full truncate text-center text-[13px] text-[#C3D4CE]">{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
            {tab === 'root' && root.data && (
              <section className={`${GOLD_CARD} px-4 py-3`}>
                <h2 className="text-[17px] font-bold text-white">
                  <bdi lang="ar">{[...root.data.root].join(' ')}</bdi> {!ar && <bdi>({latinRoot(root.data.root)})</bdi>} — {say([`${root.data.total} times in ${root.data.surahs} surahs`, `${root.data.total} مرة في ${root.data.surahs} سورة`])}
                </h2>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {root.data.places.map((l) => {
                    const p = place(l);
                    return (
                      <button key={l} type="button" onClick={() => c.goTo(p.s, p.a)} className="rounded-full border border-[color:var(--ap-line)] px-3 py-1.5 text-[14px] text-[#E3ECE9]">
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                {root.data.total > root.data.places.length && <p className="mt-2 text-[14px] text-[#9FB5AE]">{say([`The first ${root.data.places.length} are shown.`, `تظهر أول ${root.data.places.length}.`])}</p>}
              </section>
            )}
          </>
        )}
        <p className="mt-3 text-[13px] leading-relaxed text-[#9FB5AE]">{say(['Word meanings: GlobalQuran. Roots, grammar and word recordings: Qurani.ai. Arabic: our verified text.', 'الجذور والإعراب وتسجيل الكلمات: Qurani.ai. النص العربي: نصنا المدقَّق.'])}</p>
        <AyahSteps {...c} />
      </div>
    </>
  );
}
