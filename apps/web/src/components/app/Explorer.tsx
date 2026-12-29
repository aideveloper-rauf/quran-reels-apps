/** Finding a place in the Quran on a phone (app designs, pages 2 and 4): all surahs, juz, pages, hizb and quarters. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, Bookmark, GraduationCap, LayoutGrid, Search, SlidersHorizontal } from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { setPageSeo } from '../../seo.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import pagesOf from '../home/mushaf-pages.json';
import { listenStorage } from '../listen/listenData.ts';
import { norm } from '../search/search.ts';
import night from '../../assets/app/night.webp';
import { CARD, GOLD_CARD, Header, Hero, ON, Pills, PlayDot, ROUND, Radio, Screen, Sheet, Star, useSay } from './ui.tsx';
import quarters from './quarters.json';
import { TOP_BAR, TOP_BAR_ON, useBack, useScrolled } from '../../site/back.ts';

export const QUARTERS = quarters.quarters as number[][];
const PAGES = (pagesOf.pages as number[][]).filter(([s]) => s < 115);

export function useSurahs() {
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  useEffect(() => {
    api
      .getSurahs()
      .then((r) => setSurahs(r.surahs))
      .catch(() => undefined);
  }, []);
  return surahs;
}

/** "Al-Fatihah (1) – Al-Baqarah (141)" for the part that begins at i. */
function spanLabel(starts: number[][], i: number, surahs: QuranSurah[], ar: boolean) {
  const [s1, a1] = starts[i];
  let [s2, a2] = starts[i + 1] ?? [115, 1];
  a2 -= 1;
  if (a2 < 1) {
    s2 -= 1;
    a2 = surahs[s2 - 1]?.ayahCount ?? 0;
  }
  const name = (s: number) => (ar ? surahs[s - 1]?.nameArabic : surahs[s - 1]?.nameTransliteration) ?? '';
  return s1 === s2 ? `${name(s1)} (${a1}–${a2})` : `${name(s1)} (${a1}) – ${name(s2)} (${a2})`;
}

type By = 'surah' | 'juz' | 'page' | 'hizb';

export function Explorer() {
  const { say, ar } = useSay();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const by = (['juz', 'page', 'hizb'] as By[]).find((x) => x === params.get('by')) ?? 'surah';
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'makkah' | 'madinah'>('all');
  const [order, setOrder] = useState<'number' | 'name' | 'short'>('number');
  const [sheet, setSheet] = useState(false);
  const surahs = useSurahs();
  const last = useState(() => listenStorage.progress().last)[0];
  useEffect(() => setPageSeo({ title: 'Quran Explorer — all 114 Surahs, Juz, Hizb and Pages | Quran Studio', description: 'Read and listen to all 114 surahs of the Holy Quran, or open any juz, hizb or page of the mushaf. Free, no sign-in.', path: '/quran' }), []);

  const list = useMemo(() => {
    const s = norm(q.trim());
    const out = surahs.filter(
      (x) => (filter === 'all' || x.revelationPlace === filter) && (!s || String(x.surahNumber) === q.trim() || [x.nameTransliteration, x.nameEnglish, x.nameArabic].some((n) => norm(n).replace(/[-' ]/g, '').includes(s.replace(/[-' ]/g, '')))),
    );
    if (order === 'name') out.sort((a, b) => a.nameTransliteration.localeCompare(b.nameTransliteration));
    if (order === 'short') out.sort((a, b) => a.ayahCount - b.ayahCount);
    return out;
  }, [surahs, q, filter, order]);
  const starts = by === 'page' ? PAGES : by === 'hizb' ? QUARTERS.filter((_, i) => i % 4 === 0) : QUARTERS.filter((_, i) => i % 8 === 0);
  const parts = useMemo(() => {
    const s = norm(q.trim());
    return starts.map((st, i) => ({ n: i + 1, st, label: spanLabel(starts, i, surahs, ar) })).filter((p) => !s || String(p.n) === q.trim() || norm(p.label).includes(s));
  }, [starts, surahs, q, ar]);
  const goBack = useBack('/');
  const scrolled = useScrolled();
  const word = { juz: say(['Juz', 'الجزء']), page: say(['Page', 'صفحة']), hizb: say(['Hizb', 'الحزب']), surah: '' }[by];

  return (
    <Screen
      tab="quran"
      header={
        <header className={`flex items-center gap-2 px-4 pb-2 pt-[max(10px,env(safe-area-inset-top))] md:hidden ${TOP_BAR} ${scrolled ? TOP_BAR_ON : ''}`}>
          <button type="button" onClick={goBack} aria-label={say(['Back', 'رجوع'])} className="-ms-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white active:bg-white/10">
            <ArrowLeft className="h-6 w-6" aria-hidden="true" />
          </button>
          <BrandLogo variant="mark" className="h-10 w-10" />
          <p className="min-w-0 flex-1 truncate text-[19px] font-bold text-white">Quran Studio</p>
          <Link to="/my/bookmarks" aria-label={say(['My bookmarks', 'إشاراتي المرجعية'])} className={ROUND}>
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </Link>
          <Link to="/search" aria-label={say(['Search', 'بحث'])} className={ROUND}>
            <Search className="h-5 w-5" aria-hidden="true" />
          </Link>
        </header>
      }
    >
      <Hero src={night} className="h-[136px]">
        <div className="relative bg-gradient-to-b from-black/45 to-transparent px-6 pt-4">
          <h1 className="font-display text-[28px] font-bold leading-tight text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.7)]">{say(['Quran Explorer', 'مستكشف القرآن'])}</h1>
          <p className="text-[15px] text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">{say(['Explore all 114 Surahs of the Holy Quran', 'تصفّح سور القرآن الكريم الـ١١٤'])}</p>
        </div>
      </Hero>
      <Pills
        label={say(['Browse by', 'تصفّح حسب'])}
        value={by}
        onChange={(k) => {
          setQ('');
          setParams(k === 'surah' ? {} : { by: k }, { replace: true });
        }}
        items={[['surah', say(['Surah (114)', 'السور (114)'])], ['juz', say(['Juz’ (30)', 'الأجزاء (30)'])], ['page', say(['Page', 'الصفحات'])], ['hizb', say(['Hizb', 'الأحزاب'])]]}
      />
      <div className="mb-3 flex gap-2.5">
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-white/25 bg-black/20 px-4 focus-within:border-[color:var(--ap-on)]">
          <Search className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={by === 'surah' ? say(['Search Surah (e.g. Al-Baqarah)…', 'ابحث عن سورة…']) : say(['Number or surah name…', 'الرقم أو اسم السورة…'])} aria-label={say(['Search', 'بحث'])} className="w-full min-w-0 bg-transparent text-[16px] text-white outline-none placeholder:text-[#B6C9C3]" />
        </label>
        {by === 'surah' && (
          <button type="button" onClick={() => setSheet(true)} aria-label={say(['Filter and order', 'تصفية وترتيب'])} className={`${ROUND} !h-12 !w-12 ${filter !== 'all' || order !== 'number' ? ON : ''}`}>
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>
      {by === 'surah' && !q && (
        <nav aria-label={say(['Your Quran', 'مصحفك'])} className="mb-3 grid grid-cols-3 gap-2">
          {([['/my/progress', BarChart3, say(['Progress', 'التقدم'])], ['/my/hifz', GraduationCap, say(['Memorize', 'الحفظ'])], ['/juz', LayoutGrid, say(['Juz & Hizb', 'الأجزاء'])]] as const).map(([to, Icon, l]) => (
            <Link key={to} to={to} className={`${CARD} flex h-11 items-center justify-center gap-2 px-1 text-[14px] font-medium text-white`}>
              <Icon className="h-[18px] w-[18px] shrink-0 text-[#FACC15]" aria-hidden="true" /> {l}
            </Link>
          ))}
        </nav>
      )}
      {by === 'surah' ? (
        <ul>
          {list.map((s) => {
            const now = last?.surah === s.surahNumber;
            return (
              <li key={s.surahNumber} className={`${now ? GOLD_CARD : CARD} mb-2 flex items-center gap-1 pe-3 [content-visibility:auto] [contain-intrinsic-size:auto_66px]`}>
                <Link to={`/quran/${s.surahNumber}${now && last.ayah > 1 ? `?ayah=${last.ayah}` : ''}`} className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3.5 ps-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[color:var(--ap-on2)] text-[16px] font-bold tabular-nums text-white">{s.surahNumber}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16.5px] font-semibold text-white">{ar ? `سورة ${s.nameArabic}` : s.nameTransliteration}</span>
                    <span className="block truncate text-[14px] text-[#C3D4CE]">{now ? say([`Continue from ayah ${last.ayah}`, `تابع من الآية ${last.ayah}`]) : ar ? (s.revelationPlace === 'makkah' ? 'مكية' : 'مدنية') : s.nameEnglish}</span>
                  </span>
                  <span className="pe-2 text-end">
                    {!ar && (
                      <span lang="ar" dir="rtl" className="font-quran block text-start text-[18px] leading-tight text-white">
                        {s.nameArabic}
                      </span>
                    )}
                    <span className="block whitespace-nowrap text-[13.5px] text-[#C3D4CE]">{say([`${s.ayahCount} Ayahs`, `${s.ayahCount} آية`])}</span>
                  </span>
                </Link>
                <button type="button" onClick={() => navigate(`/listen/${s.surahNumber}?play=1`)} aria-label={say([`Listen to Surah ${s.nameTransliteration}`, `استمع إلى سورة ${s.nameArabic}`])}>
                  <PlayDot on={now} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul>
          {parts.map((p) => (
            <PartRow key={p.n} n={p.n} title={`${word} ${p.n}`} sub={p.label} at={p.st} />
          ))}
        </ul>
      )}
      {surahs.length > 0 && (by === 'surah' ? list : parts).length === 0 && <p className={`${CARD} px-4 py-6 text-center text-[16px] text-[#D5E2DE]`}>{say(['Nothing found. Try another spelling or a number.', 'لا توجد نتائج. جرّب كتابة أخرى أو رقمًا.'])}</p>}
      {sheet && (
        <Sheet title={say(['Filter and order', 'تصفية وترتيب'])} onClose={() => setSheet(false)}>
          <div role="radiogroup" aria-label={say(['Show', 'اعرض'])}>
            {([['all', say(['All surahs', 'كل السور'])], ['makkah', say(['Makki surahs', 'السور المكية'])], ['madinah', say(['Madani surahs', 'السور المدنية'])]] as const).map(([k, l]) => (
              <Radio key={k} on={filter === k} onClick={() => setFilter(k)}>
                {l}
              </Radio>
            ))}
          </div>
          <div role="radiogroup" aria-label={say(['Order', 'الترتيب'])} className="mt-3 border-t border-white/10 pt-3">
            {([['number', say(['In the order of the mushaf', 'بترتيب المصحف'])], ['name', say(['By name, A–Z', 'حسب الاسم'])], ['short', say(['Shortest first', 'الأقصر أولًا'])]] as const).map(([k, l]) => (
              <Radio key={k} on={order === k} onClick={() => setOrder(k)}>
                {l}
              </Radio>
            ))}
          </div>
        </Sheet>
      )}
    </Screen>
  );
}

function PartRow({ n, title, sub, at }: { n: number; title: string; sub: string; at: number[] }) {
  const { say } = useSay();
  const navigate = useNavigate();
  return (
    <li className={`${CARD} mb-2 flex items-center gap-1 pe-3 [content-visibility:auto] [contain-intrinsic-size:auto_66px]`}>
      <Link to={`/quran/${at[0]}?ayah=${at[1]}`} className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3.5 ps-3">
        <Star n={n} className={`h-12 w-12 ${n > 99 ? 'text-[12.5px]' : 'text-[15px]'}`} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold text-white">{title}</span>
          <span className="block text-[14px] leading-snug text-[#C3D4CE]">{sub}</span>
        </span>
      </Link>
      <button type="button" onClick={() => navigate(`/listen/${at[0]}?ayah=${at[1]}&play=1`)} aria-label={`${say(['Listen to', 'استمع إلى'])} ${title}`}>
        <PlayDot />
      </button>
    </li>
  );
}

export function JuzExplorer() {
  const { say, ar } = useSay();
  const [params, setParams] = useSearchParams();
  const by = params.get('by') === 'hizb' ? 'hizb' : params.get('by') === 'rub' ? 'rub' : 'juz';
  const surahs = useSurahs();
  useEffect(() => setPageSeo({ title: 'Juz & Hizb Explorer — 30 Juz, 60 Hizb, 240 Quarters | Quran Studio', description: 'Open any juz, hizb or quarter of the Holy Quran to read it or listen to it.', path: '/juz' }), []);
  const size = by === 'juz' ? 8 : by === 'hizb' ? 4 : 1;
  const starts = useMemo(() => QUARTERS.filter((_, i) => i % size === 0), [size]);
  const word = { juz: say(['Juz', 'الجزء']), hizb: say(['Hizb', 'الحزب']), rub: say(['Rub’', 'الربع']) }[by];
  return (
    <Screen
      tab="quran"
      header={
        <Header
          back="/quran"
          title={say(['Juz & Hizb Explorer', 'الأجزاء والأحزاب'])}
          sub={say(['Navigate the Quran Easily', 'تنقّل في القرآن بسهولة'])}
          right={
            <Link to="/quran" aria-label={say(['All surahs', 'كل السور'])} className={ROUND}>
              <Search className="h-5 w-5" aria-hidden="true" />
            </Link>
          }
        />
      }
    >
      <Pills label={say(['Browse by', 'تصفّح حسب'])} value={by} onChange={(k) => setParams(k === 'juz' ? {} : { by: k }, { replace: true })} items={[['juz', say(['Juz (30)', 'الأجزاء (30)'])], ['hizb', say(['Hizb (60)', 'الأحزاب (60)'])], ['rub', say(['Rub’ (240)', 'الأرباع (240)'])]]} />
      <Hero src={night} className="h-[120px]" />
      <ul>
        {starts.map((st, i) => (
          <PartRow key={`${by}${i}`} n={i + 1} title={`${word} ${i + 1}`} sub={spanLabel(starts, i, surahs, ar)} at={st} />
        ))}
      </ul>
      <p className="mt-3 text-[13px] text-[#9FB5AE]">{say(['Divisions: Tanzil Quran metadata (CC BY 3.0), Madani mushaf.', 'التقسيم: بيانات تنزيل (CC BY 3.0)، مصحف المدينة.'])}</p>
    </Screen>
  );
}
