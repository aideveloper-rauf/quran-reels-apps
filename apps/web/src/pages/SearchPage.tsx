/**
 * Global Search (design 24). The box in the design called "AI Search Summary" is a plain summary of what was found, with the
 * first references: nothing is written by a machine. Counts are the results we really hold ("+" where a service stops at its limit).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Bookmark, CalendarDays, ChevronRight, CirclePlay, ExternalLink, Filter, HandHeart, Headphones, Layers, LayoutGrid, List, Mic, Music, Newspaper, RotateCcw, ScrollText, Search, SlidersHorizontal, UserRound, X, Zap, type LucideIcon } from 'lucide-react';
import { Board, GREEN } from '../components/site/Board.tsx';
import { CONTAINER, Failed, Loading, PageShell, Panel, TileRow, useLocalState } from '../components/site/PageKit.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import type { Two } from '../components/media/media.ts';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { CARD, GOLD_CARD, Header, Hero, Pills, ROUND, Screen, Sheet, Tiles } from '../components/app/ui.tsx';
import { searchAll, type Found, type Kind, type Result } from '../components/search/search.ts';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import art from '../assets/search-banner.webp';
import artRtl from '../assets/search-banner-rtl.webp';
import haramArt from '../assets/app/haram.webp';
import books from '../assets/topics/books.webp';
import dua from '../assets/topics/dua.webp';
import mosque from '../assets/topics/mosque.webp';
import nabawi from '../assets/topics/nabawi.webp';
import quran from '../assets/topics/quran.webp';
import { QAyah } from '../components/quran-text/QuranWords.tsx';

/** An ayah among the results (its key is q2:255); other Arabic stays as it is. */
function Verse({ of, text }: { of: string; text: string }) {
  const at = /^q(\d+):(\d+)$/.exec(of);
  return at ? <QAyah surah={+at[1]} ayah={+at[2]} text={text} /> : <>{text}</>;
}

const KINDS: { key: Kind; label: Two; icon: LucideIcon; tone: string; image: string }[] = [
  { key: 'quran', label: ['Quran', 'القرآن'], icon: BookOpen, tone: 'border-[#34D399] bg-[#065F46]', image: quran },
  { key: 'hadith', label: ['Hadith', 'الحديث'], icon: Layers, tone: 'border-[#FBBF24] bg-[#7C4A03]', image: books },
  { key: 'audio', label: ['Recitation', 'التلاوات'], icon: Headphones, tone: 'border-[#60A5FA] bg-[#1E3A8A]', image: mosque },
  { key: 'duas', label: ['Duas & Adhkar', 'الأدعية والأذكار'], icon: HandHeart, tone: 'border-[#22D3EE] bg-[#155E75]', image: dua },
  { key: 'talks', label: ['Talks', 'المحاضرات'], icon: CirclePlay, tone: 'border-[#C084FC] bg-[#581C87]', image: mosque },
  { key: 'nasheeds', label: ['Nasheeds', 'الأناشيد'], icon: Music, tone: 'border-[#F472B6] bg-[#831843]', image: nabawi },
  { key: 'news', label: ['News', 'الأخبار'], icon: Newspaper, tone: 'border-[#FB923C] bg-[#9A3412]', image: mosque },
  { key: 'pages', label: ['Pages & Quiz', 'الصفحات والاختبارات'], icon: LayoutGrid, tone: 'border-[#94A3B8] bg-[#334155]', image: mosque },
];
const TOPICS: Two[] = [
  ['Patience', 'الصبر'],
  ['Forgiveness', 'المغفرة'],
  ['Surah Al-Kahf', 'سورة الكهف'],
  ['Gratitude', 'الشكر'],
  ['Parents', 'الوالدين'],
  ['Charity', 'الصدقة'],
  ['Surah Yasin', 'سورة يس'],
  ['Ramadan', 'رمضان'],
  ['Anxiety and sorrow', 'الهم والحزن'],
  ['Prayer', 'الصلاة'],
  ['Paradise', 'الجنة'],
  ['Knowledge', 'العلم'],
];
const DATES: [string, Two][] = [
  ['', ['Any time', 'أي وقت']],
  ['7', ['Last 7 days', 'آخر 7 أيام']],
  ['30', ['Last 30 days', 'آخر 30 يومًا']],
  ['365', ['Last year', 'آخر سنة']],
];
const STEP = 10;
const GOLD = 'text-[#FACC15]';

interface Speech {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: { 0: { transcript: string } }[] }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}
const SpeechApi = typeof window === 'undefined' ? undefined : ((window as unknown as Record<string, new () => Speech>).SpeechRecognition ?? (window as unknown as Record<string, new () => Speech>).webkitSpeechRecognition);

export function SearchPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const [params, setParams] = useSearchParams();
  const asked = (params.get('q') ?? '').trim();
  const exact = params.get('exact') === '1';
  const kind = KINDS.some((k) => k.key === params.get('t')) ? (params.get('t') as Kind) : 'all';
  const [text, setText] = useState(asked);
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [tries, setTries] = useState(0);
  const [by, setBy] = useState('');
  const [date, setDate] = useState('');
  const [sort, setSort] = useState('best');
  const [shown, setShown] = useState(STEP);
  const [grid, setGrid] = useLocalState('qs.search.grid', false);
  const [saved, setSaved] = useLocalState<Result[]>('qs.search.saved', []);
  const [recent, setRecent] = useLocalState<string[]>('qs.search.recent', []);
  const [advanced, setAdvanced] = useState(exact);
  const [listening, setListening] = useState(false);
  const [deaf, setDeaf] = useState(false);
  const speech = useRef<Speech | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const mobile = useIsMobile();
  const [filters, setFilters] = useState(false);

  useEffect(() => setPageSeo({ title: 'Search the Quran, Hadith, Duas, Talks and more | Quran Studio', description: 'One search for the whole of Quran Studio: Quran, hadith, duas, reciters, talks, nasheeds, news and quizzes.', path: '/search' }), []);
  useEffect(() => {
    setText(asked);
    setBy('');
    setDate('');
    setSort('best');
    setShown(STEP);
    setError(false);
    if (asked.length < 2) {
      setFound(null);
      setBusy(false);
      if (window.matchMedia('(min-width: 1024px)').matches) box.current?.focus({ preventScroll: true });
      return;
    }
    let alive = true;
    setBusy(true);
    setRecent((r) => [asked, ...r.filter((x) => x !== asked)].slice(0, 8));
    searchAll(asked, { exact, ar })
      .then((f) => alive && setFound(f))
      .catch(() => alive && setError(true))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, exact, ar, tries]);
  useEffect(() => () => speech.current?.stop(), []);

  const go = (q: string, more: Record<string, string> = {}) => {
    const p = new URLSearchParams(q.trim() ? { q: q.trim(), ...(exact ? { exact: '1' } : {}), ...more } : {});
    setParams(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const pick = (k: string) => {
    const p = new URLSearchParams(params);
    if (k === 'all') p.delete('t');
    else p.set('t', k);
    setBy('');
    setShown(STEP);
    setParams(p, { replace: true });
  };
  const listen = () => {
    if (listening) return speech.current?.stop();
    if (!SpeechApi) return;
    const s = new SpeechApi();
    speech.current = s;
    s.lang = { ar: 'ar-SA', ur: 'ur-PK', id: 'id-ID', tr: 'tr-TR', fr: 'fr-FR' }[lang as string] ?? 'en-US';
    s.interimResults = false;
    setDeaf(false);
    s.onresult = (e) => {
      const said = e.results[0][0].transcript;
      setText(said);
      go(said);
    };
    s.onerror = () => setDeaf(true);
    s.onend = () => setListening(false);
    setListening(true);
    s.start();
  };

  const count = (k: Kind) => found?.results[k].length ?? 0;
  const plus = (k: Kind) => (found?.more[k] ? '+' : '');
  const total = KINDS.reduce((n, k) => n + count(k.key), 0);
  const anyMore = KINDS.some((k) => found?.more[k.key]) ? '+' : '';

  const pool = useMemo(() => {
    if (!found) return [];
    if (kind !== 'all') return found.results[kind];
    // Two of each section in turn: the best of every section stands on the first page.
    const out: Result[] = [];
    for (let i = 0; i < 60; i += 2) for (const k of KINDS) out.push(...found.results[k.key].slice(i, i + 2));
    return out;
  }, [found, kind]);
  const sources = useMemo(() => {
    const m = new Map<string, { label: Two; n: number }>();
    for (const r of pool) if (r.by) m.set(r.by[0], { label: r.by, n: (m.get(r.by[0])?.n ?? 0) + 1 });
    return [...m].sort((a, b) => b[1].n - a[1].n).slice(0, 8);
  }, [pool]);
  const dated = pool.some((r) => r.at);
  let list = pool.filter((r) => (!by || r.by?.[0] === by) && (!date || (r.at && Date.now() - Date.parse(r.at) < Number(date) * 864e5)));
  if (sort === 'new') list = [...list].sort((a, b) => ((a.at ?? '') < (b.at ?? '') ? 1 : -1));

  const keep = (r: Result) => setSaved((s) => (s.some((x) => x.key === r.key) ? s.filter((x) => x.key !== r.key) : [r, ...s].slice(0, 100)));
  const chip = 'rounded-full border border-white/20 bg-white/[0.04] px-3 py-0.5 text-[13px] text-[#D5DCE6]';
  const row = (r: Result) => {
    const k = KINDS.find((x) => x.key === r.kind)!;
    const has = saved.some((x) => x.key === r.key);
    const name = <span dir="auto" className="block text-start">{say(r.title)}</span>;
    const cls = 'after:absolute after:inset-0 group-hover:text-[#F5D27A]';
    return (
      <li key={r.key} className={`group relative flex gap-4 ${grid ? 'flex-col rounded-xl border border-white/12 bg-white/[0.03] p-3' : 'border-b border-white/10 py-3.5 last:border-0'}`}>
        <div className={`shrink-0 overflow-hidden ${grid ? '' : 'hidden w-[150px] sm:block 2xl:w-[176px]'}`}>
          {r.kind === 'quran' ? (
            <div className="flex aspect-[16/9] w-full items-center justify-center rounded-xl border-4 border-double border-[#B8893E] bg-[#F6EBCB] px-2 text-center">
              <span lang="ar" dir="rtl" className="font-quran text-[19px] leading-snug text-[#3B2A0B]">{r.by?.[1] ? `سورة ${r.by[1]}` : ''}</span>
            </div>
          ) : r.face ? (
            <div className="flex aspect-[16/9] w-full items-center justify-center rounded-xl border border-white/12 bg-[#0B2231]">
              {r.image ? <img src={r.image} alt="" loading="lazy" className="h-[74px] w-[74px] rounded-full border-2 border-[#D4AF6A]/70 object-cover" /> : <UserRound className={`h-10 w-10 ${GOLD}`} aria-hidden="true" />}
            </div>
          ) : (
            <img src={r.image ?? k.image} alt="" loading="lazy" className="aspect-[16/9] w-full rounded-xl border border-white/15 object-cover" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className={`rounded-full border px-3 py-px text-[13px] font-semibold text-white ${k.tone}`}>{say(k.label)}</span>
            <button type="button" aria-pressed={has} aria-label={say(has ? ['Remove from saved', 'إزالة من المحفوظات'] : ['Save', 'حفظ'])} onClick={() => keep(r)} className={`relative z-10 p-1 ${has ? GOLD : 'text-[#C8D2DC] hover:text-white'}`}>
              <Bookmark className="h-5 w-5" fill={has ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>
          <h3 className="mt-0.5 line-clamp-2 text-[17px] font-semibold leading-snug text-white">
            {r.to ? (
              <Link to={r.to} className={cls}>
                {name}
              </Link>
            ) : (
              <a href={r.href} target="_blank" rel="noopener noreferrer" className={cls}>
                {name}
              </a>
            )}
          </h3>
          {r.arabic && r.key[0] !== 's' && (
            <p lang="ar" dir="rtl" className="mt-1 line-clamp-3 font-quran text-[21px] leading-[1.9] text-[#F5F1E8]">
              <Verse of={r.key} text={r.arabic} />
            </p>
          )}
          {r.text && (
            <p dir="auto" className="mt-0.5 line-clamp-3 text-start text-[15px] leading-relaxed text-[#C8D2DC]">
              {r.text}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {r.chips.filter((c) => say(c)).map((c) => (
              <span key={c[0]} dir="auto" className={chip}>
                {say(c)}
              </span>
            ))}
            {r.more?.map((m) => (
              <Link key={m.to} to={m.to} className={`relative z-10 ${chip} !border-[#34D399]/60 !text-white hover:bg-[#10B981]/25`}>
                {say(m.label)}
              </Link>
            ))}
            {r.href && <ExternalLink className="h-4 w-4 text-[#E9C46A]" aria-label={say(['opens on the publisher’s site', 'يُفتح في موقع الناشر'])} />}
          </div>
        </div>
      </li>
    );
  };

  const option = (name: string, on: boolean, label: string, onPick: () => void, n?: string) => (
    <label key={`${name}-${label}`} className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[15px] ${on ? 'text-white' : 'text-[#D5DCE6] hover:bg-white/5'}`}>
      <input type="radio" name={name} checked={on} onChange={onPick} className="h-4 w-4 shrink-0 accent-[#22C55E]" />
      <span dir="auto" className="min-w-0 flex-1 truncate text-start">{label}</span>
      {n !== undefined && <span dir="ltr" className="text-xs tabular-nums text-[#9FB0C2]">{n}</span>}
    </label>
  );
  const group = (title: Two, rows: ReactNode) => (
    <details open className="group border-b border-white/10 pb-3 last:border-0">
      <summary className="flex cursor-pointer list-none items-center justify-between py-2.5 font-semibold text-white [&::-webkit-details-marker]:hidden">
        {say(title)} <ChevronRight className="h-4 w-4 rotate-90 text-[#C8D2DC] group-open:-rotate-90" aria-hidden="true" />
      </summary>
      {rows}
    </details>
  );
  const left = (
    <Panel title={say(['Refine Results', 'تصفية النتائج'])} icon={Filter} className="flex-1">
      {group(['Content Type', 'نوع المحتوى'], [option('kind', kind === 'all', say(['All Types', 'كل الأنواع']), () => pick('all')), ...KINDS.map((k) => option('kind', kind === k.key, say(k.label), () => pick(k.key), found ? `${count(k.key)}${plus(k.key)}` : undefined))])}
      {sources.length > 1 && group(['Source', 'المصدر'], [option('by', !by, say(['All sources', 'كل المصادر']), () => setBy('')), ...sources.map(([key, s]) => option('by', by === key, say(s.label), () => setBy(key), String(s.n)))])}
      {dated && group(['Date', 'التاريخ'], DATES.map(([k, l]) => option('date', date === k, say(l), () => setDate(k))))}
      <button
        type="button"
        onClick={() => {
          setBy('');
          setDate('');
          setSort('best');
          pick('all');
        }}
        className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/20 text-[#E3E8EE] hover:border-[#D4AF6A]"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" /> {say(['Reset Filters', 'إعادة الضبط'])}
      </button>
    </Panel>
  );

  const s = found?.surah;
  const tile = 'flex min-h-[58px] items-center gap-2.5 rounded-xl border bg-gradient-to-br px-3 py-2 text-start text-sm font-medium leading-tight text-white hover:brightness-125';
  const quick: { label: Two; icon: LucideIcon; cls: string; to?: string; kind?: Kind }[] = [
    { label: s ? [`Read ${s.nameTransliteration}`, `اقرأ سورة ${s.nameArabic}`] : ['Read the Quran', 'اقرأ القرآن'], icon: BookOpen, cls: 'from-[#0B6B4E] to-[#063A2D] border-[#34D399]/60', to: `/quran${s ? `/${s.surahNumber}` : ''}` },
    { label: s ? [`Listen to ${s.nameTransliteration}`, `استمع إلى ${s.nameArabic}`] : ['Listen to Recitation', 'استمع للتلاوة'], icon: Headphones, cls: 'from-[#155E75] to-[#0A3040] border-[#22D3EE]/60', to: `/listen${s ? `/${s.surahNumber}` : ''}` },
    { label: ['Tafsir', 'التفسير'], icon: Layers, cls: 'from-[#5B2A86] to-[#2E1450] border-[#C084FC]/60', to: `/quran/${s?.surahNumber ?? 1}?tab=tafsir` },
    { label: ['Related Duas', 'أدعية'], icon: HandHeart, cls: 'from-[#7C5A0A] to-[#3F2D05] border-[#FBBF24]/60', kind: 'duas', to: '/duas' },
    { label: ['Related Talks', 'محاضرات'], icon: CirclePlay, cls: 'from-[#831843] to-[#420C22] border-[#F472B6]/60', kind: 'talks', to: '/talks' },
    { label: ['Related Hadith', 'أحاديث'], icon: ScrollText, cls: 'from-[#4C1D95] to-[#26104A] border-[#A78BFA]/60', kind: 'hadith', to: '/hadith' },
  ];
  const keyRefs = found ? found.results.quran.filter((r) => r.key[0] === 'q').slice(0, 4) : [];
  const right = (
    <>
      {found && !busy && total > 0 && (
        <section className="rounded-2xl border border-[#60A5FA]/60 bg-gradient-to-br from-[#0B4A6F] via-[#1E2F7A] to-[#5B21B6] p-4">
          <h2 className="mb-2 flex items-center gap-2.5 text-[17px] font-semibold text-white">
            <Search className="h-5 w-5" aria-hidden="true" /> {say(['Search Summary', 'ملخص البحث'])}
          </h2>
          <p className="text-[15px] leading-relaxed text-[#EEF2FF]">
            {say(['Found:', 'وُجد:'])}{' '}
            {KINDS.filter((k) => count(k.key))
              .map((k) => `${say(k.label)} ${count(k.key)}${plus(k.key)}`)
              .join(ar ? '، ' : ', ')}
            .
          </p>
          {keyRefs.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-white">
              {say(['Key references:', 'أهم الآيات:'])}
              {keyRefs.map((r) => (
                <Link key={r.key} to={r.to!} dir="ltr" className="rounded-full bg-[#A5F3FC] px-3 py-0.5 font-semibold tabular-nums text-[#0B2A4A] hover:bg-white">
                  {r.key.slice(1)}
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
      <Panel title={say(['Quick Links', 'روابط سريعة'])} icon={Zap}>
        <div className="grid grid-cols-2 gap-2.5">
          {quick.map((x) =>
            x.kind && found && count(x.kind) ? (
              <button key={x.label[0]} type="button" onClick={() => pick(x.kind!)} className={`${tile} ${x.cls}`}>
                <x.icon className="h-6 w-6 shrink-0" aria-hidden="true" /> {say(x.label)}
              </button>
            ) : (
              <Link key={x.label[0]} to={x.to!} className={`${tile} ${x.cls}`}>
                <x.icon className="h-6 w-6 shrink-0" aria-hidden="true" /> {say(x.label)}
              </Link>
            ),
          )}
        </div>
      </Panel>
      {saved.length > 0 && (
        <Panel title={say(['Saved Results', 'النتائج المحفوظة'])} icon={Bookmark}>
          <ul>
            {saved.slice(0, 5).map((r) => (
              <li key={r.key} className="flex items-center gap-2 border-b border-white/8 py-1.5 last:border-0">
                {r.to ? (
                  <Link to={r.to} dir="auto" className="min-w-0 flex-1 truncate text-start text-[15px] text-white hover:text-[#F5D27A]">
                    {say(r.title)}
                  </Link>
                ) : (
                  <a href={r.href} target="_blank" rel="noopener noreferrer" dir="auto" className="min-w-0 flex-1 truncate text-start text-[15px] text-white hover:text-[#F5D27A]">
                    {say(r.title)}
                  </a>
                )}
                <button type="button" aria-label={say(['Remove', 'إزالة'])} onClick={() => keep(r)} className="p-1 text-[#9FB0C2] hover:text-white">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel title={say(asked ? ['More to Search', 'ابحث أيضًا عن'] : ['Popular Topics', 'موضوعات للبحث'])} icon={Search}>
        <div className="flex flex-wrap gap-2">
          {TOPICS.filter((t) => say(t).toLowerCase() !== asked.toLowerCase()).slice(0, 10).map((t) => (
            <button key={t[0]} type="button" onClick={() => go(say(t))} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3.5 py-1.5 text-sm text-[#E3E8EE] hover:border-[#34D399]">
              <Search className="h-3.5 w-3.5" aria-hidden="true" /> {say(t)}
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
  if (mobile) {
    const mIcon = (r: Result) => KINDS.find((k) => k.key === r.kind)!.icon;
    const card = (r: Result) => {
      const Icon = mIcon(r);
      const body = (
        <>
          {r.face && r.image ? <img src={r.image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-[#D4AF6A]/70" /> : <Icon className="mt-0.5 h-8 w-8 shrink-0 text-[#FACC15]" strokeWidth={1.6} aria-hidden="true" />}
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] text-[#C3D4CE]">
              {say(KINDS.find((k) => k.key === r.kind)!.label)}
              {kind === 'all' && count(r.kind) > 1 && ` – ${count(r.kind)}${plus(r.kind)} ${say(['results', 'نتيجة'])}`}
            </span>
            {r.arabic && r.key[0] !== 's' && (
              <span lang="ar" dir="rtl" className="mt-0.5 line-clamp-2 font-quran text-[21px] leading-[1.9] text-white">
                <Verse of={r.key} text={r.arabic} />
              </span>
            )}
            <span dir="auto" className={`text-start leading-snug text-white ${r.text || r.arabic ? 'block w-fit max-w-full truncate rounded-full border border-[#B8923F]/80 px-3 py-0.5 text-[14px] text-[#FDE68A]' : 'line-clamp-2 text-[17px] font-semibold'} ${r.text ? 'mt-1.5' : 'mt-0.5'}`}>
              {say(r.title)}
            </span>
            {r.text && (
              <span dir="auto" className="mt-1.5 line-clamp-3 text-start text-[15.5px] leading-relaxed text-[#E3ECE9]">
                {r.text}
              </span>
            )}
            {r.chips.some((c) => say(c)) && <span dir="auto" className="mt-1 block truncate text-start text-[13.5px] text-[#9FB5AE]">{r.chips.map(say).filter(Boolean).join(' • ')}</span>}
          </span>
          {r.href ? <ExternalLink className="h-5 w-5 shrink-0 self-center text-[#E9C46A]" aria-label={say(['opens on the publisher’s site', 'يُفتح في موقع الناشر'])} /> : <ChevronRight className="h-5 w-5 shrink-0 self-center" aria-hidden="true" />}
        </>
      );
      const cls = 'flex min-w-0 flex-1 gap-3 px-3.5 py-3 text-start';
      const has = saved.some((x) => x.key === r.key);
      return (
        <li key={r.key} className={`${CARD} relative mb-2.5 flex`}>
          {r.to ? (
            <Link to={r.to} className={cls}>
              {body}
            </Link>
          ) : (
            <a href={r.href} target="_blank" rel="noopener noreferrer" className={cls}>
              {body}
            </a>
          )}
          <button type="button" aria-pressed={has} aria-label={say(has ? ['Remove from saved', 'إزالة من المحفوظات'] : ['Save', 'حفظ'])} onClick={() => keep(r)} className="absolute end-1 top-1 flex h-10 w-10 items-center justify-center">
            <Bookmark className={`h-[18px] w-[18px] ${has ? 'fill-current text-[#FACC15]' : 'text-[#C3D4CE]'}`} aria-hidden="true" />
          </button>
        </li>
      );
    };
    return (
      <Screen
        tab="quran"
        header={
          <Header
            logo
            title={say(['Global Search', 'البحث الشامل'])}
            sub={say(['Search Quran, Hadith, Dua, Talks …', 'القرآن والحديث والأدعية والمحاضرات …'])}
            right={
              SpeechApi && (
                <button type="button" aria-pressed={listening} aria-label={say(['Voice Search', 'بحث صوتي'])} onClick={listen} className={`${ROUND} ${listening ? 'animate-pulse !bg-rose-600' : ''}`}>
                  <Mic className="h-5 w-5" aria-hidden="true" />
                </button>
              )
            }
          />
        }
      >
        {!asked && <Hero src={haramArt} className="h-[136px]" />}
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            box.current?.blur();
            go(text, kind === 'all' ? {} : { t: kind });
          }}
          className="mb-3 flex h-[52px] items-center gap-2.5 rounded-full border-2 border-[#D4AF6A]/70 bg-black/25 ps-4 focus-within:border-[color:var(--ap-on)]"
        >
          <Search className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
          <input ref={box} type="search" enterKeyHint="search" value={text} dir={text ? 'auto' : undefined} onChange={(e) => setText(e.target.value)} aria-label={say(['Search Quran Studio', 'ابحث في الموقع'])} placeholder={say(['Word, surah, 2:255, reciter…', 'كلمة أو سورة أو 2:255 أو قارئ…'])} className="h-full min-w-0 flex-1 bg-transparent text-[17px] text-white outline-none placeholder:text-[#B6C9C3] [&::-webkit-search-cancel-button]:hidden" />
          {text && (
            <button
              type="button"
              aria-label={say(['Clear', 'مسح'])}
              onClick={() => {
                setText('');
                box.current?.focus();
              }}
              className="flex h-11 w-11 items-center justify-center text-white"
            >
              <X className="h-5 w-5 rounded-full bg-white/15 p-0.5" aria-hidden="true" />
            </button>
          )}
        </form>
        {deaf && <p className="mb-2 text-[15px] text-rose-200">{say(['The microphone could not be used. Please allow it, or type your search.', 'تعذّر استخدام الميكروفون. اسمح به أو اكتب بحثك.'])}</p>}
        {asked && found && !busy && <Pills label={say(['Kinds of results', 'أنواع النتائج'])} value={kind as Kind | 'all'} onChange={pick} items={[['all', say(['All', 'الكل'])], ...KINDS.filter((k) => count(k.key)).map((k): [Kind, string] => [k.key, `${say(k.label)} (${count(k.key)}${plus(k.key)})`])]} />}
        {!asked && (
          <>
            <Tiles
              cols={5}
              label={say(['Where to search', 'أين تبحث'])}
              value={['all', 'quran', 'hadith', 'duas', 'news'].includes(kind) ? kind : null}
              onChange={pick}
              items={[
                ['all', say(['All', 'الكل']), Search],
                ['quran', say(['Quran', 'القرآن']), BookOpen],
                ['hadith', say(['Hadith', 'الحديث']), ScrollText],
                ['duas', say(['Dua', 'الأدعية']), HandHeart],
                ['news', say(['News', 'الأخبار']), Newspaper],
              ]}
            />
          </>
        )}
        {!asked && (
          <section className={`${GOLD_CARD} px-4 py-4`}>
            <h2 className="text-[18px] font-bold text-white">{recent.length ? say(['Recent searches', 'عمليات البحث الأخيرة']) : say(['What are you looking for?', 'عمَّ تبحث؟'])}</h2>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {[...recent, ...TOPICS.map(say).filter((x) => !recent.includes(x))].slice(0, 12).map((r) => (
                <button key={r} type="button" dir="auto" onClick={() => go(r, kind === 'all' ? {} : { t: kind })} className="min-h-10 rounded-full border border-[color:var(--ap-line)] bg-black/20 px-4 text-[15px] text-[#E3ECE9]">
                  {r}
                </button>
              ))}
            </div>
            {recent.length > 0 && (
              <button type="button" onClick={() => setRecent([])} className="mt-3 min-h-10 text-[14.5px] text-[#9FB5AE]">
                {say(['Clear recent searches', 'مسح عمليات البحث الأخيرة'])}
              </button>
            )}
          </section>
        )}
        {!asked && (
          <>
            <h2 className="mb-2 mt-5 text-[18px] font-bold text-white">{say(['Search by Category', 'ابحث حسب القسم'])}</h2>
            <Tiles cols={3} label={say(['Search by Category', 'ابحث حسب القسم'])} value={kind === 'all' ? null : kind} onChange={(k) => (pick(k), box.current?.focus())} items={KINDS.filter((k) => k.key !== 'quran' && k.key !== 'hadith').map((k): [string, string, LucideIcon] => [k.key, say(k.label), k.icon])} />
          </>
        )}
        {!asked && saved.length > 0 && (
          <>
            <h2 className="mb-2 mt-5 text-[18px] font-bold text-white">{say(['Saved Results', 'النتائج المحفوظة'])}</h2>
            <ul>{saved.slice(0, 20).map(card)}</ul>
          </>
        )}
        <div aria-live="polite" aria-busy={busy}>
          {busy && <Loading label={say(['Searching…', 'جارٍ البحث…'])} />}
          {error && !busy && <Failed message={say(['The search did not work. Please try again.', 'لم ينجح البحث. حاول مرة أخرى.'])} retry={() => setTries((n) => n + 1)} />}
          {asked && found && !busy && (
            <>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-[18px] font-bold text-white">
                  {say(['Search Results', 'نتائج البحث'])} ({kind === 'all' ? `${total}${anyMore}` : `${count(kind)}${plus(kind)}`})
                </h2>
                <button type="button" aria-label={say(['Refine Results', 'تصفية النتائج'])} onClick={() => setFilters(true)} className={ROUND}>
                  <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              {found.failed.length > 0 && (
                <p className="mb-2.5 rounded-xl border border-[#FBBF24]/50 bg-[#7C4A03]/30 px-4 py-2.5 text-[15px] text-[#FDE68A]">
                  {say(['Could not be searched just now:', 'تعذّر البحث الآن في:'])} {found.failed.map((f) => say(KINDS.find((k) => k.key === f)!.label)).join(ar ? '، ' : ', ')}{' '}
                  <button type="button" onClick={() => setTries((n) => n + 1)} className="min-h-8 font-semibold text-white underline">
                    {say(['Try again', 'إعادة المحاولة'])}
                  </button>
                </p>
              )}
              {total > 0 && total === count('hadith') && <p className="mb-2.5 text-[14.5px] text-[#D5E2DE]">{say(['No exact matches. These hadith are the closest in meaning, and may not be about your words.', 'لا توجد نتائج مطابقة. هذه أقرب الأحاديث معنًى، وقد لا تتعلق بكلماتك.'])}</p>}
              {list.length === 0 && <p className="py-12 text-center text-[16px] text-[#C3D4CE]">{say(['Nothing found. Try another word or fewer words.', 'لا نتائج. جرّب كلمة أخرى أو كلمات أقل.'])}</p>}
              <ul>{list.slice(0, shown).map(card)}</ul>
              {list.length > shown && (
                <button type="button" onClick={() => setShown((n) => n + STEP)} className="mx-auto mt-2 block h-12 rounded-full border border-[color:var(--ap-on)]/70 px-8 text-[16px] font-semibold text-white">
                  {say(['Show more', 'عرض المزيد'])} ({list.length - shown})
                </button>
              )}
              <p className="mt-4 text-[13px] leading-relaxed text-[#9FB5AE]">{say(['Hadith are found by meaning with Kalimat.dev, the Quran with QuranHub (Qurani.ai). “+” means there are more than shown.', 'البحث في الحديث بالمعنى عبر Kalimat.dev وفي القرآن عبر QuranHub (Qurani.ai). وعلامة «+» تعني أن هناك نتائج أخرى.'])}</p>
            </>
          )}
        </div>
        {filters && (
          <Sheet title={say(['Refine Results', 'تصفية النتائج'])} onClose={() => setFilters(false)}>
            {sources.length > 1 && group(['Source', 'المصدر'], [option('by', !by, say(['All sources', 'كل المصادر']), () => setBy('')), ...sources.map(([key, s]) => option('by', by === key, say(s.label), () => setBy(key), String(s.n)))])}
            {dated && group(['Date', 'التاريخ'], DATES.map(([k, l]) => option('date', date === k, say(l), () => setDate(k))))}
            {dated && group(['Order', 'الترتيب'], [option('sort', sort === 'best', say(['Relevance', 'الأنسب']), () => setSort('best')), option('sort', sort === 'new', say(['Newest', 'الأحدث']), () => setSort('new'))])}
            <label className="flex min-h-12 items-center gap-3 px-2 text-[16px] text-white">
              <input type="checkbox" checked={exact} onChange={(e) => go(asked, { exact: e.target.checked ? '1' : '0' })} className="h-5 w-5 accent-[#22C55E]" /> {say(['Quran: exact words only', 'القرآن: الكلمات كما هي فقط'])}
            </label>
          </Sheet>
        )}
      </Screen>
    );
  }
  const pill = 'inline-flex h-12 items-center justify-center gap-2.5 rounded-full border px-5 text-[15px] transition';

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner
        crumb={say(['Global Search', 'البحث الشامل'])}
        en={['Global', 'Search']}
        ar={['البحث', 'الشامل']}
        subtitle={say(['Search the whole of Quran Studio: Quran, hadith, reciters, duas, talks, news and more.', 'ابحث في Quran Studio كله: القرآن والحديث والقراء والأدعية والمحاضرات والأخبار.'])}
        art={[art, artRtl]}
      />
      <div data-no-translate>
        <section className={`${CONTAINER} pt-4`} aria-label={say(['Search', 'بحث'])}>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              box.current?.blur();
              go(text);
            }}
            className="flex flex-col gap-3 lg:flex-row lg:items-center"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-[#22D3EE]/70 bg-[#061620] py-1.5 pe-1.5 ps-4 shadow-[0_0_22px_rgba(34,211,238,0.22)] focus-within:border-[#34D399] sm:ps-6">
              <Search className="h-6 w-6 shrink-0 text-white" aria-hidden="true" />
              <input
                ref={box}
                type="search"
                value={text}
                dir={text ? 'auto' : undefined}
                onChange={(e) => setText(e.target.value)}
                aria-label={say(['Search Quran Studio', 'ابحث في الموقع'])}
                placeholder={say(['Word, surah, 2:255, reciter…', 'كلمة أو سورة أو 2:255 أو قارئ…'])}
                className="h-11 min-w-0 flex-1 bg-transparent text-lg text-white outline-none placeholder:text-[#9FB0C2] [&::-webkit-search-cancel-button]:hidden"
              />
              {text && (
                <button
                  type="button"
                  aria-label={say(['Clear', 'مسح'])}
                  onClick={() => {
                    setText('');
                    box.current?.focus();
                  }}
                  className="p-2 text-white"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
              <button type="submit" className={`h-11 rounded-full border px-5 font-bold sm:px-8 ${GREEN}`}>
                {say(['Search', 'بحث'])}
              </button>
            </div>
            <div className="flex gap-3">
              {SpeechApi && (
                <button type="button" onClick={listen} aria-pressed={listening} className={`${pill} flex-1 ${listening ? 'animate-pulse border-rose-400 bg-rose-500/25 text-white' : 'border-white/25 bg-[#0B1A26] text-[#E3E8EE] hover:border-[#D4AF6A]'}`}>
                  <Mic className="h-5 w-5" aria-hidden="true" /> <span className="whitespace-nowrap">{listening ? say(['Listening…', 'أستمع…']) : say(['Voice Search', 'بحث صوتي'])}</span>
                </button>
              )}
              <button type="button" aria-expanded={advanced} onClick={() => setAdvanced((a) => !a)} className={`${pill} flex-1 border-white/25 bg-[#0B1A26] text-[#E3E8EE] hover:border-[#D4AF6A]`}>
                <SlidersHorizontal className="h-5 w-5" aria-hidden="true" /> <span className="whitespace-nowrap">{say(['Advanced', 'متقدم'])}</span>
              </button>
            </div>
          </form>
          {deaf && <p className="mt-2 text-sm text-rose-200">{say(['The microphone could not be used. Please allow it, or type your search.', 'تعذّر استخدام الميكروفون. اسمح به أو اكتب بحثك.'])}</p>}
          {advanced && (
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-white/12 bg-[#0B1A26] px-4 py-3 text-[15px] text-[#E3E8EE]">
              <label className="inline-flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={exact}
                  onChange={(e) => {
                    const p = new URLSearchParams(params);
                    if (e.target.checked) p.set('exact', '1');
                    else p.delete('exact');
                    setParams(p, { replace: true });
                  }}
                  className="h-5 w-5 accent-[#22C55E]"
                />
                {say(['Quran: exact words only', 'القرآن: الكلمات كما هي فقط'])}
              </label>
              <span className="text-sm text-[#B6C2CE]">{say(['Tips: “Surah Al-Baqarah patience” searches inside a surah; “2:255” opens an ayah.', 'تلميح: «سورة البقرة الصبر» يبحث داخل السورة، و«2:255» يعرض الآية.'])}</span>
            </div>
          )}
        </section>
        <TileRow
          tight
          tiles={[{ key: 'all', label: `${say(['All Results', 'كل النتائج'])}${found ? ` (${total}${anyMore})` : ''}`, icon: Layers }, ...KINDS.map((k) => ({ key: k.key, label: `${say(k.label)}${found ? ` (${count(k.key)}${plus(k.key)})` : ''}`, icon: k.icon }))]}
          value={kind}
          onChange={pick}
          label={say(['Kinds of results', 'أنواع النتائج'])}
        />
        <Board
          flow
          left={left}
          right={right}
          foot={<p>{say(['Hadith are found by meaning with Kalimat.dev, the Quran with QuranHub (Qurani.ai); everything else is searched on this site. “+” means there are more than shown.', 'البحث في الحديث بالمعنى عبر Kalimat.dev وفي القرآن عبر QuranHub (Qurani.ai)، وما سوى ذلك يُبحث فيه داخل الموقع. وعلامة «+» تعني أن هناك نتائج أخرى.'])}</p>}
        >
          <section aria-live="polite" aria-busy={busy} className="flex-1 rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4">
            {!asked && (
              <div className="py-6 text-center">
                <Search className={`mx-auto h-12 w-12 ${GOLD}`} aria-hidden="true" />
                <h2 className="mt-3 text-xl font-semibold text-white">{say(['What are you looking for?', 'عمَّ تبحث؟'])}</h2>
                <p className="mx-auto mt-1 max-w-md text-[#C8D2DC]">{say(['Write a word, the name of a surah or reciter, or an ayah number such as 2:255.', 'اكتب كلمة أو اسم سورة أو قارئ أو رقم آية مثل 2:255.'])}</p>
                <div className="mx-auto mt-5 flex max-w-xl flex-wrap justify-center gap-2.5">
                  {(recent.length ? recent : TOPICS.slice(0, 8).map(say)).map((r) => (
                    <button key={r} type="button" dir="auto" onClick={() => go(r)} className="rounded-full border border-white/20 px-4 py-1.5 text-[#E3E8EE] hover:border-[#34D399]">
                      {r}
                    </button>
                  ))}
                </div>
                {recent.length > 0 && (
                  <button type="button" onClick={() => setRecent([])} className="mt-4 text-sm text-[#9FB0C2] hover:text-white">
                    {say(['Clear recent searches', 'مسح عمليات البحث الأخيرة'])}
                  </button>
                )}
              </div>
            )}
            {asked && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <h2 className="min-w-0 text-lg font-semibold text-white">
                    {say(['Search Results for', 'نتائج البحث عن'])} <bdi className="text-[#FDE047]">“{asked}”</bdi>
                  </h2>
                  {found && !busy && (
                    <p className="text-sm tabular-nums text-[#C8D2DC]">{say([`${total}${anyMore} results (${(found.ms / 1000).toFixed(2)} seconds)`, `${total}${anyMore} نتيجة (${(found.ms / 1000).toFixed(2)} ثانية)`])}</p>
                  )}
                </div>
                {found && !busy && total > 0 && (
                  <div className="mt-2 flex items-center justify-end gap-2.5 border-b border-white/10 pb-3">
                    {dated && (
                      <label className="flex h-9 items-center gap-2 rounded-full border border-white/20 bg-[#0B1A26] px-3.5 text-sm text-[#E3E8EE]">
                        <CalendarDays className="h-4 w-4" aria-hidden="true" /> {say(['Sort:', 'الترتيب:'])}
                        <select value={sort} onChange={(e) => setSort(e.target.value)} className="bg-[#0B1A26] text-white outline-none">
                          <option value="best">{say(['Relevance', 'الأنسب'])}</option>
                          <option value="new">{say(['Newest', 'الأحدث'])}</option>
                        </select>
                      </label>
                    )}
                    <span className="flex overflow-hidden rounded-lg border border-white/20">
                      {([[true, LayoutGrid, ['Grid', 'شبكة']], [false, List, ['List', 'قائمة']]] as [boolean, LucideIcon, Two][]).map(([v, Icon, l]) => (
                        <button key={l[0]} type="button" aria-pressed={grid === v} aria-label={say(l)} onClick={() => setGrid(v)} className={`flex h-9 w-10 items-center justify-center ${grid === v ? 'bg-[#065F46] text-white' : 'text-[#C8D2DC]'}`}>
                          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                        </button>
                      ))}
                    </span>
                  </div>
                )}
                {busy && <Loading label={say(['Searching…', 'جارٍ البحث…'])} />}
                {error && !busy && <Failed message={say(['The search did not work. Please try again.', 'لم ينجح البحث. حاول مرة أخرى.'])} retry={() => setTries((n) => n + 1)} />}
                {found && !busy && (
                  <>
                    {found.failed.length > 0 && (
                      <p className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#FBBF24]/50 bg-[#7C4A03]/30 px-4 py-2 text-sm text-[#FDE68A]">
                        {say(['Could not be searched just now:', 'تعذّر البحث الآن في:'])} {found.failed.map((f) => say(KINDS.find((k) => k.key === f)!.label)).join(ar ? '، ' : ', ')}
                        <button type="button" onClick={() => setTries((n) => n + 1)} className="font-semibold text-white underline">
                          {say(['Try again', 'إعادة المحاولة'])}
                        </button>
                      </p>
                    )}
                    {total > 0 && total === count('hadith') && (
                      <p className="mt-3 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-sm text-[#D5DCE6]">{say(['No exact matches. These hadith are the closest in meaning, and may not be about your words.', 'لا توجد نتائج مطابقة. هذه أقرب الأحاديث معنًى، وقد لا تتعلق بكلماتك.'])}</p>
                    )}
                    {list.length === 0 && <p className="py-12 text-center text-[#C8D2DC]">{say(['Nothing found. Try another word or fewer words.', 'لا نتائج. جرّب كلمة أخرى أو كلمات أقل.'])}</p>}
                    <ul className={grid ? 'mt-3 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3' : ''}>{list.slice(0, shown).map(row)}</ul>
                    {list.length > shown && (
                      <button type="button" onClick={() => setShown((n) => n + STEP)} className="mx-auto mt-3 block rounded-full border border-[#34D399]/60 px-8 py-2 font-semibold text-white hover:bg-[#10B981]/20">
                        {say(['Show more', 'عرض المزيد'])} <span className="tabular-nums text-[#A7F3D0]">({list.length - shown})</span>
                      </button>
                    )}
                    {kind === 'hadith' && found.more.hadith && list.length <= shown && (
                      <Link to={`/hadith?q=${encodeURIComponent(asked)}`} className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-full border border-[#34D399]/60 px-6 py-2 font-semibold text-white hover:bg-[#10B981]/20">
                        {say(['More in the Hadith Library', 'المزيد في مكتبة الحديث'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    )}
                  </>
                )}
              </>
            )}
          </section>
        </Board>
      </div>
    </PageShell>
  );
}
