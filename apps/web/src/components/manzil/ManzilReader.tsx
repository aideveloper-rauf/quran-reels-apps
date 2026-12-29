/** The Manzil page's text: the passages with the recited word in gold, and the meaning and tafsir of one ayah. */
import { useEffect, useRef, type ReactNode } from 'react';
import { BookOpenText, ChevronDown, Languages, Layers, type LucideIcon } from 'lucide-react';
import type { DiscoverEdition, QuranAyah } from '@quran-reels/shared-types';
import { EditionPicker } from '../quran-text/EditionPicker.tsx';
import { GREEN } from '../site/Board.tsx';
import { centerAyah, languageName, QURAN_FONT, useBasmalaWords, usePassage } from '../listen/ReaderPanel.tsx';
import { arabicNumber } from '../listen/listenData.ts';
import { useCurrentAyah, useCurrentWord, useInBismillah, type ListenPlayer } from '../listen/useListenPlayer.ts';
import { AyahEnd, QWord, WithEnd } from '../quran-text/QuranWords.tsx';
import type { ManzilSurah } from './manzil.ts';

/** The page's first Arabic size; the other texts are measured against it. */
const BASE_SIZE = 28;
const isRtl = (edition: string) => /^(ar|ur|fa|ps|sd|ug|dv|ku|he)\./.test(edition);

interface TextProps {
  m: ManzilSurah;
  verses: QuranAyah[];
  bismillah: string | null;
  size: number;
  /** Show every ayah's translation under it, in this edition. */
  inline: string | null;
  full: boolean;
  /** An ayah was clicked; `word` is 0 for its number. */
  onAyah: (ayah: number, word: number) => void;
}

/** A click on a word recites from it, or from its ayah where words have no times. */
function Ayah({ ayah, skip, lit, word, onAyah, children }: { ayah: QuranAyah; skip: number; lit: boolean; word: number | null; onAyah: TextProps['onAyah']; children?: ReactNode }) {
  return (
    <>
      <span data-ayah={ayah.ayahNumber} className={`transition-colors ${lit && word === null ? 'text-[#FACC15]' : ''}`}>
        {!ayah.words?.length && ayah.textCanonical}
        <WithEnd words={ayah.words.length
          ? ayah.words.slice(skip).map((w) => (
              <span key={w.id}>
                <span
                  onClick={() => onAyah(ayah.ayahNumber, w.id)}
                  data-reciting={(lit && w.id === word) || undefined}
                  className={`cursor-pointer transition-colors duration-100 hover:text-[#FDE68A] ${lit && w.id === word ? 'text-[#FACC15] [text-shadow:0_0_18px_rgba(250,204,21,0.55)]' : ''}`}
                >
                  <QWord w={w} />
                </span>{' '}
              </span>
            ))
          : []}>
        <button type="button" onClick={() => onAyah(ayah.ayahNumber, 0)} aria-label={`Play from ayah ${ayah.ayahNumber}`} className="mx-1 text-[#E9C46A] hover:text-[#FDE68A]">
          <AyahEnd surah={ayah.surahNumber} ayah={ayah.ayahNumber} className="" />
        </button>
        </WithEnd>{' '}
      </span>
      {children}
    </>
  );
}

function Text({ m, verses, bismillah, size, inline, full, onAyah, current, word, inBismillah }: TextProps & { current: number | null; word: number | null; inBismillah: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const scrolledAt = useRef(0);
  const opening = useBasmalaWords(verses, m.ranges[0][0] === 1 ? bismillah : null, m.surah);
  const { map } = usePassage(m.surah, inline);
  useEffect(() => {
    if (current !== null && Date.now() - scrolledAt.current > 4000) centerAyah(box.current, current);
  }, [current]);
  // The recited word stays in sight inside an ayah taller than the pane.
  useEffect(() => {
    const el = word !== null && Date.now() - scrolledAt.current > 4000 && box.current?.querySelector('[data-reciting]');
    if (!el || !box.current) return;
    const a = el.getBoundingClientRect();
    const b = box.current.getBoundingClientRect();
    if (a.top < b.top + 8 || a.bottom > b.bottom - 8) box.current.scrollBy({ top: a.top - b.top - b.height / 3, behavior: 'smooth' });
  }, [word]);
  useEffect(() => {
    box.current?.scrollTo({ top: 0 }); // not returned: newer browsers give a promise
  }, [m]);
  const touched = () => {
    scrolledAt.current = Date.now();
  };
  const by = new Map(verses.map((v) => [v.ayahNumber, v]));
  const opensLit = inBismillah || opening.some((w) => w.id === word);
  return (
    <div
      ref={box}
      onWheel={touched}
      onTouchMove={touched}
      tabIndex={0}
      role="region"
      aria-label="Ayahs"
      className={`relative flex flex-col overflow-y-auto px-4 py-4 outline-none [scrollbar-color:rgba(233,196,106,0.5)_transparent] [scrollbar-width:thin] focus-visible:ring-1 focus-visible:ring-[#E9C46A]/60 sm:px-6 md:ms-[28%] md:pe-10 ${
        full ? 'min-h-[40vh] flex-1' : 'max-h-[52vh] min-h-[240px] md:h-[330px] md:max-h-none md:flex-auto'
      }`}
    >
      <div lang="ar" dir="rtl" className="my-auto text-center leading-[2.35] text-[#F5F1E8]" style={{ fontFamily: QURAN_FONT, fontSize: size }}>
        {opening.length > 0 && (
          <p className={opensLit && word === null ? 'text-[#FACC15]' : 'text-[#F5E6BE]'}>
            {opening.map((w) => (
              <span key={w.id} data-reciting={w.id === word || undefined} className={w.id === word ? 'text-[#FACC15]' : ''}>
                <QWord w={w} />{' '}
              </span>
            ))}
          </p>
        )}
        {m.ranges.map(([from, to], i) => (
          <div key={from}>
            {i > 0 && <div className="mx-auto my-2 h-px w-1/2 bg-gradient-to-r from-transparent via-[#D4AF6A]/70 to-transparent" />}
            {Array.from({ length: to - from + 1 }, (_, k) => by.get(from + k))
              .filter((v): v is QuranAyah => Boolean(v))
              .map((v) => (
                <Ayah key={v.ayahNumber} ayah={v} skip={v.ayahNumber === 1 ? opening.length : 0} lit={v.ayahNumber === current && !opensLit} word={word} onAyah={onAyah}>
                  {inline && map?.get(v.ayahNumber) && (
                    <span dir={isRtl(inline) ? 'rtl' : 'ltr'} lang={inline.slice(0, 2)} data-no-translate className={`mb-3 block text-center leading-relaxed text-[#C8D2DC] ${isRtl(inline) ? '' : 'font-sans'}`} style={{ fontSize: Math.round(((isRtl(inline) ? 17 : 15) * size) / BASE_SIZE) }}>
                      {map.get(v.ayahNumber)}
                    </span>
                  )}
                </Ayah>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function PlayingText({ player, ...p }: TextProps & { player: ListenPlayer }) {
  return <Text {...p} current={useCurrentAyah(player)} word={useCurrentWord(player)} inBismillah={useInBismillah(player)} />;
}
/** `player` is null until this surah's recording is loaded. */
export function ManzilText({ player, ...p }: TextProps & { player: ListenPlayer | null }) {
  return player ? <PlayingText {...p} player={player} /> : <Text {...p} current={null} word={null} inBismillah={false} />;
}

interface MeaningProps {
  surah: number;
  ayah: number;
  /** The Arabic size chosen on the page; the translation and tafsir grow with it. */
  size: number;
  showTranslation: boolean;
  showTafsir: boolean;
  translation: string;
  tafsir: string;
  translations: DiscoverEdition[];
  tafsirs: DiscoverEdition[];
  onTranslation: (id: string) => void;
  onTafsir: (id: string) => void;
  onShowTafsir: () => void;
  /** Full screen: the lists open outside the card, so they are left out. */
  bare: boolean;
}

function Picker({ kind, icon: Icon, label, value, editions, onChange }: { kind: 'translation' | 'tafsir'; icon: LucideIcon; label: string; value: string; editions: DiscoverEdition[]; onChange: (id: string) => void }) {
  const now = editions.find((e) => e.identifier === value);
  return (
    <div className="min-w-0 flex-1 basis-[240px]">
      <EditionPicker
        kind={kind} value={value} editions={editions} onPick={onChange}
        className="flex h-10 w-full min-w-0 items-center gap-2 rounded-xl border border-white/15 bg-[#0B1A26] px-3 text-sm text-white transition hover:border-[#D4AF6A]/60 focus:outline-none focus-visible:border-[#D4AF6A]"
      >
        <Icon className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
        <span className="shrink-0 text-[#C8D2DC]">{label}</span>
        <span data-no-translate className="min-w-0 flex-1 truncate text-start">{now ? `${languageName(now.language)} – ${now.englishName}` : value}</span>
        <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
      </EditionPicker>
    </div>
  );
}

function Meaning({ surah, ayah, size, showTranslation, showTafsir, translation, tafsir, translations, tafsirs, onTranslation, onTafsir, onShowTafsir, bare }: MeaningProps) {
  const t = usePassage(surah, showTranslation ? translation : null);
  const x = usePassage(surah, showTafsir ? tafsir : null);
  const ref = <bdi data-no-translate className="tabular-nums">{surah}:{ayah}</bdi>;
  return (
    <div className="relative flex flex-col gap-3 border-t border-white/10 bg-[#071723]/80 px-3 py-3 sm:px-5">
      {showTranslation && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-[#34D399]/40 bg-[#10B981]/15 px-3 py-1 text-[15px] font-medium text-[#34D399]">
            <Languages className="h-4 w-4" aria-hidden="true" /> <span>Translation</span> {ref}
          </span>
          {t.error ? (
            <p className="text-sm text-rose-200">{t.error}</p>
          ) : (
            <p data-no-translate dir={isRtl(translation) ? 'rtl' : 'ltr'} lang={translation.slice(0, 2)} className="max-h-[7.5em] min-w-0 flex-1 overflow-y-auto pt-0.5 leading-relaxed text-[#F1F5F9]" style={{ fontSize: Math.round((16 * size) / BASE_SIZE) }}>
              {t.map ? t.map.get(ayah) || '—' : '…'}
            </p>
          )}
        </div>
      )}
      {showTafsir && (
        <div className="rounded-xl border border-[#E0B44C]/40 bg-[#0B1A26] p-3">
          <p className="mb-1.5 flex items-center gap-2 text-[15px] font-medium text-[#F5D27A]">
            <Layers className="h-4 w-4" aria-hidden="true" /> <span>Tafsir</span> {ref}
          </p>
          {x.error ? (
            <p className="text-sm text-rose-200">{x.error}</p>
          ) : !x.map ? (
            <p className="text-sm text-[#9FB0C2]">Loading tafsir…</p>
          ) : x.map.get(ayah) ? (
            <p data-no-translate dir={isRtl(tafsir) ? 'rtl' : 'ltr'} lang={tafsir.slice(0, 2)} className="max-h-[260px] overflow-y-auto whitespace-pre-line leading-relaxed text-[#D5DCE6]" style={{ fontSize: Math.round((15 * size) / BASE_SIZE) }}>
              {x.map.get(ayah)}
            </p>
          ) : (
            <p className="text-sm text-[#C8D2DC]">This edition explains this ayah together with the ayahs around it — see the neighbouring ayahs.</p>
          )}
        </div>
      )}
      {!bare && (
        <div className="flex flex-wrap gap-3">
          <Picker kind="translation" icon={BookOpenText} label="Translation:" value={translation} editions={translations} onChange={onTranslation} />
          <Picker kind="tafsir" icon={Layers} label="Tafsir:" value={tafsir} editions={tafsirs} onChange={onTafsir} />
          <button
            type="button" onClick={onShowTafsir} aria-expanded={showTafsir}
            className={`flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold text-white max-sm:w-full ${showTafsir ? 'border-[#E0B44C]/80 bg-[#E0B44C]/20' : GREEN}`}
          >
            <Layers className="h-4.5 w-4.5" aria-hidden="true" /> <span>{showTafsir ? 'Hide Tafsir' : 'View Tafsir'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function PlayingMeaning({ player, ...p }: MeaningProps & { player: ListenPlayer }) {
  return <Meaning {...p} ayah={useCurrentAyah(player) ?? p.ayah} />;
}
/** Of the recited ayah, or before playing of the one chosen on the page. */
export function ManzilMeaning({ player, ...p }: MeaningProps & { player: ListenPlayer | null }) {
  return player ? <PlayingMeaning {...p} player={player} /> : <Meaning {...p} />;
}
