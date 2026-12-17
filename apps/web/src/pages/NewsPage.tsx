/**
 * Islamic News (design 13): headlines and short excerpts from the publishers' public feeds; the full story opens on their site.
 * The list saved with the site shows at once; what each feed published since is added when it arrives. Pictures are our own
 * illustrations, not press photos. Subjects and regions are found by words, and the page says so.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, Building2, CalendarDays, ChevronLeft, ChevronRight, ExternalLink, Filter, Flame, FlaskConical, Globe, HandHeart, Landmark, Languages, Newspaper, PenLine, ScrollText, ShieldCheck, Tag, TrendingUp, Users, X, type LucideIcon } from 'lucide-react';
import { Board, GREEN, SearchBox } from '../components/site/Board.tsx';
import { Failed, Loading, PageShell, Panel, TileRow, fetchContent, useContent, useLocalState } from '../components/site/PageKit.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import art from '../assets/news-banner.webp';
import artRtl from '../assets/news-banner-rtl.webp';
import heroKaaba from '../assets/topics/hero-kaaba.webp';
import heroKaabaRtl from '../assets/topics/hero-kaaba-rtl.webp';
import aqsa from '../assets/topics/aqsa.webp';
import books from '../assets/topics/books.webp';
import charity from '../assets/topics/charity.webp';
import dua from '../assets/topics/dua.webp';
import family from '../assets/topics/family.webp';
import kaaba from '../assets/topics/kaaba.webp';
import lamps from '../assets/topics/lamps.webp';
import madinah from '../assets/topics/madinah.webp';
import moon from '../assets/topics/moon.webp';
import mosque from '../assets/topics/mosque.webp';
import nabawi from '../assets/topics/nabawi.webp';
import quran from '../assets/topics/quran.webp';
import scales from '../assets/topics/scales.webp';
import school from '../assets/topics/school.webp';
import tree from '../assets/topics/tree.webp';

type Two = [string, string];
interface Item {
  url: string;
  src: string;
  title: string;
  text: string;
  at: string;
  cat: string;
  region: string;
  lang: string;
}
interface Source {
  key: string;
  name: string;
  site: string;
  lang: string;
}

const CATS: { key: string; label: Two; icon: LucideIcon; tone: string }[] = [
  { key: 'all', label: ['All News', 'كل الأخبار'], icon: Newspaper, tone: '' },
  { key: 'ummah', label: ['Ummah', 'الأمة'], icon: Users, tone: 'bg-[#6D28D9]' },
  { key: 'quran', label: ['Quran & Hadith', 'القرآن والحديث'], icon: ScrollText, tone: 'bg-[#047857]' },
  { key: 'hajj', label: ['Hajj & Umrah', 'الحج والعمرة'], icon: Landmark, tone: 'bg-[#B45309]' },
  { key: 'events', label: ['Events', 'مناسبات ومؤتمرات'], icon: CalendarDays, tone: 'bg-[#BE185D]' },
  { key: 'scholars', label: ['Scholars & Talks', 'العلماء'], icon: Building2, tone: 'bg-[#0E7490]' },
  { key: 'relief', label: ['Relief & Charity', 'الإغاثة والخير'], icon: HandHeart, tone: 'bg-[#C2410C]' },
  { key: 'science', label: ['Science & Society', 'العلم والمجتمع'], icon: FlaskConical, tone: 'bg-[#1D4ED8]' },
  { key: 'opinion', label: ['Opinion', 'رأي'], icon: PenLine, tone: 'bg-[#475569]' },
];
const REGIONS: [string, Two][] = [
  ['', ['All regions', 'كل المناطق']],
  ['global', ['Global', 'عالمي']],
  ['mideast', ['Middle East', 'الشرق الأوسط']],
  ['asia', ['Asia & Pacific', 'آسيا والمحيط الهادئ']],
  ['africa', ['Africa', 'أفريقيا']],
  ['europe', ['Europe', 'أوروبا']],
  ['americas', ['Americas', 'الأمريكتان']],
];
const DATES: [string, Two][] = [
  ['', ['All Time', 'كل الأوقات']],
  ['1', ['Last 24 Hours', 'آخر 24 ساعة']],
  ['7', ['Last 7 Days', 'آخر 7 أيام']],
  ['30', ['Last 30 Days', 'آخر 30 يومًا']],
];
/** Subjects counted for "Most covered"; pressing one searches for it. */
const SUBJECTS: [Two, RegExp, string][] = [
  [['Gaza and Palestine', 'غزة وفلسطين'], /gaza|palestin|west bank|aqsa|غزة|فلسطين|الضفة|الأقصى/i, aqsa],
  [['Hajj and Umrah', 'الحج والعمرة'], /hajj|umrah|pilgrim|الحج\b|الحجاج|العمرة|المعتمر/i, kaaba],
  [['Mosques', 'المساجد'], /mosque|masjid|مسجد|مساجد/i, mosque],
  [['Humanitarian aid', 'المساعدات الإنسانية'], /\baid\b|relief|humanitarian|unrwa|charit|مساعدات|إغاث|إنساني/i, charity],
  [['Halal food and trade', 'الحلال'], /halal|حلال/i, scales],
  [['Islamic finance', 'التمويل الإسلامي'], /islamic (bank|financ)|sukuk|zakat|التمويل الإسلامي|الزكاة/i, scales],
  [['Organisation of Islamic Cooperation', 'منظمة التعاون الإسلامي'], /\boic\b|islamic cooperation|التعاون الإسلامي/i, lamps],
  [['Ramadan and Eid', 'رمضان والعيد'], /ramadan|\beid\b|رمضان|عيد ال/i, moon],
  [['Syria', 'سوريا'], /syria|سوريا|السوري/i, tree],
];
const STEP = 8;
const GOLD = 'text-[#FACC15]';

/** Illustrations that suit a story, best first. */
function pictures(i: Item): string[] {
  const t = i.title;
  const also = { quran: [quran, lamps, books], relief: [charity, dua, family], science: [school, books, tree], events: [moon, lamps, mosque], scholars: [books, mosque, quran], opinion: [tree, books, lamps], hajj: [kaaba, nabawi, mosque] }[i.cat] ?? [mosque, dua, tree, family, moon, lamps];
  if (/gaza|palestin|jerusalem|aqsa|west bank|israel|غزة|فلسطين|القدس|الأقصى|الضفة/i.test(t)) return [aqsa, dua, family, tree, mosque, charity, lamps];
  if (/madin|medina|prophet'?’?s mosque|qiblatain|النبوي|المدينة المنورة/i.test(t)) return [nabawi, madinah, ...also];
  if (/makkah|mecca|مكة/i.test(t)) return [kaaba, ...also];
  if (/mosque|masjid|مسجد/i.test(t)) return [mosque, madinah, ...also];
  if (/halal|financ|\bbank|\blaws?\b|\bcourt|حلال|قانون/i.test(t)) return [scales, tree, ...also];
  return also;
}
/** One picture per story, different from the ones just before it. */
function illustrate(list: Item[]): string[] {
  const out: string[] = [];
  for (const i of list) {
    const near = out.slice(-4);
    const fits = pictures(i);
    out.push(fits.find((p) => !near.includes(p)) ?? fits[0]);
  }
  return out;
}

const NewsPhone = lazy(() => import('../components/app/Feeds.tsx').then((m) => ({ default: m.NewsPhone })));

export function NewsPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const mobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const { data, error, loading, retry } = useContent<{ sources: Source[]; items: Item[] }>('/news');
  const [fresh, setFresh] = useState<Item[]>([]);
  const [saved, setSaved] = useLocalState<Item[]>('qs.news.saved', []);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [shown, setShown] = useState(STEP);
  const [slide, setSlide] = useState(0);
  const [still, setStill] = useState(false);
  const list = useRef<HTMLElement>(null);

  useEffect(
    () =>
      setPageSeo({
        title: 'Islamic News: The Muslim World from Named Publishers | Quran Studio',
        description: 'Islamic news and updates from Al Jazeera, Saudi Gazette, Arab News, UN News, UNA-OIC and more: Hajj and Umrah, the Ummah, relief and society, by region and subject.',
        path: '/news',
      }),
    [],
  );
  useEffect(() => {
    if (!data) return;
    let alive = true;
    for (const s of data.sources)
      fetchContent<{ items: Item[] }>(`/news/${s.key}`)
        .then((r) => alive && setFresh((f) => [...f, ...r.data.items]))
        .catch(() => undefined); // the saved list stays
    return () => {
      alive = false;
    };
  }, [data]);

  const items = useMemo(() => {
    const by = new Map<string, Item>();
    for (const i of [...(data?.items ?? []), ...fresh]) by.set(i.url, i);
    return [...by.values()].sort((a, b) => (a.at < b.at ? 1 : -1));
  }, [data, fresh]);
  const source = useMemo(() => new Map((data?.sources ?? []).map((s) => [s.key, s])), [data]);

  const get = (k: string) => params.get(k) ?? '';
  const cat = CATS.some((c) => c.key === get('c')) ? get('c') : 'all';
  const put = (next: Record<string, string>) => {
    setShown(STEP);
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    setParams(p, { replace: true });
  };
  const toList = () => requestAnimationFrame(() => list.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  const onlySaved = get('saved') === '1';
  const subject = SUBJECTS[Number(get('topic')) - 1];
  const filtered = Boolean(cat !== 'all' || get('region') || get('src') || get('lang') || get('date') || q || onlySaved || subject);

  const pass = (i: Item, skip = '') =>
    (skip === 'region' || !get('region') || i.region === get('region')) &&
    (!get('src') || i.src === get('src')) &&
    (!get('lang') || i.lang === get('lang')) &&
    (!get('date') || Date.now() - Date.parse(i.at) < Number(get('date')) * 864e5);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = (onlySaved ? saved : items).filter((i) => (cat === 'all' || i.cat === cat) && pass(i) && (!subject || subject[1].test(`${i.title} ${i.text}`)) && words.every((w) => `${i.title} ${i.text} ${source.get(i.src)?.name ?? ''}`.toLowerCase().includes(w)));

  // Five top stories: the newest of different publishers and subjects, in the visitor's language when there are enough.
  const tops = useMemo(() => {
    const own = items.filter((i) => i.text.length > 40 && i.cat !== 'opinion' && i.lang === (ar ? 'ar' : 'en'));
    const pool = own.length >= 5 ? own : items.filter((i) => i.text.length > 40);
    const out: Item[] = [];
    for (const i of pool) if (out.length < 5 && !out.some((o) => o.src === i.src)) out.push(i);
    for (const i of pool) if (out.length < 5 && !out.includes(i)) out.push(i);
    return out;
  }, [items, ar]);
  useEffect(() => {
    if (still || tops.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setSlide((n) => (n + 1) % tops.length), 8000);
    return () => clearInterval(t);
  }, [still, tops.length]);
  const topStory = tops[Math.min(slide, tops.length - 1)];

  const week = items.filter((i) => Date.now() - Date.parse(i.at) < 7 * 864e5);
  const covered = SUBJECTS.map((s, n) => ({ s, n: n + 1, count: week.filter((i) => s[1].test(`${i.title} ${i.text}`)).length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const day = (iso: string) => {
    const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
    const rel = new Intl.RelativeTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { numeric: 'auto' });
    if (min < 60) return rel.format(-Math.max(1, min), 'minute');
    if (min < 1440) return rel.format(-Math.round(min / 60), 'hour');
    return new Intl.DateTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
  };
  const keep = (i: Item) => setSaved((s) => (s.some((x) => x.url === i.url) ? s.filter((x) => x.url !== i.url) : [i, ...s].slice(0, 200)));
  const out = { target: '_blank', rel: 'noopener noreferrer' };
  const catOf = (key: string) => CATS.find((c) => c.key === key) ?? CATS[1];

  const pickRow = (key: string, value: string, label: string, count?: number, onPick?: () => void) => {
    const on = get(key) === value;
    return (
      <label key={value || 'all'} className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm ${on ? 'text-white' : 'text-[#D5DCE6] hover:bg-white/5'}`}>
        <input type="radio" name={`news-${key}`} checked={on} onChange={() => (onPick ? onPick() : put({ [key]: value }))} className="h-4 w-4 shrink-0 accent-[#22C55E]" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {count !== undefined && <span className="text-xs tabular-nums text-[#9FB0C2]">{count}</span>}
      </label>
    );
  };
  const group = (title: Two, Icon: LucideIcon, rows: ReactNode) => (
    <details open className="group border-b border-white/10 pb-3 last:border-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 py-2.5 font-semibold text-white [&::-webkit-details-marker]:hidden">
        <Icon className={`h-5 w-5 ${GOLD}`} aria-hidden="true" /> <span className="flex-1">{say(title)}</span>
        <ChevronRight className="h-4 w-4 rotate-90 text-[#C8D2DC] group-open:-rotate-90" aria-hidden="true" />
      </summary>
      {rows}
    </details>
  );
  const clear = () => {
    setQ('');
    setShown(STEP);
    setParams({}, { replace: true });
  };

  const left = (
    <Panel
      title={say(['Filter News', 'تصفية الأخبار'])}
      icon={Filter}
      className="flex-1"
      right={
        filtered ? (
          <button type="button" onClick={clear} className="inline-flex items-center gap-1 text-xs text-[#F5D27A] hover:underline">
            <X className="h-3.5 w-3.5" aria-hidden="true" /> {say(['Clear', 'مسح'])}
          </button>
        ) : undefined
      }
    >
      <SearchBox
        value={q}
        onChange={(v) => {
          setShown(STEP);
          setQ(v);
        }}
        label={say(['Search the news', 'ابحث في الأخبار'])}
      />
      <div className="mt-2">
        {group(['Region', 'المنطقة'], Globe, REGIONS.map(([k, l]) => pickRow('region', k, say(l), items.filter((i) => pass(i, 'region') && (!k || i.region === k)).length)))}
        {group(['Date', 'التاريخ'], CalendarDays, DATES.map(([k, l]) => pickRow('date', k, say(l))))}
        {group(['Language', 'اللغة'], Languages, [pickRow('lang', '', say(['All languages', 'كل اللغات'])), pickRow('lang', 'en', 'English', items.filter((i) => i.lang === 'en').length), pickRow('lang', 'ar', 'العربية', items.filter((i) => i.lang === 'ar').length)])}
      </div>
    </Panel>
  );

  const right = (
    <>
      <Panel title={say(['Most Covered This Week', 'الأكثر تغطية هذا الأسبوع'])} icon={TrendingUp}>
        <ol>
          {covered.map(({ s, n, count }, i) => (
            <li key={n} className="border-b border-white/8 last:border-0">
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setParams({ topic: String(n) }, { replace: true });
                  setShown(STEP);
                  toList();
                }}
                className="group flex w-full items-center gap-3 py-2 text-start"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#34D399] bg-[#065F46] text-sm font-bold tabular-nums text-white">{i + 1}</span>
                <img src={s[2]} alt="" loading="lazy" className="h-14 w-[84px] shrink-0 rounded-lg border border-white/15 object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-white group-hover:text-[#F5D27A]">{say(s[0])}</span>
                  <span className="text-xs text-[#B6C2CE]">
                    {count} {say(count === 1 ? ['story', 'خبر'] : ['stories', 'أخبار'])}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </Panel>
      <Panel title={say(['Saved Articles', 'الأخبار المحفوظة'])} icon={Bookmark}>
        <p className="text-sm leading-relaxed text-[#D5DCE6]">{say(['Press the bookmark on a story to read it later. Saved on this device.', 'اضغط على الإشارة بجانب الخبر لتقرأه لاحقًا. يُحفظ على هذا الجهاز.'])}</p>
        <button
          type="button"
          aria-pressed={onlySaved}
          onClick={() => {
            setQ('');
            setParams(onlySaved ? {} : { saved: '1' }, { replace: true });
            toList();
          }}
          className={`mt-3 inline-flex h-10 items-center gap-2 rounded-xl border px-5 text-sm font-semibold ${GREEN}`}
        >
          {say(onlySaved ? ['Show all news', 'عرض كل الأخبار'] : ['Show saved', 'عرض المحفوظات'])} <span className="tabular-nums">({saved.length})</span>
        </button>
      </Panel>
      <Panel title={say(['Our Sources', 'مصادرنا'])} icon={ShieldCheck}>
        <ul className="grid grid-cols-2 gap-2">
          {(data?.sources ?? []).map((s) => {
            const on = get('src') === s.key;
            return (
              <li key={s.key}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    put({ src: on ? '' : s.key });
                    toList();
                  }}
                  className={`flex h-full min-h-[52px] w-full flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition ${on ? 'border-[#34D399] bg-[#065F46] text-white' : 'border-white/15 bg-[#F8FAFC] text-[#0B1A26] hover:border-[#D4AF6A]'}`}
                >
                  <span dir="auto" className="line-clamp-2 text-[13.5px] font-bold leading-tight">{s.name}</span>
                  <span dir="ltr" className={`text-[11px] ${on ? 'text-[#A7F3D0]' : 'text-[#475569]'}`}>{s.site}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );

  const pics = illustrate(found.slice(0, shown));
  if (mobile)
    return (
      <Suspense fallback={<Loading />}>
        <NewsPhone {...{ found, pics, shown, loading, error, retry, saved, keep, day, source, get, put, q, setQ }} more={() => setShown((n) => n + 12)} cats={CATS} regions={REGIONS} dates={DATES} />
      </Suspense>
    );
  const card = (i: Item, n: number) => {
    const has = saved.some((x) => x.url === i.url);
    const c = catOf(i.cat);
    return (
      <article key={i.url} className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0A1826]/90 transition hover:border-[#D4AF6A]/60">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0B1A26]">
          <img src={pics[n]} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
          <span className={`absolute start-2 top-2 rounded-full border border-white/25 px-2.5 py-0.5 text-xs font-semibold text-white ${c.tone}`}>{say(c.label)}</span>
        </div>
        <div className="flex flex-1 flex-col p-3">
          <h3 dir="auto" className="line-clamp-3 text-start text-[15px] font-semibold leading-snug text-white">
            <a href={i.url} {...out} className="after:absolute after:inset-0 group-hover:text-[#F5D27A]">
              {i.title}
            </a>
          </h3>
          {i.text && (
            <p dir="auto" className="mt-1.5 line-clamp-2 text-start text-[13px] leading-relaxed text-[#B6C2CE]">
              {i.text}
            </p>
          )}
          <div className="mt-auto flex items-end gap-2 pt-2.5 text-xs text-[#B6C2CE]">
            <p className="min-w-0 flex-1">
              <span dir="auto" className="flex items-center gap-1 text-[#E9C46A]">
                <span className="truncate">{source.get(i.src)?.name ?? i.src}</span> <ExternalLink className="h-3 w-3 shrink-0" aria-label={say(['opens on the publisher’s site', 'يُفتح في موقع الناشر'])} />
              </span>
              {day(i.at)}
            </p>
            <button type="button" aria-pressed={has} aria-label={say(has ? ['Remove from saved', 'إزالة من المحفوظات'] : ['Save', 'حفظ'])} onClick={() => keep(i)} className={`relative z-10 -me-1 shrink-0 p-1.5 ${has ? GOLD : 'text-[#C8D2DC] hover:text-white'}`}>
              <Bookmark className="h-5 w-5" fill={has ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    );
  };
  const arrow = 'flex h-9 w-9 items-center justify-center rounded-full border border-white/40 bg-black/55 text-white hover:border-[#34D399]';
  const heading = onlySaved ? say(['Saved Articles', 'الأخبار المحفوظة']) : subject ? say(subject[0]) : cat !== 'all' ? say(catOf(cat).label) : say(['Latest Islamic News', 'أحدث الأخبار الإسلامية']);

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner
        crumb={say(['Islamic News', 'الأخبار الإسلامية'])}
        en={['Islamic', 'News']}
        ar={['الأخبار', 'الإسلامية']}
        subtitle={say(['News and updates from the Muslim world and the global Islamic community.', 'أخبار ومستجدات من العالم الإسلامي والمسلمين في كل مكان.'])}
        art={[art, artRtl]}
      />
      <div data-no-translate>
        <TileRow
          tight
          tiles={CATS.filter((c) => c.key === 'all' || c.key === cat || items.some((i) => i.cat === c.key)).map((c) => ({ key: c.key, label: say(c.label), icon: c.icon }))}
          value={onlySaved || subject ? '' : cat}
          onChange={(c) => put({ c: c === 'all' ? '' : c, saved: '', topic: '' })}
          label={say(['Subjects', 'الموضوعات'])}
        />
        <Board
          flow
          left={left}
          right={right}
          foot={
            <p>
              {say([
                'Headlines and excerpts belong to their publishers and link to the full story on their sites. They are collected automatically by words about Islam and Muslims, and are not written or checked by Quran Studio. Pictures are illustrations.',
                'العناوين والمقتطفات ملك لناشريها وتؤدي إلى الخبر كاملًا في مواقعهم. تُجمع آليًا حسب كلمات عن الإسلام والمسلمين، ولم يكتبها Quran Studio ولم يراجعها. الصور توضيحية.',
              ])}
            </p>
          }
        >
          {loading && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
          {error && <Failed message={say(['The news could not be loaded.', 'تعذّر تحميل الأخبار.'])} retry={retry} />}
          {topStory && (
            <section
              aria-label={say(['Top Stories', 'أبرز الأخبار'])}
              onPointerEnter={() => setStill(true)}
              onPointerLeave={() => setStill(false)}
              onFocus={() => setStill(true)}
              className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-[#0C1526]"
            >
              {topStory.cat === 'hajj' ? (
                <img src={ar ? heroKaabaRtl : heroKaaba} alt="" aria-hidden="true" className={`absolute inset-0 h-full w-full object-cover ${ar ? 'object-left' : 'object-right'}`} />
              ) : (
                <img src={pictures(topStory)[0]} alt="" aria-hidden="true" className="absolute inset-y-0 end-0 h-full w-full object-cover sm:w-[62%]" />
              )}
              <div className={`absolute inset-0 bg-gradient-to-r from-[#0C1526] rtl:bg-gradient-to-l ${topStory.cat === 'hajj' ? 'via-[#0C1526]/50 to-transparent' : 'via-[#0C1526]/85 sm:via-[#0C1526]/90 sm:via-[42%] to-transparent'}`} />
              <div className="relative flex min-h-[360px] max-w-[94%] flex-col items-start gap-3 p-5 pb-16 sm:max-w-[60%] sm:p-7 sm:pb-16">
                <span className="inline-flex items-center gap-2 rounded-xl border border-[#34D399]/70 bg-[#064E3B]/90 px-3.5 py-1.5 text-sm font-semibold text-white">
                  <Flame className={`h-4 w-4 ${GOLD}`} aria-hidden="true" /> {say(['Top Story', 'أبرز الأخبار'])}
                </span>
                <h2 dir="auto" className={`line-clamp-4 text-start text-2xl font-bold leading-tight text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.8)] sm:text-[30px] ${topStory.lang === 'ar' ? 'leading-snug' : 'font-serif'}`}>
                  {topStory.title}
                </h2>
                <p dir="auto" className="line-clamp-4 text-start text-[15px] leading-relaxed text-[#E6EBF1] [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">
                  {topStory.text}
                </p>
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#E3E8EE]">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className={`h-4 w-4 ${GOLD}`} aria-hidden="true" /> {day(topStory.at)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Newspaper className={`h-4 w-4 ${GOLD}`} aria-hidden="true" /> <bdi>{source.get(topStory.src)?.name}</bdi>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Tag className={`h-4 w-4 ${GOLD}`} aria-hidden="true" /> {say(catOf(topStory.cat).label)}
                  </span>
                </p>
                <a href={topStory.url} {...out} className={`mt-1 inline-flex h-11 items-center gap-2 rounded-xl border px-5 font-bold ${GREEN}`}>
                  {say(['Read Full Story', 'اقرأ الخبر كاملًا'])} <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
              {tops.length > 1 && (
                <div className="absolute bottom-3.5 end-4 flex items-center gap-2.5 text-sm text-white">
                  <button type="button" aria-label={say(['Previous', 'السابق'])} onClick={() => setSlide((n) => (n - 1 + tops.length) % tops.length)} className={arrow}>
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <span dir="ltr" className="tabular-nums [text-shadow:0_1px_6px_#000]">
                    {Math.min(slide, tops.length - 1) + 1} / {tops.length}
                  </span>
                  <button type="button" aria-label={say(['Next', 'التالي'])} onClick={() => setSlide((n) => (n + 1) % tops.length)} className={arrow}>
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </section>
          )}
          {data && (
            <section ref={list} aria-label={heading} className="flex-1 scroll-mt-24 rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4">
              <div className="mb-3 flex items-center gap-2.5">
                <Newspaper className={`h-6 w-6 shrink-0 ${GOLD}`} aria-hidden="true" />
                <h2 className="min-w-0 flex-1 text-lg font-semibold text-white">
                  {heading} <span className="text-sm font-normal tabular-nums text-[#9FB0C2]">({found.length})</span>
                </h2>
                {filtered && (
                  <button type="button" onClick={clear} className="text-sm text-[#E3E8EE] hover:text-[#F5D27A]">
                    {say(['View All News', 'كل الأخبار'])}
                  </button>
                )}
              </div>
              {found.length === 0 && <p className="py-10 text-center text-sm text-[#B6C2CE]">{say(['No stories here. Try another filter.', 'لا توجد أخبار هنا. جرّب تصفية أخرى.'])}</p>}
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">{found.slice(0, shown).map(card)}</div>
              {found.length > shown && (
                <button type="button" onClick={() => setShown((n) => n + STEP)} className="mx-auto mt-4 block rounded-full border border-[#34D399]/60 px-8 py-2 text-sm font-semibold text-white hover:bg-[#10B981]/20">
                  {say(['Show more', 'عرض المزيد'])} <span className="tabular-nums text-[#A7F3D0]">({found.length - shown})</span>
                </button>
              )}
            </section>
          )}
        </Board>
      </div>
    </PageShell>
  );
}
