/** What the listener keeps (app designs, pages 6 and 7): library, bookmarks, playlists, history, notes, downloads. */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BarChart3, Bookmark as BookmarkIcon, BookOpen, Check, CloudDownload, Download, Headphones, Heart, History, Languages, Layers, ListMusic, Loader2, MoreVertical, NotebookPen, Pencil, Plus, Search, Share2, Tag, Trash2, UserRoundCheck, type LucideIcon } from 'lucide-react';
import { api } from '../../services/api.ts';
import { juzOf, type Bookmark, type Playlist } from '../listen/listenData.ts';
import { coverFor } from '../listen/ListenStage.tsx';
import bookmarksArt from '../../assets/app/bookmarks.webp';
import lanternBook from '../../assets/app/lantern-book.webp';
import night from '../../assets/app/night.webp';
import { useActivity, useFavouriteReciters, useNotes, type Session } from './activity.ts';
import { useSurahs } from './Explorer.tsx';
import { megabytes, removeSaved, saveSurah, useSaved } from './offline.ts';
import { editionName, many, shareLink, useBookmarks, useEditions, useNames, usePlaylists, usePrefs, useReciters } from './store.ts';
import { QAyah } from '../quran-text/QuranWords.tsx';
import { Bar, CARD, Empty, FIELD, GOLD, GOLD_CARD, Header, Heading, Hero, Pills, PlayDot, ROUND, Row, Screen, Sheet, Tiles, useSay, type Two } from './ui.tsx';

export function Library() {
  const { say, ar } = useSay();
  const [marks] = useBookmarks();
  const [lists] = usePlaylists();
  const [notes] = useNotes();
  const [fav] = useFavouriteReciters();
  const saved = useSaved();
  const [prefs] = usePrefs();
  const tr = useEditions('translation').find((e) => e.identifier === prefs.translations[0]);
  const tf = useEditions('tafsir').find((e) => e.identifier === prefs.tafsir);
  const [room, setRoom] = useState<{ usage: number; quota: number } | null>(null);
  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then((e) => setRoom({ usage: e.usage ?? 0, quota: e.quota ?? 0 }))
      .catch(() => undefined);
  }, [saved]);
  const bytes = saved.reduce((n, s) => n + s.bytes, 0);
  const items = marks.length + saved.length + notes.length + lists.length;
  return (
    <Screen
      tab="library"
      header={
        <Header
          back="/"
          title={say(['My Library', 'مكتبتي'])}
          sub={say(['Your Saved & Offline Content', 'المحفوظات والمحتوى دون اتصال'])}
          right={<HeadLink to="/search" icon={Search} label={say(['Search', 'بحث'])} />}
        />
      }
    >
      <Hero src={night} />
      <div className={`${GOLD_CARD} mb-3 flex items-center gap-4 px-4 py-3.5`}>
        <CloudDownload className="h-11 w-11 shrink-0 text-[#FACC15]" strokeWidth={1.5} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2 text-[17px] font-bold text-white">
            {say(['On this device', 'على هذا الجهاز'])}
            {room && room.quota > 0 && (
              <bdi dir="ltr" className="text-[14px] font-normal text-[#D5E2DE]">
                {megabytes(room.usage)} / {megabytes(room.quota)}
              </bdi>
            )}
          </p>
          <p className="mb-1.5 text-[14.5px] text-[#C3D4CE]">{say([many(items, 'saved item'), `${items} من المحفوظات`])}</p>
          {room && room.quota > 0 && <Bar share={room.usage / room.quota} label={say(['Space used', 'المساحة المستخدمة'])} />}
        </div>
      </div>
      <Row icon={BookmarkIcon} title={say(['Bookmarks', 'الإشارات المرجعية'])} sub={say([`${marks.length} saved`, `${marks.length} محفوظة`])} to="/my/bookmarks" />
      <Row icon={Headphones} title={say(['Downloaded Audio', 'التلاوات المحمّلة'])} sub={<>{say([many(saved.length, 'surah'), `${saved.length} سورة`])} {bytes > 0 && <bdi dir="ltr">• {megabytes(bytes)}</bdi>}</>} to="/my/downloads" />
      <Row icon={ListMusic} title={say(['My Playlists', 'قوائم التشغيل'])} sub={say([many(lists.length, 'playlist'), `${lists.length} قائمة`])} to="/my/playlists" />
      <Row icon={Languages} title={say(['Translation', 'الترجمة'])} sub={editionName(tr, ar)} to="/my/quran" />
      <Row icon={Layers} title={say(['Tafsir', 'التفسير'])} sub={editionName(tf, ar)} to="/my/quran" />
      <Row icon={NotebookPen} title={say(['My Notes', 'ملاحظاتي'])} sub={say([many(notes.length, 'note'), `${notes.length} ملاحظة`])} to="/my/notes" />
      <Row icon={UserRoundCheck} title={say(['Favourite Reciters', 'القرّاء المفضلون'])} sub={say([many(fav.length, 'reciter'), `${fav.length} قارئ`])} to="/reciters?fav=1" />
      <Row icon={History} title={say(['Reading & Listening History', 'سجل القراءة والاستماع'])} to="/my/history" />
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['Surahs, translations and tafsirs that you opened stay readable without a connection.', 'السور والترجمات والتفاسير التي فتحتها تبقى متاحة دون اتصال.'])}</p>
    </Screen>
  );
}

function HeadLink({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(to)} aria-label={label} className={ROUND}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

/** Choosing a surah, and an ayah of it. */
export function PlacePicker({ surah, ayah, onSurah, onAyah }: { surah: number; ayah?: number; onSurah: (n: number) => void; onAyah?: (n: number) => void }) {
  const { say, ar } = useSay();
  const surahs = useSurahs();
  return (
    <div className="flex gap-3">
      <label className="min-w-0 flex-[2] text-[15px] text-white">
        {say(['Surah', 'السورة'])}
        <select value={surah} onChange={(e) => onSurah(Number(e.target.value))} className={`${FIELD} mt-1.5`}>
          {surahs.map((s) => (
            <option key={s.surahNumber} value={s.surahNumber}>
              {s.surahNumber}. {ar ? s.nameArabic : s.nameTransliteration}
            </option>
          ))}
        </select>
      </label>
      {onAyah && (
        <label className="min-w-0 flex-1 text-[15px] text-white">
          {say(['Ayah', 'الآية'])}
          <select value={ayah} onChange={(e) => onAyah(Number(e.target.value))} className={`${FIELD} mt-1.5`}>
            {Array.from({ length: surahs[surah - 1]?.ayahCount ?? 1 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

type Tagged = Bookmark & { tag?: string };
const TAG_LOOK = ['border-emerald-400/70 bg-emerald-500/20 text-emerald-100', 'border-sky-400/70 bg-sky-500/20 text-sky-100', 'border-amber-400/70 bg-amber-500/20 text-amber-100', 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-100', 'border-rose-400/70 bg-rose-500/20 text-rose-100'];
/** The surahs of the bookmarks, each asked for once. */
const texts = new Map<number, Promise<string[]>>();
const textOf = (surah: number) => {
  if (!texts.has(surah)) {
    const p = api.getSurahAyahs(surah).then((r) => r.ayahs.map((a) => (a.ayahNumber === 1 && surah !== 1 && surah !== 9 ? a.textCanonical.split(' ').slice(4).join(' ') : a.textCanonical)));
    p.catch(() => texts.delete(surah));
    texts.set(surah, p);
  }
  return texts.get(surah)!;
};
/** The beginning of an ayah. */
export function Snippet({ surah, ayah }: { surah: number; ayah: number }) {
  const [text, setText] = useState('');
  useEffect(() => {
    let alive = true;
    textOf(surah).then(
      (l) => alive && setText(l[ayah - 1] ?? ''),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [surah, ayah]);
  return (
    <span lang="ar" dir="rtl" className="font-quran block h-[46px] truncate text-[19px] leading-[46px] text-white">
      <QAyah surah={surah} ayah={ayah} text={text} />
    </span>
  );
}

export function Bookmarks() {
  const { say, ar } = useSay();
  const navigate = useNavigate();
  const surahs = useSurahs();
  const names = useNames(surahs);
  const [raw, setMarks] = useBookmarks();
  const marks = raw as Tagged[];
  const [tab, setTab] = useState<'all' | 'ayah' | 'surah' | 'juz' | 'tag'>('all');
  const [menu, setMenu] = useState<Tagged | null>(null);
  const [tag, setTag] = useState('');
  const [add, setAdd] = useState(false);
  const [surah, setSurah] = useState(1);
  const [ayah, setAyah] = useState(1);
  const groups = useMemo(() => {
    const order = [...marks].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah);
    if (tab === 'all') return [{ title: '', list: [...marks].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1)) }];
    if (tab === 'ayah') return [{ title: '', list: order }];
    const m = new Map<string, Tagged[]>();
    for (const b of order) {
      const k = tab === 'surah' ? names.surah(b.surah) : tab === 'juz' ? `${say(['Juz', 'الجزء'])} ${juzOf(b.surah, b.ayah)}` : b.tag || say(['Without a tag', 'بلا وسم']);
      m.set(k, [...(m.get(k) ?? []), b]);
    }
    return [...m].map(([title, list]) => ({ title, list }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marks, tab, surahs, ar]);
  const same = (a: Tagged, b: { surah: number; ayah: number }) => a.surah === b.surah && a.ayah === b.ayah;
  return (
    <Screen tab="library" header={<Header back="/my/library" title={say(['My Bookmarks', 'إشاراتي المرجعية'])} sub={say(['Your Quran Bookmarks', 'مواضعك المحفوظة في القرآن'])} right={<HeadLink to="/search?t=quran" icon={Search} label={say(['Search the Quran', 'ابحث في القرآن'])} />} />}>
      <Hero src={bookmarksArt} className="h-[130px]" />
      <Pills label={say(['Show', 'اعرض'])} value={tab} onChange={setTab} items={[['all', `${say(['All', 'الكل'])} (${marks.length})`], ['ayah', say(['Ayah', 'الآية'])], ['surah', say(['Surah', 'السورة'])], ['juz', say(['Juz', 'الجزء'])], ['tag', say(['Tag', 'الوسم'])]]} />
      {marks.length === 0 && <Empty icon={BookmarkIcon}>{say(['Nothing saved yet. Tap an ayah while reading and choose “Bookmark”, or add one here.', 'لا محفوظات بعد. اضغط على آية أثناء القراءة واختر «إشارة مرجعية»، أو أضف من هنا.'])}</Empty>}
      {groups.map((g) => (
        <section key={g.title}>
          {g.title && <h2 className="mb-2 mt-3 text-[16px] font-semibold text-[#FACC15]">{g.title}</h2>}
          {g.list.map((b) => (
            <div key={`${b.surah}:${b.ayah}`} className={`${CARD} mb-2 flex items-center pe-1`}>
              <button type="button" onClick={() => navigate(`/quran/${b.surah}?ayah=${b.ayah}`)} className="flex min-h-[70px] min-w-0 flex-1 items-center gap-3.5 ps-3.5 text-start">
                <BookOpen className="h-8 w-8 shrink-0 text-[#FACC15]" strokeWidth={1.6} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <Snippet surah={b.surah} ayah={b.ayah} />
                  <span className="block truncate text-[14px] text-[#C3D4CE]">
                    {names.surah(b.surah)} • {say(['Ayah', 'الآية'])} {b.ayah}
                  </span>
                </span>
                {b.tag && <bdi className={`max-w-[92px] shrink-0 truncate rounded-full border px-2.5 py-0.5 text-[13px] ${TAG_LOOK[[...b.tag].reduce((n, c) => n + c.charCodeAt(0), 0) % TAG_LOOK.length]}`}>{b.tag}</bdi>}
                <BookmarkIcon className="h-6 w-6 shrink-0 fill-[#FACC15] text-[#FACC15]" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={say(['More', 'المزيد'])}
                onClick={() => {
                  setMenu(b);
                  setTag(b.tag ?? '');
                }}
                className="flex h-11 w-10 items-center justify-center text-white"
              >
                <MoreVertical className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </section>
      ))}
      <button type="button" onClick={() => setAdd(true)} className={`${GOLD} mt-3`}>
        <Plus className="h-5 w-5" aria-hidden="true" /> {say(['Add Bookmark', 'أضف إشارة مرجعية'])}
      </button>
      {add && (
        <Sheet title={say(['Add Bookmark', 'أضف إشارة مرجعية'])} onClose={() => setAdd(false)}>
          <PlacePicker
            surah={surah}
            ayah={ayah}
            onSurah={(n) => {
              setSurah(n);
              setAyah(1);
            }}
            onAyah={setAyah}
          />
          <button
            type="button"
            className={`${GOLD} mt-4`}
            onClick={() => {
              if (!marks.some((b) => same(b, { surah, ayah }))) setMarks([{ surah, ayah, surahName: surahs[surah - 1]?.nameTransliteration ?? '', addedAt: new Date().toISOString() }, ...marks]);
              setAdd(false);
            }}
          >
            {say(['Save', 'حفظ'])}
          </button>
        </Sheet>
      )}
      {menu && (
        <Sheet title={`${names.surah(menu.surah)} ${menu.surah}:${menu.ayah}`} onClose={() => setMenu(null)}>
          <Row icon={Headphones} title={say(['Listen from here', 'استمع من هنا'])} to={`/listen/${menu.surah}?ayah=${menu.ayah}&play=1`} />
          <label className="mb-1.5 flex items-center gap-2 text-[15px] text-white">
            <Tag className="h-4 w-4 text-[#FACC15]" aria-hidden="true" /> {say(['Tag', 'وسم'])}
          </label>
          <div className="mb-3 flex gap-2">
            <input value={tag} onChange={(e) => setTag(e.target.value)} maxLength={30} dir="auto" aria-label={say(['Tag', 'وسم'])} placeholder={say(['For example: Dua', 'مثال: أدعية'])} className={FIELD} />
            <button
              type="button"
              className="shrink-0 rounded-xl bg-[var(--ap-on2)] px-5 text-[16px] font-semibold text-white"
              onClick={() => {
                setMarks(marks.map((b) => (same(b, menu) ? ({ ...b, tag: tag.trim() || undefined } as Tagged) : b)));
                setMenu(null);
              }}
            >
              {say(['Save', 'حفظ'])}
            </button>
          </div>
          <Row
            icon={Trash2}
            right={null}
            title={say(['Remove this bookmark', 'أزل هذه الإشارة'])}
            onClick={() => {
              setMarks(marks.filter((b) => !same(b, menu)));
              setMenu(null);
            }}
          />
        </Sheet>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ playlists ---- */

/** A list in a link: name~reciter:surah,surah~reciter:surah */
function encodeList(p: Playlist) {
  const parts: string[] = [];
  for (const i of p.items) {
    const last = parts[parts.length - 1];
    if (last?.startsWith(`${i.reciter}:`)) parts[parts.length - 1] = `${last},${i.surah}`;
    else parts.push(`${i.reciter}:${i.surah}`);
  }
  return [p.name.replaceAll('~', '-'), ...parts].join('~');
}
function decodeList(text: string): Playlist | null {
  const [name, ...parts] = text.split('~');
  const items = parts.flatMap((p) => {
    const [reciter, nums = ''] = p.split(':');
    if (!/^[\w.-]{3,80}$/.test(reciter)) return [];
    return nums
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114)
      .map((surah) => ({ surah, reciter }));
  });
  return name && items.length ? { id: crypto.randomUUID(), name: name.slice(0, 60), items: items.slice(0, 200) } : null;
}

export function Playlists() {
  const { say } = useSay();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const surahs = useSurahs();
  const { reciters } = useReciters();
  const names = useNames(surahs, reciters);
  const [lists, setLists] = usePlaylists();
  const [marks] = useBookmarks();
  const saved = useSaved();
  const [prefs] = usePrefs();
  const [tab, setTab] = useState<'mine' | 'fav' | 'down'>('mine');
  const [name, setName] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const openId = params.get('open');
  const open = lists.find((p) => p.id === openId);
  const shared = useMemo(() => (params.get('add') ? decodeList(params.get('add')!) : null), [params]);
  const change = (p: Playlist) => setLists(lists.map((x) => (x.id === p.id ? p : x)));
  const ayahs = (p: Playlist) => p.items.reduce((n, i) => n + (surahs[i.surah - 1]?.ayahCount ?? 0), 0);
  const countOf = (p: Playlist) => say([`${many(p.items.length, 'Surah')} • ${ayahs(p)} Ayahs`, `${p.items.length} سورة • ${ayahs(p)} آية`]);
  const play = (p: Playlist, i = 0) => navigate(`/listen/${p.items[i].surah}?reciter=${p.items[i].reciter}&playlist=${p.id}&i=${i}&play=1`);
  const whole = [...new Set(marks.map((b) => b.surah))];
  const chosen = lists.find((p) => p.id === menu);

  const share = async (p: Playlist) => {
    const copied = await shareLink(p.name, `${window.location.origin}/my/playlists?add=${encodeURIComponent(encodeList(p))}`);
    if (copied) setNote(say(['The link is copied.', 'نُسخ الرابط.']));
  };
  const download = async (p: Playlist) => {
    let done = 0;
    for (const i of p.items) {
      setBusy(`${done + 1} / ${p.items.length}`);
      if (!saved.some((s) => s.surah === i.surah && s.reciter === i.reciter)) {
        try {
          await saveSurah(i.reciter, i.surah);
        } catch {
          setBusy(null);
          setNote(say(['Not everything could be downloaded. Check the connection and the free space.', 'تعذّر تحميل بعض السور. تحقق من الاتصال والمساحة.']));
          return;
        }
      }
      done += 1;
    }
    setBusy(null);
    setNote(say(['The playlist is on this device.', 'القائمة محفوظة على هذا الجهاز.']));
  };
  const tools = (p: Playlist) =>
    (
      [
        [Pencil, say(['Edit', 'تعديل']), () => setParams({ open: p.id })],
        [Share2, say(['Share', 'مشاركة']), () => void share(p)],
        [Download, say(['Download', 'تحميل']), () => void download(p)],
        [Trash2, say(['Delete', 'حذف']), () => (setLists(lists.filter((x) => x.id !== p.id)), setParams({}))],
      ] as [LucideIcon, string, () => void][]
    ).map(([Icon, label, act]) => (
      <button
        key={label}
        type="button"
        disabled={busy !== null && Icon === Download}
        onClick={() => {
          setMenu(null);
          act();
        }}
        className={`${CARD} flex h-[70px] flex-col items-center justify-center gap-1 text-[14px] text-white`}
      >
        <Icon className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {label}
      </button>
    ));
  const status = (busy || note) && (
    <p role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-[15px] text-[#E3ECE9]">
      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {busy ? (
        <>
          {say(['Downloading', 'جارٍ التحميل'])} <bdi dir="ltr">{busy}</bdi>
        </>
      ) : (
        note
      )}
    </p>
  );

  if (open)
    return (
      <Screen tab="library" header={<Header onBack={() => setParams({})} title={open.name} sub={countOf(open)} />}>
        {status}
        <input defaultValue={open.name} maxLength={60} dir="auto" aria-label={say(['Name of the playlist', 'اسم القائمة'])} onBlur={(e) => e.target.value.trim() && change({ ...open, name: e.target.value.trim() })} className={`${FIELD} mb-3`} />
        {open.items.length > 0 && (
          <button type="button" onClick={() => play(open)} className={`${GOLD} mb-3`}>
            <Headphones className="h-5 w-5" aria-hidden="true" /> {say(['Play all', 'شغّل الكل'])}
          </button>
        )}
        {open.items.map((i, n) => (
          <div key={`${n}-${i.surah}`} className={`${CARD} mb-2 flex items-center gap-1 pe-1`}>
            <button type="button" onClick={() => play(open, n)} className="flex min-h-[62px] min-w-0 flex-1 items-center gap-3 ps-3 text-start">
              <PlayDot />
              <span className="min-w-0">
                <span className="block truncate text-[16px] font-semibold text-white">{names.surah(i.surah)}</span>
                <span className="block truncate text-[14px] text-[#C3D4CE]">{names.reciter(i.reciter)}</span>
              </span>
            </button>
            <button type="button" aria-label={say(['Remove', 'إزالة'])} onClick={() => change({ ...open, items: open.items.filter((_, x) => x !== n) })} className="flex h-11 w-11 items-center justify-center text-[#E3ECE9]">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ))}
        <AddSurah onAdd={(items) => change({ ...open, items: [...open.items, ...items] })} reciter={prefs.reciter} />
        <div className="mt-4 grid grid-cols-3 gap-2.5">{tools(open).slice(1)}</div>
      </Screen>
    );

  return (
    <Screen
      tab="library"
      header={
        <Header
          back="/my/library"
          title={say(['My Playlists', 'قوائم التشغيل'])}
          sub={say(['Create and Manage Your Playlists', 'أنشئ قوائمك ونظّمها'])}
          right={
            <button type="button" aria-label={say(['New playlist', 'قائمة جديدة'])} onClick={() => setName('')} className={`${ROUND} !border-[#FACC15] !text-[#FACC15]`}>
              <Plus className="h-6 w-6" aria-hidden="true" />
            </button>
          }
        />
      }
    >
      {status}
      <Hero src="/images/quran-rehal.jpg" at="50% 34%" className="h-[140px]" />
      <Pills label={say(['Show', 'اعرض'])} value={tab} onChange={setTab} items={[['mine', say(['My Playlists', 'قوائمي'])], ['fav', say(['Favourites', 'المفضلة'])], ['down', say(['Downloaded', 'المحمّلة'])]]} />
      {tab === 'mine' && (
        <>
          {lists.length === 0 && <Empty icon={ListMusic}>{say(['Put surahs together, each by the reciter you like, and play them one after the other.', 'اجمع السور بصوت القارئ الذي تحبه، واستمع إليها متتابعة.'])}</Empty>}
          {lists.map((p) => (
            <div key={p.id} className={`${GOLD_CARD} mb-2.5 flex items-center overflow-hidden pe-1`}>
              <button type="button" onClick={() => setParams({ open: p.id })} className="flex min-w-0 flex-1 items-center gap-3.5 text-start">
                <img src={coverFor(p.items[0]?.surah ?? 1)} alt="" loading="lazy" className="h-[78px] w-[84px] shrink-0 object-cover" />
                <span className="min-w-0">
                  <span dir="auto" className="block truncate text-start text-[17px] font-semibold text-white">
                    {p.name}
                  </span>
                  <span className="block truncate text-[14px] text-[#C3D4CE]">{countOf(p)}</span>
                </span>
              </button>
              {p.items.length > 0 && (
                <button type="button" aria-label={`${say(['Play', 'تشغيل'])} ${p.name}`} onClick={() => play(p)}>
                  <PlayDot />
                </button>
              )}
              <button type="button" aria-label={say(['More', 'المزيد'])} onClick={() => setMenu(p.id)} className="flex h-11 w-10 items-center justify-center text-white">
                <MoreVertical className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setName('')} className={`${GOLD} mt-3`}>
            <Plus className="h-5 w-5" aria-hidden="true" /> {say(['New playlist', 'قائمة جديدة'])}
          </button>
          {lists.length > 0 && (
            <p className={`${GOLD_CARD} mt-3 flex items-center justify-between gap-3 px-4 py-3.5 text-[15px] text-white`}>
              <span>{say([`Total playlists: ${lists.length}`, `عدد القوائم: ${lists.length}`])}</span>
              <span>{say([`Surahs: ${lists.reduce((n, p) => n + p.items.length, 0)}`, `السور: ${lists.reduce((n, p) => n + p.items.length, 0)}`])}</span>
            </p>
          )}
        </>
      )}
      {tab === 'fav' &&
        (whole.length ? (
          whole.map((s) => <Row key={s} lead={<img src={coverFor(s)} alt="" className="h-12 w-14 rounded-lg object-cover" />} title={names.surah(s)} sub={names.reciter(prefs.reciter)} right={<PlayDot />} to={`/listen/${s}?play=1`} />)
        ) : (
          <Empty icon={Heart}>{say(['Tap the heart on a surah while listening, and it will stand here.', 'اضغط القلب أثناء الاستماع إلى سورة لتظهر هنا.'])}</Empty>
        ))}
      {tab === 'down' && <SavedList />}
      {name !== null && (
        <Sheet title={say(['New playlist', 'قائمة جديدة'])} onClose={() => setName(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              const p = { id: crypto.randomUUID(), name: name.trim(), items: [] };
              setLists([p, ...lists]);
              setName(null);
              setParams({ open: p.id });
            }}
          >
            <input autoFocus value={name} maxLength={60} dir="auto" onChange={(e) => setName(e.target.value)} aria-label={say(['Name', 'الاسم'])} placeholder={say(['For example: Before sleep', 'مثال: قبل النوم'])} className={FIELD} />
            <button type="submit" disabled={!name.trim()} className={`${GOLD} mt-4`}>
              {say(['Create', 'إنشاء'])}
            </button>
          </form>
        </Sheet>
      )}
      {chosen && (
        <Sheet title={chosen.name} onClose={() => setMenu(null)}>
          <div className="grid grid-cols-4 gap-2.5">{tools(chosen)}</div>
        </Sheet>
      )}
      {shared && (
        <Sheet title={say(['A playlist was shared with you', 'قائمة تشغيل مشتركة معك'])} onClose={() => setParams({})}>
          <p dir="auto" className="text-[18px] font-semibold text-white">
            {shared.name}
          </p>
          <p className="mb-3 mt-1 text-[15px] leading-relaxed text-[#C3D4CE]">{shared.items.slice(0, 12).map((i) => names.surah(i.surah)).join(say([', ', '، ']))}{shared.items.length > 12 && ' …'}</p>
          <button
            type="button"
            className={GOLD}
            onClick={() => {
              setLists([shared, ...lists]);
              setParams({});
            }}
          >
            {say(['Add to my playlists', 'أضفها إلى قوائمي'])}
          </button>
        </Sheet>
      )}
    </Screen>
  );
}

function AddSurah({ onAdd, reciter }: { onAdd: (items: Playlist['items']) => void; reciter: string }) {
  const { say } = useSay();
  const [surah, setSurah] = useState(1);
  const [who, setWho] = useState(reciter);
  return (
    <div className={`${GOLD_CARD} mt-3 px-4 py-3.5`}>
      <PlacePicker surah={surah} onSurah={setSurah} />
      <ReciterSelect value={who} onChange={setWho} />
      <button type="button" onClick={() => onAdd([{ surah, reciter: who }])} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--ap-on2)] text-[16px] font-semibold text-white">
        <Plus className="h-5 w-5" aria-hidden="true" /> {say(['Add this surah', 'أضف هذه السورة'])}
      </button>
    </div>
  );
}

export function ReciterSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { say, ar } = useSay();
  const { reciters } = useReciters();
  return (
    <label className="mt-3 block text-[15px] text-white">
      {say(['Reciter', 'القارئ'])}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${FIELD} mt-1.5`}>
        {[...reciters]
          .sort((a, b) => (ar ? a.name.localeCompare(b.name) : a.englishName.localeCompare(b.englishName)))
          .map((r) => (
            <option key={r.identifier} value={r.identifier}>
              {ar ? r.name : r.englishName}
              {r.recitationType === 'mujawwad' ? say([' (Mujawwad)', ' (مجوَّد)']) : ''}
            </option>
          ))}
      </select>
    </label>
  );
}

/* ------------------------------------------------ downloads ---- */

function SavedList({ by = 'surah' }: { by?: 'surah' | 'reciter' }) {
  const { say } = useSay();
  const saved = useSaved();
  const navigate = useNavigate();
  const { reciters } = useReciters();
  const names = useNames(useSurahs(), reciters);
  if (!saved.length) return <Empty icon={Download}>{say(['No recitation is kept on this device yet.', 'لا توجد تلاوات محفوظة على هذا الجهاز بعد.'])}</Empty>;
  return (
    <>
      {(by === 'surah' ? [...saved].sort((a, b) => a.surah - b.surah) : saved).map((s, i, l) => (
        <Fragment key={`${s.reciter}${s.surah}`}>
        {by === 'reciter' && l[i - 1]?.reciter !== s.reciter && <Heading>{names.reciter(s.reciter)}</Heading>}
        <div className={`${CARD} mb-2 flex items-center gap-1 pe-1`}>
          <button type="button" onClick={() => navigate(`/listen/${s.surah}?reciter=${s.reciter}&play=1`)} className="flex min-h-[62px] min-w-0 flex-1 items-center gap-3 ps-3 text-start">
            <span className="relative h-[52px] w-[64px] shrink-0 overflow-hidden rounded-xl">
              <img src={coverFor(s.surah)} alt="" loading="lazy" className="h-full w-full object-cover" />
            </span>
            <PlayDot />
            <span className="min-w-0">
              <span className="block truncate text-[16px] font-semibold text-white">{names.surah(s.surah)}</span>
              <span className="block truncate text-[14px] text-[#C3D4CE]">
                {names.reciter(s.reciter)} • <bdi dir="ltr">{megabytes(s.bytes)}</bdi>
              </span>
            </span>
          </button>
          <button type="button" aria-label={`${say(['Delete', 'حذف'])}: ${names.surah(s.surah)}`} onClick={() => void removeSaved(s.reciter, s.surah)} className="flex h-11 w-11 items-center justify-center text-[#E3ECE9]">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        </Fragment>
      ))}
    </>
  );
}

/** Groups of surahs, saved one after the other by the chosen reciter. */
const PACKS: [string, Two, number[]][] = [
  ['short', ['The last ten surahs', 'السور العشر الأخيرة'], range(105, 114)],
  ['amma', ['Juz ‘Amma (78–114)', 'جزء عمّ'], range(78, 114)],
  ['daily', ['Al-Kahf, As-Sajdah, Ya-Sin, Ar-Rahman, Al-Waqi‘ah, Al-Mulk', 'الكهف والسجدة ويس والرحمن والواقعة والملك'], [18, 32, 36, 55, 56, 67]],
  ['baqarah', ['Al-Fatihah and Al-Baqarah', 'الفاتحة والبقرة'], [1, 2]],
  ['all', ['The whole Quran', 'القرآن كاملًا'], range(1, 114)],
];
function range(a: number, b: number) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}
function Packs({ who, saved }: { who: string; saved: ReturnType<typeof useSaved> }) {
  const { say } = useSay();
  const [on, setOn] = useState<string[]>([]);
  const [at, setAt] = useState<{ done: number; of: number; part: number } | null>(null);
  const [bad, setBad] = useState(0);
  const stop = useRef(false);
  useEffect(() => () => void (stop.current = true), []);
  const has = new Set(saved.filter((s) => s.reciter === who).map((s) => s.surah));
  const list = [...new Set(PACKS.filter((p) => on.includes(p[0])).flatMap((p) => p[2]))].filter((s) => !has.has(s));
  const start = async () => {
    stop.current = false;
    setBad(0);
    let failed = 0;
    for (const [i, s] of list.entries()) {
      if (stop.current) break;
      setAt({ done: i, of: list.length, part: 0 });
      try {
        await saveSurah(who, s, (part) => setAt({ done: i, of: list.length, part }));
      } catch {
        failed += 1;
        // Two failures one after the other: no connection or no room left.
        if (failed > 1) break;
      }
    }
    setBad(failed);
    setAt(null);
  };
  return (
    <section className={`${GOLD_CARD} mb-4 px-4 py-3.5`}>
      <h2 className="text-[17px] font-bold text-white">{say(['Offline Content', 'محتوى دون اتصال'])}</h2>
      <p className="mb-1 text-[14px] text-[#C3D4CE]">{say(['Recitation with its text, by the reciter chosen above', 'التلاوة مع نصها بصوت القارئ المختار أعلاه'])}</p>
      {PACKS.map(([k, label, surahs]) => {
        const n = surahs.filter((s) => has.has(s)).length;
        const whole = n === surahs.length;
        const ticked = whole || on.includes(k);
        return (
          <button key={k} type="button" role="checkbox" aria-checked={ticked} disabled={whole || at !== null} onClick={() => setOn((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))} className="flex min-h-[56px] w-full items-center gap-3.5 border-b border-white/8 py-2 text-start last:border-0">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 ${ticked ? 'border-[#4ADE80] bg-[#15803D] text-white' : 'border-[#EAB93C]'}`}>{ticked && <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />}</span>
            <span className="min-w-0 flex-1 text-[16px] font-medium leading-snug text-white">{say(label)}</span>
            <bdi dir="ltr" className="text-[14px] text-[#D5E2DE]">
              {n} / {surahs.length}
            </bdi>
          </button>
        );
      })}
      {at ? (
        <div className="mt-3" aria-live="polite">
          <p className="mb-1.5 flex justify-between text-[15px] text-white">
            {say(['Saving surah', 'جارٍ حفظ السورة'])}
            <bdi dir="ltr">
              {at.done + 1} / {at.of}
            </bdi>
          </p>
          <Bar share={(at.done + at.part) / at.of} label={say(['Downloaded', 'تم تحميل'])} />
          <button type="button" onClick={() => (stop.current = true)} className="mt-3 h-12 w-full rounded-full border border-white/30 text-[16px] font-semibold text-white">
            {say(['Stop after this surah', 'توقّف بعد هذه السورة'])}
          </button>
        </div>
      ) : (
        <button type="button" disabled={!list.length} onClick={() => void start()} className={`${GOLD} mt-3`}>
          <Download className="h-5 w-5" aria-hidden="true" /> {list.length ? say([`Download Selected (${list.length})`, `حمّل المحدّد (${list.length})`]) : say(['Download Selected', 'حمّل المحدّد'])}
        </button>
      )}
      {bad > 0 && <p role="alert" className="mt-3 text-[15px] text-rose-200">{say(['Not everything could be saved. Check the connection and the free space, then press again: what is saved is kept.', 'لم يُحفظ كل شيء. تحقق من الاتصال والمساحة ثم اضغط ثانية، وما حُفظ يبقى.'])}</p>}
      {on.includes('all') && !at && <p className="mt-2 text-[13.5px] text-[#9FB5AE]">{say(['The whole Quran can take more than 1 GB. Use Wi-Fi and keep this screen open.', 'قد يزيد القرآن كاملًا على 1 غيغابايت. استخدم الواي فاي وأبقِ هذه الشاشة مفتوحة.'])}</p>}
    </section>
  );
}

export function Downloads() {
  const { say } = useSay();
  const [prefs] = usePrefs();
  const saved = useSaved();
  const [who, setWho] = useState(prefs.reciter);
  const [surah, setSurah] = useState(1);
  const [share, setShare] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const has = saved.some((s) => s.reciter === who && s.surah === surah);
  const start = () => {
    setFailed(false);
    setShare(0);
    saveSurah(who, surah, setShare)
      .catch(() => setFailed(true))
      .finally(() => setShare(null));
  };
  const total = saved.reduce((n, s) => n + s.bytes, 0);
  const navigate = useNavigate();
  const [marks] = useBookmarks();
  const [fav] = useFavouriteReciters();
  const [lists] = usePlaylists();
  const [by, setBy] = useState<'surah' | 'reciter'>('surah');
  const [room, setRoom] = useState(0);
  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then((e) => setRoom(e.quota ?? 0))
      .catch(() => undefined);
  }, []);
  return (
    <Screen tab="library" header={<Header back="/my/library" title={say(['Downloads & Offline', 'التحميلات دون اتصال'])} sub={saved.length ? <>{say([many(saved.length, 'surah'), `${saved.length} سورة`])} • <bdi dir="ltr">{megabytes(total)}</bdi></> : say(['Listen without a connection', 'استمع دون اتصال'])} />}>
      <Hero src={lanternBook} className="h-[128px]" />
      <Tiles
        label={say(['My library', 'مكتبتي'])}
        value={null}
        onChange={(k) => navigate(k === 'saved' ? '/my/bookmarks' : k === 'fav' ? '/reciters?fav=1' : k === 'lists' ? '/my/playlists' : '/my/library')}
        items={[
          ['down', say(['Downloaded', 'محمّلة']), Download, saved.length],
          ['saved', say(['Saved', 'محفوظة']), BookmarkIcon, marks.length],
          ['fav', say(['Favorites', 'المفضلة']), Heart, fav.length],
          ['lists', say(['Playlists', 'القوائم']), ListMusic, lists.length],
        ]}
      />
      <section className={`${GOLD_CARD} mb-3 px-4 py-3.5`}>
        <p className="mb-1.5 flex items-baseline justify-between gap-2 text-[16.5px] font-bold text-white">
          {say(['Device Storage', 'مساحة الجهاز'])}
          <bdi dir="ltr" className="text-[14px] font-normal text-[#D5E2DE]">
            {megabytes(total)}{room > 0 && ` / ${megabytes(room)}`}
          </bdi>
        </p>
        <Bar share={room ? total / room : 0} label={say(['Space used', 'المساحة المستخدمة'])} />
      </section>
      <section className={`${GOLD_CARD} mb-4 px-4 py-4`}>
        <h2 className="mb-2 text-[17px] font-bold text-white">{say(['Download More', 'تحميل المزيد'])}</h2>
        <PlacePicker surah={surah} onSurah={setSurah} />
        <ReciterSelect value={who} onChange={setWho} />
        <button type="button" disabled={share !== null || has} onClick={start} className={`${GOLD} mt-4`}>
          {share !== null ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
          {share !== null ? `${Math.round(share * 100)}%` : has ? say(['Already on this device', 'محفوظة على هذا الجهاز']) : say(['Download this surah', 'حمّل هذه السورة'])}
        </button>
        {share !== null && (
          <div className="mt-3">
            <Bar share={share} label={say(['Downloaded', 'تم تحميل'])} />
          </div>
        )}
        {failed && <p role="alert" className="mt-3 text-[15px] text-rose-200">{say(['The download did not work. Check the connection and the free space, then try again.', 'لم ينجح التحميل. تحقق من الاتصال والمساحة ثم أعد المحاولة.'])}</p>}
      </section>
      <Packs who={who} saved={saved} />
      <Heading>{say(['On this device', 'على هذا الجهاز'])}</Heading>
      {saved.length > 0 && <Pills label={say(['Show', 'اعرض'])} value={by} onChange={setBy} items={[['surah', say(['Surahs', 'السور'])], ['reciter', say(['Reciters', 'القرّاء'])]]} />}
      <SavedList by={by} />
    </Screen>
  );
}

/* ------------------------------------------------ history and notes ---- */

export function HistoryPage() {
  const { say, ar, lang } = useSay();
  const [a] = useActivity();
  const surahs = useSurahs();
  const names = useNames(surahs);
  const [tab, setTab] = useState<'all' | 'r' | 'l'>('all');
  const list = a.sessions.filter((s) => tab === 'all' || s.k === tab);
  const days = useMemo(() => {
    const m = new Map<string, Session[]>();
    for (const s of list) {
      const k = new Date(s.end).toDateString();
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m];
  }, [list]);
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 864e5).toDateString();
  const week = a.sessions.filter((s) => Date.now() - s.end < 7 * 864e5);
  const n = (k: 'r' | 'l') => week.filter((s) => s.k === k).length;
  return (
    <Screen tab="library" header={<Header back="/my/library" title={say(['Reading & Listening History', 'سجل القراءة والاستماع'])} sub={say(['Your Recent Activity', 'نشاطك الأخير'])} right={<HeadLink to="/my/stats" icon={BarChart3} label={say(['Statistics', 'الإحصاءات'])} />} />}>
      <Pills label={say(['Show', 'اعرض'])} value={tab} onChange={setTab} items={[['all', say(['All', 'الكل'])], ['r', say(['Reading', 'قراءة'])], ['l', say(['Listening', 'استماع'])]]} />
      {list.length === 0 && <Empty icon={History}>{say(['What you read and hear from now on will be listed here. It stays on this device.', 'ستظهر هنا قراءاتك واستماعك من الآن، وتبقى على هذا الجهاز.'])}</Empty>}
      {days.map(([day, l]) => (
        <section key={day}>
          <Heading>{day === today ? say(['Today', 'اليوم']) : day === yesterday ? say(['Yesterday', 'أمس']) : new Date(day).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' })}</Heading>
          {l.map((s) => {
            const full = surahs[s.s - 1] && s.from === 1 && s.to === surahs[s.s - 1].ayahCount;
            return (
              <Row
                key={s.end}
                icon={s.k === 'r' ? BookOpen : Headphones}
                title={names.surah(s.s)}
                sub={full ? say(['Full Surah', 'السورة كاملة']) : <>{say(['Ayah', 'الآيات'])} <bdi dir="ltr">{s.from === s.to ? s.from : `${s.from} – ${s.to}`}</bdi></>}
                to={s.k === 'r' ? `/quran/${s.s}?ayah=${s.to}` : `/listen/${s.s}?ayah=${s.to}&play=1`}
                right={
                  <span className="flex items-center gap-3">
                    <span className="text-center text-[13px] text-[#E3ECE9]">
                      <span className="mb-0.5 block rounded-full border border-[color:var(--ap-on)]/70 px-2.5">{s.k === 'r' ? say(['Reading', 'قراءة']) : say(['Listening', 'استماع'])}</span>
                      {new Date(s.end).toLocaleTimeString(ar ? 'ar-u-nu-latn' : lang, { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <PlayDot />
                  </span>
                }
              />
            );
          })}
        </section>
      ))}
      {week.length > 0 && <Row icon={BarChart3} className="!border-[#B8923F]/70 mt-4" title={say(['This Week Activity', 'نشاط هذا الأسبوع'])} sub={say([`Reading: ${n('r')} • Listening: ${n('l')}`, `القراءة: ${n('r')} | الاستماع: ${n('l')}`])} to="/my/stats" />}
    </Screen>
  );
}

export function Notes() {
  const { say } = useSay();
  const navigate = useNavigate();
  const [notes, setNotes] = useNotes();
  const names = useNames(useSurahs());
  return (
    <Screen tab="library" header={<Header back="/my/library" title={say(['My Notes', 'ملاحظاتي'])} sub={say(['Kept on this device only', 'محفوظة على هذا الجهاز فقط'])} />}>
      {notes.length === 0 && <Empty icon={NotebookPen}>{say(['Tap an ayah while reading and choose “Write a note”.', 'اضغط على آية أثناء القراءة واختر «اكتب ملاحظة».'])}</Empty>}
      {notes.map((n) => (
        <article key={n.id} className={`${CARD} mb-2.5 px-4 py-3`}>
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => navigate(`/quran/${n.surah}?ayah=${n.ayah}`)} className="min-h-11 text-start text-[16px] font-semibold text-[#FDE68A]">
              {names.surah(n.surah)} {n.surah}:{n.ayah}
            </button>
            <button type="button" aria-label={say(['Delete', 'حذف'])} onClick={() => setNotes(notes.filter((x) => x.id !== n.id))} className="flex h-11 w-10 items-center justify-center text-[#E3ECE9]">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p dir="auto" className="whitespace-pre-wrap text-[16px] leading-relaxed text-white">
            {n.text}
          </p>
        </article>
      ))}
    </Screen>
  );
}
