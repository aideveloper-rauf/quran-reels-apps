/** Reciter library and a reciter's own page (app design, page 5). Only what is really known about each reciter is written. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AudioLines, BookOpen, Check, Download, Headphones, Heart, LayoutGrid, List, ListMusic, Search, Share2, UserRound, Waves } from 'lucide-react';
import type { DiscoverReciter } from '@quran-reels/shared-types';
import { setPageSeo } from '../../seo.ts';
import { listenStorage } from '../listen/listenData.ts';
import { ReciterAvatar } from '../listen/ListenChrome.tsx';
import { narrationName } from '../qiraat/qiraat.ts';
import { norm } from '../search/search.ts';
import { useLocalState } from '../site/PageKit.tsx';
import night from '../../assets/app/night.webp';
import kaaba from '../../assets/app/kaaba.webp';
import { useFavouriteReciters } from './activity.ts';
import { useSurahs } from './Explorer.tsx';
import { useSaved } from './offline.ts';
import { shareLink, slugOf, useNames, usePlaylists, useReciters } from './store.ts';
import { CARD, Empty, GOLD_CARD, Header, Hero, ON, Pills, PlayDot, ROUND, Row, Screen, useSay } from './ui.tsx';

/** Reciters most listeners know by name; in this order. Nobody's plays are counted. */
const KNOWN = ['alafasy', 'abdulbasit', 'sudais', 'shuraim', 'mahermuaiqly', 'muaiqly', 'minshawi', 'husary', 'ghamdi', 'dosari', 'dossari', 'ajamy', 'ajmi', 'shatri', 'rifai', 'juhany', 'qatami', 'fares', 'hudhaify', 'ayyoub', 'basfar', 'tablawi', 'mustafaismail'];
const rank = (r: DiscoverReciter) => {
  const i = KNOWN.findIndex((k) => r.identifier.replace(/[^a-z]/g, '').includes(k));
  return i < 0 ? 999 : i;
};
// Windows has no flags in its fonts and would show the two letters.
const flag = (code?: string) => (code && !/Windows/.test(navigator.userAgent) && /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '');
export const lastSurah = () => listenStorage.progress().last?.surah ?? 1;

export function useReciterText() {
  const { ar, say } = useSay();
  return {
    name: (r: DiscoverReciter) => (ar ? r.name : r.englishName),
    country: (r: DiscoverReciter) => (ar ? r.nationality?.ar : r.nationality?.en) ?? '',
    style: (r: DiscoverReciter) => (r.recitationType === 'mujawwad' ? say(['Mujawwad', 'مجوَّد']) : r.recitationType === 'murattal' ? say(['Murattal', 'مرتَّل']) : ''),
  };
}

export function ReciterLibrary() {
  const { say } = useSay();
  const text = useReciterText();
  const navigate = useNavigate();
  const { reciters, failed } = useReciters(true);
  const [tab, setTab] = useState<'all' | 'known' | 'region' | 'az'>('all');
  const [q, setQ] = useState('');
  const [grid, setGrid] = useLocalState('qs.reciters.grid', false);
  const [fav, setFav] = useFavouriteReciters();
  const [onlyFav, setOnlyFav] = useState(() => new URLSearchParams(window.location.search).has('fav'));
  useEffect(() => setPageSeo({ title: 'Quran Reciters — Listen to the Whole Quran by Any Reciter | Quran Studio', description: 'All our Quran reciters with photo and country. Open a reciter to listen to any of the 114 surahs, word by word where the words are timed.', path: '/reciters' }), []);

  const groups = useMemo(() => {
    const s = norm(q.trim());
    let list = reciters.filter((r) => (onlyFav ? fav.includes(r.identifier) : r.isQuranRecitation) && (!s || norm(`${r.name} ${r.englishName} ${r.nationality?.en ?? ''} ${r.nationality?.ar ?? ''}`).includes(s)));
    const byName = (a: DiscoverReciter, b: DiscoverReciter) => text.name(a).localeCompare(text.name(b));
    if (tab === 'known') list = list.filter((r) => rank(r) < 999).sort((a, b) => rank(a) - rank(b));
    else if (tab === 'all') list = [...list].sort((a, b) => rank(a) - rank(b) || Number(b.syncReady ?? false) - Number(a.syncReady ?? false) || byName(a, b));
    else list = [...list].sort(byName);
    if (tab === 'all' || tab === 'known') return [{ title: '', list }];
    const m = new Map<string, DiscoverReciter[]>();
    for (const r of list) {
      const k = tab === 'region' ? text.country(r) || say(['Country not given', 'البلد غير مذكور']) : (text.name(r).replace(/^ال/, '')[0] ?? '').toUpperCase();
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    const out = [...m].map(([title, l]) => ({ title, list: l }));
    const none = say(['Country not given', 'البلد غير مذكور']);
    return tab === 'region' ? out.sort((a, b) => Number(a.title === none) - Number(b.title === none) || b.list.length - a.list.length) : out.sort((a, b) => a.title.localeCompare(b.title));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reciters, q, tab, onlyFav, fav, say(['en', 'ar'])]);
  const total = groups.reduce((n, g) => n + g.list.length, 0);
  const like = (id: string) => setFav((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  const heart = (r: DiscoverReciter) => (
    <button type="button" aria-pressed={fav.includes(r.identifier)} aria-label={`${say(['Favourite', 'المفضلة'])}: ${text.name(r)}`} onClick={() => like(r.identifier)} className="flex h-11 w-10 items-center justify-center text-white">
      <Heart className={`h-5 w-5 ${fav.includes(r.identifier) ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" />
    </button>
  );
  const play = (r: DiscoverReciter) => (
    <button type="button" aria-label={`${say(['Listen to', 'استمع إلى'])} ${text.name(r)}`} onClick={() => navigate(`/listen/${lastSurah()}?reciter=${r.identifier}&play=1`)}>
      <PlayDot />
    </button>
  );
  const country = (r: DiscoverReciter) => [`${flag(r.nationality?.code)} ${text.country(r)}`.trim(), r.recitationType === 'mujawwad' ? text.style(r) : ''].filter(Boolean).join(' • ') || text.style(r);

  return (
    <Screen
      tab="listen"
      header={
        <Header
          back="/listen"
          title={say(['Reciter Library', 'مكتبة القرّاء'])}
          sub={say(['Listen to the reciters of the Quran', 'استمع إلى قرّاء القرآن الكريم'])}
          right={
            <button type="button" aria-pressed={onlyFav} aria-label={say(['Only my favourites', 'المفضلة فقط'])} onClick={() => setOnlyFav((o) => !o)} className={ROUND}>
              <Heart className={`h-5 w-5 ${onlyFav ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <Hero src={night} className="h-[112px]" />
      <Pills label={say(['Show', 'اعرض'])} value={tab} onChange={setTab} items={[['all', say(['All', 'الكل'])], ['known', say(['Well known', 'المشهورون'])], ['region', say(['By Region', 'حسب البلد'])], ['az', say(['A–Z', 'أ–ي'])]]} />
      <label className="mb-3 flex h-12 items-center gap-2.5 rounded-full border border-white/25 bg-black/20 px-4 focus-within:border-[color:var(--ap-on)]">
        <Search className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={say(['Search reciter (e.g. Abdul Basit)…', 'ابحث عن قارئ…'])} aria-label={say(['Search reciter', 'ابحث عن قارئ'])} className="w-full min-w-0 bg-transparent text-[16px] text-white outline-none placeholder:text-[#B6C9C3]" />
      </label>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[18px] font-bold text-white">
          {onlyFav ? say(['My favourites', 'المفضلة']) : say(['Reciters', 'القرّاء'])} ({total})
        </h2>
        <span className="flex gap-2">
          <button type="button" aria-pressed={grid} aria-label={say(['Grid', 'شبكة'])} onClick={() => setGrid(true)} className={`${ROUND} ${grid ? ON : ''}`}>
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" aria-pressed={!grid} aria-label={say(['List', 'قائمة'])} onClick={() => setGrid(false)} className={`${ROUND} ${grid ? '' : ON}`}>
            <List className="h-5 w-5" aria-hidden="true" />
          </button>
        </span>
      </div>
      {groups.map((g) => (
        <section key={g.title}>
          {g.title && <h3 className="mb-2 mt-3 text-[16px] font-semibold text-[#FACC15]">{g.title}</h3>}
          <ul className={grid ? 'grid grid-cols-2 gap-2.5' : ''}>
            {g.list.map((r) =>
              grid ? (
                <li key={r.identifier} className={`${CARD} relative flex flex-col items-center px-2 pb-3 pt-4 text-center`}>
                  <span className="absolute end-1 top-1">{heart(r)}</span>
                  <Link to={`/reciters/${slugOf(r.identifier)}`} className="flex w-full flex-col items-center">
                    <ReciterAvatar reciter={r} className="h-[84px] w-[84px] rounded-full ring-2 ring-[#D4AF6A]/80" />
                    <span className="mt-2 line-clamp-2 min-h-[42px] text-[15.5px] font-semibold leading-snug text-white">{text.name(r)}</span>
                    <span className="mb-2 w-full truncate text-[13.5px] text-[#C3D4CE]">{country(r) || ' '}</span>
                  </Link>
                  {play(r)}
                </li>
              ) : (
                <li key={r.identifier} className={`${GOLD_CARD} mb-2 flex items-center gap-1 pe-2.5 [content-visibility:auto] [contain-intrinsic-size:auto_76px]`}>
                  <Link to={`/reciters/${slugOf(r.identifier)}`} className="flex min-h-[74px] min-w-0 flex-1 items-center gap-3.5 ps-3">
                    <ReciterAvatar reciter={r} className="h-[58px] w-[58px] shrink-0 rounded-full ring-2 ring-[#D4AF6A]/80" />
                    <span className="min-w-0">
                      <span className="block truncate text-[16.5px] font-semibold text-white">{text.name(r)}</span>
                      <span className="block truncate text-[14.5px] text-[#C3D4CE]">{country(r)}</span>
                    </span>
                  </Link>
                  {heart(r)}
                  {play(r)}
                </li>
              ),
            )}
          </ul>
        </section>
      ))}
      {(failed || (reciters.length > 0 && total === 0)) && <Empty icon={UserRound}>{failed ? say(['The list could not be loaded. Please check your connection.', 'تعذّر تحميل القائمة. تحقق من الاتصال.']) : onlyFav ? say(['Tap the heart beside a reciter to keep them here.', 'اضغط القلب بجانب القارئ لإضافته هنا.']) : say(['Nobody found with this name.', 'لم يُعثر على قارئ بهذا الاسم.'])}</Empty>}
    </Screen>
  );
}

export function ReciterProfile() {
  const { id: slug = '' } = useParams();
  const { say, ar } = useSay();
  const text = useReciterText();
  const navigate = useNavigate();
  const { reciters, failed } = useReciters(true);
  const r = reciters.find((x) => slugOf(x.identifier) === slug);
  const id = r?.identifier ?? '';
  const other = Boolean(r && !r.isQuranRecitation);
  const narration = r ? narrationName(r.narratorIdentifier) : null;
  const surahs = useSurahs();
  const names = useNames(surahs);
  const saved = useSaved();
  const [lists] = usePlaylists();
  const [fav, setFav] = useFavouriteReciters();
  const [tab, setTab] = useState<'surahs' | 'lists' | 'about'>('surahs');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (r) setPageSeo({ title: `${r.englishName}${other && narration ? ` (${narration[0]})` : ''} — Listen to the Quran | Quran Studio`, description: `Listen to the Quran recited by ${r.englishName}: all 114 surahs, free.`, path: `/reciters/${slug}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, slug]);
  const mine = lists.filter((p) => p.items.some((i) => i.reciter === id));
  const kept = saved.filter((s) => s.reciter === id);
  const liked = fav.includes(id);
  const about = r && (ar ? r.description?.ar : r.description?.en);
  const tile = 'flex flex-col items-center gap-0.5 px-1 py-3 text-center text-[13.5px] text-[#D5E2DE]';

  return (
    <Screen
      tab="listen"
      header={
        <Header
          back="/reciters"
          title={say(['Reciter Profile', 'صفحة القارئ'])}
          right={
            <>
              <button
                type="button"
                aria-label={say(['Share', 'مشاركة'])}
                onClick={() => {
                  if (r)
                    void shareLink(text.name(r), window.location.href).then((c) => {
                      setCopied(c);
                      window.setTimeout(() => setCopied(false), 2000);
                    });
                }}
                className={ROUND}
              >
                {copied ? <Check className="h-5 w-5" aria-hidden="true" /> : <Share2 className="h-5 w-5" aria-hidden="true" />}
              </button>
              <button type="button" aria-pressed={liked} aria-label={say(['Favourite', 'المفضلة'])} onClick={() => setFav((f) => (liked ? f.filter((x) => x !== id) : [...f, id]))} className={ROUND}>
                <Heart className={`h-5 w-5 ${liked ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" />
              </button>
            </>
          }
        />
      }
    >
      {!r ? (
        failed || reciters.length > 0 ? <Empty icon={UserRound}>{say(['This reciter was not found.', 'لم يُعثر على هذا القارئ.'])}</Empty> : <div className="min-h-dvh" />
      ) : (
        <>
          <Hero src={kaaba} className="h-[190px]">
            <div className="absolute inset-0 flex items-center gap-4 bg-gradient-to-r from-black/75 to-black/25 px-4 rtl:bg-gradient-to-l">
              <ReciterAvatar reciter={r} className="h-[132px] w-[132px] shrink-0 rounded-full border-2 border-[#EAB93C]" />
              <div className="min-w-0">
                <p className="text-[22px] font-bold leading-tight text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">{text.name(r)}</p>
                {text.country(r) && (
                  <p className="mt-1.5 text-[16px] text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">
                    {flag(r.nationality?.code)} {text.country(r)}
                  </p>
                )}
                {other && narration && <p className="mt-1 text-[15px] text-[#FDE68A] [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">{say(narration)}</p>}
                {text.style(r) && <p className="mt-2 w-fit rounded-full border border-[#EAB93C]/80 bg-black/50 px-3 py-1 text-[14px] text-[#FDE68A]">{text.style(r)}</p>}
              </div>
            </div>
          </Hero>
          {about && <p className="mb-3 text-[15.5px] leading-relaxed text-[#E3ECE9]">{about}</p>}
          <div className={`${GOLD_CARD} mb-3 grid grid-cols-3 divide-x divide-white/15 rtl:divide-x-reverse`}>
            <p className={tile}>
              <Headphones className="h-6 w-6 text-[#FACC15]" aria-hidden="true" />
              <strong className="text-[18px] text-white">{r.wholeSurahAudio ? 114 : '—'}</strong> {say(['Surahs', 'سورة'])}
            </p>
            <p className={tile}>
              <AudioLines className="h-6 w-6 text-[#FACC15]" aria-hidden="true" />
              <strong className="text-[16px] leading-[27px] text-white">{r.syncReady ? say(['By word', 'بالكلمة']) : r.ayahSync ? say(['By ayah', 'بالآية']) : say(['Audio', 'صوت'])}</strong> {say(['Follow along', 'المتابعة'])}
            </p>
            <p className={tile}>
              <Download className="h-6 w-6 text-[#FACC15]" aria-hidden="true" />
              <strong className="text-[18px] text-white">{kept.length}</strong> {say(['On this device', 'على هذا الجهاز'])}
            </p>
          </div>
          <Pills label={say(['Show', 'اعرض'])} value={tab} onChange={setTab} items={[['surahs', say(['Surahs', 'السور'])], ['lists', say(['Playlists', 'القوائم'])], ['about', say(['About', 'نبذة'])]]} />
          {tab === 'surahs' && (
            <ul>
              {surahs.map((s) => (
                <li key={s.surahNumber} className={`${CARD} mb-2 [content-visibility:auto] [contain-intrinsic-size:auto_64px]`}>
                  <button type="button" onClick={() => navigate(other ? `/qiraat?n=${(r.narratorIdentifier ?? '').replace(/^quran-/, '')}&surah=${s.surahNumber}&ayah=1&reciter=${id}` : `/listen/${s.surahNumber}?reciter=${id}&play=1`)} className="flex min-h-[62px] w-full items-center gap-3.5 px-3 text-start">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#B8923F]/60 bg-black/25 text-[15px] font-bold tabular-nums text-[#FACC15]">{s.surahNumber}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16.5px] font-semibold text-white">{names.surah(s.surahNumber)}</span>
                      <span className="block truncate text-[14px] text-[#C3D4CE]">{say([`${s.nameEnglish} (${s.ayahCount} Ayahs)`, `${s.ayahCount} آية`])}</span>
                    </span>
                    {!ar && (
                      <span lang="ar" dir="rtl" className="font-quran text-[18px] text-white">
                        {s.nameArabic}
                      </span>
                    )}
                    <PlayDot />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {tab === 'lists' &&
            (mine.length ? mine.map((p) => <Row key={p.id} icon={ListMusic} title={p.name} sub={say([`${p.items.length} surahs`, `${p.items.length} سورة`])} to={`/my/playlists?open=${p.id}`} />) : <Empty icon={ListMusic}>{say(['None of your playlists has a recitation by this reciter yet.', 'لا توجد في قوائمك تلاوة لهذا القارئ بعد.'])}</Empty>)}
          {tab === 'about' && (
            <>
              {text.country(r) && <Row icon={UserRound} title={say(['Country', 'البلد'])} right={<span className="text-[15px] text-[#E3ECE9]">{text.country(r)}</span>} />}
              <Row icon={BookOpen} title={say(['Narration', 'الرواية'])} right={<span className="text-[15px] text-[#E3ECE9]">{say(narration ?? ['Not given', 'غير مذكورة'])}</span>} />
              {text.style(r) && <Row icon={Waves} title={say(['Style', 'نوع التلاوة'])} right={<span className="text-[15px] text-[#E3ECE9]">{text.style(r)}</span>} />}
              <p className="mt-2 text-[14px] leading-relaxed text-[#9FB5AE]">{say(['Only facts given by our sources are shown. Recitations and their credits are listed on the sources page.', 'لا نعرض إلا ما ذكرته مصادرنا. تجد مصادر التلاوات في صفحة المصادر.'])}</p>
              <Link to="/content-sources" className="mt-1 inline-block py-2 text-[15px] text-[#FDE68A] underline">
                {say(['Content sources', 'مصادر المحتوى'])}
              </Link>
            </>
          )}
        </>
      )}
    </Screen>
  );
}
