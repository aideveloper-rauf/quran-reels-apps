/**
 * Talks & Bayans and Qasidah & Nasheeds (designs 30 and 18). Every video comes from the speaker's or artist's own YouTube
 * channel and plays in YouTube's player, with their title, date and view count. Pictures come through our own address, so a
 * visitor's browser meets YouTube only after pressing play.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, CalendarDays, ChevronRight, ExternalLink, Eye, Filter, Heart, LayoutGrid, ListVideo, Play, Share2, Shuffle, SkipBack, SkipForward, Star, TrendingUp, TvMinimalPlay, UserRound, Users, X } from 'lucide-react';
import { Board, GREEN, SearchBox } from '../components/site/Board.tsx';
import { IconBtn } from '../components/site/IconBtn.tsx';
import { Failed, ListButton, Loading, PageShell, Panel, TileRow, useContent, useLocalState } from '../components/site/PageKit.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import { CATS, day, embed, face, hero, inCat, short, thumb, type MediaData, type MediaItem, type MediaKind, type Playlist, type Two } from '../components/media/media.ts';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import talksArt from '../assets/talks-banner.webp';
import talksArtRtl from '../assets/talks-banner-rtl.webp';
import nasheedArt from '../assets/nasheeds-banner.webp';
import nasheedArtRtl from '../assets/nasheeds-banner-rtl.webp';
import nasheedHero from '../assets/topics/hero-nasheeds.webp';
import nasheedHeroRtl from '../assets/topics/hero-nasheeds-rtl.webp';

const STEP = 8;
const SELECT = 'h-10 w-full min-w-0 rounded-xl border border-white/15 bg-[#0A1826] px-3 text-sm text-white outline-none focus:border-[#34D399]';
const PILL = 'inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 text-sm font-semibold text-white transition hover:border-[#34D399]';

interface Words {
  crumb: string;
  en: Two;
  ar: Two;
  sub: Two;
  people: Two;
  person: Two;
  everyone: Two;
  latest: Two;
  find: Two;
  seo: { title: string; description: string; path: string };
}
const TEXT: Record<MediaKind, Words> = {
  talks: {
    crumb: 'Islamic Talks & Bayans',
    en: ['Islamic', 'Talks & Bayans'],
    ar: ['المحاضرات', 'والدروس'],
    sub: ['Inspiring lectures, bayans and reminders from Islamic scholars around the world.', 'محاضرات ودروس وتذكير من علماء ودعاة من أنحاء العالم.'],
    people: ['Featured Scholars', 'العلماء والدعاة'],
    person: ['Lecturer', 'المحاضر'],
    everyone: ['All Scholars', 'الجميع'],
    latest: ['Latest Talks & Bayans', 'أحدث المحاضرات والدروس'],
    find: ['Search talks', 'ابحث في المحاضرات'],
    seo: {
      title: 'Islamic Talks & Bayans: Lectures from Scholars’ Own Channels | Quran Studio',
      description: 'Watch Islamic lectures, khutbahs and reminders from Mufti Menk, Yasir Qadhi, Nouman Ali Khan, Yaqeen Institute, Zad TV and more, by subject and speaker.',
      path: '/talks',
    },
  },
  nasheeds: {
    crumb: 'Qasidah & Nasheeds',
    en: ['Qasidah &', 'Nasheeds'],
    ar: ['القصائد', 'والأناشيد'],
    sub: ['Qasidahs, nasheeds and praise of Allah and His Messenger ﷺ, from the artists’ own channels.', 'قصائد وأناشيد ومدائح في الثناء على الله ورسوله ﷺ من قنوات المنشدين أنفسهم.'],
    people: ['Featured Artists', 'المنشدون'],
    person: ['Artist', 'المنشد'],
    everyone: ['All Artists', 'الجميع'],
    latest: ['Latest Releases', 'أحدث الإصدارات'],
    find: ['Search nasheeds', 'ابحث في الأناشيد'],
    seo: {
      title: 'Qasidah & Nasheeds: Listen from the Artists’ Own Channels | Quran Studio',
      description: 'Qasidahs and nasheeds by Maher Zain, Sami Yusuf, Mishary Alafasy, Humood, Mesut Kurtis, Ahmed Bukhatir and more, with voice-only, Ramadan and children’s lists.',
      path: '/nasheeds',
    },
  },
};

export const TalksPage = (p: { isAuthenticated: boolean }) => <MediaPage key="talks" kind="talks" {...p} />;
export const NasheedsPage = (p: { isAuthenticated: boolean }) => <MediaPage key="nasheeds" kind="nasheeds" {...p} />;

const MediaPhone = lazy(() => import('../components/app/Media.tsx').then((m) => ({ default: m.MediaPhone })));

function MediaPage({ kind, isAuthenticated }: { kind: MediaKind; isAuthenticated: boolean }) {
  const mobile = useIsMobile();
  const T = TEXT[kind];
  const songs = kind === 'nasheeds';
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = useCallback((t: Two) => t[ar ? 1 : 0], [ar]);
  const [params, setParams] = useSearchParams();
  const { data, error, loading, retry } = useContent<MediaData>(`/${kind}`);
  const [saved, setSaved] = useLocalState<string[]>(`qs.${kind}.saved`, []);
  const [playing, setPlaying] = useState<string | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [shown, setShown] = useState(STEP);
  const [note, setNote] = useState('');
  const [q, setQ] = useState(params.get('q') ?? '');
  const [allLists, setAllLists] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLElement>(null);

  useEffect(() => setPageSeo(T.seo), [T]);

  const cat = CATS[kind].some((c) => c.key === params.get('c')) ? params.get('c')! : 'all';
  const who = params.get('by') ?? '';
  const tongue = params.get('lang') ?? '';
  const sort = params.get('sort') ?? 'new';
  const pl = params.get('list') ?? '';
  const put = (next: Record<string, string>) => {
    setShown(STEP);
    setParams(
      (old) => {
        const p = new URLSearchParams(old);
        for (const [k, v] of Object.entries(next)) {
          if (v) p.set(k, v);
          else p.delete(k);
        }
        return p;
      },
      { replace: true },
    );
  };
  const toList = () => requestAnimationFrame(() => list.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));

  const by = useMemo(() => new Map((data?.items ?? []).map((i) => [i.id, i])), [data]);
  const channel = useMemo(() => new Map((data?.channels ?? []).map((c) => [c.key, c])), [data]);
  const nameOf = (key: string) => {
    const c = channel.get(key);
    return c ? (ar ? c.ar : c.name) : '';
  };
  const counts = useMemo(
    () => Object.fromEntries(CATS[kind].map((c) => [c.key, c.key === 'playlists' ? (data?.playlists.length ?? 0) : (data?.items ?? []).filter((i) => inCat(i, c.key, saved)).length])),
    [data, kind, saved],
  );
  const playlist = data?.playlists.find((p) => p.id === pl);

  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const base = playlist ? playlist.items.map((id) => by.get(id)).filter((i): i is MediaItem => Boolean(i)) : (data?.items ?? []).filter((i) => inCat(i, cat, saved));
    const rows = base.filter((i) => {
      const c = channel.get(i.ch);
      const hay = `${i.title} ${i.text ?? ''} ${c?.name ?? ''} ${c?.ar ?? ''}`.toLowerCase();
      return (!who || i.ch === who) && (!tongue || i.lang === tongue) && words.every((w) => hay.includes(w));
    });
    return sort === 'top' ? [...rows].sort((a, b) => b.views - a.views) : rows;
  }, [data, by, channel, playlist, cat, saved, who, tongue, sort, q]);

  // The most watched video of the last 60 days; the address can name another one.
  const asked = params.get('v') ?? '';
  const featured = useMemo(() => {
    const items = data?.items ?? [];
    const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
    const recent = items.filter((i) => i.date >= since && i.cats.length > 0);
    return by.get(asked) ?? [...(recent.length ? recent : items)].sort((a, b) => b.views - a.views)[0];
  }, [data, by, asked]);
  // One per speaker, so no channel fills the list.
  const best = useMemo(() => {
    const seen = new Set<string>();
    return [...(data?.items ?? [])].sort((a, b) => b.views - a.views).filter((i) => !seen.has(i.ch) && seen.add(i.ch)).slice(0, 5);
  }, [data]);
  const current = (playing && by.get(playing)) || featured;

  const play = (id: string, from: string[]) => {
    setQueue(from.includes(id) ? from : [id, ...from]);
    setPlaying(id);
    setParams(
      (old) => {
        const p = new URLSearchParams(old);
        p.set('v', id);
        return p;
      },
      { replace: true },
    );
    const box = top.current?.getBoundingClientRect();
    if (box && (box.top < 60 || box.top > window.innerHeight * 0.5)) window.scrollTo({ top: window.scrollY + box.top - 84, behavior: 'smooth' });
  };
  const ids = found.map((i) => i.id);
  const row = queue.length ? queue : ids;
  const step = (n: number) => {
    const to = row[(row.indexOf(current?.id ?? '') + n + row.length) % row.length];
    if (to) play(to, row);
  };
  const shuffle = () => {
    const mix = (data?.items ?? []).map((i) => i.id);
    for (let i = mix.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [mix[i], mix[j]] = [mix[j], mix[i]];
    }
    if (mix[0]) play(mix[0], mix);
  };
  const toggle = (id: string) => setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [id, ...s]));
  const share = async (i: MediaItem) => {
    const url = `${location.origin}/${kind}?v=${i.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: i.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote(say(['Link copied', 'تم نسخ الرابط']));
      setTimeout(() => setNote(''), 2500);
    } catch {
      /* closed by the visitor */
    }
  };
  if (mobile)
    return (
      <Suspense fallback={<Loading />}>
        <MediaPhone {...{ kind, data, loading, error, retry, saved, toggle, share, note }} />
      </Suspense>
    );
  const pick = (c: string) => put({ c: c === 'all' ? '' : c, list: '' });
  const after = (id: string) => (row.includes(id) ? row.slice(row.indexOf(id) + 1) : []);
  const SaveIcon = songs ? Heart : Bookmark;
  const filtered = Boolean(who || tongue || q || sort !== 'new' || pl || cat !== 'all');

  const player = current && (
    <div className="relative aspect-video w-full overflow-hidden bg-black">
      {playing === current.id ? (
        <iframe
          key={current.id}
          src={embed(current.id, after(current.id))}
          title={current.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 h-full w-full border-0"
        />
      ) : (
        <button type="button" onClick={() => play(current.id, ids)} aria-label={`${say(['Play', 'تشغيل'])}: ${current.title}`} className="group absolute inset-0 block h-full w-full text-start">
          <img src={songs ? thumb(current.id) : hero(current.id)} alt="" className="h-full w-full object-cover" />
          {!songs && <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />}
          <span className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/80 bg-black/55 text-white transition group-hover:scale-110 group-hover:bg-[#10B981] ${songs ? 'h-12 w-12' : 'h-16 w-16 sm:h-20 sm:w-20'}`}>
            <Play className={songs ? 'h-5 w-5' : 'h-8 w-8'} fill="currentColor" aria-hidden="true" />
          </span>
          {!songs && (
            <span className="absolute start-4 top-4 inline-flex items-center gap-2 rounded-full border border-[#34D399]/70 bg-[#064E3B]/90 px-3.5 py-1.5 text-sm font-semibold text-white">
              <Star className="h-4 w-4 text-[#FACC15]" aria-hidden="true" /> {say(['Featured Talk', 'محاضرة مختارة'])}
            </span>
          )}
        </button>
      )}
    </div>
  );
  const facts = current && (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#D5DCE6]">
      <span className="inline-flex items-center gap-1.5">
        <UserRound className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {nameOf(current.ch)}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {day(current.date, lang)}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Eye className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {short(current.views, lang)} {say(['views', 'مشاهدة'])}
      </span>
    </p>
  );
  const kept = Boolean(current && saved.includes(current.id));
  const actions = current && (
    <>
      <IconBtn label={say(kept ? ['Saved', 'محفوظة'] : ['Save', 'حفظ'])} on={kept} onClick={() => toggle(current.id)}>
        <SaveIcon className="h-4.5 w-4.5" fill={kept ? 'currentColor' : 'none'} aria-hidden="true" />
      </IconBtn>
      <IconBtn label={say(['Share', 'مشاركة'])} onClick={() => void share(current)}>
        <Share2 className="h-4.5 w-4.5" aria-hidden="true" />
      </IconBtn>
      <a
        href={`https://www.youtube.com/watch?v=${current.id}`}
        target="_blank"
        rel="noopener noreferrer"
        title={say(['Open on YouTube', 'فتح في يوتيوب'])}
        aria-label={say(['Open on YouTube', 'فتح في يوتيوب'])}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#E3E8EE] hover:border-[#D4AF6A]/60"
      >
        <ExternalLink className="h-4.5 w-4.5" aria-hidden="true" />
      </a>
    </>
  );

  const field = (label: Two, value: string, key: string, options: [string, string][]) => (
    <label className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-2 text-sm text-[#E3E8EE]">
      {say(label)}
      <select value={value} onChange={(e) => put({ [key]: e.target.value })} className={SELECT}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );

  const left = (
    <>
      <Panel title={say(['Categories', 'التصنيفات'])} icon={LayoutGrid} className="hidden lg:block">
        <div className="flex flex-col gap-0.5">
          {CATS[kind].map((c) => (
            <ListButton key={c.key} active={c.key === cat && !pl} onClick={() => pick(c.key)} icon={c.icon} label={say(c.label)} count={data ? counts[c.key] : undefined} />
          ))}
        </div>
      </Panel>
      <Panel
        title={say(['Filters', 'تصفية'])}
        icon={Filter}
        right={
          filtered ? (
            <button
              type="button"
              onClick={() => {
                setShown(STEP);
                setQ('');
                setParams({}, { replace: true });
              }}
              className="inline-flex items-center gap-1 text-xs text-[#F5D27A] hover:underline"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" /> {say(['Clear', 'مسح'])}
            </button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-2.5">
          <SearchBox value={q} onChange={(v) => {
            setShown(STEP);
            setQ(v);
          }} label={say(T.find)} />
          {field(['Language', 'اللغة'], tongue, 'lang', [['', say(['All Languages', 'كل اللغات'])], ['en', 'English'], ['ar', 'العربية']])}
          {field(T.person, who, 'by', [['', say(T.everyone)], ...(data?.channels ?? []).map((c): [string, string] => [c.key, ar ? c.ar : c.name])])}
          {field(['Sort By', 'الترتيب'], sort === 'new' ? '' : sort, 'sort', [['', say(['Latest', 'الأحدث'])], ['top', say(['Most watched', 'الأكثر مشاهدة'])]])}
        </div>
      </Panel>
      {data && (
        <Panel title={say(['Most Watched', 'الأكثر مشاهدة'])} icon={TrendingUp} className="hidden flex-1 lg:block">
          <ol>
            {best.map((i, n) => (
              <li key={i.id} className="border-b border-white/8 last:border-0">
                <button type="button" onClick={() => play(i.id, best.map((x) => x.id))} className="group flex w-full items-center gap-3 py-2 text-start">
                  <span className="w-4 shrink-0 text-center text-sm font-bold tabular-nums text-[#FACC15]">{n + 1}</span>
                  <img src={thumb(i.id)} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded-lg border border-white/15 object-cover" />
                  <span className="min-w-0 flex-1">
                    <span dir="auto" className="line-clamp-2 text-start text-[13.5px] leading-snug text-white group-hover:text-[#F5D27A]">{i.title}</span>
                    <span className="block text-xs text-[#B6C2CE]">{short(i.views, lang)} {say(['views', 'مشاهدة'])}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </>
  );

  const listRow = (p: Playlist) => (
    <button
      key={p.id}
      type="button"
      onClick={() => {
        setQ('');
        put({ list: p.id, c: '', by: '', lang: '', sort: '' });
        toList();
      }}
      className="group flex w-full items-center gap-3 border-b border-white/8 py-2.5 text-start last:border-0"
    >
      <img src={thumb(p.items[0])} alt="" loading="lazy" className="h-14 w-[92px] shrink-0 rounded-lg border border-white/15 object-cover" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-white group-hover:text-[#F5D27A]">{say(p.title)}</span>
        <span className="mt-0.5 block truncate text-xs text-[#B6C2CE]">{nameOf(p.ch)}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#E3E8EE]" aria-hidden="true" />
    </button>
  );
  const right = data && (
    <>
      <Panel title={say(T.people)} icon={Users}>
        <ul>
          {data.channels.map((c) => (
            <li key={c.key} className="border-b border-white/8 last:border-0">
              <button
                type="button"
                aria-pressed={who === c.key}
                onClick={() => {
                  put({ by: who === c.key ? '' : c.key, list: '', c: '' });
                  toList();
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-1.5 py-1.5 text-start ${who === c.key ? 'bg-[#10B981]/20' : 'hover:bg-white/5'}`}
              >
                <img src={face(c.key)} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full border-2 border-[#D4AF6A]/60 bg-[#0B1A26] object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-white">{ar ? c.ar : c.name}</span>
                  <span className="block truncate text-xs text-[#B6C2CE]">{say(c.role)}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#E3E8EE]" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel
        title={say(['Popular Playlists', 'قوائم مختارة'])}
        icon={ListVideo}
        right={
          <button type="button" onClick={() => setAllLists((v) => !v)} className="text-sm text-[#E3E8EE] hover:text-[#F5D27A]">
            {say(allLists ? ['Show Less', 'عرض أقل'] : ['View All', 'عرض الكل'])}
          </button>
        }
      >
        {(allLists ? data.playlists : data.playlists.slice(0, 5)).map(listRow)}
      </Panel>
    </>
  );

  const card = (i: MediaItem): ReactNode => {
    const has = saved.includes(i.id);
    return (
      <article key={i.id} className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-[#0A1826]/90 transition ${playing === i.id ? 'border-[#34D399] shadow-[0_0_18px_rgba(16,185,129,0.35)]' : 'border-white/12 hover:border-[#D4AF6A]/60'}`}>
        <button type="button" onClick={() => play(i.id, ids)} aria-label={`${say(['Play', 'تشغيل'])}: ${i.title}`} className="group relative block aspect-video w-full overflow-hidden bg-black">
          <img src={thumb(i.id)} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
          <span className="absolute bottom-2 start-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/70 bg-[#047857]/90 text-white">
            <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" />
          </span>
        </button>
        <div className="flex flex-1 flex-col p-2.5">
          <h3 dir="auto" title={i.title} className="line-clamp-2 text-start text-[14.5px] font-semibold leading-snug text-white">
            {i.title}
          </h3>
          <div className="mt-auto pt-1 text-xs text-[#B6C2CE]">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[#E9C46A]">{nameOf(i.ch)}</span>
              <button type="button" aria-pressed={has} aria-label={say(has ? ['Remove from saved', 'إزالة من المحفوظات'] : ['Save', 'حفظ'])} onClick={() => toggle(i.id)} className={`-me-1 shrink-0 p-1.5 ${has ? 'text-[#FACC15]' : 'text-[#C8D2DC] hover:text-white'}`}>
                <SaveIcon className="h-5 w-5" fill={has ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            </div>
            <p className="flex flex-wrap items-center gap-x-1.5">
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5 shrink-0" aria-label={say(['Views', 'المشاهدات'])} /> {short(i.views, lang)}
              </span>
              <span className="whitespace-nowrap">· {day(i.date, lang)}</span>
            </p>
          </div>
        </div>
      </article>
    );
  };
  const catLabel = say(CATS[kind].find((c) => c.key === cat)!.label);
  const heading = playlist ? say(playlist.title) : who ? nameOf(who) : cat !== 'all' ? catLabel : sort === 'top' ? say(['Most Watched', 'الأكثر مشاهدة']) : say(T.latest);
  const prevNext = 'p-2 text-white hover:text-[#F5D27A]';

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner crumb={say([T.crumb, T.ar.join(' ')])} en={T.en} ar={T.ar} subtitle={say(T.sub)} art={songs ? [nasheedArt, nasheedArtRtl] : [talksArt, talksArtRtl]} />
      <div data-no-translate>
        <TileRow tight tiles={CATS[kind].map((c) => ({ key: c.key, label: say(c.label), icon: c.icon }))} value={pl ? '' : cat} onChange={pick} label={say(['Categories', 'التصنيفات'])} />
        <Board
          flow
          left={left}
          right={right}
          foot={
            <p>
              {say([
                'The videos belong to their channels and play in YouTube’s own player; YouTube’s terms and privacy policy apply once you press play. Subjects are sorted by the words in the titles. Listing a channel does not mean we agree with everything in it.',
                'مقاطع الفيديو ملك لقنواتها وتُشغَّل في مشغّل يوتيوب، وتسري شروط يوتيوب وسياسة خصوصيته عند الضغط على التشغيل. التصنيف حسب كلمات العناوين. وإدراج قناة لا يعني موافقتنا على كل ما فيها.',
              ])}
            </p>
          }
        >
          <div ref={top} className="-mb-4" />
          {loading && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
          {error && <Failed message={say(['The list could not be loaded.', 'تعذّر تحميل القائمة.'])} retry={retry} />}
          {current && !songs && (
            <section aria-label={say(['Player', 'المشغّل'])} className="overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-gradient-to-b from-[#0C1C28] to-[#08141E]">
              {player}
              <div className="p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <h2 dir="auto" className="min-w-0 flex-1 basis-[260px] text-start text-lg font-bold leading-snug text-white sm:text-xl">
                    {current.title}
                  </h2>
                  <div className="flex items-center gap-2">
                    <IconBtn label={say(['Previous', 'السابق'])} onClick={() => step(-1)}>
                      <SkipBack className="h-4.5 w-4.5 rtl:-scale-x-100" aria-hidden="true" />
                    </IconBtn>
                    <IconBtn label={say(['Next', 'التالي'])} onClick={() => step(1)}>
                      <SkipForward className="h-4.5 w-4.5 rtl:-scale-x-100" aria-hidden="true" />
                    </IconBtn>
                    {actions}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {facts}
                  {current.cats.map((c) => (
                    <button key={c} type="button" onClick={() => pick(c)} className="rounded-full border border-[#34D399]/60 bg-[#10B981]/15 px-3 py-0.5 text-xs text-white hover:bg-[#10B981]/30">
                      {say(CATS[kind].find((x) => x.key === c)?.label ?? ['', ''])}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}
          {current && songs && (
            <>
              <section className="relative min-h-[230px] overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-[#14203A]">
                <img src={ar ? nasheedHeroRtl : nasheedHero} alt="" aria-hidden="true" className={`absolute inset-0 h-full w-full object-cover ${ar ? 'object-left' : 'object-right'}`} />
                <div className="absolute inset-0 bg-gradient-to-r from-[#101A30]/80 to-transparent rtl:bg-gradient-to-l sm:hidden" />
                <div className="relative flex max-w-[80%] flex-col items-start gap-3 p-5 sm:max-w-[54%] sm:p-7">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#34D399]/70 bg-[#064E3B]/90 px-3.5 py-1.5 text-sm font-semibold text-white">
                    <Star className="h-4 w-4 text-[#FACC15]" aria-hidden="true" /> {say(['Featured Collection', 'مجموعة مختارة'])}
                  </span>
                  <h2 className={`text-2xl font-bold text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.8)] sm:text-[32px] ${ar ? 'font-quran leading-snug' : 'font-serif italic leading-tight'}`}>
                    {say(['Best Islamic', 'أجمل'])} <span className="text-[#FDE68A]">{say(['Nasheeds Collection', 'الأناشيد الإسلامية'])}</span>
                  </h2>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const r = [...(data?.items ?? [])].sort((a, b) => b.views - a.views).map((i) => i.id);
                        play(r[0], r);
                      }}
                      className={`inline-flex h-11 items-center gap-2 rounded-full border px-6 font-bold ${GREEN}`}
                    >
                      <Play className="h-5 w-5" fill="currentColor" aria-hidden="true" /> {say(['Play All', 'تشغيل الكل'])}
                    </button>
                    <button type="button" onClick={shuffle} aria-label={say(['Shuffle', 'تشغيل عشوائي'])} title={say(['Shuffle', 'تشغيل عشوائي'])} className="flex h-11 w-14 items-center justify-center rounded-full border border-white/40 bg-black/40 text-white hover:border-[#34D399]">
                      <Shuffle className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </section>
              <section aria-label={say(['Player', 'المشغّل'])} className="grid gap-4 rounded-2xl border border-white/12 bg-gradient-to-b from-[#0C1C28] to-[#08141E] p-4 sm:grid-cols-[minmax(0,360px)_minmax(0,1fr)] sm:items-center">
                <div className="overflow-hidden rounded-xl border border-[#D4AF6A]/40">{player}</div>
                <div className="min-w-0">
                  <h2 dir="auto" className="line-clamp-2 text-start text-lg font-bold leading-snug text-white">
                    {current.title}
                  </h2>
                  <div className="mt-2">{facts}</div>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button type="button" aria-label={say(['Previous', 'السابق'])} onClick={() => step(-1)} className={prevNext}>
                      <SkipBack className="h-6 w-6 rtl:-scale-x-100" fill="currentColor" aria-hidden="true" />
                    </button>
                    {playing !== current.id && (
                      <button type="button" aria-label={say(['Play', 'تشغيل'])} onClick={() => play(current.id, ids)} className={`flex h-12 w-12 items-center justify-center rounded-full border ${GREEN}`}>
                        <Play className="h-6 w-6" fill="currentColor" aria-hidden="true" />
                      </button>
                    )}
                    <button type="button" aria-label={say(['Next', 'التالي'])} onClick={() => step(1)} className={prevNext}>
                      <SkipForward className="h-6 w-6 rtl:-scale-x-100" fill="currentColor" aria-hidden="true" />
                    </button>
                    <span className="ms-auto flex items-center gap-2">{actions}</span>
                  </div>
                </div>
              </section>
            </>
          )}
          {data && cat === 'playlists' && !playlist && (
            <Panel title={catLabel} icon={ListVideo} className="flex-1">
              <div className="grid gap-x-6 md:grid-cols-2">{data.playlists.map(listRow)}</div>
            </Panel>
          )}
          {data && (cat !== 'playlists' || playlist) && (
            <section ref={list} aria-label={heading} className="flex-1 scroll-mt-24 rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2.5">
                <TvMinimalPlay className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" />
                <h2 className="min-w-0 flex-1 basis-[180px] text-lg font-semibold text-white">
                  {heading} <span className="text-sm font-normal tabular-nums text-[#9FB0C2]">({found.length})</span>
                </h2>
                {found.length > 0 && (
                  <button type="button" onClick={() => play(ids[0], ids)} className={PILL}>
                    <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" /> {say(['Play All', 'تشغيل الكل'])}
                  </button>
                )}
                {playlist && (
                  <a href={`https://www.youtube.com/playlist?list=${playlist.id}`} target="_blank" rel="noopener noreferrer" className={PILL}>
                    {say(['Full series on YouTube', 'السلسلة كاملة في يوتيوب'])} <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
              {found.length === 0 && (
                <p className="py-10 text-center text-sm text-[#B6C2CE]">
                  {say(
                    cat === 'saved'
                      ? ['Nothing saved yet. Press the heart on a nasheed to keep it here.', 'لا شيء محفوظ بعد. اضغط على القلب لحفظ نشيد هنا.']
                      : ['Nothing found. Try another word or clear the filters.', 'لا توجد نتائج. جرّب كلمة أخرى أو امسح التصفية.'],
                  )}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">{found.slice(0, shown).map(card)}</div>
              {found.length > shown && (
                <button type="button" onClick={() => setShown((n) => n + STEP)} className="mx-auto mt-4 block rounded-full border border-[#34D399]/60 px-8 py-2 text-sm font-semibold text-white hover:bg-[#10B981]/20">
                  {say(['Show more', 'عرض المزيد'])} <span className="tabular-nums text-[#A7F3D0]">({found.length - shown})</span>
                </button>
              )}
            </section>
          )}
        </Board>
        <p role="status" className={note ? 'fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#065F46] px-5 py-2 text-sm text-white' : 'sr-only'}>
          {note}
        </p>
      </div>
    </PageShell>
  );
}
