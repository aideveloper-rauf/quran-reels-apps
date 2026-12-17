/** Daily Adhkar, Dua Library, one dua and the Manzil on the phone (app design 11). Same content, player and progress as the computer pages. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, BookOpenText, CircleDot, HandHeart, HeartPulse, LayoutGrid, ShieldCheck, Sparkles, SunMoon, Check, CircleCheck, Clock, Download, Headphones, Heart, History, List, ListOrdered, Moon, MoreHorizontal, Pause, Play, Repeat, Search, Share2, SkipBack, SkipForward, Star, Sun, Target, type LucideIcon } from 'lucide-react';
import { ADHKAR_TILES, DAILY_SETS, shareDua, TasbeehCounter, useDoneLog, useFavourites } from '../../pages/DuasPages.tsx';
import { CATEGORIES, matches } from '../../pages/DuaLibraryPage.tsx';
import { ChapterPicker, HISN_CREDIT, HISN_SETS, HISN_URL, previewArabic, useHisn } from '../adhkar/hisn.tsx';
import { DuaWords, PlayButton, SourceLine, titleOf, useMeaningLanguage, useRecited, type Player } from '../duas/DuaReader.tsx';
import { duaOfTheDay, HISN_ID_BASE, MEANINGS, useDuaLibrary, useMeanings, type LibraryDua } from '../duas/library.ts';
import { REPEATS, useDuaPlayer } from '../duas/useDuaPlayer.ts';
import { Failed, Loading, useLocalState } from '../site/PageKit.tsx';
import { setPageSeo } from '../../seo.ts';
import { useLang } from '../../site/lang.ts';
import duaHands from '../../assets/app/duahands.webp';
import eveningArt from '../../assets/app/evening.webp';
import lanternsArt from '../../assets/app/lanterns.webp';
import manzilBook from '../../assets/app/manzil.webp';
import morningArt from '../../assets/app/morning.webp';
import salahArt from '../../assets/app/salah.webp';
import sleepArt from '../../assets/app/sleep.webp';
import sunrise from '../../assets/app/sunrise.webp';
import moonlit from '../../assets/app/moonlit.webp';
import { Snippet } from './Mine.tsx';
import { Tasbih } from './Tasbih.tsx';
import { Bar, BottomBar, CARD, Empty, FIELD, GOLD, GOLD_CARD, Header, Heading, Hero, ON, PicRow, Pills, PlayDot, ROUND, Row, Screen, SearchLink, Sheet, Star as StarNo, Tiles, useSay, type Two } from './ui.tsx';

/** The tiles carry an English label and an Arabic one. */
/** A dhikr that is a passage of the Quran is shown by the beginning of its first ayah, from our own text. */
const ayahOf = (d: LibraryDua) => {
  const q = d.quran?.[0]?.[0];
  return q && !q.w ? { surah: q.s, ayah: q.a } : null;
};
const two = (t: { label: string; arabic?: string }): Two => [t.label, t.arabic ?? t.label];
const CAT_AR: Record<string, string> = {
  all: 'جميع الأدعية', quranic: 'أدعية قرآنية', daily: 'الحياة اليومية', worship: 'العبادات', family: 'الأسرة والمنزل', health: 'الصحة والشفاء', protection: 'الحفظ والأمان', travel: 'السفر', forgiveness: 'الاستغفار والتوبة', rizq: 'الرزق', guidance: 'العلم والهداية', others: 'متنوعة',
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function useMeaning() {
  const [lang, setLang] = useMeaningLanguage();
  return { lang, setLang, of: useMeanings(lang) };
}

/* ------------------------------------------------ one dua ---- */

type Tab = 'meaning' | 'reference' | 'related';
interface DetailProps {
  dua: LibraryDua;
  player: Player;
  list: LibraryDua[];
  onStep: (by: 1 | -1) => void;
  onPick: (d: LibraryDua) => void;
  onBack: () => void;
  related?: LibraryDua[];
  /** Counting the repetitions of a dhikr. */
  count?: ReactNode;
  heading?: string;
}
/** Cream page with a gold frame; the Quran passages and the recited word in colours that can be read on it. */
const PAPER =
  'relative rounded-[22px] border-[3px] border-double border-[#C9962F] bg-gradient-to-b from-[#FFF9E8] to-[#F8E9C4] px-4 py-5 text-center text-[#1D1A12] shadow-[0_0_26px_rgba(233,196,106,0.25)] [&_[data-reciting]]:!bg-[#10B981]/20 [&_[data-reciting]]:!text-[#047857] [&_[data-reciting]]:![text-shadow:none] [&_span[title]]:!text-[#0B5C45] [&_span[aria-label]]:!border-[#B07A1E] [&_span[aria-label]]:!text-[#7A5310]';

export function DuaDetail({ dua, player, list, onStep, onPick, onBack, related = [], count, heading }: DetailProps) {
  const { say, ar } = useSay();
  const { isFav, toggle } = useFavourites();
  const meaning = useMeaning();
  const m = meaning.of(dua);
  const [tab, setTab] = useState<Tab>('meaning');
  const [sheet, setSheet] = useState(false);
  const on = player.isOn(dua);
  const word = useRecited(dua, on && player.playing ? player.el : null);
  const at = list.findIndex((d) => d.id === dua.id);
  const saved = isFav(dua);
  const repeatText = (r: number) => (r === 0 ? say(['Until stopped', 'حتى الإيقاف']) : r === -1 ? say(['Play all in turn', 'تشغيل الكل بالتتابع']) : `${r}×`);
  const ctl = 'flex h-12 w-12 items-center justify-center rounded-full text-white active:bg-white/10';
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          onBack={onBack}
          title={heading ?? say(['Dua Details', 'تفاصيل الدعاء'])}
          sub={titleOf(dua, ar)}
          right={
            <button type="button" aria-pressed={saved} aria-label={saved ? say(['Remove from favourites', 'أزل من المفضلة']) : say(['Save to favourites', 'أضف إلى المفضلة'])} onClick={() => toggle(dua)} className={ROUND}>
              <Heart className={`h-5 w-5 ${saved ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <article className={PAPER}>
        <p lang="ar" dir="rtl" className="font-quran leading-[2.1]" style={{ fontSize: dua.arabic.length > 420 ? 21 : dua.arabic.length > 180 ? 24 : 29 }}>
          <DuaWords dua={dua} word={word} />
        </p>
        {dua.transliteration && !ar && <p className="mt-3 whitespace-pre-line border-t border-[#C9962F]/40 pt-3 text-[15px] italic leading-relaxed text-[#4A3B17]">{dua.transliteration}</p>}
        {m && (
          <p lang={m.lang} dir={m.rtl ? 'rtl' : 'ltr'} className="mt-3 whitespace-pre-line border-t border-[#C9962F]/40 pt-3 text-[16px] leading-relaxed text-[#2A2415]">
            {m.text}
          </p>
        )}
      </article>

      {dua.audio ? (
        <section aria-label={say(['Player', 'المشغّل'])} className={`${GOLD_CARD} mt-3 px-3 py-2.5`}>
          <div dir="ltr" className="flex items-center gap-2.5 text-[13.5px] tabular-nums text-[#D5E2DE]">
            <span>{clock(on ? player.time : 0)}</span>
            <input type="range" min={0} max={player.duration || 1} step={0.05} value={on ? player.time : 0} disabled={!on || !player.duration} onChange={(e) => player.seek(Number(e.target.value))} aria-label={say(['Position', 'الموضع'])} className="h-8 min-w-0 flex-1 accent-[var(--ap-on1)]" />
            <span>{on && player.duration ? clock(player.duration) : '-:--'}</span>
          </div>
          <div className="flex items-center justify-between">
            <button type="button" aria-label={`${say(['Repeat', 'التكرار'])}: ${repeatText(player.repeat)}`} onClick={() => player.setRepeat(REPEATS[(REPEATS.indexOf(player.repeat as 1) + 1) % REPEATS.length])} className={`${ctl} relative ${player.repeat !== 1 ? '!text-[#FACC15]' : ''}`}>
              <Repeat className="h-6 w-6" aria-hidden="true" />
              <span className="absolute -bottom-0.5 text-[11px] font-bold">{player.repeat === 0 ? '∞' : player.repeat === -1 ? say(['all', 'الكل']) : player.repeat}</span>
            </button>
            <button type="button" aria-label={say(['Previous', 'السابق'])} disabled={list.length < 2} onClick={() => onStep(-1)} className={ctl}>
              <SkipBack className="h-7 w-7 fill-current rtl:-scale-x-100" aria-hidden="true" />
            </button>
            <PlayButton dua={dua} player={player} size="lg" />
            <button type="button" aria-label={say(['Next', 'التالي'])} disabled={list.length < 2} onClick={() => onStep(1)} className={ctl}>
              <SkipForward className="h-7 w-7 fill-current rtl:-scale-x-100" aria-hidden="true" />
            </button>
            <button type="button" aria-label={say(['The list', 'القائمة'])} onClick={() => setSheet(true)} className={ctl}>
              <List className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
          {player.failed && on && <p role="alert" className="pb-1 text-center text-[14px] text-rose-200">{say(['The recitation could not be played. Please check your connection.', 'تعذّر تشغيل التلاوة. تحقق من الاتصال.'])}</p>}
        </section>
      ) : (
        <p className={`${CARD} mt-3 px-4 py-3 text-center text-[14.5px] text-[#D5E2DE]`}>{say(['There is no recitation of this dua yet.', 'لا توجد تلاوة لهذا الدعاء بعد.'])}</p>
      )}
      {count}

      <div className="mt-3">
        <Pills<Tab> label={say(['About this dua', 'عن هذا الدعاء'])} value={tab} onChange={setTab} items={[['meaning', say(['Meaning', 'المعنى'])], ['reference', say(['Reference', 'المصدر'])], ['related', say(['Related', 'ذات صلة'])]]} />
      </div>
      {tab === 'meaning' && (
        <section className={`${CARD} px-4 py-3.5`}>
          <label className="block text-[15px] text-white">
            {say(['Language of the meaning', 'لغة المعنى'])}
            <select value={meaning.lang} onChange={(e) => meaning.setLang(e.target.value)} className={`${FIELD} mt-1.5`}>
              {MEANINGS.map((x) => (
                <option key={x.code} value={x.code}>
                  {x.label}
                </option>
              ))}
              <option value="off">{say(['Hide', 'إخفاء'])}</option>
            </select>
          </label>
          {m?.by && <p className="mt-2.5 text-[14.5px] text-[#C3D4CE]">{m.by}{m.whole && ` · ${say(['Meaning of the whole verse', 'معنى الآية كاملة'])}`}</p>}
          {(m?.englishOnly || (!m && meaning.lang !== 'off' && dua.hisn)) && <p className="mt-2.5 text-[14.5px] text-[#C3D4CE]">{say(['Hisn al-Muslim is available to us in Arabic and English only.', 'حصن المسلم متوفر لدينا بالعربية والإنجليزية فقط.'])}</p>}
        </section>
      )}
      {tab === 'reference' && (
        <section className={`${CARD} px-4 py-3.5 text-[16px] leading-relaxed text-white`}>
          <p className="flex items-center gap-2.5">
            <BookOpenText className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" /> <SourceLine dua={dua} />
          </p>
          <p className="mt-2 text-[14px] text-[#C3D4CE]">{dua.hisn ? say([HISN_CREDIT, 'حصن المسلم لسعيد بن علي بن وهف القحطاني رحمه الله: النص والترجمة والصوت من HisnMuslim.com، وآيات القرآن من نصنا الموثّق.']) : say(['From the Quran: our verified text, recited by Mishary Rashid Alafasy.', 'من القرآن الكريم: نصنا الموثّق، بتلاوة مشاري راشد العفاسي.'])}</p>
        </section>
      )}
      {tab === 'related' && (related.length ? related.slice(0, 8).map((d) => <DuaRow key={d.id} dua={d} player={player} onOpen={() => onPick(d)} />) : <Empty icon={BookOpenText}>{say(['Nothing more on this subject.', 'لا مزيد في هذا الموضوع.'])}</Empty>)}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => toggle(dua)} className="flex h-[52px] items-center justify-center gap-2 rounded-full border border-[#FACC15]/70 text-[15.5px] font-semibold text-[#FFE27A]">
          <Heart className={`h-5 w-5 ${saved ? 'fill-current' : ''}`} aria-hidden="true" /> {saved ? say(['Saved', 'محفوظ']) : say(['Save', 'حفظ'])}
        </button>
        <button type="button" onClick={() => void shareDua({ ...dua, title: titleOf(dua, ar), arabic: previewArabic(dua.arabic) })} className="flex h-[52px] items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] text-[15.5px] font-bold text-[#1A1405]">
          <Share2 className="h-5 w-5" aria-hidden="true" /> {say(['Share', 'مشاركة'])}
        </button>
      </div>
      {sheet && (
        <Sheet title={`${at + 1} / ${list.length}`} onClose={() => setSheet(false)}>
          {list.map((d, i) => (
            <button
              key={d.id}
              type="button"
              aria-current={d.id === dua.id || undefined}
              onClick={() => {
                onPick(d);
                setSheet(false);
              }}
              className={`mb-1.5 flex min-h-[52px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-start ${d.id === dua.id ? ON : 'border-white/10 text-white'}`}
            >
              <span className="w-7 text-center text-[15px] tabular-nums text-[#FDE68A]">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{titleOf(d, ar)}</span>
                <span lang="ar" dir="rtl" className="font-quran block truncate text-start text-[16px] leading-[1.8] text-[#D5E2DE]">{previewArabic(d.arabic)}</span>
              </span>
            </button>
          ))}
        </Sheet>
      )}
    </Screen>
  );
}

/** A dua in a list: play, its name and the beginning of its Arabic. */
function DuaRow({ dua, player, onOpen }: { dua: LibraryDua; player: Player; onOpen: () => void }) {
  const { ar } = useSay();
  return (
    <div className={`${CARD} mb-2 flex items-center gap-3 px-3 py-2`}>
      {dua.audio ? <PlayButton dua={dua} player={player} size="md" /> : <BookOpenText className="mx-2.5 h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" />}
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 py-1 text-start">
        <span className="line-clamp-2 text-[15.5px] font-semibold leading-snug text-white">
          {titleOf(dua, ar)}
          {dua.part && <bdi dir="ltr" className="text-[13px] font-normal text-[#C3D4CE]"> ({dua.part[0]}/{dua.part[1]})</bdi>}
        </span>
        <span lang="ar" dir="rtl" className="font-quran block truncate text-[18px] leading-[1.9] text-[#FDE9B0]">{previewArabic(dua.arabic).replace(/^[\s(]+/, '')}</span>
      </button>
    </div>
  );
}

/* ------------------------------------------------ dua library ---- */

export function DuasPhone() {
  const { say, ar } = useSay();
  const { duas: library, failed } = useDuaLibrary();
  const [params, setParams] = useSearchParams();
  const { favs } = useFavourites();
  const [recent, setRecent] = useLocalState<{ id: number }[]>('qs.duas.recent', []);
  const [query, setQuery] = useState('');
  useEffect(() => setPageSeo({ title: 'Dua Library — Authentic Duas from the Quran and Sunnah | Quran Studio', description: 'Authentic duas for every situation in life, with Arabic, transliteration, meaning and source reference.', path: '/duas' }), []);
  const byId = useMemo(() => new Map((library ?? []).map((d) => [d.id, d])), [library]);
  const cat = params.get('c') ?? params.get('g');
  const slug = params.get('d');
  const favourites = favs.map((f): LibraryDua => byId.get(f.id) ?? { ...f, cats: [], slug: '', titleAr: '', audio: undefined });
  const history = recent.map((r) => byId.get(r.id)).filter((d): d is LibraryDua => Boolean(d));
  const inCat = (k: string) => (k === 'favorites' ? favourites : k === 'history' ? history : (library ?? []).filter((d) => k === 'all' || d.cats.includes(k)));
  const list = useMemo(() => (cat ? inCat(cat) : (library ?? [])), [cat, library, favs, recent]); // eslint-disable-line react-hooks/exhaustive-deps
  const dua = slug ? (library?.find((d) => d.slug === slug) ?? favourites.find((d) => String(d.id) === slug)) : undefined;
  const queue = dua && !list.some((d) => d.id === dua.id) ? (library ?? []) : list;
  /** Opening adds a step back; going to the next one does not. */
  const open = (d: LibraryDua, replace = false) => {
    setParams({ ...(cat ? { c: cat } : {}), d: d.slug || String(d.id) }, { replace });
    if (byId.has(d.id)) setRecent((r) => [{ id: d.id }, ...r.filter((x) => x.id !== d.id)].slice(0, 30));
  };
  const player = useDuaPlayer(queue, dua, (d) => dua && open(d, true));
  const step = (by: 1 | -1) => {
    const at = queue.findIndex((d) => d.id === dua?.id);
    const next = queue[(at + by + queue.length) % queue.length];
    if (!next) return;
    if (player.playing && next.audio) return player.toggle(next);
    player.el?.pause();
    open(next, true);
  };
  useEffect(() => void window.scrollTo(0, 0), [cat, slug]);
  const label = (k: string) => (k === 'favorites' ? say(['My Favorites', 'المفضلة']) : k === 'history' ? say(['Recently Viewed', 'شوهدت مؤخرًا']) : say([CATEGORIES.find((c) => c.key === k)?.label ?? 'From the Sunnah', CAT_AR[k] ?? 'من السنة']));
  const today = library ? duaOfTheDay(library) : null;

  if (dua)
    return <DuaDetail dua={dua} player={player} list={queue} onStep={step} onPick={(d) => open(d, true)} onBack={() => setParams(cat ? { c: cat } : {})} related={(library ?? []).filter((d) => d.id !== dua.id && d.category === dua.category).sort((a, b) => Number(b.title === dua.title) - Number(a.title === dua.title))} />;
  const found = query.trim() ? (cat ? list : (library ?? [])).filter((d) => matches(d, query)).slice(0, 60) : null;
  const search = (
    <label className="relative mb-3 block">
      <Search className="pointer-events-none absolute start-3.5 top-3.5 h-5 w-5 text-[#FACC15]" aria-hidden="true" />
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={say(['Search the duas', 'ابحث في الأدعية'])} aria-label={say(['Search the duas', 'ابحث في الأدعية'])} className={`${FIELD} ps-11`} />
    </label>
  );
  const categories = (
    <nav aria-label={say(['Categories', 'الأقسام'])} id="dua-cats" className="grid scroll-mt-4 grid-cols-3 gap-2.5">
      {CATEGORIES.map((c, i) => (
        <button key={c.key} type="button" onClick={() => setParams({ c: c.key })} className={`flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 py-2 text-center text-white active:scale-[0.97] ${i === 0 ? ON : 'border-[color:var(--ap-line)] bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]'}`}>
          <c.icon className="h-8 w-8 text-[#FACC15]" strokeWidth={1.5} aria-hidden="true" />
          <span className="text-[14px] font-semibold leading-tight">{label(c.key)}</span>
          <span className="text-[13px] tabular-nums text-[#D5E2DE]">{inCat(c.key).length}</span>
        </button>
      ))}
    </nav>
  );
  const rows = (l: LibraryDua[]) => l.map((d) => <DuaRow key={d.id} dua={d} player={player} onOpen={() => open(d)} />);
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          back="/"
          onBack={cat ? () => setParams({}) : undefined}
          title={cat ? label(cat) : say(['Dua Library', 'مكتبة الأدعية'])}
          sub={cat ? say([`${list.length} duas`, `${list.length} دعاء`]) : say(['Authentic Duas from the Quran & Sunnah', 'أدعية صحيحة من القرآن والسنة'])}
          right={
            cat !== 'favorites' && (
              <button type="button" aria-label={label('favorites')} onClick={() => setParams({ c: 'favorites' })} className={ROUND}>
                <Heart className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
              </button>
            )
          }
        />
      }
    >
      {!cat && <Hero src={duaHands} className="h-[140px]" />}
      {failed && <Failed message={say(['The duas could not be loaded.', 'تعذّر تحميل الأدعية.'])} retry={() => location.reload()} />}
      {!library && !failed && <Loading />}
      {library && (
        <>
          {search}
          {found ? (
            found.length ? rows(found) : <Empty icon={Search}>{say(['No dua matches your search.', 'لا دعاء يطابق بحثك.'])}</Empty>
          ) : cat ? (
            list.length ? rows(list) : <Empty icon={Heart}>{say(['Tap the heart on a dua to keep it here.', 'اضغط القلب على دعاء ليبقى هنا.'])}</Empty>
          ) : (
            <>
              <Tiles
                cols={5}
                label={say(['Duas', 'الأدعية'])}
                value={null}
                onChange={(k) => (k === 'more' ? document.getElementById('dua-cats')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) : setParams({ c: k }))}
                items={[
                  ['all', say(['All Duas', 'الكل']), LayoutGrid],
                  ['quranic', say(['Quranic', 'قرآنية']), BookOpen],
                  ['daily', say(['Daily', 'يومية']), SunMoon],
                  ['protection', say(['Protect', 'التحصين']), ShieldCheck],
                  ['more', say(['More', 'المزيد']), MoreHorizontal],
                ]}
              />
              {today && (
                <>
                  <Heading>{say(['Featured Dua', 'دعاء اليوم'])}</Heading>
                  <div className={`${GOLD_CARD} px-4 py-3.5`}>
                    <button type="button" onClick={() => open(today)} className="block w-full text-center">
                      <span lang="ar" dir="rtl" className="font-quran block text-[24px] leading-[2] text-[#FDE9B0]">{today.arabic}</span>
                      <span className="mt-1 block text-[15px] text-[#E3ECE9]">{titleOf(today, ar)}</span>
                    </button>
                    <div className="mt-2 flex items-center justify-between text-[14.5px]">
                      <SourceLine dua={today} /> <PlayButton dua={today} player={player} size="md" />
                    </div>
                  </div>
                </>
              )}
              {history.length > 0 && (
                <>
                  <Heading
                    right={
                      <button type="button" onClick={() => setParams({ c: 'history' })} className="min-h-9 text-[14.5px] text-[#FDE68A]">
                        {say(['View all', 'عرض الكل'])}
                      </button>
                    }
                  >
                    <History className="me-2 inline h-5 w-5 text-[#FACC15]" aria-hidden="true" />
                    {label('history')}
                  </Heading>
                  {rows(history.slice(0, 4))}
                </>
              )}
              <Heading>{say(['Dua Categories', 'أقسام الأدعية'])}</Heading>
              {categories}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ daily adhkar ---- */

/** The first screen of the adhkar: the sets with today's progress, and the tasbih. */
function AdhkarHome() {
  const { say } = useSay();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tasbih = params.get('tab') === 'tasbih';
  const hisn = useHisn();
  const { doneToday } = useDoneLog();
  useEffect(() => setPageSeo({ title: 'Daily Adhkar — Morning, Evening and After Salah | Quran Studio', description: 'Authentic remembrances of Allah for every moment of the day, with Arabic, transliteration, meaning and source.', path: '/daily-adhkar' }), []);
  useEffect(() => void window.scrollTo(0, 0), [tasbih]);
  const size = (key: string) => HISN_SETS[key]?.reduce((n, c) => n + (hisn.data?.chapters.find((x) => x.id === c)?.items.length ?? 0), 0) ?? 0;
  const set = (key: string, src: string, Icon: LucideIcon) => {
    const of = size(key);
    const n = Math.min(of, doneToday[key]?.length ?? 0);
    return <PicRow key={key} src={src} icon={Icon} title={say(two(ADHKAR_TILES.find((t) => t.key === key)!))} sub={of ? (n === of ? say(['Done today, may Allah accept it', 'تمّت اليوم، تقبّل الله']) : say([`${n} of ${of} today`, `${n} من ${of} اليوم`])) : '…'} right={<span className="me-3">{of > 0 && n === of ? <CircleCheck className="h-9 w-9 text-[#FACC15]" aria-hidden="true" /> : <PlayDot />}</span>} to={`/daily-adhkar?c=${key}`} />;
  };
  return (
    <Screen tab="library" header={<Header logo back="/" title={say(['Daily Adhkar & Tasbih', 'الأذكار والتسبيح'])} sub={say(['Remember Allah, find peace', 'اذكر الله في يومك وليلتك'])} right={<SearchLink to="/duas" />} />}>
      <Hero src={lanternsArt} className="h-[132px]" />
      <Tiles
        label={say(['Adhkar', 'الأذكار'])}
        value={tasbih ? 'tasbih' : 'adhkar'}
        onChange={(k) => (k === 'adhkar' || k === 'tasbih' ? setParams(k === 'tasbih' ? { tab: k } : {}, { replace: true }) : navigate(k))}
        items={[
          ['adhkar', say(['Adhkar', 'الأذكار']), BookOpen],
          ['tasbih', say(['Tasbih', 'التسبيح']), CircleDot],
          ['/duas', say(['Supplications', 'الأدعية']), HandHeart],
          ['/daily-adhkar?c=favorites', say(['My Dhikr', 'أذكاري']), Heart],
        ]}
      />
      {!tasbih && (
        <>
          <Heading>{say(['Today’s Adhkar', 'أذكار اليوم'])}</Heading>
          {hisn.error && <Failed message={say(['The adhkar could not be loaded. Please try again.', 'تعذّر تحميل الأذكار. حاول مجددًا.'])} retry={() => location.reload()} />}
          {set('morning', morningArt, Sun)}
          {set('evening', eveningArt, Moon)}
          {set('after_prayer', salahArt, Sparkles)}
          {set('sleep', sleepArt, Moon)}
          <Row icon={BookOpenText} title={say(['All of Hisn al-Muslim', 'حصن المسلم كاملًا'])} sub={say(['For every moment of the day', 'لكل أوقات اليوم'])} to="/daily-adhkar?c=hisn" />
        </>
      )}
      <div className="mt-3">
        <Tasbih choose={tasbih} />
      </div>
      <Row icon={Target} title={say(['Salah & Ibadah Tracker', 'متابعة الصلاة والعبادة'])} to="/my/worship" />
    </Screen>
  );
}

export function AdhkarPhone() {
  const [params] = useSearchParams();
  return params.get('c') || params.get('n') ? <AdhkarSets /> : <AdhkarHome />;
}
function AdhkarSets() {
  const { say, ar } = useSay();
  const { lang } = useLang();
  const [params, setParams] = useSearchParams();
  const hour = new Date().getHours();
  const cat = ADHKAR_TILES.find((t) => t.key === params.get('c'))?.key ?? (hour >= 15 || hour < 3 ? 'evening' : 'morning');
  const chapter = Number(params.get('h')) || 27;
  const hisn = useHisn();
  const { duas: library, failed } = useDuaLibrary();
  const { favs } = useFavourites();
  const { doneToday, mark } = useDoneLog();
  const [, setTotals] = useLocalState<Record<string, number>>('qs.adhkar.totals', {});
  const meaning = useMeaning();
  const [counter, setCounter] = useState(false);
  const [reps, setReps] = useState(0);
  useEffect(() => setPageSeo({ title: 'Daily Adhkar — Morning, Evening and After Salah | Quran Studio', description: 'Authentic remembrances of Allah for every moment of the day, with Arabic, transliteration, meaning and source.', path: '/daily-adhkar' }), []);
  const size = (key: string) => HISN_SETS[key]?.reduce((n, c) => n + (hisn.data?.chapters.find((x) => x.id === c)?.items.length ?? 0), 0) ?? 0;
  useEffect(() => {
    if (hisn.data) setTotals(Object.fromEntries(DAILY_SETS.map((c) => [c, size(c)])));
  }, [hisn.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const byId = useMemo(() => new Map((library ?? []).map((d) => [d.id, d])), [library]);
  const list = useMemo(
    () =>
      cat === 'favorites'
        ? favs.map((f): LibraryDua => byId.get(f.id) ?? { ...f, cats: [], slug: '', titleAr: '', audio: undefined })
        : (cat === 'hisn' ? [chapter] : HISN_SETS[cat]).flatMap((id) => hisn.data?.chapters.find((c) => c.id === id)?.items ?? []).flatMap((id) => byId.get(HISN_ID_BASE + id) ?? []),
    [cat, chapter, favs, byId, hisn.data],
  );
  const asked = Number(params.get('n'));
  const dua = asked ? list.find((d) => d.id === asked) : undefined;
  const q = (extra: Record<string, string> = {}) => ({ c: cat, ...(cat === 'hisn' ? { h: String(chapter) } : {}), ...extra });
  const open = (d: LibraryDua, replace = false) => setParams(q({ n: String(d.id) }), { replace });
  const player = useDuaPlayer(list, dua, (d) => dua && open(d, true));
  const done = doneToday[cat] ?? [];
  const isDone = (d: LibraryDua) => done.includes(d.id);
  const doneCount = list.filter(isDone).length;
  useEffect(() => setReps(dua?.repeat ?? 1), [dua?.id, dua?.repeat]);
  useEffect(() => void window.scrollTo(0, 0), [cat, chapter, asked]);
  const step = (by: 1 | -1) => {
    const at = list.findIndex((d) => d.id === dua?.id);
    const next = list[(at + by + list.length) % list.length];
    if (!next) return;
    if (player.playing && next.audio) return player.toggle(next);
    player.el?.pause();
    open(next, true);
  };
  const setCat = (c: string) => {
    player.el?.pause();
    setParams(c === 'hisn' ? { c, h: String(chapter) } : { c }, { replace: true });
  };
  const tile = ADHKAR_TILES.find((t) => t.key === cat)!;

  if (dua) {
    const count = () => {
      const left = Math.max(0, reps - 1);
      setReps(left);
      if (left === 0 && reps > 0 && cat !== 'favorites') {
        mark(cat, dua.id, true);
        if (list[list.length - 1].id !== dua.id) window.setTimeout(() => step(1), 500);
      }
    };
    return (
      <DuaDetail
        dua={dua}
        player={player}
        list={list}
        onStep={step}
        onPick={(d) => open(d, true)}
        onBack={() => setParams(q())}
        heading={say(two(tile))}
        related={list.filter((d) => d.id !== dua.id)}
        count={
          <button type="button" onClick={count} aria-label={say([`Count one recitation. ${reps} left`, `عُدّ مرة. بقي ${reps}`])} className={`mt-3 flex min-h-[68px] w-full items-center justify-center gap-4 rounded-2xl border px-4 text-white active:scale-[0.98] ${isDone(dua) ? 'border-[#FACC15]/70 bg-[#FACC15]/10' : ON}`}>
            {isDone(dua) ? <CircleCheck className="h-8 w-8 text-[#FACC15]" aria-hidden="true" /> : <Target className="h-8 w-8" aria-hidden="true" />}
            <span className="text-start leading-tight">
              <span className="block text-[20px] font-bold tabular-nums" aria-live="polite">{isDone(dua) ? say(['Done today', 'تمّ اليوم']) : say([`${reps} time${reps === 1 ? '' : 's'} left`, `بقي ${reps}`])}</span>
              <span className="block text-[14px] text-[#E3ECE9]">{isDone(dua) ? say(['May Allah accept it', 'تقبّل الله']) : say(['Tap after each recitation', 'اضغط بعد كل مرة'])}</span>
            </span>
          </button>
        }
      />
    );
  }
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          back="/daily-adhkar"
          title={say(['Daily Adhkar', 'أذكار اليوم'])}
          sub={say(['Morning & Evening Remembrances', 'أذكار الصباح والمساء'])}
          right={
            <button type="button" aria-pressed={cat === 'favorites'} aria-label={say(['Favorites', 'المفضلة'])} onClick={() => setCat(cat === 'favorites' ? 'morning' : 'favorites')} className={ROUND}>
              <Heart className={`h-5 w-5 text-[#FACC15] ${cat === 'favorites' ? 'fill-current' : ''}`} aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <Hero src={cat === 'evening' || cat === 'sleep' ? moonlit : sunrise} className="h-[120px]" />
      <div className="mb-2.5 grid grid-cols-2 gap-2.5">
        {(
          [
            ['morning', Sun, ['Morning Adhkar', 'أذكار الصباح']],
            ['evening', Moon, ['Evening Adhkar', 'أذكار المساء']],
          ] as [string, LucideIcon, Two][]
        ).map(([k, Icon, label]) => (
          <button key={k} type="button" aria-pressed={cat === k} onClick={() => setCat(k)} className={`flex h-[52px] items-center justify-center gap-2 rounded-full border text-[15.5px] font-semibold text-white ${cat === k ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
            <Icon className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> {say(label)}
          </button>
        ))}
      </div>
      <Pills label={say(['More adhkar', 'أذكار أخرى'])} value={cat} onChange={setCat} items={ADHKAR_TILES.filter((t) => !['morning', 'evening', 'favorites'].includes(t.key)).map((t) => [t.key, say(two(t)), t.icon])} />
      {(failed || hisn.error) && <Failed message={say(['The adhkar could not be loaded. Please try again.', 'تعذّر تحميل الأذكار. حاول مجددًا.'])} retry={() => location.reload()} />}
      {(!library || !hisn.data) && !failed && !hisn.error && <Loading />}
      {library && hisn.data && (
        <>
          {cat === 'hisn' && <ChapterPicker chapters={hisn.data.chapters} value={chapter} lang={lang} onChange={(h) => setParams({ c: 'hisn', h: String(h) }, { replace: true })} />}
          {cat !== 'favorites' && list.length > 0 && (
            <div className="mb-3">
              <p className="mb-1.5 flex justify-between text-[15px] text-white">
                <span>{say(two(tile))}</span>
                <span className="text-[#FDE68A]">{say([`${doneCount} of ${list.length} today`, `${doneCount} من ${list.length} اليوم`])}</span>
              </p>
              <Bar share={doneCount / list.length} label={say(['Done today', 'تمّ اليوم'])} />
            </div>
          )}
          {list.length === 0 && <Empty icon={Heart}>{say(['Tap the heart on a dhikr to keep it here.', 'اضغط القلب على ذكر ليبقى هنا.'])}</Empty>}
          <ol>
            {list.map((d, i) => {
              const m = meaning.of(d);
              return (
                <li key={d.id} className={`mb-2.5 flex gap-3 rounded-2xl border px-3 py-3 ${player.isOn(d) ? 'border-[color:var(--ap-on)]' : 'border-[color:var(--ap-line)]'} bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]`}>
                  <span className="flex shrink-0 flex-col items-center justify-between gap-2">
                    {isDone(d) ? <CircleCheck className="h-10 w-10 text-[#FACC15]" aria-label={say(['Done', 'تمّ'])} /> : <StarNo n={i + 1} className="h-10 w-10 text-[14px]" />}
                    <span className="rounded-full border border-[#FACC15]/60 px-2 text-[13px] font-semibold tabular-nums text-[#FDE68A]">{d.repeat ?? 1}×</span>
                  </span>
                  <button type="button" onClick={() => open(d)} className="min-w-0 flex-1 text-start">
                    {ayahOf(d) ? <Snippet {...ayahOf(d)!} /> : <span lang="ar" dir="rtl" className="font-quran line-clamp-2 text-[20px] leading-[1.95] text-white">{previewArabic(d.arabic).replace(/^[\s(]+/, '')}</span>}
                    <span dir={m?.rtl ? 'rtl' : undefined} className="mt-0.5 line-clamp-2 text-[14.5px] leading-snug text-[#C3D4CE]">{m ? m.text : titleOf(d, ar)}</span>
                  </button>
                  <span className="self-center">{d.audio && <PlayButton dua={d} player={player} size="md" />}</span>
                </li>
              );
            })}
          </ol>
          <p className="text-[13.5px] leading-relaxed text-[#9FB5AE]">
            {say(['Source:', 'المصدر:'])}{' '}
            <a href={HISN_URL} target="_blank" rel="noopener noreferrer" className="text-[#E9C46A]">
              {say(['Hisn al-Muslim, HisnMuslim.com', 'حصن المسلم، HisnMuslim.com'])}
            </a>
          </p>
          {list.length > 0 && (
            <BottomBar
              items={[
                [BookOpen, say(['Read All', 'اقرأ الكل']), () => open(list.find((d) => !isDone(d)) ?? list[0])],
                [player.playing ? Pause : Play, player.playing ? say(['Pause', 'إيقاف']) : say(['Play All', 'شغّل الكل']), () => {
                  if (player.playing) return player.el?.pause();
                  player.setRepeat(-1);
                  const d = list.find((x) => x.audio);
                  if (d) player.toggle(list.find((x) => player.isOn(x)) ?? d);
                }, player.playing],
                [Repeat, say(['Counter', 'العدّاد']), () => setCounter(true)],
                [Star, say(['Favorites', 'المفضلة']), () => setCat('favorites'), cat === 'favorites'],
              ]}
            />
          )}
        </>
      )}
      {counter && (
        <Sheet title={say(['Tasbeeh Counter', 'عدّاد التسبيح'])} onClose={() => setCounter(false)}>
          <TasbeehCounter />
        </Sheet>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ Manzil ---- */

interface ManzilPhoneProps {
  sections: { name: string; ayahs: string; count: number; done: boolean }[];
  index: number;
  totalAyahs: number;
  minutes: number;
  percent: number;
  playing: boolean;
  busy: boolean;
  error: boolean;
  elapsed: number;
  total: number;
  artist: string;
  /** The text of the open section, with its meaning. */
  text: ReactNode;
  pdf: string;
  virtues: { title: string; text: string; ref: string; url: string }[];
  onToggle: () => void;
  onPlay: (i: number) => void;
  onOpen: (i: number) => void;
  onStep: (by: 1 | -1) => void;
  onReciter: () => void;
  onDone: () => void;
  onSeek: (s: number) => void;
  onBookmark: () => void;
  marked: boolean;
  picker: ReactNode;
}
const VIRTUES_AR: Record<string, string> = {
  'Al-Fatihah': 'قرأها صحابي على رجل لُدغ فبرأ، وأقرّه النبي ﷺ على أنها رقية.',
  'Ayat al-Kursi (2:255)': 'من قرأها إذا أوى إلى فراشه لم يزل عليه من الله حافظ، ولا يقربه شيطان حتى يصبح.',
  'The last two ayahs of Al-Baqarah (2:285–286)': 'من قرأ بهما في ليلة كفتاه.',
  'Al-Kafirun': 'أوصى النبي ﷺ بقراءتها عند النوم، فإنها براءة من الشرك.',
  'Al-Ikhlas': 'تعدل ثلث القرآن.',
  'Al-Ikhlas, Al-Falaq and An-Nas': 'كان النبي ﷺ إذا أوى إلى فراشه كل ليلة قرأهن ونفث في كفيه ومسح بهما جسده ثلاث مرات.',
};
export function ManzilPhone(p: ManzilPhoneProps) {
  const { say, ar } = useSay();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState(false);
  const reading = params.get('read') === '1';
  const go = (read: boolean, replace = false) =>
    setParams(
      (q) => {
        const n = new URLSearchParams(q);
        if (read) n.set('read', '1');
        else n.delete('read');
        return n;
      },
      { replace },
    );
  useEffect(() => void window.scrollTo(0, 0), [reading]);
  const here = p.sections[p.index];
  const ctl = 'flex h-12 w-12 items-center justify-center rounded-full text-white active:bg-white/10';
  const bar = (
    <section aria-label={say(['Player', 'المشغّل'])} className={`${GOLD_CARD} mb-3 px-3.5 py-3`}>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={p.playing ? say(['Pause', 'إيقاف']) : say(['Play', 'تشغيل'])} onClick={p.onToggle} className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border ${ON} ${p.busy ? 'animate-pulse' : ''}`}>
          {p.playing ? <Pause className="h-6 w-6 fill-current" aria-hidden="true" /> : <Play className="ms-0.5 h-6 w-6 fill-current rtl:-scale-x-100" aria-hidden="true" />}
        </button>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold text-white">{here.name}</span>
          <button type="button" onClick={p.onReciter} className="block max-w-full truncate text-start text-[14.5px] text-[#FDE68A] underline decoration-dotted underline-offset-4">
            {p.artist}
          </button>
        </span>
        <button type="button" aria-label={say(['Previous', 'السابق'])} onClick={() => p.onStep(-1)} className={ctl}>
          <SkipBack className="h-6 w-6 fill-current rtl:-scale-x-100" aria-hidden="true" />
        </button>
        <button type="button" aria-label={say(['Next', 'التالي'])} onClick={() => p.onStep(1)} className={ctl}>
          <SkipForward className="h-6 w-6 fill-current rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </div>
      <div dir="ltr" className="flex items-center gap-2.5 text-[13.5px] tabular-nums text-[#D5E2DE]">
        <span>{clock(p.elapsed)}</span>
        <input type="range" min={0} max={p.total || 1} step={0.1} value={Math.min(p.elapsed, p.total || 1)} disabled={!p.total} onChange={(e) => p.onSeek(Number(e.target.value))} aria-label={say(['Position', 'الموضع'])} className="h-8 min-w-0 flex-1 accent-[var(--ap-on1)]" />
        <span>{p.total ? clock(p.total) : '-:--'}</span>
      </div>
      {p.error && <p role="alert" className="text-[14px] text-rose-200">{say(['The recitation could not be played. Please check your connection.', 'تعذّر تشغيل التلاوة. تحقق من الاتصال.'])}</p>}
    </section>
  );
  if (reading)
    return (
      <Screen
        tab="library"
        header={
          <Header
            logo
            onBack={() => go(false)}
            title={here.name}
            sub={`${here.ayahs} • ${p.index + 1} / ${p.sections.length}`}
            right={
              <button type="button" aria-pressed={p.marked} aria-label={say(['Bookmark', 'إشارة مرجعية'])} onClick={p.onBookmark} className={ROUND}>
                <Heart className={`h-5 w-5 ${p.marked ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" />
              </button>
            }
          />
        }
      >
        {bar}
        <div className={`${GOLD_CARD} mb-3 flex flex-col overflow-hidden`}>{p.text}</div>
        <button type="button" onClick={p.onDone} className={GOLD}>
          <Check className="h-5 w-5" aria-hidden="true" /> {here.done ? say(['Done • next section', 'تمّ • المقطع التالي']) : say(['I have read this section', 'قرأت هذا المقطع'])}
        </button>
        {p.picker}
      </Screen>
    );
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          back="/"
          title={say(['Manzil & Ruqyah', 'المنزل والرقية'])}
          sub={say(['Protection & Healing from the Quran & Sunnah', 'الحفظ والشفاء من القرآن والسنة'])}
          right={
            <a href={p.pdf} download aria-label={say(['Download (PDF)', 'تحميل (PDF)'])} className={ROUND}>
              <Download className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            </a>
          }
        />
      }
    >
      <Hero src={manzilBook} className="h-[146px]" />
      <Tiles
        label={say(['Manzil & Ruqyah', 'المنزل والرقية'])}
        value={'manzil'}
        onChange={(k) => (k === 'verses' ? go(true) : k !== 'manzil' && navigate(k))}
        items={[
          ['manzil', say(['Manzil', 'المنزل']), BookOpenText],
          ['/duas?c=protection', say(['Ruqyah & Protection', 'الرقية والتحصين']), ShieldCheck],
          ['/duas?c=health', say(['Healing Duas', 'أدعية الشفاء']), HeartPulse],
          ['verses', say(['Quran Verses', 'الآيات']), BookOpen],
        ]}
      />
      <section className={`${GOLD_CARD} mb-3 px-4 py-3.5`}>
        <h2 className="text-[18px] font-bold text-white">{say(['About Manzil', 'عن المنزل'])}</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-[#D5E2DE]">{say([`${p.totalAyahs} ayahs from ${p.sections.length} surahs, often recited for protection and healing. About ${p.minutes} minutes.`, `${p.totalAyahs} آية من ${p.sections.length} سورة، تُقرأ كثيرًا للحفظ والرقية. نحو ${p.minutes} دقيقة.`])}</p>
        <p className="mb-1.5 mt-2.5 flex justify-between text-[14.5px] text-white">
          <span>{say(['Today', 'اليوم'])}</span> <span className="tabular-nums">{p.percent}%</span>
        </p>
        <Bar share={p.percent / 100} label={say(['Today', 'اليوم'])} />
      </section>
      {bar}
      <Row icon={Headphones} title={say(['Full Manzil Recitation', 'تلاوة المنزل كاملًا'])} sub={say([`From the beginning • about ${p.minutes} min`, `من البداية • نحو ${p.minutes} دقيقة`])} onClick={() => p.onPlay(0)} />
      <Row icon={BookOpenText} title={say(['Read Manzil Text', 'اقرأ نص المنزل'])} sub={say(['Arabic with the meaning', 'النص العربي مع المعنى'])} onClick={() => go(true)} />
      <Row icon={Clock} title={say(['When to Recite', 'متى تُقرأ'])} sub={say(['What the authentic hadith say', 'ما ورد في الأحاديث الصحيحة'])} onClick={() => setSheet(true)} />
      <Heading right={<ListOrdered className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />}>{say(['Listen by Sections', 'استمع حسب المقاطع'])}</Heading>
      <ol>
        {p.sections.map((s, i) => (
          <li key={s.name} className={`mb-2 flex items-center gap-2 rounded-2xl border pe-2.5 ps-3 ${i === p.index ? 'border-[color:var(--ap-on)]' : 'border-[color:var(--ap-line)]'} bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]`}>
            <button
              type="button"
              onClick={() => {
                p.onOpen(i);
                go(true);
              }}
              className="flex min-h-[62px] min-w-0 flex-1 items-center gap-3 text-start"
            >
              {s.done ? <CircleCheck className="h-10 w-10 shrink-0 text-[#FACC15]" aria-label={say(['Done', 'تمّ'])} /> : <StarNo n={i + 1} className="h-10 w-10 text-[14px]" />}
              <span className="min-w-0">
                <span className="block truncate text-[16px] font-semibold text-white">{s.name}</span>
                <span className="block truncate text-[14px] text-[#C3D4CE]">{s.ayahs}</span>
              </span>
            </button>
            <button type="button" aria-label={`${say(['Play', 'تشغيل'])}: ${s.name}`} onClick={() => (i === p.index ? p.onToggle() : p.onPlay(i))} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border ${ON}`}>
              {i === p.index && p.playing ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="ms-0.5 h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ol>
      {sheet && (
        <Sheet title={say(['When to Recite', 'متى تُقرأ'])} onClose={() => setSheet(false)}>
          <p className="mb-3 text-[15.5px] leading-relaxed text-[#E3ECE9]">
            <MoreHorizontal className="me-1 inline h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            {say(['No hadith prescribes the whole set or a time for it. These parts of it do have authentic virtues:', 'لم يرد حديث يخص هذه المجموعة كاملة بوقت، لكن وردت فضائل صحيحة لأجزاء منها:'])}
          </p>
          {p.virtues.map((v) => (
            <div key={v.title} className={`${CARD} mb-2 px-4 py-3`}>
              <p className="text-[16px] font-semibold text-[#FDE68A]">{v.title}</p>
              <p className="my-1 text-[15px] leading-relaxed text-white">{ar ? (VIRTUES_AR[v.title] ?? v.text) : v.text}</p>
              <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-[14px] text-[#E9C46A] underline">
                {v.ref}
              </a>
            </div>
          ))}
        </Sheet>
      )}
      {p.picker}
    </Screen>
  );
}
