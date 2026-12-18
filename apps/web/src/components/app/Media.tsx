/**
 * Talks and nasheeds on the phone, with a player of their own (app designs 15, 16 and 18). The sound and picture always come
 * from YouTube's visible player; our buttons only speak to it by messages, so no script of theirs runs on our page.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlarmClock, AudioLines, Bookmark, BookOpen, Disc3, ExternalLink, Flag, Gauge, Heart, Info, Layers, ListVideo, MicVocal, Music, Pause, Play, Repeat, Repeat1, ScrollText, Search, Share2, Shuffle, SkipBack, SkipForward, Users } from 'lucide-react';
import { CATS, day, face, inCat, short, thumb, type MediaData, type MediaItem, type MediaKind, type Playlist } from '../media/media.ts';
import { Failed, Loading, useLocalState } from '../site/PageKit.tsx';
import nasheedArt from '../../assets/app/nasheed.webp';
import talksArt from '../../assets/app/talks.webp';
import { CARD, Empty, FIELD, Free, GOLD, GOLD_CARD, Header, Heading, Hero, ON, Pills, PlayDot, ROUND, Row, Screen, SearchLink, Sheet, Tiles, useSay } from './ui.tsx';

const HOST = 'https://www.youtube-nocookie.com';
const clock = (s: number) => {
  const t = Math.max(0, Math.round(s));
  const two = (n: number) => String(n).padStart(2, '0');
  return t >= 3600 ? `${Math.floor(t / 3600)}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}` : `${Math.floor(t / 60)}:${two(t % 60)}`;
};

/** YouTube's player by postMessage: what it tells of itself, and the few orders we give it. */
function useTube() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [info, setInfo] = useState({ at: 0, length: 0, state: -1, rate: 1 });
  const heard = useRef(false);
  const order = useCallback((func: string, ...args: unknown[]) => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), HOST), []);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== HOST || e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return;
      try {
        const d = JSON.parse(e.data) as { event: string; info?: { currentTime?: number; duration?: number; playerState?: number; playbackRate?: number } | null };
        heard.current = true;
        const i = d.info;
        if (d.event !== 'infoDelivery' && d.event !== 'initialDelivery') return;
        if (i) setInfo((s) => ({ at: i.currentTime ?? s.at, length: i.duration ?? s.length, state: i.playerState ?? s.state, rate: i.playbackRate ?? s.rate }));
      } catch {
        /* not for us */
      }
    };
    window.addEventListener('message', on);
    // It answers once it has loaded: asked again until then.
    const t = setInterval(() => !heard.current && frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), HOST), 500);
    return () => {
      window.removeEventListener('message', on);
      clearInterval(t);
    };
  }, []);
  return { frame, info, order };
}

interface Props {
  kind: MediaKind;
  data: MediaData | null | undefined;
  loading: boolean;
  error: string | null;
  retry: () => void;
  saved: string[];
  toggle: (id: string) => void;
  share: (i: MediaItem) => Promise<void>;
  note: string;
}

function TubePlayer({ kind, item, list, data, saved, toggle, share, note, go, close }: Omit<Props, 'loading' | 'error' | 'retry'> & { item: MediaItem; list: string[]; go: (id: string) => void; close: () => void }) {
  const { say, ar, lang } = useSay();
  const songs = kind === 'nasheeds';
  const { frame, info, order } = useTube();
  const first = useRef(item.id);
  const shownId = useRef(item.id);
  const [tab, setTab] = useState<'about' | 'related' | 'list'>('related');
  const [sheet, setSheet] = useState<'speed' | 'sleep' | null>(null);
  const [repeat, setRepeat] = useState(false);
  const [mix, setMix] = useState(false);
  const [sleep, setSleep] = useState<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const c = data?.channels.find((x) => x.key === item.ch);
  const by = useMemo(() => new Map((data?.items ?? []).map((i) => [i.id, i])), [data]);
  const series = data?.playlists.find((p) => p.items.includes(item.id));
  const related = useMemo(() => (data?.items ?? []).filter((i) => i.id !== item.id && (i.ch === item.ch || i.cats.some((k) => item.cats.includes(k)))).slice(0, 14), [data, item]);
  const row = list.length > 1 ? list : [item.id, ...related.map((i) => i.id)];
  const step = (n: number) => {
    const k = mix && n > 0 ? Math.floor(Math.random() * row.length) : row.indexOf(item.id) + n;
    const to = row[(k + row.length) % row.length];
    go(to === item.id ? row[(row.indexOf(to) + 1) % row.length] : to);
  };
  // Another video plays in the same player, so the phone lets it start by itself.
  useEffect(() => {
    if (shownId.current === item.id) return;
    shownId.current = item.id;
    order('loadVideoById', item.id);
  }, [item.id, order]);
  const ended = info.state === 0;
  const act = useRef(() => undefined as void);
  act.current = () => (repeat ? (order('seekTo', 0, true), order('playVideo')) : step(1));
  useEffect(() => {
    if (ended) act.current();
  }, [ended]);
  useEffect(() => {
    if (!sleep) return;
    const t = setTimeout(() => (order('pauseVideo'), setSleep(null)), sleep - Date.now());
    return () => clearTimeout(t);
  }, [sleep, order]);

  const playing = info.state === 1 || info.state === 3;
  const at = drag ?? info.at;
  const kept = saved.includes(item.id);
  const small = 'flex min-w-0 flex-col items-center gap-1 rounded-xl border py-2 text-[12.5px] text-white active:scale-95';
  const line = (i: MediaItem) => (
    <button key={i.id} type="button" onClick={() => go(i.id)} aria-current={i.id === item.id ? 'true' : undefined} className={`mb-2 flex min-h-[70px] w-full items-center gap-3 overflow-hidden rounded-2xl border pe-3 text-start ${i.id === item.id ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c1)]'}`}>
      <img src={thumb(i.id)} alt="" loading="lazy" className="h-[70px] w-[112px] shrink-0 object-cover" />
      <span className="min-w-0 flex-1">
        <span dir="auto" className="line-clamp-2 text-start text-[14.5px] font-semibold leading-snug text-white">{i.title}</span>
        <span className="block truncate text-[13px] text-[#C3D4CE]">{day(i.date, lang)}</span>
      </span>
      <Play className="h-5 w-5 shrink-0 text-[#FACC15] rtl:-scale-x-100" aria-hidden="true" />
    </button>
  );
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          onBack={close}
          title={songs ? say(['Nasheed Player', 'مشغّل الأناشيد']) : say(['Islamic Talk', 'محاضرة إسلامية'])}
          right={
            <button type="button" onClick={() => void share(item)} aria-label={say(['Share', 'مشاركة'])} className={ROUND}>
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <div className={`${GOLD_CARD} mb-3 overflow-hidden !bg-black`}>
        <iframe
          ref={frame}
          src={`${HOST}/embed/${first.current}?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`}
          title={item.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="block aspect-video w-full border-0"
        />
      </div>
      <div className="mb-2 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 dir="auto" className="line-clamp-2 text-start text-[18.5px] font-bold leading-snug text-white">{item.title}</h2>
          <p className="mt-0.5 text-[15px] text-[#FDE68A]">{c ? (ar ? c.ar : c.name) : ''}</p>
        </div>
        <button type="button" aria-pressed={kept} aria-label={say(['Keep in favorites', 'أضف إلى المفضلة'])} onClick={() => toggle(item.id)} className={ROUND}>
          <Heart className={`h-5 w-5 ${kept ? 'fill-[#FACC15] text-[#FACC15]' : ''}`} aria-hidden="true" />
        </button>
      </div>
      <div dir="ltr" className="mb-2">
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.floor(info.length))}
          value={Math.min(Math.floor(at), Math.max(1, Math.floor(info.length)))}
          disabled={!info.length}
          onChange={(e) => setDrag(Number(e.target.value))}
          onPointerUp={() => drag !== null && (order('seekTo', drag, true), setDrag(null))}
          onKeyUp={() => drag !== null && (order('seekTo', drag, true), setDrag(null))}
          aria-label={say(['Position', 'الموضع'])}
          aria-valuetext={`${clock(at)} / ${clock(info.length)}`}
          className="h-8 w-full accent-[#22C55E]"
        />
        <p className="-mt-1 flex justify-between text-[13.5px] tabular-nums text-[#D5E2DE]">
          <span>{clock(at)}</span>
          <span>{info.length ? clock(info.length) : '–:–'}</span>
        </p>
      </div>
      <div className="mb-3 flex items-center justify-between px-1">
        <button type="button" aria-pressed={mix} aria-label={say(['Shuffle', 'ترتيب عشوائي'])} onClick={() => setMix(!mix)} className={`${ROUND} ${mix ? ON : ''}`}>
          <Shuffle className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" aria-label={say(['Previous', 'السابق'])} onClick={() => (info.at > 5 ? order('seekTo', 0, true) : step(-1))} className={`${ROUND} !h-[52px] !w-[52px]`}>
          <SkipBack className="h-6 w-6 rtl:-scale-x-100" aria-hidden="true" />
        </button>
        <button type="button" aria-label={playing ? say(['Pause', 'إيقاف مؤقت']) : say(['Play', 'تشغيل'])} onClick={() => order(playing ? 'pauseVideo' : 'playVideo')} className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] text-[#1A1405] shadow-[0_0_26px_rgba(250,204,21,0.45)] active:scale-95">
          {playing ? <Pause className="h-8 w-8 fill-current" aria-hidden="true" /> : <Play className="ms-1 h-8 w-8 fill-current rtl:-scale-x-100" aria-hidden="true" />}
        </button>
        <button type="button" aria-label={say(['Next', 'التالي'])} onClick={() => step(1)} className={`${ROUND} !h-[52px] !w-[52px]`}>
          <SkipForward className="h-6 w-6 rtl:-scale-x-100" aria-hidden="true" />
        </button>
        <button type="button" aria-pressed={repeat} aria-label={say(['Repeat this one', 'كرّر هذا المقطع'])} onClick={() => setRepeat(!repeat)} className={`${ROUND} ${repeat ? ON : ''}`}>
          {repeat ? <Repeat1 className="h-5 w-5" aria-hidden="true" /> : <Repeat className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
      <div className="mb-4 grid grid-cols-4 gap-2">
        <button type="button" onClick={() => setSheet('speed')} className={`${small} ${info.rate !== 1 ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c1)]'}`}>
          <Gauge className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> <bdi>{info.rate}×</bdi>
        </button>
        <button type="button" onClick={() => setSheet('sleep')} className={`${small} ${sleep ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c1)]'}`}>
          <AlarmClock className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Sleep Timer', 'مؤقت النوم'])}
        </button>
        <button type="button" aria-pressed={kept} onClick={() => toggle(item.id)} className={`${small} ${kept ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c1)]'}`}>
          <Bookmark className={`h-6 w-6 text-[#FACC15] ${kept ? 'fill-current' : ''}`} aria-hidden="true" /> {kept ? say(['Saved', 'محفوظ']) : say(['Save', 'حفظ'])}
        </button>
        <a href={`https://www.youtube.com/watch?v=${item.id}`} target="_blank" rel="noopener noreferrer" className={`${small} border-[color:var(--ap-line)] bg-[var(--ap-c1)]`}>
          <ExternalLink className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> YouTube
        </a>
      </div>
      <Pills
        label={say(['More', 'المزيد'])}
        value={tab}
        onChange={setTab}
        items={[
          ['related', songs ? say(['Up Next', 'التالي']) : say(['Related Talks', 'محاضرات مشابهة'])],
          ...(series ? [['list', say(['Series', 'السلسلة'])] as ['list', string]] : []),
          ['about', say(['About', 'عن المقطع'])],
        ]}
      />
      {tab === 'about' && (
        <section className={`${CARD} px-4 py-3.5`}>
          <div className="flex items-center gap-3">
            <img src={face(item.ch)} alt="" className="h-14 w-14 rounded-full border border-[#EAB93C] object-cover" />
            <div>
              <p className="text-[16.5px] font-semibold text-white">{c ? (ar ? c.ar : c.name) : ''}</p>
              <p className="text-[14px] text-[#C3D4CE]">{c && say(c.role)}</p>
            </div>
          </div>
          <p className="mt-2 text-[14px] text-[#FDE68A]">
            {day(item.date, lang)} • {short(item.views, lang)} {say(['views', 'مشاهدة'])}
          </p>
          {item.text && <p dir="auto" className="mt-2 text-start text-[15px] leading-relaxed text-[#E3ECE9] [overflow-wrap:anywhere]">{item.text}</p>}
          <p className="mt-3 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['It plays from the owner’s YouTube channel, so it cannot be downloaded or played with the app closed here.', 'يُشغَّل من قناة صاحبه في يوتيوب، ولذلك لا يمكن تنزيله ولا تشغيله هنا والتطبيق مغلق.'])}</p>
        </section>
      )}
      {tab === 'related' && (list.length > 1 ? list.slice(list.indexOf(item.id) + 1).concat(list.slice(0, list.indexOf(item.id))).slice(0, 14).map((id) => by.get(id)).filter((i): i is MediaItem => Boolean(i)) : related).map(line)}
      {tab === 'list' && series && (
        <>
          <p className="mb-2 text-[16px] font-semibold text-white">{say(series.title)}</p>
          {series.items.map((id) => by.get(id)).filter((i): i is MediaItem => Boolean(i)).map(line)}
        </>
      )}
      {note && <p role="status" className="fixed inset-x-0 bottom-28 z-30 mx-auto w-fit rounded-full bg-[#15803D] px-5 py-2 text-white">{note}</p>}
      {sheet === 'speed' && (
        <Sheet title={say(['Speed', 'السرعة'])} onClose={() => setSheet(null)}>
          <div className="grid grid-cols-3 gap-2.5">
            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
              <button key={r} type="button" aria-pressed={info.rate === r} onClick={() => (order('setPlaybackRate', r), setSheet(null))} className={`h-14 rounded-xl border text-[17px] font-semibold text-white ${info.rate === r ? ON : 'border-white/20'}`}>
                <bdi>{r}×</bdi>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {sheet === 'sleep' && (
        <Sheet title={say(['Sleep timer', 'مؤقت النوم'])} onClose={() => setSheet(null)}>
          <div className="grid grid-cols-3 gap-2.5">
            {[10, 15, 30, 45, 60].map((m) => (
              <button key={m} type="button" onClick={() => (setSleep(Date.now() + m * 60_000), setSheet(null))} className="h-14 rounded-xl border border-white/20 text-[16px] font-semibold text-white">
                {say([`${m} min`, `${m} دقيقة`])}
              </button>
            ))}
            <button type="button" onClick={() => (setSleep(null), setSheet(null))} className="h-14 rounded-xl border border-white/20 text-[16px] text-white">
              {say(['Off', 'بلا'])}
            </button>
          </div>
        </Sheet>
      )}
    </Screen>
  );
}

export function MediaPhone(p: Props) {
  const { kind, data, loading, error, retry, saved, toggle, note } = p;
  const { say, ar, lang } = useSay();
  const navigate = useNavigate();
  const songs = kind === 'nasheeds';
  const [params, setParams] = useSearchParams();
  const [queue, setQueue] = useState<string[]>([]);
  const [last, setLast] = useLocalState<string>(`qs.${kind}.last`, '');
  const [q, setQ] = useState(params.get('q') ?? '');
  const [shown, setShown] = useState(8);
  const by = useMemo(() => new Map((data?.items ?? []).map((i) => [i.id, i])), [data]);
  const channel = useMemo(() => new Map((data?.channels ?? []).map((c) => [c.key, c])), [data]);
  const name = (key: string) => {
    const c = channel.get(key);
    return c ? (ar ? c.ar : c.name) : '';
  };
  const cat = params.get('c') ?? '';
  const who = params.get('by') ?? '';
  const list = data?.playlists.find((x) => x.id === params.get('list'));
  const view = params.get('view') ?? '';
  const inside = Boolean(cat || who || list || q);
  const set = (next: Record<string, string>) => {
    setShown(8);
    setParams(next);
  };
  const play = (id: string, from: string[]) => {
    setQueue(from);
    setLast(id);
    const next = new URLSearchParams(params);
    const again = next.has('v');
    next.set('v', id);
    setParams(next, { replace: again });
    if (!again) window.scrollTo({ top: 0 });
  };
  /** Every talk of the last day, and at least five: the rest are chosen from the library, a different five each day. */
  const today = useMemo(() => {
    const all = data?.items ?? [];
    const since = new Date(Date.now() - 864e5).toISOString();
    const fresh = all.filter((i) => i.date >= since);
    if (fresh.length >= 5 || all.length < 5) return fresh;
    const older = all.filter((i) => i.date < since);
    const day = Math.floor(Date.now() / 864e5);
    const picks = Array.from({ length: 5 - fresh.length }, (_, k) => older[(day * 7 + k * 37) % older.length]);
    return [...fresh, ...picks.filter((x, k) => picks.indexOf(x) === k)];
  }, [data]);
  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const base = list ? list.items.map((id) => by.get(id)).filter((i): i is MediaItem => Boolean(i)) : (data?.items ?? []).filter((i) => inCat(i, cat || 'all', saved));
    return base.filter((i) => (!who || i.ch === who) && words.every((w) => `${i.title} ${channel.get(i.ch)?.name ?? ''} ${channel.get(i.ch)?.ar ?? ''}`.toLowerCase().includes(w)));
  }, [data, by, channel, cat, who, list, saved, q]);
  const now = by.get(params.get('v') ?? '');
  if (now)
    return (
      <TubePlayer
        {...p}
        item={now}
        list={queue.includes(now.id) ? queue : []}
        go={(id) => play(id, queue)}
        close={() => {
          const next = new URLSearchParams(params);
          next.delete('v');
          setParams(next, { replace: true });
        }}
      />
    );
  // The newest talk of each speaker first, so no channel fills the list.
  const featured = (() => {
    const seen = new Set<string>();
    return (data?.items ?? []).filter((i) => i.cats.length > 0 && !seen.has(i.ch) && seen.add(i.ch));
  })();
  const item = (i: MediaItem, from: MediaItem[]) => {
    const kept = saved.includes(i.id);
    return (
      <article key={i.id} className={`${CARD} mb-2.5 flex items-center overflow-hidden`}>
        <button type="button" onClick={() => play(i.id, from.map((x) => x.id))} className="flex min-w-0 flex-1 items-center gap-3 text-start active:brightness-125">
          <span className="relative h-[86px] w-[122px] shrink-0">
            <img src={thumb(i.id)} alt="" loading="lazy" className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center">
              <PlayDot />
            </span>
          </span>
          <span className="min-w-0 flex-1 py-2">
            <span dir="auto" className="line-clamp-2 text-start text-[15.5px] font-semibold leading-snug text-white">{i.title}</span>
            <span className="mt-0.5 block truncate text-[13.5px] text-[#FDE68A]">{name(i.ch)}</span>
            <span className="block truncate text-[13px] text-[#C3D4CE]">{day(i.date, lang)}</span>
          </span>
        </button>
        <button type="button" aria-pressed={kept} aria-label={`${say(['Save', 'حفظ'])}: ${i.title}`} onClick={() => toggle(i.id)} className="flex h-14 w-12 shrink-0 items-center justify-center">
          {songs ? <Heart className={`h-6 w-6 ${kept ? 'fill-[#FACC15] text-[#FACC15]' : 'text-[#E3ECE9]'}`} aria-hidden="true" /> : <Bookmark className={`h-6 w-6 ${kept ? 'fill-[#FACC15] text-[#FACC15]' : 'text-[#E3ECE9]'}`} aria-hidden="true" />}
        </button>
      </article>
    );
  };
  const pl = (x: Playlist) => (
    <button key={x.id} type="button" onClick={() => set({ list: x.id })} className={`${CARD} mb-2.5 flex min-h-[78px] w-full items-center gap-3 overflow-hidden pe-3 text-start active:brightness-125`}>
      <img src={thumb(x.items[0])} alt="" loading="lazy" className="h-[78px] w-[104px] shrink-0 object-cover" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[16px] font-semibold leading-snug text-white">{say(x.title)}</span>
        <span className="block truncate text-[13.5px] text-[#C3D4CE]">
          {say([`${x.items.length} ${songs ? 'nasheeds' : 'talks'}`, `${songs ? 'الأناشيد' : 'المحاضرات'}: ${x.items.length}`])} • {name(x.ch)}
        </span>
      </span>
      <PlayDot />
    </button>
  );
  const people = (
    <div className="grid grid-cols-3 gap-2.5">
      {(data?.channels ?? []).map((c) => (
        <button key={c.key} type="button" onClick={() => set({ by: c.key })} className={`${CARD} flex flex-col items-center gap-1.5 px-1.5 py-3 text-center active:scale-[0.97]`}>
          <img src={face(c.key)} alt="" loading="lazy" className="h-[72px] w-[72px] rounded-full border-2 border-[#EAB93C] object-cover" />
          <span className="text-[14px] font-semibold leading-tight text-white">{ar ? c.ar : c.name}</span>
          <span className="text-[12.5px] text-[#C3D4CE]">{(data?.items ?? []).filter((i) => i.ch === c.key).length}</span>
        </button>
      ))}
    </div>
  );
  const recent = last && by.get(last);
  const home = !inside && !view;
  const title = songs ? say(['Qasidah & Nasheeds', 'القصائد والأناشيد']) : say(['Islamic Talks & Bayans', 'المحاضرات والدروس']);
  const value = cat === 'saved' ? 'saved' : songs ? (['qasidah', 'ar'].includes(cat) ? cat : view || (home ? 'all' : null)) : view || (home ? 'all' : null);
  return (
    <Screen
      tab="library"
      header={<Header logo onBack={inside || view ? () => (setQ(''), set({})) : undefined} title={list ? say(list.title) : who ? name(who) : title} sub={songs ? say(['Praise of Allah and His Messenger ﷺ', 'في الثناء على الله ورسوله ﷺ']) : say(['Beneficial lectures by Islamic scholars', 'محاضرات نافعة للعلماء والدعاة'])} right={<SearchLink />} />}
    >
      {home && (
        <>
          <Hero src={songs ? nasheedArt : talksArt} className="h-[148px]" />
          <Free />
        </>
      )}
      <Tiles
        cols={5}
        label={title}
        value={value}
        onChange={(k) => (setQ(''), set(k === 'all' ? {} : ['qasidah', 'ar', 'saved'].includes(k) ? { c: k } : { view: k }))}
        items={
          songs
            ? [
                ['all', say(['All', 'الكل']), Music],
                ['qasidah', say(['Qasidah', 'قصائد']), ScrollText],
                ['people', say(['Artists', 'المنشدون']), MicVocal],
                ['ar', say(['Arabic', 'العربية']), Flag],
                ['saved', say(['Favorites', 'المفضلة']), Heart],
              ]
            : [
                ['all', say(['All Talks', 'الكل']), MicVocal],
                ['people', say(['Scholars', 'العلماء']), Users],
                ['topics', say(['Topics', 'المواضيع']), Layers],
                ['series', say(['Series', 'السلاسل']), ListVideo],
                ['saved', say(['Saved', 'المحفوظة']), Bookmark],
              ]
        }
      />
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute start-3.5 top-3.5 h-5 w-5 text-[#FACC15]" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setShown(8))} placeholder={songs ? say(['Search nasheeds', 'ابحث في الأناشيد']) : say(['Search talks', 'ابحث في المحاضرات'])} aria-label={say(['Search', 'بحث'])} className={`${FIELD} ps-11`} />
      </label>
      {loading && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
      {error && <Failed message={say(['The list could not be loaded.', 'تعذّر تحميل القائمة.'])} retry={retry} />}
      {data && inside && (
        <>
          <Heading
            right={
              found.length > 1 && (
                <button type="button" onClick={() => play(found[0].id, found.map((i) => i.id))} className="flex min-h-9 items-center gap-1.5 text-[15px] text-[#FDE68A]">
                  <Play className="h-4 w-4 fill-current rtl:-scale-x-100" aria-hidden="true" /> {say(['Play all', 'تشغيل الكل'])}
                </button>
              )
            }
          >
            {cat ? say(CATS[kind].find((c) => c.key === cat)?.label ?? ['Saved', 'المحفوظة']) : songs ? say(['Nasheeds', 'الأناشيد']) : say(['Talks', 'المحاضرات'])} ({found.length})
          </Heading>
          {found.slice(0, shown).map((i) => item(i, found))}
          {!found.length && <Empty icon={songs ? Heart : Bookmark}>{cat === 'saved' ? say(['What you save will be here.', 'ما تحفظه سيكون هنا.']) : say(['Nothing found.', 'لا نتائج.'])}</Empty>}
          {found.length > shown && (
            <button type="button" onClick={() => setShown((n) => n + 12)} className={`${GOLD} mt-2`}>
              {say(['Show more', 'عرض المزيد'])}
            </button>
          )}
        </>
      )}
      {data && !inside && view === 'people' && people}
      {data && !inside && view === 'series' && data.playlists.map(pl)}
      {data && !inside && (view === 'topics' || (home && !songs)) && (
        <>
          {home && (
            <>
              <Heading>{say(["Today's Talks", 'محاضرات اليوم'])}</Heading>
              {today.map((i) => item(i, today))}
              <Heading>{say(['Featured Talks', 'محاضرات مختارة'])}</Heading>
              {featured.slice(0, 5).map((i) => item(i, featured))}
              <Heading>{say(['Talk Categories', 'أقسام المحاضرات'])}</Heading>
            </>
          )}
          {CATS.talks.slice(1).map((c) => {
            const n = data.items.filter((i) => i.cats.includes(c.key)).length;
            return n ? <Row key={c.key} icon={c.icon} title={say(c.label)} sub={say([`${n} talks`, `المحاضرات: ${n}`])} onClick={() => set({ c: c.key })} /> : null;
          })}
          {home && (
            <button type="button" onClick={() => set({ c: 'all' })} className={`${GOLD} mt-3`}>
              <MicVocal className="h-5 w-5" aria-hidden="true" /> {say(['Explore More Talks', 'استكشف المزيد'])}
            </button>
          )}
        </>
      )}
      {data && home && songs && (
        <>
          {recent && (
            <button type="button" onClick={() => play(recent.id, data.items.filter((i) => i.ch === recent.ch).map((i) => i.id))} className={`${GOLD_CARD} mb-3 flex w-full items-center gap-3.5 overflow-hidden pe-4 text-start`}>
              <img src={thumb(recent.id)} alt="" className="h-[84px] w-[118px] shrink-0 object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] text-[#FDE68A]">{say(['Last played', 'آخر ما شغّلت'])}</span>
                <span dir="auto" className="line-clamp-2 text-start text-[15.5px] font-semibold leading-snug text-white">{recent.title}</span>
              </span>
              <PlayDot on />
            </button>
          )}
          <Heading>{say(['Popular Collections', 'مجموعات مختارة'])}</Heading>
          {data.playlists.slice(0, 6).map(pl)}
          <Heading>{say(['Latest Releases', 'أحدث الإصدارات'])}</Heading>
          {featured.slice(0, 5).map((i) => item(i, featured))}
          <Heading>{say(['More', 'المزيد'])}</Heading>
          <Row icon={AudioLines} title={say(['Voice only, without instruments', 'بلا معازف'])} onClick={() => set({ c: 'voice' })} />
          <Row icon={BookOpen} title={say(['Children’s nasheeds', 'أناشيد الأطفال'])} onClick={() => set({ c: 'kids' })} />
          <Row icon={Disc3} title={say(['All albums and lists', 'كل الألبومات والقوائم'])} onClick={() => set({ view: 'series' })} />
          <button type="button" onClick={() => set({ c: 'all' })} className={`${GOLD} mt-3`}>
            <Music className="h-5 w-5" aria-hidden="true" /> {say(['Explore All Nasheeds', 'استكشف كل الأناشيد'])}
          </button>
        </>
      )}
      {home && !songs && <Row icon={Info} title={say(['Listen to the Quran', 'استمع إلى القرآن'])} onClick={() => navigate('/listen')} className="mt-3" />}
      {note && <p role="status" className="fixed inset-x-0 bottom-28 z-30 mx-auto w-fit rounded-full bg-[#15803D] px-5 py-2 text-white">{note}</p>}
    </Screen>
  );
}
