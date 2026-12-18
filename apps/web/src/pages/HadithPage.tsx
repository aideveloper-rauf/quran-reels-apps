/**
 * Hadith Library (design "Dark Emerald Hadith Library Interface"): ten collections with their chapters, one hadith in
 * the gold frame with its translation and published explanation, search by meaning, notes, favourites and a PDF.
 * Collections: components/hadith/hadith.ts. Explanations are HadeethEnc's, shown unchanged.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BookA, Bookmark, BookMarked, BookOpen, BookOpenText, Check, ChevronLeft, ChevronRight, Copy, Download, Funnel, GraduationCap, Headphones, Heart, Info, Languages, Layers, LayoutGrid, Library, Link2, Loader2,
  Pencil, PencilLine, Play, Quote, Search, Share2, ShieldCheck, Sparkles, Square, Star, Tag, X, type LucideIcon,
} from 'lucide-react';
import { CONTAINER, Failed, Loading, PageShell, Panel, TileRow, fetchContent, useContent, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { BAR, Board, FoldList, GREEN, ListPanel, SCROLL } from '../components/site/Board.tsx';
import { IconBtn } from '../components/site/IconBtn.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import { AVAILABLE, HADITH_LANGS, HadithTranslation, detectLang, langInfo, useHadithTranslation } from '../components/hadith/HadithTranslation.tsx';
import { BOOKS, bookOf, findExplained, keyOf, loadAt, loadChapters, loadExplained, loadNumber, readNumber, type Chapter, type Explained, type Item, type Two } from '../components/hadith/hadith.ts';
import { EXPLAINED, FAVORITES, GRADES, RTL, SEARCH_GRADE, fromHit, gradeIn, gradeLook, useOne, useVoice, type Hit } from '../components/hadith/parts.ts';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import arch from '../assets/dua-arch.webp';
import corner from '../assets/dua-corner.webp';
import banner from '../assets/hadith-banner.webp';
import bannerRtl from '../assets/hadith-banner-rtl.webp';

const OTHERS = ['mishkat', 'nawawi', 'qudsi', 'explained', 'favorites'];
const TILES: Tile[] = [
  { key: 'all', label: 'All Hadith', arabic: 'جميع الأحاديث', icon: Layers },
  ...BOOKS.slice(0, 7).map((b) => ({ key: b.key, label: b.name[0], arabic: b.name[1], icon: BookOpenText })),
  { key: 'others', label: 'Other Collections', arabic: 'مجموعات أخرى', icon: LayoutGrid },
];
const EXAMPLES = ['intention', 'Bukhari 1', 'Nawawi 13', 'patience', 'الصدق', 'charity'];
const SIZES = [22, 27, 33, 40];
const SELECT = 'h-10 min-w-0 rounded-xl border border-white/20 bg-[#0B1A26] px-3 text-sm text-white focus:border-[#34D399] focus:outline-none';
const ON = 'border-[#34D399]/80 bg-gradient-to-b from-[#10B981]/45 to-[#065F46]/40 text-white shadow-[0_0_16px_rgba(16,185,129,0.3)]';
const OFF = 'border-white/15 bg-[#0B1A26]/80 text-[#E3E8EE] hover:border-[#D4AF6A]/60';
const ROUND = 'flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/8 text-white hover:border-[#34D399] disabled:opacity-30';
const PILL = 'rounded-full border border-[#34D399]/60 bg-[#10B981]/20 px-3 py-1 text-start text-sm text-white enabled:hover:border-[#34D399] enabled:hover:bg-[#10B981]/35';
const LINK = 'text-[#E9C46A] hover:underline';
const DARK = 'border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95';

/** The Arabic with what stands in quotation marks in gold. */
function HadithArabic({ text }: { text: string }) {
  const parts = text.replace(/‏/g, '').split(/("[^"]+"|«[^»]+»|“[^”]+”)/);
  return <>{parts.map((p, i) => (i % 2 ? <span key={i} className="text-[#FACC15]">«{p.slice(1, -1).trim()}»</span> : p))}</>;
}

export function HadithPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang: site } = useLang();
  const ar = site === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const digits = (n: number | string) => {
    if (typeof n === 'number') return n.toLocaleString(ar ? 'ar-EG' : 'en');
    return ar ? n.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]) : n;
  };

  const [params, setParams] = useSearchParams();
  const asked = params.get('book') ?? '';
  const book = bookOf(asked) || asked === 'explained' || asked === 'favorites' ? asked : 'sahih-bukhari';
  const chapter = params.get('chapter') ?? '';
  const grade = params.get('grade') ?? '';
  // Links of the earlier page carried a page of ten.
  const at = Math.max(0, (Number(params.get('at')) || (Number(params.get('page') || 1) - 1) * 10 + 1 || 1) - 1);

  const [list, setList] = useState<{ item: Item | null; total: number }>({ item: null, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);
  const [favs, setFavs] = useLocalState<Item[]>('qs.hadith.favorites', []);
  const [notes, setNotes] = useLocalState<Record<string, string>>('qs.hadith.notes', {});
  const [langs, setLangs] = useLocalState<Record<string, string>>('qs.hadith.languages', {});
  const [size, setSize] = useLocalState('qs.hadith.size', 1);
  const [chapters, setChapters] = useState<Record<string, Chapter[]>>({});
  const [explained, setExplained] = useState<Explained | null>(null);
  const [noIndex, setNoIndex] = useState(false);
  const [pane, setPane] = useState<'translation' | 'explanation'>(ar ? 'explanation' : 'translation');
  const [tab, setTab] = useState('explanation');
  const [noting, setNoting] = useState(false);
  const [copied, setCopied] = useState('');
  const [print, setPrint] = useState(false);
  const middle = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [scope, setScope] = useState('');
  const [searchGrade, setSearchGrade] = useState('');
  const [found, setFound] = useState<{ asked: string; items: Item[]; total: number } | null>(null);
  const [openHit, setOpenHit] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchError, setSearchError] = useState('');

  const favourites = book === 'favorites';
  useEffect(
    () =>
      setPageSeo({
        title: 'Hadith Library — Sahih al-Bukhari, Muslim and more | Quran Studio',
        description: 'Explore and search authentic hadith in Arabic with translations in English, Tamil, Urdu, Bengali, Indonesian, Turkish, French, Russian and more.',
        path: '/hadith',
      }),
    [],
  );
  useEffect(() => void loadExplained().then(setExplained).catch(() => setNoIndex(true)), []);
  useEffect(() => {
    if (favourites) return setLoading(false);
    let alive = true;
    setLoading(true);
    setError('');
    loadAt({ book, chapter, grade }, at)
      .then((r) => alive && setList(r))
      .catch((e: Error) => {
        if (!alive) return;
        setList({ item: null, total: 0 });
        setError(e.message);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [book, chapter, grade, at, favourites, tries]);
  const openChapters = (key: string) => {
    if (key === 'favorites' || chapters[key]) return;
    loadChapters(key)
      .then((c) => setChapters((x) => ({ ...x, [key]: c })))
      .catch(() => undefined);
  };

  const hit = found && openHit !== null ? found.items[openHit] : null;
  const item = hit ?? (favourites ? (favs[Math.min(at, favs.length - 1)] ?? null) : list.item);
  const total = hit ? found!.items.length : favourites ? favs.length : list.total;
  const place = hit ? openHit! : Math.min(at, Math.max(0, total - 1));
  const results = found && openHit === null;

  const toCard = () => {
    const top = middle.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.7) middle.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const go = (patch: { book?: string; chapter?: string; grade?: string; at?: number }) => {
    setOpenHit(null);
    setFound(null);
    const other = patch.book !== undefined && patch.book !== asked;
    const next = { book: asked, chapter: other ? '' : chapter, grade: other ? '' : grade, at: 0, ...patch };
    const p = new URLSearchParams();
    if (next.book) p.set('book', next.book);
    if (next.chapter) p.set('chapter', next.chapter);
    if (next.grade) p.set('grade', next.grade);
    if (next.at) p.set('at', String(next.at + 1));
    setParams(p, { replace: true });
    toCard();
  };
  const step = (by: 1 | -1) => {
    const to = place + by;
    if (to < 0 || to >= total) return;
    if (hit) {
      setOpenHit(to);
      toCard();
    } else go({ at: to });
  };

  // ---------- language, translation, explanation ----------
  /** One of our nine languages (hadith-api's codes) or "he:xx", another language of HadeethEnc. */
  const lang = langs[site] ?? ({ ar: 'ara', ur: 'urd', id: 'ind', tr: 'tur', fr: 'fra' } as Record<string, string>)[site] ?? 'eng';
  const setLang = (l: string) => setLangs((x) => ({ ...x, [site]: l }));
  const he = lang.startsWith('he:') ? lang.slice(3) : langInfo(lang).he;
  const heLanguages = useContent<{ code: string; native: string }[]>('/hadeethenc/languages');
  const info = bookOf(item?.book ?? '');
  const explainedId = useMemo(() => item?.explained ?? (explained && item?.ar ? findExplained(explained, item.ar) : null), [explained, item]);
  const one = useOne(explainedId, he);
  const x = one?.one;
  const entry = explained?.h.find((h) => h[0] === explainedId);
  const english = item ? [item.narrator, item.en].filter(Boolean).join(' ') : '';
  const ownUrdu = lang === 'urd' ? item?.ur : '';
  const libLang = !ownUrdu && info?.lib && AVAILABLE[info.lib]?.includes(lang) && lang !== 'eng' ? lang : '';
  const other = useHadithTranslation(info?.lib, item?.number, libLang || 'eng', item?.ar ?? '');
  /** HadeethEnc's own translation of the same hadith, where the collection has none in this language. */
  const fromExplained = x && one.lang === he && lang !== 'ara' && !ownUrdu && !(lang === 'eng' && english) && (!libLang || other.status === 'none') ? x.hadeeth : '';
  const shown = lang === 'ara' ? '' : ownUrdu || fromExplained || (lang === 'eng' ? english : libLang && other.status === 'ok' ? other.text : '');
  const voice = useVoice(shown, he);

  const attribution = x ? (ar && x.attribution_ar) || x.attribution || '' : '';
  const bookName = !item ? '' : item.book === 'explained' ? attribution || say(EXPLAINED) : info ? say(info.name) : item.book;
  const reference = !item ? '' : item.book === 'explained' ? `${bookName} — HadeethEnc ${item.number}` : say([`${bookName}, No. ${item.number}`, `${bookName}، رقم ${digits(item.number)}`]);
  const rawGrade = item?.grade || (item?.book === 'explained' && x ? (ar && x.grade_ar) || x.grade : '') || '';
  const chapterName = item?.chapter ? say(item.chapter.name) : '';
  const key = item ? keyOf(item) : '';
  const saved = favs.some((f) => keyOf(f) === key);
  const save = () => item && setFavs((f) => (saved ? f.filter((i) => keyOf(i) !== key) : [item, ...f].slice(0, 200)));

  const run = async (text: string, start = 0) => {
    const q = text.trim();
    if (q.length < 2 || busy) return;
    const typed = detectLang(q);
    if (typed && !start) setLang(typed);
    setBusy(true);
    setSearchError('');
    // A hadith number ("1", "bukhari 1", "مسلم 45") opens that hadith in the chosen book.
    const wanted = start ? null : readNumber(q);
    if (wanted) {
      const where = wanted.book ?? BOOKS.find((b) => b.search && b.search === scope)?.key ?? (bookOf(book) ? book : 'sahih-bukhari');
      try {
        const one = await loadNumber(where, wanted.number);
        setFound({ asked: q, items: one ? [one] : [], total: one ? 1 : 0 });
        setOpenHit(one ? 0 : null);
        if (one) toCard();
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const g = SEARCH_GRADE[searchGrade];
      const qs = new URLSearchParams({ type: 'hadith', q, start: String(start), ...(scope ? { book: scope } : {}), ...(g ? { grade: g } : {}) });
      const r = await fetchContent<{ results: Hit[]; total_results_num: number }>(`/search?${qs}`);
      const items = r.data.results.filter((h) => h.matnAr || h.text).map(fromHit);
      setFound((f) => ({ asked: q, items: start && f ? [...f.items, ...items] : items, total: r.data.total_results_num ?? items.length }));
      setOpenHit(null);
    } catch (e) {
      setSearchError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // A search brought along in the address (from the site's search).
  const brought = params.get('q') ?? '';
  useEffect(() => {
    if (!brought) return;
    setQuery(brought);
    void run(brought);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brought]);

  const copy = (what: string, text: string) =>
    void navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopied(what);
        window.setTimeout(() => setCopied(''), 1800);
      })
      .catch(() => undefined);
  const share = () => {
    if (!item) return;
    const url = hit || favourites ? `${location.origin}/hadith` : location.href;
    const text = [item.ar, shown, `— ${reference}`].filter(Boolean).join('\n\n');
    if (navigator.share) void navigator.share({ title: reference, text, url }).catch(() => undefined);
    else copy('share', `${text}\n${url}`);
  };
  // The browser prints the sheet and can save it as a PDF; the page's title becomes the file's name.
  useEffect(() => {
    if (!print) return;
    const title = document.title;
    document.title = reference.replace(/[^\p{L}\p{N} .-]/gu, '');
    const done = () => setPrint(false);
    window.addEventListener('afterprint', done);
    const t = window.setTimeout(() => void document.fonts.ready.then(() => window.print()), 150);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('afterprint', done);
      document.title = title;
    };
  }, [print]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hadith of the day: an-Nawawi's forty-two, one a day.
  const [daily, setDaily] = useState<Item | null>(null);
  const day = Math.floor(Date.now() / 86_400_000) % 42;
  useEffect(() => void loadAt({ book: 'nawawi', chapter: '', grade: '' }, day).then((r) => setDaily(r.item)).catch(() => undefined), [day]);

  // ---------- parts ----------
  const topics = entry && explained ? explained.c.filter((c) => entry[1].includes(c[0])) : [];
  const title = (b: string): Two => (b === 'explained' ? EXPLAINED : b === 'favorites' ? FAVORITES : (bookOf(b)?.name ?? [b, b]));
  const tile = !asked ? 'all' : OTHERS.includes(asked) ? 'others' : asked;
  const groups = [
    ...BOOKS.map((b) => ({ key: b.key, label: say(b.name), icon: BookOpenText, count: digits(b.count) })),
    { key: 'explained', label: say(EXPLAINED), icon: GraduationCap, count: explained ? digits(explained.h.length) : '…' },
    { key: 'favorites', label: say(FAVORITES), icon: Star, count: digits(favs.length) },
  ];
  type Row = { group: string; chapter?: Chapter; fav?: Item; at: number };
  const rows = (g: string): Row[] => (g === 'favorites' ? favs.map((fav, i) => ({ group: g, fav, at: i })) : (chapters[g] ?? []).map((c) => ({ group: g, chapter: c, at: 0 })));
  const row = ({ group, chapter: c, fav, at: n }: Row) => {
    const here = !found && group === book && (fav ? place === n : c!.no === chapter);
    return (
      <button type="button" aria-current={here || undefined} onClick={() => go(fav ? { book: group, at: n } : { book: group, chapter: here ? '' : c!.no })} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm ${here ? 'bg-[#10B981]/25 text-white' : 'text-[#D5DCE6] hover:bg-white/5'}`}>
        {fav ? (
          <span className="min-w-0 flex-1 truncate">{fav.book === 'explained' ? say(fav.heading ?? EXPLAINED) : `${say(title(fav.book))} ${digits(fav.number)}`}</span>
        ) : (
          <>
            {group !== 'explained' && <span className="w-6 shrink-0 tabular-nums text-[#9FB0C2]">{digits(c!.no)}</span>}
            <span className="line-clamp-2 min-w-0 flex-1">{say(c!.name)}</span>
            {c!.count !== undefined && <span className="shrink-0 text-xs tabular-nums text-[#9FB0C2]">{digits(c!.count)}</span>}
          </>
        )}
      </button>
    );
  };

  const translation = () => {
    if (!item) return null;
    if (lang === 'ara') return <p className="text-[#C8D2DC]">{say(['Choose a language to see the translation.', 'اختر لغة لعرض الترجمة.'])}</p>;
    if (lang === 'eng' && english)
      return (
        <p lang="en" dir="ltr">
          {item.narrator && <span className="font-semibold text-[#A7F3D0]">{item.narrator} </span>}
          {item.en}
        </p>
      );
    if (shown) return <p lang={he} dir={RTL.has(he) ? 'rtl' : 'ltr'} className={`whitespace-pre-line ${he === 'ur' ? 'text-lg leading-loose' : ''}`}>{shown}</p>;
    if (explainedId && !one) return <Loading />;
    if (libLang) return <HadithTranslation book={info?.lib} number={item.number} lang={lang} arabic={item.ar} english={english} />;
    return (
      <>
        <p className="text-[15px] italic text-[#C8D2DC]">{say(['This hadith has no published translation in this language.', 'لا تتوفر لهذا الحديث ترجمة منشورة بهذه اللغة.'])}</p>
        {english && <p lang="en" dir="ltr" className="mt-1">{english}</p>}
      </>
    );
  };

  const xDir = one && RTL.has(one.lang) ? 'rtl' : 'ltr';
  const meanings = x?.words_meanings?.length ? x.words_meanings : (x?.words_meanings_ar ?? []);
  const sharhTabs: [string, Two, LucideIcon][] = [
    ['explanation', ['Explanation', 'الشرح'], Layers],
    ['lessons', ['Key Lessons', 'الفوائد'], GraduationCap],
    ['words', ['Word Meanings', 'معاني الكلمات'], BookA],
    ['references', ['References', 'المراجع'], Library],
  ];
  const sharhBody = (which: string): ReactNode => {
    if (!item) return null;
    if ((!explained && !noIndex && !item.explained) || (explainedId && !one)) return <Loading />;
    if (which === 'references')
      return (
        <ul className="list-disc space-y-1.5 ps-5">
          <li>{reference}</li>
          {info && <li>{say([`Compiled by ${info.by[0]}`, `جمع ${info.by[1]}`])}</li>}
          {attribution && item.book !== 'explained' && <li>{say(['The explained hadith: ', 'الحديث المشروح: '])}{attribution}</li>}
          {x?.reference && <li lang="ar" dir="rtl" className="whitespace-pre-line text-sm">{x.reference}</li>}
          {x && <li><a href={`https://hadeethenc.com/${one.lang}/browse/hadith/${explainedId}`} target="_blank" rel="noopener noreferrer" className={LINK}>HadeethEnc.com — {explainedId}</a></li>}
        </ul>
      );
    if (!x)
      return (
        <div>
          <p>{say(['We do not have a published explanation of this hadith yet. We only show explanations published by scholars, never ones written by AI.', 'ليس لدينا شرح منشور لهذا الحديث بعد. ولا نعرض إلا شروحًا نشرها أهل العلم، لا شروحًا مولّدة بالذكاء الاصطناعي.'])}</p>
          <button type="button" onClick={() => go({ book: 'explained' })} className={`mt-3 inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-[15px] font-semibold ${GREEN}`}>
            <GraduationCap className="h-5 w-5" aria-hidden="true" /> {say(['Read explained hadith', 'اقرأ الأحاديث المشروحة'])}
          </button>
        </div>
      );
    if (which === 'lessons')
      return x.hints?.length ? (
        <ul lang={one.lang} dir={xDir} className="list-disc space-y-1.5 ps-5">{x.hints.map((h, i) => <li key={i}>{h.trim()}</li>)}</ul>
      ) : (
        <p>{say(['No lessons are listed for this hadith.', 'لا توجد فوائد مذكورة لهذا الحديث.'])}</p>
      );
    if (which === 'words')
      return meanings.length ? (
        <dl className="space-y-1.5" lang="ar" dir="rtl">
          {meanings.map((m, i) => (
            <div key={i}>
              <dt className="inline font-semibold text-[#FACC15]">{m.word.trim()}: </dt>
              <dd className="inline">{m.meaning.trim()}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{say(['No word meanings are listed for this hadith.', 'لا توجد معانٍ مذكورة لكلمات هذا الحديث.'])}</p>
      );
    return <p lang={one.lang} dir={xDir} className="whitespace-pre-line">{x.explanation}</p>;
  };

  const actions: { icon: LucideIcon; label: Two; end: ReactNode; onClick: () => void; off?: boolean; note?: string; pressed?: boolean }[] = [
    {
      icon: Headphones,
      label: voice.on ? ['Stop listening', 'إيقاف الاستماع'] : ['Listen to Translation', 'استمع إلى الترجمة'],
      onClick: voice.toggle,
      off: !voice.ready,
      pressed: voice.on,
      note: lang === 'ara' ? say(['Choose a translation first', 'اختر ترجمة أولًا']) : voice.ready ? say(['Read by your device’s voice', 'بصوت جهازك']) : say(['Your device has no voice for this language', 'لا يوجد في جهازك صوت لهذه اللغة']),
      end: <span className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${GREEN}`}>{voice.on ? <Square className="h-3.5 w-3.5" fill="currentColor" /> : <Play className="h-4 w-4 translate-x-[6%]" fill="currentColor" />}</span>,
    },
    { icon: BookMarked, label: saved ? ['Remove from Favorites', 'إزالة من المفضلة'] : ['Add to Favorites', 'أضف إلى المفضلة'], onClick: save, pressed: saved, end: <Heart className={`h-5 w-5 ${saved ? 'text-[#FACC15]' : ''}`} fill={saved ? 'currentColor' : 'none'} /> },
    { icon: PencilLine, label: notes[key] ? ['Edit Personal Note', 'عدّل ملاحظتك'] : ['Add Personal Note', 'أضف ملاحظة'], onClick: () => setNoting((n) => !n), pressed: noting, end: <Pencil className="h-5 w-5" /> },
    { icon: Link2, label: copied === 'ref' ? ['Copied', 'تم النسخ'] : ['Copy Reference', 'نسخ المرجع'], onClick: () => copy('ref', reference), end: copied === 'ref' ? <Check className="h-5 w-5 text-[#34D399]" /> : <Copy className="h-5 w-5" /> },
    { icon: Download, label: ['Download (PDF)', 'تحميل (PDF)'], onClick: () => setPrint(true), note: say(['Choose “Save as PDF”', 'اختر «حفظ بصيغة PDF»']), end: <Download className="h-5 w-5" /> },
  ];
  const textSize = SIZES[Math.max(0, Math.min(SIZES.length - 1, size) - ((item?.ar.length ?? 0) > 700 ? 1 : 0))];
  const facts: [LucideIcon, Two, ReactNode][] = [
    [Layers, ['Reference', 'المرجع'], reference],
    [ShieldCheck, ['Grade', 'الدرجة'], rawGrade ? <span className={`inline-block rounded-full border px-2.5 py-0.5 ${gradeLook(rawGrade)}`}>{gradeIn(rawGrade, ar)}</span> : say(['Not given by the source', 'غير مذكورة في المصدر'])],
    [BookOpen, ['Chapter', 'الكتاب'], <span className="line-clamp-2">{chapterName || '—'}</span>],
  ];
  const gradeOptions = GRADES.map(([k, t]) => <option key={k} value={k}>{say(t)}</option>);
  const noteLabel = say(['Your note, saved on this device only', 'ملاحظتك، محفوظة على هذا الجهاز فقط']);

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner crumb="Hadith Library" en={['Hadith', 'Library']} ar={['مكتبة', 'الحديث']} subtitle="Explore authentic hadith collections of the Prophet Muhammad ﷺ with reliable references." art={[banner, bannerRtl]} />
      <TileRow tiles={TILES} value={tile} onChange={(k) => go({ book: k === 'all' ? '' : k === 'others' ? 'mishkat' : k, chapter: '', grade: '' })} label="Hadith collections" />

      <section className={`${CONTAINER} pt-4`} aria-label={say(['Search the hadith', 'البحث في الأحاديث'])}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(query);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-full border-2 border-[#E0B44C]/80 bg-[#071723] ps-4 shadow-[0_0_18px_rgba(233,196,106,0.16)] focus-within:border-[#FACC15]">
            <Search className="h-5 w-5 shrink-0 text-[#E3E8EE]" aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} dir={query ? 'auto' : undefined} aria-label={say(['Search hadith', 'ابحث في الأحاديث'])} placeholder={say(['Search by words, meaning or number (e.g. Bukhari 1)…', 'ابحث بالكلمات أو المعنى أو الرقم (مثل: البخاري 1)…'])} className="h-11 min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-[#9FB0C2]" />
            <button type="submit" disabled={busy} className={`-my-px flex h-12 shrink-0 items-center gap-2 rounded-full border px-5 text-base font-semibold disabled:opacity-70 sm:px-9 ${GREEN}`}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} {say(['Search', 'بحث'])}
            </button>
          </div>
          <button type="button" aria-expanded={advanced} onClick={() => setAdvanced((a) => !a)} className={`flex h-12 shrink-0 items-center justify-center gap-2.5 rounded-full border px-6 text-base ${advanced ? ON : OFF}`}>
            <Funnel className="h-5 w-5" aria-hidden="true" /> {say(['Advanced Search', 'بحث متقدم'])}
          </button>
        </form>
        {advanced && (
          <div className={`${BAR} mt-3 p-3 text-sm text-[#C8D2DC]`}>
            <select aria-label={say(['Search in', 'ابحث في'])} value={scope} onChange={(e) => setScope(e.target.value)} className={SELECT}>
              <option value="">{say(['All six books', 'الكتب الستة'])}</option>
              {BOOKS.filter((b) => b.search).map((b) => <option key={b.key} value={b.search}>{say(b.name)}</option>)}
            </select>
            <select aria-label={say(['Grade', 'الدرجة'])} value={searchGrade} onChange={(e) => setSearchGrade(e.target.value)} className={SELECT}>{gradeOptions}</select>
            <span>{say(['Try:', 'جرّب:'])}</span>
            {EXAMPLES.map((e) => (
              <button
                key={e} type="button" dir="auto" data-no-translate className={`rounded-full border px-3 py-1 ${OFF}`}
                onClick={() => {
                  setQuery(e);
                  void run(e);
                }}
              >
                {e}
              </button>
            ))}
          </div>
        )}
        {searchError && <p role="alert" className="mt-2 text-sm text-rose-200">{say([searchError, 'تعذّر البحث الآن. الرجاء المحاولة لاحقًا.'])}</p>}
      </section>

      <Board
        left={
          <>
            <ListPanel title={say(['Hadith Collections', 'كتب الحديث'])} icon={BookOpen}>
              <FoldList<Row>
                groups={groups} active={found ? '' : book} onPick={(k) => go({ book: k, chapter: '', grade: '' })} onOpen={openChapters}
                items={rows} row={row} keyOf={(r) => (r.fav ? keyOf(r.fav) : `${r.group}/${r.chapter!.no}`)} empty={say(['Nothing here yet.', 'لا شيء هنا بعد.'])}
              />
            </ListPanel>
            <Panel title={say(['Filter & Search', 'التصفية والبحث'])} icon={Funnel}>
              <div className="space-y-2.5 text-sm text-[#E3E8EE]">
                <label className="flex items-center justify-between gap-3">
                  <span>{say(['Book', 'الكتاب'])}</span>
                  <select value={book} onChange={(e) => go({ book: e.target.value, chapter: '', grade: '' })} className={`${SELECT} w-[165px]`}>
                    {groups.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
                  </select>
                </label>
                <label className="flex items-center justify-between gap-3">
                  <span>{say(['Grade', 'الدرجة'])}</span>
                  <select value={grade} disabled={['explained', 'favorites', 'nawawi', 'qudsi'].includes(book)} onChange={(e) => go({ grade: e.target.value })} className={`${SELECT} w-[165px] disabled:opacity-40`}>{gradeOptions}</select>
                </label>
                <label className="flex items-center justify-between gap-3">
                  <span>{say(['Topic', 'الموضوع'])}</span>
                  <select value={book === 'explained' ? chapter : ''} onChange={(e) => go({ book: 'explained', chapter: e.target.value })} className={`${SELECT} w-[165px]`}>
                    <option value="">{say(['All Topics', 'كل المواضيع'])}</option>
                    {explained?.c.filter((c) => !c[1]).map((r) => (
                      <optgroup key={r[0]} label={r[ar ? 3 : 2]}>
                        <option value={r[0]}>{r[ar ? 3 : 2]}</option>
                        {explained.c.filter((c) => c[1] === r[0]).map((c) => <option key={c[0]} value={c[0]}>{c[ar ? 3 : 2]}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>
            </Panel>
          </>
        }
        right={
          <>
            <Panel title={say(['About this Hadith', 'عن هذا الحديث'])} icon={Info}>
              {item ? (
                <div className="space-y-1.5 leading-relaxed">
                  {(entry || item.heading) && <p className="line-clamp-4 text-[15px] font-medium text-white" dir="auto">{entry ? (!ar && entry[2]) || entry[3] : say(item.heading!)}</p>}
                  {info && (
                    <p className="text-sm text-[#C8D2DC]">
                      {say([
                        `Hadith ${item.number} of ${info.name[0]}, compiled by ${info.by[0]}${info.died[0] ? ` (d. ${info.died[0]} AH / ${info.died[1]} CE)` : ''}.`,
                        `الحديث ${digits(item.number)} من ${info.name[1]}، جمع ${info.by[1]}${info.died[0] ? ` (ت ${digits(String(info.died[0]))} هـ / ${digits(String(info.died[1]))} م)` : ''}.`,
                      ])}
                    </p>
                  )}
                  {item.book === 'explained' && attribution && <p className="text-sm text-[#C8D2DC]">{attribution}</p>}
                </div>
              ) : (
                <p className="text-sm text-[#9FB0C2]">{say(['Choose a hadith to see its details.', 'اختر حديثًا لعرض تفاصيله.'])}</p>
              )}
            </Panel>
            <Panel title={say(['Related Topics', 'مواضيع ذات صلة'])} icon={Tag}>
              <div className="flex flex-wrap gap-2">
                {topics.map((t) => <button key={t[0]} type="button" onClick={() => go({ book: 'explained', chapter: String(t[0]) })} className={PILL}>{t[ar ? 3 : 2]}</button>)}
                {!topics.length && item?.chapter && <button type="button" disabled={!item.chapter.no} onClick={() => go({ book: item.book, chapter: item.chapter!.no })} className={PILL}>{chapterName}</button>}
              </div>
            </Panel>
            <section aria-label={say(['Actions', 'إجراءات'])} className={`rounded-2xl border px-4 py-2 ${DARK}`}>
              <ul className="divide-y divide-white/10">
                {actions.map((a, i) => (
                  <li key={i}>
                    <button type="button" disabled={!item || a.off} aria-pressed={a.pressed} onClick={a.onClick} className="flex min-h-[52px] w-full items-center gap-3 rounded-lg px-1 py-1.5 text-start text-[#E9EEF3] transition enabled:hover:text-white disabled:opacity-45">
                      <a.icon className="h-5 w-5 shrink-0 text-[#E3E8EE]" aria-hidden="true" />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block text-[15px]">{say(a.label)}</span>
                        {a.note && <span className="block text-xs text-[#9FB0C2]">{a.note}</span>}
                      </span>
                      {a.end}
                    </button>
                    {a.icon === PencilLine && noting && item && (
                      <textarea
                        value={notes[key] ?? ''} rows={4} maxLength={4000} aria-label={noteLabel} placeholder={noteLabel} className="mb-2 w-full rounded-xl border border-white/20 bg-[#0B1A26] p-2.5 text-sm text-white outline-none focus:border-[#34D399]"
                        onChange={(e) => {
                          const text = e.target.value;
                          setNotes((n) => Object.fromEntries([...Object.entries(n).filter(([k]) => k !== key), ...(text ? [[key, text]] : [])]));
                        }}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </section>
            <Panel title={say(['Hadith of the Day', 'حديث اليوم'])} icon={Sparkles}>
              {daily && (
                <button type="button" data-no-translate onClick={() => go({ book: 'nawawi', chapter: '', at: day })} className="block w-full text-start">
                  <span lang="ar" dir="rtl" className="line-clamp-3 font-quran text-lg leading-[1.9] text-[#F5F1E8]">{daily.ar}</span>
                  {!ar && <span className="mt-1.5 line-clamp-4 text-sm leading-relaxed text-[#D5DCE6]">{daily.en}</span>}
                  <span className="mt-1.5 block text-sm text-[#F5D27A]">{say(bookOf('nawawi')!.name)} · {digits(daily.number)}</span>
                </button>
              )}
            </Panel>
          </>
        }
        foot={
          <p data-no-translate>
            {say(['Collections: ', 'الكتب: '])}
            <a href="https://hadithapi.com" target="_blank" rel="noopener noreferrer" className={LINK}>HadithAPI</a>
            {say([' and the public-domain ', ' ومجموعة '])}
            <a href="https://github.com/fawazahmed0/hadith-api" target="_blank" rel="noopener noreferrer" className={LINK}>hadith-api</a>. {say(['Explanations, shown unchanged: ', 'الشروح كما نُشرت: '])}
            <a href="https://hadeethenc.com" target="_blank" rel="noopener noreferrer" className={LINK}>HadeethEnc.com</a>. {say(['Search: ', 'البحث: '])}
            <a href="https://www.kalimat.dev" target="_blank" rel="noopener noreferrer" className={LINK}>Kalimat</a>. {say(['Your notes and favorites stay on this device.', 'تبقى ملاحظاتك ومفضلتك على هذا الجهاز.'])}
          </p>
        }
      >
        <div ref={middle} className="-mb-4 scroll-mt-24" />
        {results ? (
          <section aria-label={say(['Search results', 'نتائج البحث'])} className={`flex-1 rounded-2xl border p-4 ${DARK}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite" className="text-[15px] text-[#E3E8EE]">
                {found.items.length
                  ? say([`${found.items.length} of ${found.total} results for “${found.asked}”`, `${digits(found.items.length)} من ${digits(found.total)} نتيجة لـ«${found.asked}»`])
                  : readNumber(found.asked)
                    ? say([`There is no hadith with this number in this book: “${found.asked}”. Choose another book in Advanced Search or write its name, e.g. “Muslim 45”.`, `لا يوجد حديث بهذا الرقم في هذا الكتاب: «${found.asked}». اختر كتابًا آخر من البحث المتقدم أو اكتب اسمه، مثل «مسلم 45».`])
                    : say([`No hadith found for “${found.asked}”.`, `لم يُعثر على أحاديث لـ«${found.asked}».`])}
              </p>
              <button type="button" onClick={() => setFound(null)} className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-sm ${OFF}`}>
                <X className="h-4 w-4" aria-hidden="true" /> {say(['Close results', 'إغلاق النتائج'])}
              </button>
            </div>
            <ul data-no-translate className={`max-h-[820px] space-y-2.5 overflow-y-auto pe-1 ${SCROLL}`}>
              {found.items.map((h, i) => (
                <li key={i}>
                  <button type="button" onClick={() => setOpenHit(i)} className="w-full rounded-xl border border-white/10 bg-[#06101C]/70 p-3.5 text-start hover:border-[#34D399]/70">
                    <span className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-[#E9C46A]/15 px-2.5 py-0.5 font-semibold text-[#F5D27A]">{say(title(h.book))} · {digits(h.number)}</span>
                      {h.grade && <span className={`rounded-full border px-2.5 py-0.5 ${gradeLook(h.grade)}`}>{gradeIn(h.grade, ar)}</span>}
                    </span>
                    <span lang="ar" dir="rtl" className="mt-1.5 line-clamp-2 font-quran text-lg leading-[1.9] text-[#F5F1E8]">{h.ar}</span>
                    {!ar && h.en && <span className="mt-1 line-clamp-2 text-[15px] leading-relaxed text-[#D5DCE6]">{h.en}</span>}
                  </button>
                </li>
              ))}
            </ul>
            {found.items.length > 0 && found.items.length < Math.min(found.total, 100) && (
              <button type="button" disabled={busy} onClick={() => void run(found.asked, found.items.length)} className={`mx-auto mt-3 flex h-10 items-center rounded-xl border px-5 text-[15px] font-semibold ${GREEN}`}>{say(['Show more', 'عرض المزيد'])}</button>
            )}
          </section>
        ) : (
          <>
            <section aria-label={say(['Hadith', 'الحديث'])} className="relative flex flex-1 flex-col overflow-hidden rounded-[22px] border-2 border-[#E0B44C]/80 bg-[radial-gradient(ellipse_at_50%_0%,#0E2A35,#04101A_75%)] shadow-[0_0_30px_rgba(233,196,106,0.16)]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 bg-[#071723]/70 px-4 py-3 sm:px-5">
                <BookOpenText className="hidden h-11 w-11 shrink-0 text-[#FACC15] drop-shadow-[0_0_12px_rgba(250,204,21,0.45)] sm:block" strokeWidth={1.2} aria-hidden="true" />
                <div className="min-w-0 flex-1 basis-[190px]" data-no-translate>
                  <h2 className={`truncate text-lg font-bold text-white sm:text-xl ${ar ? '' : 'font-serif'}`}>{bookName || say(title(book))}</h2>
                  <p className="min-h-5 truncate text-sm text-[#D5DCE6]">{chapterName}</p>
                </div>
                <div className="flex items-center gap-2 text-[15px] text-white">
                  <button type="button" aria-label={say(['Previous hadith', 'الحديث السابق'])} disabled={place <= 0} onClick={() => step(-1)} className={ROUND}>
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <span className="min-w-[92px] text-center">{item && say([`Hadith ${item.number}`, `الحديث ${digits(item.number)}`])}</span>
                  <button type="button" aria-label={say(['Next hadith', 'الحديث التالي'])} disabled={place >= total - 1} onClick={() => step(1)} className={ROUND}>
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <IconBtn label={say(['Text size', 'حجم الخط'])} onClick={() => setSize((size + 1) % SIZES.length)}>
                    <span data-no-translate className="text-sm font-semibold">Aa</span>
                  </IconBtn>
                  <IconBtn label={say(saved ? ['Remove from Favorites', 'إزالة من المفضلة'] : ['Add to Favorites', 'أضف إلى المفضلة'])} onClick={save} on={saved}>
                    <Bookmark className="h-4.5 w-4.5 text-[#FACC15]" fill={saved ? 'currentColor' : 'none'} />
                  </IconBtn>
                  <IconBtn label={say(copied === 'share' ? ['Copied', 'تم النسخ'] : ['Share', 'مشاركة'])} onClick={share}>
                    {copied === 'share' ? <Check className="h-4.5 w-4.5 text-[#34D399]" /> : <Share2 className="h-4.5 w-4.5" />}
                  </IconBtn>
                </div>
              </div>
              <div className="relative flex flex-1 flex-col">
                <img src={corner} alt="" aria-hidden="true" className="pointer-events-none absolute -end-px top-0 w-[54px] rtl:-scale-x-100 sm:w-[92px]" />
                <img src={corner} alt="" aria-hidden="true" className="pointer-events-none absolute -start-px top-0 w-[54px] -scale-x-100 rtl:scale-x-100 sm:w-[92px]" />
                {error && !hit && !favourites ? (
                  <div className="m-auto p-8"><Failed message={say([error, 'تعذّر تحميل هذا الحديث.'])} retry={() => setTries((n) => n + 1)} /></div>
                ) : !item ? (
                  <div className="m-auto p-10 text-center text-[#C8D2DC]">
                    {loading ? <Loading /> : favourites ? say(['Press the bookmark on a hadith to keep it here.', 'اضغط على علامة الحفظ في أي حديث لتجده هنا.']) : say(['No hadith match this choice.', 'لا توجد أحاديث مطابقة.'])}
                  </div>
                ) : (
                  <div key={key} tabIndex={0} role="region" aria-label={say(['Arabic text', 'النص العربي'])} data-no-translate className={`flex max-h-[320px] min-h-[190px] flex-1 flex-col overflow-y-auto px-5 py-6 [mask-image:linear-gradient(to_bottom,transparent,#000_20px,#000_calc(100%-36px),transparent)] outline-none transition-opacity focus-visible:ring-1 focus-visible:ring-[#E9C46A]/60 sm:px-[92px] ${loading && !hit ? 'opacity-50' : ''} ${SCROLL}`}>
                    <p lang="ar" dir="rtl" className="my-auto text-center font-quran leading-[2] text-[#F5F1E8]" style={{ fontSize: textSize }}>
                      {item.ar ? item.book === 'qudsi' ? item.ar : <HadithArabic text={item.ar} /> : 'لا يوجد نص عربي لهذا الحديث في المصدر.'}
                    </p>
                  </div>
                )}
              </div>
              <div className="px-4 pb-4 pt-2 sm:px-6">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div role="tablist" aria-label={say(['Translation or explanation', 'الترجمة أو الشرح'])} className="flex flex-1 flex-wrap gap-2.5">
                    {([['translation', ['Translation', 'الترجمة'], Languages], ['explanation', ['Explanation (Sharh)', 'الشرح'], BookOpenText]] as [typeof pane, Two, LucideIcon][]).map(([k, t, Icon]) => (
                      <button key={k} type="button" role="tab" aria-selected={pane === k} onClick={() => setPane(k)} className={`flex h-10 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[15px] font-medium ${pane === k ? ON : OFF}`}>
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" /> {say(t)}
                      </button>
                    ))}
                  </div>
                  <label className="flex min-w-0 items-center gap-2 max-sm:w-full">
                    <Languages className="h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />
                    <select data-no-translate aria-label={say(['Translation language', 'لغة الترجمة'])} value={lang} onChange={(e) => setLang(e.target.value)} className={`${SELECT} w-full sm:w-[170px]`}>
                      {HADITH_LANGS.map((l) => <option key={l.code} value={l.code}>{l.code === 'ara' ? say(['Arabic only', 'العربية فقط']) : l.label}</option>)}
                      <optgroup label={say(['For explained hadith', 'للأحاديث المشروحة'])}>
                        {(heLanguages.data ?? []).filter((l) => !HADITH_LANGS.some((h) => h.he === l.code)).map((l) => <option key={l.code} value={`he:${l.code}`}>{l.native}</option>)}
                      </optgroup>
                    </select>
                  </label>
                </div>
                <div role="tabpanel" className="mt-3 flex gap-3 rounded-2xl border border-[#34D399]/40 bg-[#0B3B2E]/45 p-4">
                  <Quote className="h-7 w-7 shrink-0 -scale-x-100 text-[#34D399] rtl:scale-x-100 max-sm:hidden" fill="currentColor" aria-hidden="true" />
                  <div className={`max-h-[170px] min-h-[76px] min-w-0 flex-1 overflow-y-auto text-base leading-relaxed text-[#ECFDF5] ${SCROLL}`}>{pane === 'translation' ? translation() : sharhBody('explanation')}</div>
                </div>
              </div>
            </section>

            <section aria-label={say(['Hadith Explanation (Sharh)', 'شرح الحديث'])} className="rounded-2xl border border-[#34D399]/70 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 shadow-[0_0_22px_rgba(16,185,129,0.2)]">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="flex flex-1 items-center gap-2.5 whitespace-nowrap text-lg font-semibold text-white">
                  <BookOpenText className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Hadith Explanation (Sharh)', 'شرح الحديث'])}
                </h2>
                <div role="tablist" aria-label={say(['Explanation', 'الشرح'])} className="flex max-w-full gap-2 overflow-x-auto [scrollbar-width:none]">
                  {sharhTabs.map(([k, t, Icon]) => (
                    <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm ${tab === k ? ON : OFF}`}>
                      <Icon className="h-4 w-4 xl:max-[1700px]:hidden" aria-hidden="true" /> {say(t)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex gap-4">
                <div className="relative hidden w-[170px] shrink-0 md:block">
                  <img src={arch} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full rounded-xl border border-[#D4AF6A]/40 object-cover object-bottom" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <div role="tabpanel" className={`max-h-[60vh] overflow-y-auto pe-1 text-[15px] leading-relaxed text-[#E3E8EE] sm:h-[168px] ${SCROLL}`}>{sharhBody(tab)}</div>
                  <dl className="grid gap-2.5 sm:grid-cols-3">
                    {facts.map(([Icon, t, v]) => (
                      <div key={t[0]} className="flex items-start gap-2.5 rounded-xl border border-white/12 bg-white/4 px-3 py-2.5">
                        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
                        <div className="min-w-0 text-sm leading-snug">
                          <dt className="mb-1 font-semibold text-white">{say(t)}</dt>
                          <dd className="text-[#D5DCE6]" data-no-translate>{v}</dd>
                        </div>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </section>

            <div className="flex items-center justify-between gap-3">
              <button type="button" disabled={place <= 0} onClick={() => step(-1)} className={`flex h-12 items-center justify-center gap-2.5 rounded-xl border px-4 text-base font-medium disabled:opacity-40 sm:min-w-[200px] ${OFF}`}>
                <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" /> {say(['Previous', 'السابق'])}
                {!ar && <span className="-ms-1 max-sm:hidden">Hadith</span>}
              </button>
              {total > 1 ? (
                <label className="flex items-center gap-1.5 whitespace-nowrap text-[15px] tabular-nums text-white">
                  <span className="sr-only">{say(['Go to hadith', 'انتقل إلى الحديث'])}</span>
                  {total <= 2000 ? (
                    <select value={place} onChange={(e) => (hit ? setOpenHit(Number(e.target.value)) : go({ at: Number(e.target.value) }))} className={`${SELECT} h-11 w-[96px] text-center`}>
                      {Array.from({ length: total }, (_, i) => <option key={i} value={i}>{digits(i + 1)}</option>)}
                    </select>
                  ) : (
                    <input
                      key={place} type="number" inputMode="numeric" min={1} max={total} defaultValue={place + 1}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      onBlur={(e) => {
                        const n = Math.round(Number(e.target.value));
                        if (n >= 1 && n <= total && n !== place + 1) go({ at: n - 1 });
                      }}
                      className={`${SELECT} h-11 w-[96px] text-center`}
                    />
                  )}
                  <span>/ {digits(total)}</span>
                </label>
              ) : (
                <span className="text-center text-[15px] tabular-nums text-white">{total > 0 && `${digits(place + 1)} / ${digits(total)}`}</span>
              )}
              <button type="button" disabled={place >= total - 1} onClick={() => step(1)} className={`flex h-12 items-center justify-center gap-2.5 rounded-xl border px-4 text-base font-semibold disabled:opacity-40 sm:min-w-[200px] ${GREEN}`}>
                {say(['Next', 'التالي'])}
                {!ar && <span className="-ms-1 max-sm:hidden">Hadith</span>} <ArrowRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
              </button>
            </div>
            {hit && (
              <button type="button" onClick={() => setOpenHit(null)} className={`flex h-10 items-center justify-center gap-2 rounded-xl border text-[15px] ${OFF}`}>
                <Search className="h-4 w-4" aria-hidden="true" /> {say(['Back to the search results', 'العودة إلى نتائج البحث'])}
              </button>
            )}
          </>
        )}
      </Board>
      {print &&
        item &&
        createPortal(
          <div className="print-sheet" data-no-translate dir={ar ? 'rtl' : 'ltr'}>
            <h1 style={{ fontSize: 20, fontWeight: 700 }}>{reference}</h1>
            <p style={{ margin: '4px 0 16px', color: '#555' }}>{[chapterName, rawGrade && gradeIn(rawGrade, ar)].filter(Boolean).join(' · ')}</p>
            <p lang="ar" dir="rtl" className="font-quran" style={{ fontSize: 22, lineHeight: 2 }}>{item.ar}</p>
            {shown && <p lang={he} dir={RTL.has(he) ? 'rtl' : 'ltr'} style={{ marginTop: 16, fontSize: 15, lineHeight: 1.7 }}>{shown}</p>}
            {one && x?.explanation && (
              <div lang={one.lang} dir={xDir} style={{ marginTop: 18, fontSize: 14, lineHeight: 1.7 }}>
                <h2 style={{ fontSize: 16, fontWeight: 700 }}>{say(['Explanation', 'الشرح'])}</h2>
                <p style={{ whiteSpace: 'pre-line' }}>{x.explanation}</p>
                {x.hints && x.hints.length > 0 && <ul style={{ listStyle: 'disc', paddingInlineStart: 20, marginTop: 10 }}>{x.hints.map((h, i) => <li key={i}>{h.trim()}</li>)}</ul>}
              </div>
            )}
            <p style={{ marginTop: 22, fontSize: 11, color: '#666' }}>quranstudio.org/hadith{x ? ` · ${say(['Explanation', 'الشرح'])}: HadeethEnc.com` : ''}</p>
          </div>,
          document.body,
        )}
    </PageShell>
  );
}
