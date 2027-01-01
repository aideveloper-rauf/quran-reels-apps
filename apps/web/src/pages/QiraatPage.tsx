/**
 * Qira'at Learning (design "Quran Studio Qira'at Learning Dashboard"): the ten readings and their narrators, an ayah in
 * the chosen narration with its recitation, what is read differently, 18 short lessons, comparison and practice.
 * Content and data files: components/qiraat/qiraat.ts. Progress and notes stay in this browser only.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight, ArrowRight, AudioLines, BookOpen, BookOpenText, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleCheck, CirclePlay, Download, ExternalLink, FileText, GraduationCap, Headphones, Info, Layers, Loader2,
  Maximize, Mic, Minimize, Network, NotebookPen, Pause, Play, Repeat, Scale, SkipBack, SkipForward, Square, Target, TrendingUp, Volume2, VolumeX, type LucideIcon,
} from 'lucide-react';
import type { DiscoverReciter, QuranSurah } from '@quran-reels/shared-types';
import { api } from '../services/api.ts';
import { ReciterAvatar } from '../components/listen/ListenChrome.tsx';
import { arabicNumber, formatClock } from '../components/listen/listenData.ts';
import { ReciterPickerModal } from '../components/quran-explorer/ReciterPicker.tsx';
import { Failed, Loading, PageShell, Panel, TileRow, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { BAR, Board, GREEN, ListPanel, SCROLL } from '../components/site/Board.tsx';
import { CTL, SectionBanner, THUMB, track } from '../components/site/SectionBanner.tsx';
import {
  COMPARED, DIFF_KEYS, LESSONS, MODULES, NARRATORS, READINGS, RESOURCES, ayahFor, hasText, loadDifferences, loadIndex, loadStarts, loadText, narratorOf, readingOf, termOf,
  type Differences, type Narrator, type NarrationText, type QiraatIndex, type Two,
} from '../components/qiraat/qiraat.ts';
import { useNarrationPlayer, type PlayMode } from '../components/qiraat/useNarrationPlayer.ts';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import corner from '../assets/dua-corner.webp';

const TILES: Tile[] = [
  { key: 'overview', label: 'Overview', arabic: 'نظرة عامة', icon: Layers },
  { key: 'ten', label: "The 10 Qira'at", arabic: 'القراءات العشر', icon: BookOpen },
  { key: 'riwayat', label: 'Riwāyāt', arabic: 'الروايات', icon: Network },
  { key: 'learn', label: 'Learn & Practice', arabic: 'تعلّم وتدرّب', icon: GraduationCap },
  { key: 'comparison', label: 'Comparison', arabic: 'المقارنة', icon: Scale },
  { key: 'reciters', label: 'Reciters', arabic: 'القرّاء', icon: Mic },
  { key: 'resources', label: 'Resources', arabic: 'المراجع', icon: BookOpenText },
  { key: 'progress', label: 'My Progress', arabic: 'تقدّمي', icon: TrendingUp },
];
const TABS: { key: string; label: Two; icon: LucideIcon }[] = [
  { key: 'explanation', label: ['Explanation', 'الشرح'], icon: Info },
  { key: 'pronunciation', label: ['Pronunciation', 'الأداء'], icon: AudioLines },
  { key: 'rules', label: ['Rules (Aḥkām)', 'الأحكام'], icon: BookOpenText },
  { key: 'differences', label: ['Differences', 'الفروق'], icon: ArrowLeftRight },
  { key: 'notes', label: ['Notes', 'ملاحظاتي'], icon: NotebookPen },
];
const SELECT = '[field-sizing:content] h-8 min-w-0 cursor-pointer appearance-none bg-transparent text-center text-[15px] font-medium text-white outline-none [&>option]:bg-[#0B1A26]';
const ON = 'border-[#34D399]/80 bg-gradient-to-b from-[#10B981]/45 to-[#065F46]/40 text-white shadow-[0_0_18px_rgba(16,185,129,0.35)]';
const OFF = 'border-white/15 bg-[#0B1A26]/80 text-[#E3E8EE] hover:border-[#D4AF6A]/60';

interface Place {
  narrator: Narrator;
  surah: number;
  /** In this narration's own numbering. */
  ayah: number;
  text: NarrationText;
}
interface Progress {
  done: number[];
  lesson: number;
}
const bare = (s: string) => s.normalize('NFD').replace(/[ʿʾ]/g, '').replace(/[̀-ͯ]/g, '');

/** Records the visitor's own recitation; nothing is sent anywhere. */
function Practice({ say, onStart }: { say: (t: Two) => string; onStart: () => void }) {
  const [state, setState] = useState<'idle' | 'recording' | 'done' | 'refused'>('idle');
  const [url, setUrl] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  useEffect(() => () => rec.current?.stream.getTracks().forEach((t) => t.stop()), []);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const start = async () => {
    onStart();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const parts: Blob[] = [];
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setUrl(URL.createObjectURL(new Blob(parts, { type: r.mimeType })));
        setState('done');
      };
      rec.current = r;
      r.start();
      setState('recording');
    } catch {
      setState('refused');
    }
  };
  const on = state === 'recording';
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button type="button" onClick={() => (on ? rec.current?.stop() : void start())} className={`flex min-h-[52px] items-center gap-2.5 rounded-xl border px-5 text-base font-semibold text-white ${on ? 'border-rose-300 bg-rose-700' : GREEN}`}>
        {on ? <Square className="h-5 w-5" fill="currentColor" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
        {on ? say(['Stop recording', 'إيقاف التسجيل']) : say(['Record yourself', 'سجّل تلاوتك'])}
      </button>
      {url && !on && <audio controls src={url} aria-label={say(['Your recording', 'تسجيلك'])} className="h-11 min-w-0 flex-1 basis-[220px]" />}
      <p role="status" className="basis-full text-sm text-[#C8D2DC]">
        {state === 'refused'
          ? say(['The microphone could not be used. Please allow it in your browser.', 'تعذّر استخدام الميكروفون. الرجاء السماح به في المتصفح.'])
          : on
            ? say(['Recording… recite the ayah, then press stop.', 'جارٍ التسجيل… اتلُ الآية ثم اضغط إيقاف.'])
            : say(['Your recording stays on your device and is gone when you leave the page.', 'يبقى تسجيلك على جهازك ويُحذف عند مغادرة الصفحة.'])}
      </p>
    </div>
  );
}

const QiraatPhone = lazy(() => import('../components/learn/QiraatPhone.tsx').then((m) => ({ default: m.QiraatPhone })));
/** On a phone the address without a lesson is the overview; a lesson or a narration opens the page itself. */
export function QiraatPage(p: { isAuthenticated: boolean }) {
  const [params] = useSearchParams();
  const mobile = useIsMobile();
  if (mobile && !['view', 'r', 'n', 'surah'].some((k) => params.has(k)))
    return (
      <Suspense fallback={<Loading />}>
        <QiraatPhone />
      </Suspense>
    );
  return <QiraatDesk {...p} />;
}
function QiraatDesk({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = useCallback((t: Two) => t[ar ? 1 : 0], [ar]);
  const digits = ar ? arabicNumber : String;
  const [params, setParams] = useSearchParams();
  const view = TILES.some((t) => t.key === params.get('view')) ? params.get('view')! : 'overview';
  const [tab, setTab] = useState('explanation');
  const [progress, setProgress] = useLocalState<Progress>('qs.qiraat.progress', { done: [], lesson: 2 });
  const [notes, setNotes] = useLocalState<Record<string, string>>('qs.qiraat.notes', {});
  const [chosen, setChosen] = useLocalState<Record<string, string>>('qs.qiraat.reciters', {});
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [reciters, setReciters] = useState<DiscoverReciter[]>([]);
  const [index, setIndex] = useState<QiraatIndex | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [failed, setFailed] = useState(false);
  const [picking, setPicking] = useState(false);
  const [bismillah, setBismillah] = useState('');
  const [diff, setDiff] = useState<{ surah: number; data: Differences } | null>(null);
  const [compared, setCompared] = useState<{ surah: number; texts: NarrationText[] } | null>(null);
  const [full, setFull] = useState(false);
  const card = useRef<HTMLElement>(null);
  const middle = useRef<HTMLDivElement>(null);
  const call = useRef(0);

  useEffect(() => setPageSeo({ title: "Qira'at Learning — The Ten Readings of the Quran | Quran Studio", description: "Learn the ten authentic Qira'at of the Quran: read and hear the same ayah in Warsh, Qalun, Ad-Duri, Hafs and more, with their differences.", path: '/qiraat' }), []);

  // ---------- recordings ----------
  const recordings = (n: Narrator) => {
    if (!n.key) return [];
    const timed = (r: DiscoverReciter) => (n.key === 'hafs' ? (r.ayahSync || r.syncReady ? 114 : 0) : (index?.times[r.identifier]?.length ?? 0));
    const list = reciters.filter((r) => r.narratorIdentifier === `quran-${n.key}` && r.wholeSurahAudio && (n.key !== 'hafs' || timed(r)));
    return list.sort((a, b) => Number(/alafasy|husary/.test(b.identifier)) - Number(/alafasy|husary/.test(a.identifier)) || timed(b) - timed(a));
  };
  const reciterFor = (n: Narrator, surah?: number) => {
    const list = recordings(n);
    const mine = list.find((r) => r.identifier === chosen[n.key ?? '']);
    return mine ?? (surah && n.key !== 'hafs' ? list.find((r) => index?.times[r.identifier]?.includes(surah)) : undefined) ?? list[0] ?? null;
  };
  const player = useNarrationPlayer((t, ayah) => setPlace((p) => (p && p.surah === t.surah && p.narrator.id === t.narrator && ayah <= p.text.t.length && p.ayah !== ayah ? { ...p, ayah } : p)));

  /** Shows a place, and recites it when `play` is given. Everything that is left out stays as it is. */
  const go = async (to: { narrator?: Narrator; surah?: number; ayah?: number; hafs?: number; reciter?: DiscoverReciter; play?: PlayMode }) => {
    const id = ++call.current;
    const narrator = to.narrator ?? place?.narrator ?? narratorOf('warsh')!;
    const surah = to.surah ?? place?.surah ?? 1;
    if (!to.play && (narrator !== place?.narrator || surah !== place?.surah)) player.pause();
    try {
      const text = await loadText(narrator, surah);
      if (id !== call.current) return;
      const here = place && place.surah === surah ? place.text.h[place.ayah - 1][0] : 1;
      const ayah = Math.min(to.ayah ?? ayahFor(text, to.hafs ?? here), text.t.length);
      setFailed(false);
      setPlace({ narrator, surah, ayah, text });
      if (!to.play) return;
      const reciter = to.reciter ?? reciterFor(narrator, surah);
      if (!reciter) return;
      const starts = await loadStarts(reciter.identifier, narrator, surah);
      if (id === call.current) await player.play({ reciter: reciter.identifier, narrator: narrator.id, surah, starts: starts?.length === text.t.length + 1 ? starts : null }, ayah, to.play);
    } catch {
      if (id === call.current) setFailed(true);
    }
  };

  // ---------- start ----------
  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
    api.getSurahAyahs(1).then((r) => setBismillah(r.ayahs[0]?.textCanonical ?? '')).catch(() => undefined);
    api.discover.reciters().then((r) => setReciters(r.reciters)).catch(() => undefined);
    loadIndex().then(setIndex).catch(() => undefined);
    const surah = Math.min(114, Math.max(1, Number(params.get('surah')) || 1));
    // `n` was the narration in earlier links.
    const old = NARRATORS.find((n) => n.key && n.key === params.get('n'));
    // From a reciter's own page: that recording.
    const who = params.get('reciter');
    if (old && who && /^ar\.[\w.-]{3,96}$/.test(who)) setChosen((c) => ({ ...c, [old.key!]: who }));
    void go({ narrator: narratorOf(params.get('r')) ?? old ?? narratorOf('warsh')!, surah, hafs: Number(params.get('ayah')) || (surah === 1 ? 4 : 1) });
    const change = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const surah = place?.surah;
  useEffect(() => {
    if (!surah) return;
    let alive = true;
    loadDifferences(surah).then((data) => alive && setDiff({ surah, data })).catch(() => undefined);
    if (view === 'comparison') Promise.all(COMPARED.map((n) => loadText(n, surah))).then((texts) => alive && setCompared({ surah, texts })).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [surah, view]);

  // ---------- lessons ----------
  const total = LESSONS.length;
  const lessonNo = Math.min(total - 1, Math.max(0, progress.lesson));
  const lesson = LESSONS[lessonNo];
  const done = progress.done.filter((i) => i < total);
  const percent = Math.round((done.length / total) * 100);
  const toMiddle = () => {
    const top = middle.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) middle.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const setView = (v: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v === 'overview') n.delete('view');
        else n.set('view', v);
        return n;
      },
      { replace: true },
    );
  const openLesson = (i: number) => {
    const l = LESSONS[i];
    setProgress((p) => ({ ...p, lesson: i }));
    setView(l.view ?? 'overview');
    setTab(l.tab ?? 'explanation');
    void go({ narrator: narratorOf(l.narrator ?? null), ...(l.at ? { surah: l.at[0], hafs: l.at[1] } : {}) });
    toMiddle();
  };
  const finish = (i: number) => setProgress((p) => ({ ...p, done: p.done.includes(i) ? p.done.filter((x) => x !== i) : [...p.done, i] }));
  const nextLesson = LESSONS.findIndex((_, i) => !done.includes(i));

  const choose = (n: Narrator, play?: PlayMode) => {
    // Opening a reader also opens that reader's lesson.
    const i = LESSONS.findIndex((l) => l.module === 1 && readingOf(narratorOf(l.narrator!)!) === readingOf(n));
    if (view === 'overview' && i >= 0) {
      setProgress((p) => ({ ...p, lesson: i }));
      setTab((t) => (t === 'notes' ? 'explanation' : t));
    }
    void go({ narrator: n, play });
  };

  if (!place) {
    return (
      <PageShell isAuthenticated={isAuthenticated}>
        <SectionBanner crumb="Qira'at Learning" en={['Qira’at', 'Learning']} ar={['تعلّم', 'القراءات']} subtitle="Learn the authentic Qira'at of the Holy Quran, their readers, methods and beautiful recitation styles." />
        <div className="mx-auto min-h-[720px] max-w-3xl p-8">{failed ? <Failed message="Could not load these ayahs." retry={() => location.reload()} /> : <Loading />}</div>
      </PageShell>
    );
  }

  // ---------- what is shown ----------
  const { narrator, ayah, text } = place;
  const reading = readingOf(narrator);
  const [hafsFrom, hafsTo] = text.h[ayah - 1];
  const own = hasText(narrator);
  const words = text.t[ayah - 1];
  const reciter = reciterFor(narrator, place.surah);
  const current = player.track?.surah === place.surah && player.track.narrator === narrator.id;
  const playing = current && player.playing;
  const busy = current && player.status === 'loading';
  const follows = current ? Boolean(player.track?.starts) : narrator.key === 'hafs' || Boolean(reciter && index?.times[reciter.identifier]?.includes(place.surah));
  const nameOf = (n: number) => (ar ? surahs[n - 1]?.nameArabic : surahs[n - 1]?.nameTransliteration) ?? digits(n);
  const year = ([h, c]: [number, number]) => say([`d. ${h} AH / ${c} CE`, `ت ${digits(h)} هـ / ${digits(c)} م`]);
  const riwayah = (n: Narrator) => say([`Riwāyah ${n.name[0]}`, `رواية ${n.name[1]}`]);
  const from = (n: Narrator) => say([`(from ${readingOf(n).name[0]})`, `(عن ${readingOf(n).name[1]})`]);
  const toggle = () => {
    if (playing || busy) return player.pause();
    if (current && player.status === 'paused' && player.mode !== 'one') return player.resume();
    void go({ play: player.mode === 'repeat' && follows ? 'repeat' : 'on' });
  };
  const step = (by: 1 | -1) => {
    const a = ayah + by;
    const s = a < 1 ? place.surah - 1 : a > text.t.length ? place.surah + 1 : place.surah;
    if (s < 1 || s > 114) return;
    const to = s === place.surah ? { ayah: a } : { surah: s, ayah: by > 0 ? 1 : 999 };
    void go({ ...to, play: (playing || busy) && follows ? player.mode : undefined });
  };
  const size = words.length < 70 ? 'text-[34px] sm:text-[46px]' : words.length < 170 ? 'text-[28px] sm:text-[36px]' : words.length < 380 ? 'text-[24px] sm:text-[29px]' : 'text-[21px] sm:text-[24px]';
  const opening = ayah === 1 && place.surah !== 9 && !(place.surah === 1 && hafsFrom === 1 && bare(words).includes('بسم'));

  /** What the narration does in this ayah; without a narration, what all of them do. */
  const rows = diff?.surah === place.surah ? diff.data.d.filter(([a]) => a >= hafsFrom && a <= hafsTo).map(([a, , w, ns, c]) => ({ a, w, ns, c: diff.data.c[c] })) : null;
  const mine = rows?.filter((r) => r.ns.includes(DIFF_KEYS.indexOf(narrator.key ?? '')));
  const label = (key: string) => say(NARRATORS.find((n) => n.key === key)!.name);
  const noText = !own && (
    <p className="text-sm leading-relaxed text-[#F5D27A]">
      {say([`We do not have a verified text of this riwāyah yet. The ayah above is shown in Ḥafṣ ʿan ʿĀṣim; some words are read differently in the reading of ${reading.name[0]}.`, `ليس لدينا بعدُ نص موثّق لهذه الرواية. الآية أعلاه برواية حفص عن عاصم، وبعض الكلمات تُقرأ على وجه آخر في قراءة ${reading.name[1]}.`])}
    </p>
  );
  const rule = (c: string) => (
    <>
      {!ar && termOf(c) && <span className="block text-[15px] text-[#E9EEF3]">{termOf(c)}</span>}
      <span lang="ar" dir="rtl" className={`block text-[15px] leading-relaxed ${ar ? 'text-[#E9EEF3]' : 'text-start text-[#C8D2DC]'}`}>{c}</span>
    </>
  );
  const word = (w: string) => <span lang="ar" dir="rtl" className="shrink-0 font-quran text-xl leading-[1.8] text-[#FACC15]">{w}</span>;
  const chip = (t: string) => <span key={t} className="rounded-full border border-[#34D399]/40 bg-[#10B981]/15 px-2 py-0.5 text-xs text-[#E6FFF6]">{t}</span>;
  const refOf = `${digits(place.surah)}:${digits(ayah)}`;

  const tabs: Record<string, () => ReactNode> = {
    explanation: () => {
      const other = reading.narrators.find((n) => n !== narrator)!;
      return (
        <>
          {lesson.text.length > 0 && view === 'overview' ? (
            <>
              <h3 className="text-lg font-semibold text-[#FACC15]">{say(lesson.title)}</h3>
              {lesson.text.map((t) => <p key={t[0]} className="mt-1.5 text-base leading-relaxed">{say(t)}</p>)}
            </>
          ) : (
            <>
              <h3 className="text-lg font-semibold text-[#FACC15]">{say([`About ${riwayah(narrator)}`, `عن ${riwayah(narrator)}`])}</h3>
              <p className="mt-1.5 text-base leading-relaxed">
                {say([
                  `${narrator.name[0]} (${narrator.full[0]}, ${year(narrator.died)}) is one of the two narrators of the reading of ${reading.name[0]} of ${reading.city[0]} (${reading.full[0]}, ${year(reading.died)}). The other is ${other.name[0]}.`,
                  `${narrator.name[1]} (${narrator.full[1]}، ${year(narrator.died)}) أحد راويي قراءة ${reading.name[1]} إمام ${reading.city[1]} (${reading.full[1]}، ${year(reading.died)}). والراوي الآخر ${other.name[1]}.`,
                ])}
              </p>
              {narrator.today && <p className="mt-1.5 text-base leading-relaxed">{say([`Mostly recited today in: ${narrator.today[0]}.`, `أكثر ما يُقرأ بها اليوم في: ${narrator.today[1]}.`])}</p>}
            </>
          )}
          {noText && <div className="mt-2">{noText}</div>}
        </>
      );
    },
    pronunciation: () => (
      <>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled={!reciter || !follows} onClick={() => { player.setRate(1); void go({ play: 'one' }); }} className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium disabled:opacity-40 ${GREEN}`}>
            <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" /> {say(['Hear this ayah', 'استمع إلى الآية'])}
          </button>
          <button type="button" disabled={!reciter || !follows} onClick={() => { player.setRate(0.75); void go({ play: 'one' }); }} className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-sm disabled:opacity-40 ${OFF}`}>
            <Play className="h-4 w-4" aria-hidden="true" /> {say(['Slowly (0.75×)', 'ببطء (0.75×)'])}
          </button>
        </div>
        {narrator.key === 'hafs' ? (
          <p>{say(['Ḥafṣ is the narration the others are compared with here. Choose another riwāyah to see what it reads differently in this ayah.', 'رواية حفص هي التي تُقارن بها سائر الروايات هنا. اختر رواية أخرى لترى ما تختلف فيه في هذه الآية.'])}</p>
        ) : !own ? noText : !mine ? <Loading /> : mine.length === 0 ? (
          <p>{say(['No word of this ayah is listed as read differently from Ḥafṣ.', 'لا توجد في هذه الآية كلمة مذكورة بخلاف رواية حفص.'])}</p>
        ) : (
          <ul className="divide-y divide-white/8">
            {mine.map((r, i) => <li key={i} className="flex items-start gap-4 py-2">{word(r.w)}<div className="min-w-0 flex-1 pt-1">{rule(r.c)}</div></li>)}
          </ul>
        )}
      </>
    ),
    rules: () => {
      const list = index?.rules[narrator.key ?? ''];
      return narrator.key === 'hafs' ? <p>{say(['The rules listed here are those that differ from Ḥafṣ. Choose another riwāyah.', 'تُذكر هنا الأحكام التي تخالف رواية حفص. اختر رواية أخرى.'])}</p> : !list ? (noText || <Loading />) : (
        <>
          <p className="mb-1 text-sm text-[#C8D2DC]">{say(['What occurs most often in this riwāyah, compared with Ḥafṣ:', 'أكثر ما يرد في هذه الرواية مقارنةً برواية حفص:'])}</p>
          <ul className="divide-y divide-white/8">
            {list.map(([n, c, ws, at]) => (
              <li key={c} className="flex items-start gap-3 py-2">
                <div className="min-w-0 flex-1">{rule(c)}</div>
                <button type="button" onClick={() => { const [s, a] = at.split(':').map(Number); void go({ surah: s, hafs: a }); toMiddle(); }} title={say([`Show ${at}`, `عرض ${at}`])} className="max-w-[45%] text-end hover:underline">
                  {word(ws[0])}
                  <span className="block text-xs tabular-nums text-[#9FB0C2]">{say([`${n.toLocaleString('en')} times`, `${n.toLocaleString('ar-EG')} موضعًا`])}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      );
    },
    differences: () =>
      !rows ? <Loading /> : rows.length === 0 ? <p>{say(['No differences are listed for this ayah.', 'لا توجد فروق مذكورة في هذه الآية.'])}</p> : (
        <ul className="divide-y divide-white/8">
          {rows.map((r, i) => (
            <li key={i} className="flex items-start gap-4 py-2">
              {word(r.w)}
              <div className="min-w-0 flex-1 pt-1">
                {rule(r.c)}
                <div className="mt-1 flex flex-wrap gap-1.5">{r.ns.map((n) => chip(label(DIFF_KEYS[n])))}</div>
              </div>
            </li>
          ))}
        </ul>
      ),
    notes: () => (
      <label className="block">
        <span className="mb-2 block text-sm text-[#C8D2DC]">{say([`Your notes on ${riwayah(narrator)}, saved on this device only`, `ملاحظاتك على ${riwayah(narrator)}، محفوظة على هذا الجهاز فقط`])}</span>
        <textarea value={notes[narrator.id] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [narrator.id]: e.target.value }))} rows={5} maxLength={4000} className="w-full rounded-xl border border-white/20 bg-[#0B1A26] p-3 text-base text-white outline-none focus:border-[#34D399]" />
      </label>
    ),
  };

  const playLabel = playing ? say(['Pause recitation', 'إيقاف التلاوة']) : say(['Listen', 'استمع']);
  const toggleFull = document.fullscreenEnabled ? () => void (full ? document.exitFullscreen() : card.current?.requestFullscreen()) : null;
  const FullIcon = full ? Minimize : Maximize;
  const repeatOn = player.mode === 'repeat';
  const bar = (
    <div className="relative mt-auto flex flex-wrap items-center gap-x-1 gap-y-2 border-t-2 border-[#E0B44C]/70 bg-[#071723] px-2 py-2.5 sm:flex-nowrap sm:gap-x-2 sm:px-5" role="group" aria-label={say(['Player', 'المشغّل'])}>
      <button type="button" aria-label={say(['Repeat ayah', 'تكرار الآية'])} title={say(['Repeat ayah', 'تكرار الآية'])} aria-pressed={repeatOn} disabled={!follows} onClick={() => player.setMode(repeatOn ? 'on' : 'repeat')} className={`${CTL} disabled:opacity-30 ${repeatOn ? '!text-[#34D399]' : ''}`}>
        <Repeat className="h-5 w-5" />
      </button>
      <button type="button" aria-label={say(['Previous ayah', 'الآية السابقة'])} title={say(['Previous ayah', 'الآية السابقة'])} onClick={() => step(-1)} className={CTL}>
        <SkipBack className="h-5 w-5" fill="currentColor" />
      </button>
      <button type="button" onClick={toggle} disabled={!reciter} aria-label={playLabel} title={playLabel} className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D27A] disabled:opacity-40 ${GREEN}`}>
        {playing && <span className="absolute inset-0 animate-ping rounded-full border-2 border-[#34D399]/50 motion-reduce:hidden" aria-hidden="true" />}
        {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : playing ? <Pause className="h-6 w-6" fill="currentColor" /> : <Play className="h-6 w-6 translate-x-[6%]" fill="currentColor" />}
      </button>
      <button type="button" aria-label={say(['Next ayah', 'الآية التالية'])} title={say(['Next ayah', 'الآية التالية'])} onClick={() => step(1)} className={CTL}>
        <SkipForward className="h-5 w-5" fill="currentColor" />
      </button>
      <span dir="ltr" className="ms-auto shrink-0 px-1 text-sm tabular-nums text-white sm:ms-2">{formatClock(current ? player.time : 0)} / {current && player.duration ? formatClock(player.duration) : '-:--'}</span>
      <input
        type="range" dir="ltr" min={0} max={player.duration || 1} step={0.1} value={current ? player.time : 0} disabled={!current || !player.duration} aria-label={say(['Position in the recitation', 'موضع التلاوة'])}
        onChange={(e) => player.seek(Number(e.target.value))} className={`order-last h-1.5 w-full min-w-0 cursor-pointer appearance-none rounded-full sm:order-none sm:flex-1 ${THUMB}`} style={track(current && player.duration ? player.time / player.duration : 0)}
      />
      <button type="button" aria-label={player.muted ? say(['Unmute', 'تشغيل الصوت']) : say(['Mute', 'كتم الصوت'])} onClick={player.toggleMute} className={`${CTL} max-sm:hidden`}>
        {player.muted || player.volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>
      <input type="range" dir="ltr" min={0} max={1} step={0.05} value={player.muted ? 0 : player.volume} aria-label={say(['Volume', 'مستوى الصوت'])} onChange={(e) => player.setVolume(Number(e.target.value))} className={`hidden h-1.5 w-20 cursor-pointer appearance-none rounded-full md:block ${THUMB}`} style={track(player.muted ? 0 : player.volume)} />
      {toggleFull && (view === 'overview' || view === 'learn') && (
        <button type="button" aria-label={say(['Full screen', 'ملء الشاشة'])} title={say(['Full screen', 'ملء الشاشة'])} onClick={toggleFull} className={CTL}>
          <FullIcon className="h-5 w-5" />
        </button>
      )}
    </div>
  );
  const problem = !reciter && reciters.length > 0
    ? say(['We do not have a recording of this riwāyah yet.', 'ليس لدينا تسجيل لهذه الرواية بعد.'])
    : current && player.status === 'error'
      ? say(['This recitation could not be played. Please try another reciter.', 'تعذّر تشغيل هذه التلاوة. الرجاء تجربة قارئ آخر.'])
      : reciter && index && !follows
        ? say(['With this reciter, the ayahs of this surah are not followed: the recording plays from its beginning.', 'لا تُتابَع آيات هذه السورة مع هذا القارئ: يبدأ التسجيل من أوله.'])
        : null;
  const problemLine = problem && <p role="status" className="bg-[#071723] px-5 pb-3 text-sm text-[#F5D27A]">{problem}</p>;
  const reciterButton = (
    <button type="button" disabled={!reciter} onClick={() => setPicking(true)} aria-label={say(['Choose a reciter', 'اختر قارئًا'])} className="flex min-w-0 items-center gap-2.5 rounded-full border border-white/20 bg-[#0B1A26] py-1 pe-4 ps-1 text-[15px] text-white hover:border-[#D4AF6A]/70 disabled:opacity-50">
      <ReciterAvatar reciter={reciter} className="h-9 w-9 shrink-0 rounded-full border-2 border-[#D4AF6A]/60" />
      <span className="min-w-0 max-w-[230px] truncate text-start font-medium">{reciter ? (ar ? reciter.name : reciter.englishName) : say(['No recording yet', 'لا يوجد تسجيل بعد'])}</span>
      <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
    </button>
  );
  const pill = (
    <div className="relative mx-auto flex w-fit max-w-full items-center gap-1 rounded-full border border-[#E0B44C]/80 bg-[#071723] px-2 py-1 shadow-[0_0_18px_rgba(233,196,106,0.2)]">
      <button type="button" aria-label={say(['Previous ayah', 'الآية السابقة'])} onClick={() => step(-1)} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"><ChevronLeft className="h-5 w-5 text-[#FACC15]" /></button>
      <select aria-label={say(['Surah', 'السورة'])} value={place.surah} onChange={(e) => void go({ surah: Number(e.target.value), ayah: 1 })} className={`${SELECT} max-w-[190px]`}>
        {Array.from({ length: 114 }, (_, i) => <option key={i} value={i + 1}>{say([`Surah ${nameOf(i + 1)} (${i + 1})`, `سورة ${nameOf(i + 1)} (${digits(i + 1)})`])}</option>)}
      </select>
      <span aria-hidden="true">–</span>
      <select aria-label={say(['Ayah', 'الآية'])} value={ayah} onChange={(e) => void go({ ayah: Number(e.target.value), play: playing && follows ? player.mode : undefined })} className={SELECT}>
        {text.t.map((_, i) => <option key={i} value={i + 1}>{say([`Ayah ${i + 1}`, `الآية ${digits(i + 1)}`])}</option>)}
      </select>
      <button type="button" aria-label={say(['Next ayah', 'الآية التالية'])} onClick={() => step(1)} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"><ChevronRight className="h-5 w-5 text-[#FACC15]" /></button>
    </div>
  );

  const heading = say([`Qirāʾat ${reading.name[0]} – ${riwayah(narrator)}`, `قراءة ${reading.name[1]} – ${riwayah(narrator)}`]);
  const two = (n: number) => String(n).padStart(2, '0');
  const lessonHead = (
    <div className={`${BAR} px-4 py-3`}>
      <BookOpenText className="hidden h-12 w-12 shrink-0 text-[#FACC15] drop-shadow-[0_0_12px_rgba(250,204,21,0.45)] sm:block" strokeWidth={1.2} aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-[240px]">
        <h2 className={`text-xl font-bold text-white sm:text-2xl ${ar ? '' : 'font-serif'}`}>{heading}</h2>
        <p className="text-[15px] text-[#D5DCE6]">{say([`Lesson ${two(lessonNo + 1)}: ${lesson.title[0]}`, `الدرس ${digits(lessonNo + 1)}: ${lesson.title[1]}`])}</p>
      </div>
      <div className="flex items-center gap-2 text-white">
        <button type="button" aria-label={say(['Previous lesson', 'الدرس السابق'])} disabled={lessonNo === 0} onClick={() => openLesson(lessonNo - 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/8 hover:border-[#34D399] disabled:opacity-30"><ChevronLeft className="h-5 w-5" /></button>
        <span className="text-[15px] tabular-nums">{say([`Lesson ${lessonNo + 1} of ${total}`, `الدرس ${digits(lessonNo + 1)} من ${digits(total)}`])}</span>
        <button type="button" aria-label={say(['Next lesson', 'الدرس التالي'])} disabled={lessonNo === total - 1} onClick={() => openLesson(lessonNo + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/8 hover:border-[#34D399] disabled:opacity-30"><ChevronRight className="h-5 w-5" /></button>
      </div>
    </div>
  );

  const ayahCard = (
    <section ref={card} aria-label={heading} className={`relative flex flex-1 flex-col border-2 border-[#E0B44C]/80 bg-[radial-gradient(ellipse_at_50%_0%,#0E2A35,#04101A_75%)] shadow-[0_0_30px_rgba(233,196,106,0.16)] ${full ? 'overflow-y-auto' : 'overflow-hidden rounded-[22px]'}`}>
      <img src={corner} alt="" aria-hidden="true" className="pointer-events-none absolute -end-px -top-px w-[64px] rtl:-scale-x-100 sm:w-[110px]" />
      <img src={corner} alt="" aria-hidden="true" className="pointer-events-none absolute -start-px -top-px w-[64px] -scale-x-100 rtl:scale-x-100 sm:w-[110px]" />
      <div className="px-3 pt-4 max-sm:pt-14">{pill}</div>
      <div tabIndex={0} role="region" aria-label={say(['Ayah', 'الآية'])} className={`relative flex min-h-[170px] flex-1 flex-col overflow-y-auto px-5 py-4 outline-none focus-visible:ring-1 focus-visible:ring-[#E9C46A]/60 sm:px-12 ${full ? '' : 'max-h-[280px]'} ${SCROLL}`}>
        <div lang="ar" dir="rtl" className="my-auto text-center font-quran">
          {opening && <p className="mb-1 text-xl leading-[2] text-[#F5E6BE] sm:text-2xl">{bismillah}</p>}
          <p className={`leading-[2.05] transition-colors ${size} ${playing && follows ? 'text-[#FACC15] [text-shadow:0_0_18px_rgba(250,204,21,0.3)]' : 'text-[#F5F1E8]'}`}>
            {words} <span className="whitespace-nowrap text-[0.62em] text-[#E9C46A]">﴿{arabicNumber(ayah)}﴾</span>
          </p>
        </div>
      </div>
      {own && (ayah !== hafsFrom || hafsFrom !== hafsTo) && (
        <p className="px-5 pb-2 text-center text-xs text-[#9FB0C2]">
          {say([`This riwāyah numbers its ayahs in its own way: ayah ${refOf} here is ${place.surah}:${hafsFrom}${hafsTo > hafsFrom ? `–${hafsTo}` : ''} in Ḥafṣ.`, `لهذه الرواية عدّ خاص للآيات: الآية ${refOf} هنا هي ${digits(place.surah)}:${digits(hafsFrom)}${hafsTo > hafsFrom ? `–${digits(hafsTo)}` : ''} في رواية حفص.`])}
        </p>
      )}
      <div className="grid gap-3 px-3 pb-4 sm:grid-cols-2 sm:px-6">
        {reading.narrators.map((n) => {
          const on = n === narrator;
          const live = on && playing;
          const has = recordings(n).length > 0;
          return (
            <div key={n.id} className={`flex items-center gap-3 rounded-2xl border px-4 py-2.5 transition ${on ? ON : OFF}`}>
              <Headphones className="h-7 w-7 shrink-0" aria-hidden="true" />
              <button type="button" aria-pressed={on} onClick={() => choose(n, playing && has ? player.mode : undefined)} className="min-w-0 flex-1 text-start leading-tight">
                <span className="block text-base font-semibold">{riwayah(n)}</span>
                <span className="block text-[13px] opacity-85">{has || !reciters.length ? from(n) : say(['No recording yet', 'لا يوجد تسجيل بعد'])}</span>
              </button>
              {has && (
                <button type="button" aria-label={live ? say([`Pause ${n.name[0]}`, `إيقاف ${n.name[1]}`]) : say([`Listen to ${n.name[0]}`, `استمع إلى ${n.name[1]}`])} onClick={() => (on ? toggle() : choose(n, 'on'))} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-white hover:scale-105 ${on ? GREEN : 'border-white/70'}`}>
                  {live ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4 translate-x-[6%]" fill="currentColor" />}
                </button>
              )}
            </div>
          );
        })}
        <div className="flex justify-center sm:col-span-2">{reciterButton}</div>
      </div>
      {bar}
      {problemLine}
    </section>
  );

  const lessonDone = done.includes(lessonNo);
  const tabPanel = (
    <section className="flex flex-col rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-3">
      <div role="tablist" aria-label={say(['About this ayah', 'عن هذه الآية'])} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`flex h-11 flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3 text-[15px] font-medium ${tab === t.key ? ON : OFF}`}>
            <t.icon className="h-5 w-5" aria-hidden="true" /> {say(t.label)}
          </button>
        ))}
      </div>
      <div role="tabpanel" className={`mt-2 h-[210px] overflow-y-auto rounded-xl border border-white/10 bg-[#0B1F2A]/70 p-4 text-[15px] leading-relaxed text-[#E9EEF3] max-sm:h-auto max-sm:max-h-[60vh] ${SCROLL}`}>{tabs[tab]()}</div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="text-sm text-[#C8D2DC]">{say(MODULES[lesson.module])}</p>
        <button type="button" aria-pressed={lessonDone} onClick={() => finish(lessonNo)} className={`flex h-10 items-center gap-2 rounded-xl border px-4 text-[15px] font-semibold ${lessonDone ? ON : GREEN}`}>
          {lessonDone ? <CircleCheck className="h-5 w-5" aria-hidden="true" /> : <Check className="h-5 w-5" aria-hidden="true" />} {lessonDone ? say(['Lesson completed', 'اكتمل الدرس']) : say(['Mark lesson as completed', 'أكملت هذا الدرس'])}
        </button>
      </div>
    </section>
  );
  const lessonText = lesson.view === view && lesson.text.length > 0 && (
    <Panel title={say(lesson.title)} icon={GraduationCap} right={<button type="button" aria-pressed={lessonDone} onClick={() => finish(lessonNo)} className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold ${lessonDone ? ON : GREEN}`}><Check className="h-4 w-4" aria-hidden="true" /> {lessonDone ? say(['Completed', 'مكتمل']) : say(['Mark as completed', 'أكملته'])}</button>}>
      {lesson.text.map((t) => <p key={t[0]} className="mt-1.5 text-base leading-relaxed text-[#E9EEF3]">{say(t)}</p>)}
    </Panel>
  );
  /** For the views without the ayah card: what is playing, with its controls. */
  const dock = (
    <section aria-label={say(['Player', 'المشغّل'])} className="mt-auto overflow-hidden rounded-2xl border border-[#E0B44C]/50">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#071723] px-4 py-2">
        <p className="text-[15px] font-medium text-white">{riwayah(narrator)} · {say([`Surah ${nameOf(place.surah)}`, `سورة ${nameOf(place.surah)}`])} <bdi className="tabular-nums">{refOf}</bdi></p>
        {reciterButton}
      </div>
      {bar}
      {problemLine}
    </section>
  );

  const views: Record<string, () => ReactNode> = {
    overview: () => (
      <>
        {lessonHead}
        {ayahCard}
        {tabPanel}
      </>
    ),
    learn: () => (
      <>
        {lessonText}
        {ayahCard}
        <Panel title={say(['Practise this ayah', 'تدرّب على هذه الآية'])} icon={Mic}>
          <ol className="mb-3 grid gap-2 text-[15px] text-[#E9EEF3] sm:grid-cols-3">
            {([['1. Listen with “Repeat ayah”', '١. استمع مع «تكرار الآية»'], ['2. Recite along quietly', '٢. ردّد مع القارئ'], ['3. Record and compare', '٣. سجّل وقارن']] as Two[]).map((t) => <li key={t[0]} className="rounded-xl border border-white/10 bg-white/4 px-3 py-2">{say(t)}</li>)}
          </ol>
          <div className="mb-3 flex flex-wrap gap-2">
            {[0.75, 1].map((r) => (
              <button key={r} type="button" disabled={!reciter || !follows} onClick={() => { player.setRate(r); void go({ play: 'repeat' }); }} className={`flex h-10 items-center gap-2 rounded-lg border px-3 text-sm disabled:opacity-40 ${repeatOn && player.rate === r && playing ? ON : OFF}`}>
                <Repeat className="h-4 w-4" aria-hidden="true" /> {r === 1 ? say(['Repeat ayah', 'تكرار الآية']) : say(['Repeat slowly (0.75×)', 'تكرار ببطء (0.75×)'])}
              </button>
            ))}
          </div>
          <Practice say={say} onStart={player.pause} />
        </Panel>
      </>
    ),
    ten: () => (
      <>
        <Panel title={say(["The ten readers and their narrators", 'القرّاء العشرة ورواتهم'])} icon={BookOpen} className="flex-1">
          <ul className="grid gap-3 md:grid-cols-2">
            {READINGS.map((r, i) => (
              <li key={r.id} className={`rounded-xl border p-3.5 ${r === reading ? 'border-[#34D399]/70 bg-[#10B981]/12' : 'border-white/10 bg-white/4'}`}>
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 tabular-nums">{digits(i + 1)}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-white">{say([`Qirāʾat ${r.name[0]}`, `قراءة ${r.name[1]}`])}</h3>
                    <p className="text-sm text-[#C8D2DC]">{say(r.full)} · {say(r.city)} · {year(r.died)}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {r.narrators.map((n) => (
                        <button key={n.id} type="button" onClick={() => { void go({ narrator: n, play: recordings(n).length ? 'on' : undefined }); }} className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm ${n === narrator ? ON : OFF}`}>
                          {recordings(n).length ? <Play className="h-3.5 w-3.5 text-[#6EE7B7]" fill="currentColor" aria-hidden="true" /> : null} {say(n.name)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        {dock}
      </>
    ),
    riwayat: () => (
      <>
        {lessonText}
        <Panel title={say(['The twenty riwāyāt', 'الروايات العشرون'])} icon={Network} className="flex-1">
          <div className={`overflow-x-auto ${SCROLL}`}>
            <table className="w-full min-w-[560px] text-start text-[15px]">
              <thead>
                <tr className="border-b border-white/15 text-[#E9C46A]">
                  {([['Narrator', 'الراوي'], ['Reading of', 'القراءة'], ['Died', 'الوفاة'], ['Text', 'النص'], ['Recordings', 'التسجيلات']] as Two[]).map((t) => <th key={t[0]} className="px-2 py-2 text-start font-semibold">{say(t)}</th>)}
                </tr>
              </thead>
              <tbody>
                {NARRATORS.map((n) => {
                  const count = recordings(n).length;
                  return (
                    <tr key={n.id} className={`border-b border-white/8 ${n === narrator ? 'bg-[#10B981]/15' : ''}`}>
                      <th scope="row" className="px-2 py-1.5 text-start font-medium text-white">
                        <button type="button" onClick={() => void go({ narrator: n })} className="text-start hover:text-[#6EE7B7]">{say(n.name)}</button>
                      </th>
                      <td className="px-2 text-[#D5DCE6]">{say(readingOf(n).name)}</td>
                      <td className="whitespace-nowrap px-2 tabular-nums text-[#D5DCE6]">{say([`${n.died[0]} AH`, `${digits(n.died[0])} هـ`])}</td>
                      <td className="px-2">{hasText(n) ? <Check className="h-5 w-5 text-[#34D399]" aria-label={say(['Available', 'متوفر'])} /> : <span className="text-[#9FB0C2]">—</span>}</td>
                      <td className="px-2">
                        {count ? (
                          <button type="button" aria-label={say([`Listen to ${n.name[0]}`, `استمع إلى ${n.name[1]}`])} onClick={() => void go({ narrator: n, play: 'on' })} className="flex items-center gap-2 rounded-lg border border-[#34D399]/50 bg-[#10B981]/15 px-2.5 py-1 text-sm text-white hover:border-[#34D399]">
                            <Play className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" /> {digits(count)}
                          </button>
                        ) : <span className="text-[#9FB0C2]">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
        {dock}
      </>
    ),
    comparison: () => (
      <>
        {lessonText}
        <Panel title={say(['The same ayah in eight narrations', 'الآية نفسها بثماني روايات'])} icon={Scale} className="flex-1">
          <div className="mb-3">{pill}</div>
          {compared?.surah !== place.surah ? <Loading /> : (
            <ul className="divide-y divide-white/10">
              {COMPARED.map((n, k) => {
                const t = compared.texts[k];
                const at = t.h.flatMap(([a, b], i) => (hafsFrom <= b && hafsTo >= a ? [i + 1] : []));
                const live = n === narrator && playing;
                return (
                  <li key={n.id} className={`flex items-center gap-3 rounded-lg px-2 py-2 ${n === narrator ? 'bg-[#10B981]/12' : ''}`}>
                    <button type="button" aria-label={live ? say([`Pause ${n.name[0]}`, `إيقاف ${n.name[1]}`]) : say([`Listen to ${n.name[0]}`, `استمع إلى ${n.name[1]}`])} disabled={!recordings(n).length} onClick={() => (live ? player.pause() : void go({ narrator: n, hafs: hafsFrom, play: 'one' }))} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 ${GREEN} disabled:opacity-30`}>
                      {live ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4 translate-x-[6%]" fill="currentColor" />}
                    </button>
                    <div className="w-[104px] shrink-0 leading-tight">
                      <span className="block text-[15px] font-semibold text-white">{say(n.name)}</span>
                      <span className="block text-xs text-[#9FB0C2]">{from(n)}</span>
                    </div>
                    <p lang="ar" dir="rtl" className={`min-w-0 flex-1 font-quran leading-[2] ${words.length > 170 ? 'text-lg' : 'text-xl sm:text-2xl'} ${live ? 'text-[#FACC15]' : 'text-[#F5F1E8]'}`}>
                      {at.map((i) => <span key={i}>{t.t[i - 1]} <span className="text-[0.65em] text-[#E9C46A]">﴿{arabicNumber(i)}﴾</span> </span>)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title={say(['What is read differently', 'ما يُقرأ على أوجه'])} icon={ArrowLeftRight}>{tabs.differences()}</Panel>
        {dock}
      </>
    ),
    reciters: () => (
      <>
        <Panel title={say(['Reciters of each riwāyah', 'قرّاء كل رواية'])} icon={Mic} className="flex-1">
          <div className="mb-3 flex flex-wrap gap-2">
            {NARRATORS.filter((n, i) => recordings(n).length && NARRATORS.findIndex((x) => x.key === n.key) === i).map((n) => (
              <button key={n.id} type="button" aria-pressed={n.key === narrator.key} onClick={() => void go({ narrator: n })} className={`rounded-full border px-3 py-1.5 text-sm ${n.key === narrator.key ? ON : OFF}`}>
                {say(n.name)}{n.id === 'duri' || n.id === 'durikisai' ? ` ${from(n)}` : n.id === 'ruways' ? say([' & Rawḥ', ' وروح']) : ''} <span className="tabular-nums opacity-80">({digits(recordings(n).length)})</span>
              </button>
            ))}
          </div>
          {recordings(narrator).length === 0 && <p className="text-[#C8D2DC]">{say(['We do not have a recording of this riwāyah yet. Choose another above.', 'ليس لدينا تسجيل لهذه الرواية بعد. اختر رواية أخرى أعلاه.'])}</p>}
          <ul className={`grid max-h-[560px] gap-2 overflow-y-auto sm:grid-cols-2 ${SCROLL}`}>
            {recordings(narrator).map((r) => {
              const here = r.identifier === reciter?.identifier;
              const live = here && playing;
              const n = index?.times[r.identifier]?.length;
              return (
                <li key={r.identifier}>
                  <button
                    type="button" aria-pressed={here}
                    onClick={() => {
                      if (live) return player.pause();
                      setChosen((c) => ({ ...c, [narrator.key!]: r.identifier }));
                      void go({ reciter: r, play: 'on' });
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start ${here ? ON : OFF}`}
                  >
                    <ReciterAvatar reciter={r} className="h-11 w-11 shrink-0 rounded-full border border-[#D4AF6A]/60" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-white">{ar ? r.name : r.englishName}</span>
                      <span className="block text-xs text-[#C8D2DC]">{narrator.key === 'hafs' ? say(['Followed ayah by ayah', 'متابعة آية بآية']) : n ? say([`Followed ayah by ayah in ${n} surahs`, `متابعة آية بآية في ${digits(n)} سورة`]) : say(['Audio only', 'صوت فقط'])}</span>
                    </span>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 ${GREEN}`}>{live ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4 translate-x-[6%]" fill="currentColor" />}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
        {dock}
      </>
    ),
    resources: () => (
      <>
        <Panel title={say(['Trusted references', 'مراجع موثوقة'])} icon={BookOpenText} className="flex-1">
          <ul className="grid gap-3 md:grid-cols-2">
            {RESOURCES.map((r) => (
              <li key={r.url}>
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex h-full items-start gap-3 rounded-xl border border-white/10 bg-white/4 p-4 hover:border-[#34D399]/70">
                  <FileText className="h-7 w-7 shrink-0 text-[#E9C46A]" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold text-white">{say(r.title)}</span>
                    <span className="mt-1 block text-[15px] leading-snug text-[#D5DCE6]">{say(r.text)}</span>
                    <span className="mt-1.5 block text-sm text-[#6EE7B7]">{say(r.lang)}</span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[#9FB0C2]" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm leading-relaxed text-[#C8D2DC]">{say(['These links open other websites. A reading is learned from a qualified teacher; use these to support your study.', 'تفتح هذه الروابط مواقع أخرى. وتُؤخذ القراءة بالتلقي عن شيخ متقن، وهذه المراجع تعين على الدراسة.'])}</p>
        </Panel>
        {dock}
      </>
    ),
    progress: () => (
      <Panel title={say(['My lessons', 'دروسي'])} icon={TrendingUp} className="flex-1" right={done.length > 0 && <button type="button" onClick={() => setProgress({ done: [], lesson: 0 })} className="text-sm text-[#C8D2DC] hover:text-white hover:underline">{say(['Start over', 'البدء من جديد'])}</button>}>
        <div className="gap-6 md:columns-2">
        {MODULES.map((m, k) => (
          <div key={m[0]} className="mb-4 break-inside-avoid">
            <h3 className="mb-1 text-[15px] font-semibold text-[#F5D27A]">{digits(k + 1)}. {say(m)}</h3>
            <ul>
              {LESSONS.map((l, i) => l.module === k && (
                <li key={l.title[0]} className="flex items-center gap-3 border-b border-white/8 py-1">
                  <button type="button" role="checkbox" aria-checked={done.includes(i)} aria-label={say(l.title)} onClick={() => finish(i)} className="flex h-9 w-9 items-center justify-center">
                    {done.includes(i) ? <CircleCheck className="h-6 w-6 text-[#34D399]" /> : <Circle className="h-6 w-6 text-white/45" />}
                  </button>
                  <button type="button" onClick={() => openLesson(i)} className="flex-1 py-1.5 text-start text-[15px] text-[#E9EEF3] hover:text-white">{say(l.title)}</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        </div>
        <p className="text-sm text-[#9FB0C2]">{say(['Saved on this device only.', 'محفوظ على هذا الجهاز فقط.'])}</p>
      </Panel>
    ),
  };

  const ARC = 2 * Math.PI * 52 * 0.6;
  const cards: { to: string; title: Two; text: Two; icon: LucideIcon; end: LucideIcon; look: string }[] = [
    { to: 'comparison', title: ['Listen & Compare', 'استمع وقارن'], text: ['Hear the same ayah in different Qira’at and notice the differences.', 'استمع إلى الآية نفسها بقراءات مختلفة ولاحظ الفروق.'], icon: Headphones, end: AudioLines, look: 'border-[#8B7CF6]/70 from-[#3B2F7A] to-[#171A3E] [--c:#A99BFF]' },
    { to: 'learn', title: ['Practice Recitation', 'تدرّب على التلاوة'], text: ['Read and practice with guided audio in your selected Qira’ah.', 'اقرأ وتدرّب مع التلاوة الصوتية في القراءة التي اخترتها.'], icon: BookOpen, end: Mic, look: 'border-[#34D399]/70 from-[#0E5A3C] to-[#08291F] [--c:#6EE7B7]' },
    { to: 'resources', title: ['Reference Materials', 'المراجع'], text: ['Trusted books, sites and recordings on the Qira’at.', 'كتب ومواقع وتسجيلات موثوقة في القراءات.'], icon: FileText, end: Download, look: 'border-[#60A5FA]/70 from-[#12406F] to-[#0A1F3A] [--c:#93C5FD]' },
  ];

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner crumb="Qira'at Learning" en={['Qira’at', 'Learning']} ar={['تعلّم', 'القراءات']} subtitle="Learn the authentic Qira'at of the Holy Quran, their readers, methods and beautiful recitation styles." />
      <TileRow tiles={TILES} value={view} onChange={setView} label="Qira'at" wide />

      <div data-no-translate>
        <Board
          left={
            <ListPanel title={say(['The 10 Canonical Qira’at', 'القراءات العشر المتواترة'])} icon={BookOpen}>
              <ol className="flex flex-col lg:min-h-full">
                {READINGS.map((r, i) => {
                  const here = r === reading;
                  return (
                    <li key={r.id} className="flex flex-1 items-center border-b border-white/8 py-0.5 last:border-0">
                      <button type="button" aria-current={here || undefined} onClick={() => { choose(r.narrators.find(hasText) ?? r.narrators.find((n) => n.key) ?? r.narrators[0]); toMiddle(); }} className={`flex w-full items-center gap-3 rounded-xl border px-2 py-1.5 text-start transition ${here ? ON : 'border-transparent hover:bg-white/5'}`}>
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full tabular-nums text-white ${here ? 'border-2 border-[#34D399]' : 'bg-white/12'}`}>{digits(i + 1)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[15px] font-medium text-white">{say([`Qirāʾat ${r.name[0]}`, `قراءة ${r.name[1]}`])}</span>
                            {!ar && <span lang="ar" dir="rtl" className="shrink-0 font-quran text-[15px] leading-none text-[#F5E6BE]">{r.name[1]}</span>}
                          </span>
                          <span className="block truncate text-[12.5px] leading-snug tracking-tight text-[#C8D2DC]">{say([`2 Riwāyāt (${r.narrators.map((n) => n.name[0]).join(', ')})`, `روايتان (${r.narrators.map((n) => n.name[1]).join('، ')})`])}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#C8D2DC]" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </ListPanel>
          }
          right={
            <>
              <Panel title={say(['Your Learning Progress', 'تقدّمك في التعلّم'])} icon={Target}>
                <div className="flex items-center gap-4">
                  <div className="relative h-[118px] w-[130px] shrink-0" role="img" aria-label={`${percent}%`}>
                    <svg viewBox="0 0 120 106" className="h-full w-full" aria-hidden="true">
                      {[['rgba(255,255,255,0.16)', 1], ['#22C55E', done.length / total]].map(([c, part]) => (
                        <circle key={String(c)} cx="60" cy="60" r="52" fill="none" stroke={String(c)} strokeWidth="10" strokeLinecap={Number(part) ? 'round' : 'butt'} strokeDasharray={`${Number(part) * ARC} 999`} transform="rotate(162 60 60)" />
                      ))}
                    </svg>
                    <span className="absolute inset-0 flex flex-col items-center justify-center pt-3">
                      <span className="text-2xl font-bold tabular-nums text-white">{digits(percent)}%</span>
                      <span className="text-xs tabular-nums text-[#C8D2DC]">{say([`${done.length} / ${total} Lessons`, `${digits(done.length)} / ${digits(total)} درسًا`])}</span>
                    </span>
                  </div>
                  <dl className="min-w-0 flex-1 space-y-2.5 text-sm">
                    {([
                      [CircleCheck, ['Completed', 'مكتمل'], done.length, 'text-[#34D399]'],
                      [CirclePlay, ['In Progress', 'قيد التعلّم'], done.includes(lessonNo) ? 0 : 1, 'text-white'],
                      [Circle, ['Remaining', 'المتبقي'], total - done.length - (done.includes(lessonNo) ? 0 : 1), 'text-white'],
                    ] as [LucideIcon, Two, number, string][]).map(([Icon, t, n, c]) => (
                      <div key={t[0]} className="flex items-center gap-2">
                        <Icon className={`h-5 w-5 shrink-0 ${c}`} aria-hidden="true" />
                        <dt className="flex-1 whitespace-nowrap text-[#E3E8EE]">{say(t)}</dt>
                        <dd className="tabular-nums text-white">{digits(n)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <button type="button" onClick={() => openLesson(nextLesson === -1 ? 0 : done.includes(lessonNo) ? nextLesson : lessonNo)} className={`mt-3 flex w-full items-center justify-center gap-2.5 rounded-xl border py-2.5 text-base font-semibold ${GREEN}`}>
                  <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" /> {say(['Continue Learning', 'متابعة التعلّم'])}
                </button>
              </Panel>
              <Panel title={say(['Learning Modules', 'وحدات التعلّم'])} icon={GraduationCap} className="flex flex-col">
                <ol className="flex flex-1 flex-col">
                  {MODULES.map((m, k) => {
                    const all = LESSONS.flatMap((l, i) => (l.module === k ? [i] : []));
                    const n = all.filter((i) => done.includes(i)).length;
                    const here = lesson.module === k;
                    return (
                      <li key={m[0]} className="flex flex-1 items-center border-b border-white/8 py-1 last:border-0">
                        <button type="button" aria-current={here || undefined} onClick={() => openLesson(all.find((i) => !done.includes(i)) ?? all[0])} className={`flex w-full items-center gap-3 rounded-xl px-2 py-3 text-start hover:bg-white/5 ${here ? 'bg-[#10B981]/15' : ''}`}>
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/12 text-sm tabular-nums text-white">{digits(k + 1)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] leading-snug text-[#E9EEF3]">{say(m)}</span>
                            <span className="block text-xs text-[#9FB0C2]">{say([`${n} of ${all.length} ${all.length === 1 ? 'lesson' : 'lessons'}`, `${digits(n)} من ${digits(all.length)}`])}</span>
                          </span>
                          {n === all.length ? <CircleCheck className="h-5 w-5 shrink-0 text-[#34D399]" aria-label={say(['Completed', 'مكتمل'])} /> : <ChevronRight className="h-4 w-4 shrink-0 text-[#C8D2DC]" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </Panel>
            </>
          }
          foot={
            <>
              <div className="grid gap-4 md:grid-cols-3">
                {cards.map((c) => (
                  <button key={c.to} type="button" onClick={() => { setView(c.to); window.setTimeout(toMiddle, 50); }} className={`flex items-center gap-4 rounded-2xl border bg-gradient-to-br px-5 py-4 text-start transition hover:brightness-125 ${c.look}`}>
                    <c.icon className="h-12 w-12 shrink-0 text-white" strokeWidth={1.4} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-lg font-semibold text-white">{say(c.title)} <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
                      <span className="mt-0.5 block text-[15px] leading-snug text-[#E3E8EE]">{say(c.text)}</span>
                    </span>
                    <c.end className="h-10 w-10 shrink-0 text-[var(--c)]" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                ))}
              </div>
              <p className="mt-4">
                {say(['Texts of the narrations and their differences from Ḥafṣ: ', 'نصوص الروايات والفروق بينها وبين رواية حفص: '])}
                <a href="https://qurani.ai" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">Qurani.ai</a>. {say(['Recordings and ayah times: ', 'التسجيلات وتوقيت الآيات: '])}
                <a href="https://mp3quran.net" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">MP3Quran.net</a>. {say(['Dates of the readers: ', 'تواريخ القرّاء: '])}
                <a href="https://en.wikipedia.org/wiki/Qira%27at" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">Wikipedia</a>. {say(['Your progress, notes and recordings stay on this device.', 'يبقى تقدّمك وملاحظاتك وتسجيلاتك على هذا الجهاز.'])}
              </p>
            </>
          }
        >
          <div ref={middle} className="-mb-4 scroll-mt-24" />
          {failed && <Failed message={say(['Could not load these ayahs.', 'تعذّر تحميل هذه الآيات.'])} retry={() => void go({})} />}
          {views[view]()}
        </Board>
      </div>
      {picking && (
        <ReciterPickerModal
          reciters={recordings(narrator)} selectedId={reciter?.identifier ?? ''} onClose={() => setPicking(false)}
          onSelect={(id) => {
            const r = reciters.find((x) => x.identifier === id);
            setChosen((c) => ({ ...c, [narrator.key!]: id }));
            if (r) void go({ reciter: r, play: playing ? player.mode : undefined });
            if (!playing) player.pause();
          }}
        />
      )}
    </PageShell>
  );
}
