/**
 * Dua Library (design "Quran Studio Dua Library Dashboard"): categories that fold out to their duas, the open dua in its
 * gold frame (components/duas/DuaReader.tsx), favourites, history and the dua of the day.
 * Content: components/duas/library.ts. Favourites, history and text size stay in this browser only.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BookOpen, BookOpenText, Bookmark, CalendarDays, Clock, Coins, Compass, Feather, Headphones, HeartPulse, LayoutGrid, ListOrdered, Plane, ShieldCheck, Star, Tags, Target, Users, createLucideIcon, type LucideIcon,
} from 'lucide-react';
import { Failed, Loading, PageShell, Panel, TileRow, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { BAR, Board, FoldList, GREEN, ListPanel, ProgressLine, SearchBox } from '../components/site/Board.tsx';
import { shareDua, useFavourites } from './DuasPages.tsx';
import { HISN_CREDIT, HISN_URL, previewArabic } from '../components/adhkar/hisn.tsx';
import { duaOfTheDay, useDuaLibrary, useMeanings, type LibraryDua } from '../components/duas/library.ts';
import { useDuaPlayer } from '../components/duas/useDuaPlayer.ts';
import { DuaHands, DuaReader, PlayButton, SourceLine, titleOf, useMeaningLanguage } from '../components/duas/DuaReader.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';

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
export const CATEGORIES: { key: string; label: string; icon: LucideIcon }[] = [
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
const LABEL: Record<string, string> = { ...Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label])), sunnah: 'From the Sunnah', favorites: 'My Favorites', history: 'Recently Viewed' };

const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯؐ-ؚـً-ٰٟۖ-ۭ'’]/g, '').replace(/[ٱأإآ]/g, 'ا');
export const matches = (d: LibraryDua, q: string) => {
  const text = plain(`${d.title} ${d.titleAr} ${d.translation} ${d.transliteration} ${d.arabic}`);
  return plain(q).split(/\s+/).every((w) => text.includes(w));
};

const DuasPhone = lazy(() => import('../components/app/Remember.tsx').then((m) => ({ default: m.DuasPhone })));
export function DuasPage(p: { isAuthenticated: boolean }) {
  return useIsMobile() ? (
    <Suspense fallback={<Loading />}>
      <DuasPhone />
    </Suspense>
  ) : (
    <DuasDesk {...p} />
  );
}
function DuasDesk({ isAuthenticated }: { isAuthenticated: boolean }) {
  const ar = useLang().lang === 'ar';
  const meaningOf = useMeanings(useMeaningLanguage()[0]);
  const [params, setParams] = useSearchParams();
  const { duas: library, failed } = useDuaLibrary();
  const { favs, isFav, toggle: toggleFav } = useFavourites();
  const [recent, setRecent] = useLocalState<{ id: number }[]>('qs.duas.recent', []);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const card = useRef<HTMLElement>(null);

  useEffect(() => setPageSeo({ title: 'Dua Library — Authentic Duas from the Quran and Sunnah | Quran Studio', description: 'Authentic duas for every situation in life, with Arabic, transliteration, meaning and source reference.', path: '/duas' }), []);

  // `g` was the category in earlier links.
  const asked = params.get('c') ?? params.get('g') ?? 'all';
  const view = VIEWS.includes(asked) ? asked : 'all';
  const byId = useMemo(() => new Map((library ?? []).map((d) => [d.id, d])), [library]);
  const counts = useMemo(() => {
    const n: Record<string, number> = { all: library?.length ?? 0 };
    for (const d of library ?? []) for (const c of d.cats) n[c] = (n[c] ?? 0) + 1;
    return n;
  }, [library]);
  // Saved duas are shown from the library; ones saved from Daily Adhkar's other sets, as they were saved.
  const favourites = favs.map((f): LibraryDua => byId.get(f.id) ?? { ...f, cats: [], slug: '', titleAr: '', audio: undefined });
  const history = recent.map((r) => byId.get(r.id)).filter((d): d is LibraryDua => Boolean(d));
  const inCategory = (key: string) => (library ?? []).filter((d) => key === 'all' || d.cats.includes(key));
  const list = view === 'favorites' ? favourites : view === 'history' ? history : inCategory(view);

  const slug = params.get('d');
  const dua: LibraryDua | undefined =
    (openId !== null ? (byId.get(openId) ?? favourites.find((f) => f.id === openId)) : undefined) ?? (slug ? library?.find((d) => d.slug === slug) : undefined) ?? list.find((d) => d.audio) ?? list[0] ?? library?.find((d) => d.audio);
  // A dua opened from outside the open category is stepped through with the whole library.
  const queue = list.some((d) => d.id === dua?.id) ? list : (library ?? []);
  const at = queue.findIndex((d) => d.id === dua?.id);
  const select = (d: LibraryDua) => {
    setOpenId(d.id);
    setParams({ ...(view !== 'all' && { c: view }), ...(d.slug && { d: d.slug }) }, { replace: true });
    if (byId.has(d.id)) setRecent((r) => [{ id: d.id }, ...r.filter((x) => x.id !== d.id)].slice(0, 30));
  };
  const player = useDuaPlayer(queue, dua, select);
  const step = (by: 1 | -1) => {
    const next = queue[(at + by + queue.length) % queue.length];
    if (!next) return;
    if (player.playing && next.audio) return player.toggle(next);
    player.el?.pause();
    select(next);
  };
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
    setParams(c === 'all' ? {} : { c }, { replace: true });
  };

  /** One dua in a list: our green play button and its name. */
  const row = (d: LibraryDua) => (
    <div className={`flex items-center gap-2.5 rounded-lg px-1 py-1 ${d.id === dua?.id ? 'bg-[#10B981]/20' : 'hover:bg-white/5'}`}>
      {d.audio ? <PlayButton dua={d} player={player} size="sm" /> : <BookOpenText className="mx-1.5 h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />}
      <button type="button" data-no-translate aria-current={d.id === dua?.id || undefined} onClick={() => open(d)} className="min-w-0 flex-1 py-1 text-start text-sm leading-snug text-[#E9EEF3] hover:text-white">
        {titleOf(d, ar)}
        {d.part && <span className="text-xs text-[#9FB0C2]"> · <bdi dir="ltr" className="inline-block">{d.part[0]}/{d.part[1]}</bdi></span>}
      </button>
    </div>
  );
  const mini = (items: LibraryDua[], empty: string) =>
    items.length ? (
      <ul className="divide-y divide-white/8">
        {items.slice(0, 3).map((d) => (
          <li key={d.id} className="py-0.5">{row(d)}</li>
        ))}
      </ul>
    ) : (
      <p className="text-sm text-[#9FB0C2]">{empty}</p>
    );
  const goTo = (c: string) => {
    setView(c);
    toCard();
  };
  const allButton = (label: string, to: string) => (
    <button type="button" onClick={() => goTo(to)} className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#34D399]/35 bg-[#0B2A26]/70 py-2 text-sm font-medium text-white hover:border-[#34D399]/80">
      <span>{label}</span> <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </button>
  );
  const daily = library && duaOfTheDay(library);
  const dailyMeaning = daily ? meaningOf(daily) : null;
  const found = query.trim() ? (library ?? []).filter((d) => matches(d, query.trim())) : null;
  const firstWithAudio = queue.find((d) => d.audio);

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner crumb="Dua Library" ar={['مكتبة', 'الأدعية']} en={['Dua', 'Library']} subtitle="Authentic duas from the Quran and Sunnah for every situation in life." />
      <TileRow tiles={TILES} value={view} onChange={setView} label="Dua groups" />

      <Board
        left={
          <>
            <ListPanel title="Dua Categories" icon={LayoutGrid} top={<SearchBox value={query} onChange={setQuery} label="Search duas" />}>
              {found ? (
                <>
                  {found.length === 0 && <p className="py-4 text-center text-sm text-[#9FB0C2]">No dua matches your search.</p>}
                  <ul>
                    {found.slice(0, 60).map((d) => (
                      <li key={d.id}>{row(d)}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <FoldList
                  groups={CATEGORIES.map((c) => ({ ...c, count: library ? (counts[c.key] ?? 0) : '…' }))}
                  active={view} onPick={setView} items={inCategory} row={row} keyOf={(d) => d.id} empty="Loading…"
                />
              )}
            </ListPanel>
            <Panel title="Popular Tags" icon={Tags}>
              <div className="flex flex-wrap gap-2">
                {TAGS.map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={view === key} onClick={() => goTo(key)} className={`rounded-full border px-3 py-1 text-sm transition ${view === key ? 'border-[#6EE7B7] bg-[#10B981]/45 text-white' : 'border-[#34D399]/40 bg-[#10B981]/15 text-[#E6FFF6] hover:border-[#34D399]'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </Panel>
          </>
        }
        right={
          <>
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
                  {/* Kept short so a long dua or meaning never stretches the page; the full text opens in the reader. */}
                  <button type="button" onClick={() => open(daily)} lang="ar" dir="rtl" className="line-clamp-3 w-full text-center font-quran text-[24px] leading-[1.95]">
                    {daily.arabic}
                  </button>
                  {dailyMeaning && (
                    <p lang={dailyMeaning.lang} dir={dailyMeaning.rtl ? 'rtl' : 'ltr'} data-no-translate className="mt-1.5 line-clamp-4 text-center text-[15px] leading-snug">“{dailyMeaning.text}”</p>
                  )}
                  <button type="button" onClick={() => open(daily)} className="mx-auto mt-2 block text-[14px] font-semibold text-[#065F46] underline underline-offset-2 hover:text-[#064E3B]">
                    Read the full dua
                  </button>
                  {daily.audio && <div className="mt-3 flex justify-center"><PlayButton dua={daily} player={player} size="md" /></div>}
                </div>
                <p className="mt-3 flex items-center gap-2 text-[15px] text-[#E3E8EE]">
                  <BookOpenText className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> <span>Source:</span> <SourceLine dua={daily} />
                </p>
              </Panel>
            )}
            <Panel title="Next in this category" icon={ListOrdered}>
              <ul className="divide-y divide-white/8">
                {queue.slice(at + 1, at + 7).map((d) => (
                  <li key={d.id} className="py-0.5">{row(d)}</li>
                ))}
              </ul>
              {at >= queue.length - 1 && <p className="text-sm text-[#9FB0C2]">This is the last dua in this category.</p>}
            </Panel>
          </>
        }
        foot={
          <p>
            <span>Quranic duas: verified Quran text, meaning by Saheeh International, recited by Mishary Rashid Alafasy</span> (<a href="https://mp3quran.net" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">MP3Quran.net</a>).{' '}
            <span>Other duas:</span>{' '}
            <a href={HISN_URL} target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">{HISN_CREDIT}</a>.
          </p>
        }
      >
        {failed && <Failed message="The duas could not be loaded. Please try again." retry={() => location.reload()} />}
        {!library && !failed && <Loading />}
        {library && dua && (
          <>
            <div className={`${BAR} px-4 py-3`}>
              <DuaHands className="hidden h-12 w-12 shrink-0 text-[#FACC15] drop-shadow-[0_0_12px_rgba(250,204,21,0.45)] sm:block" strokeWidth={1.2} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-2xl font-bold text-white">{LABEL[view]}</h2>
                <p className="text-sm text-[#D5DCE6]">
                  {list.length ? 'Press + beside a category to see its duas.' : view === 'favorites' ? 'Tap the bookmark on a dua to save it here.' : 'Duas you open will appear here.'}
                </p>
              </div>
              <span className="hidden shrink-0 items-center gap-2 rounded-full border border-white/20 bg-[#0B1A26] px-4 py-2 text-[15px] text-white sm:flex">
                {dua.ayahs ? <BookOpen className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> : <Bookmark className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />}
                <span>{dua.ayahs ? 'Quranic Dua' : dua.hisn ? 'From the Sunnah' : 'Saved dua'}</span>
              </span>
            </div>
            <DuaReader
              dua={dua} player={player} at={at} total={queue.length} onStep={step} saved={isFav(dua)} onSave={() => toggleFav(dua)} cardRef={card}
              onShare={() => void shareDua({ ...dua, title: titleOf(dua, ar), arabic: previewArabic(dua.arabic) })}
            />
            <section aria-label="Place in this category" className={`${BAR} p-4`}>
              <ProgressLine icon={Target} title={LABEL[view]} value={at + 1} of={queue.length}>
                <p>{`Dua ${at + 1} of ${queue.length}`}</p>
              </ProgressLine>
              {firstWithAudio && (
                <button
                  type="button"
                  onClick={() => {
                    player.setRepeat(-1);
                    if (!(player.isOn(firstWithAudio) && player.playing)) player.toggle(firstWithAudio);
                    toCard();
                  }}
                  className={`flex min-h-[56px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl border px-5 text-base font-semibold sm:flex-none ${GREEN}`}
                >
                  <Headphones className="h-6 w-6" aria-hidden="true" /> <span>Play all in turn</span>
                </button>
              )}
              <button type="button" onClick={() => step(1)} className="flex min-h-[56px] flex-1 items-center justify-center gap-2.5 rounded-xl border border-white/20 bg-white/6 px-5 text-base font-medium text-white hover:border-[#34D399]/70 sm:flex-none">
                <span>Next dua</span> <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </section>
          </>
        )}
      </Board>
    </PageShell>
  );
}
