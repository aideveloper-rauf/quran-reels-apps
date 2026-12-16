/**
 * Manzil (design 16), Qira'at (design 02), Quiz (design 14) and Kids (design 15).
 * Quran text always comes from our verified edition; translations from the reader's sources.
 * Narration groups come from the reciter catalogue; quiz questions are built from real data
 * (the 99 Names and the surah list), never invented.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AudioLines, BookOpen, Loader2, Pause, Play, CheckCircle2, Circle, GraduationCap, Headphones, Layers, RotateCcw, Shield, Sparkles, Star, Trophy, XCircle } from 'lucide-react';
import type { QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { api, pickRecording } from '../services/api.ts';
import { listenStorage } from '../components/listen/listenData.ts';
import { usePassage } from '../components/listen/ReaderPanel.tsx';
import { CONTAINER, Failed, GoldFrame, ListButton, Loading, PageHero, PageShell, Panel, SourceNote, TileRow, todayKey, useContent, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';

function useSurahs() {
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
  }, []);
  return surahs;
}

// =====================================================================
// Manzil
// =====================================================================
const MANZIL: { surah: number; from: number; to: number }[] = [
  { surah: 1, from: 1, to: 7 }, { surah: 2, from: 1, to: 5 }, { surah: 2, from: 163, to: 164 }, { surah: 2, from: 255, to: 257 }, { surah: 2, from: 284, to: 286 },
  { surah: 3, from: 18, to: 18 }, { surah: 3, from: 26, to: 27 }, { surah: 7, from: 54, to: 56 }, { surah: 17, from: 110, to: 111 }, { surah: 23, from: 115, to: 118 },
  { surah: 37, from: 1, to: 11 }, { surah: 55, from: 33, to: 40 }, { surah: 59, from: 21, to: 24 }, { surah: 72, from: 1, to: 4 }, { surah: 109, from: 1, to: 6 },
  { surah: 112, from: 1, to: 4 }, { surah: 113, from: 1, to: 5 }, { surah: 114, from: 1, to: 6 },
];
const partKey = (p: (typeof MANZIL)[number]) => `${p.surah}:${p.from}-${p.to}`;

function ManzilPart({ part, name, translation }: { part: (typeof MANZIL)[number]; name: string; translation: string }) {
  const [ayahs, setAyahs] = useState<QuranAyah[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { map } = usePassage(part.surah, translation);
  useEffect(() => {
    api
      .getSurahAyahs(part.surah)
      .then((r) => setAyahs(r.ayahs.filter((a) => a.ayahNumber >= part.from && a.ayahNumber <= part.to)))
      .catch(() => setError('Could not load these ayahs.'));
  }, [part]);
  return (
    <GoldFrame>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-[#F5D27A]">
          {name} · {part.surah}:{part.from}
          {part.to !== part.from ? `–${part.to}` : ''}
        </h3>
        <Link to={`/quran/${part.surah}?ayah=${part.from}`} className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/60 bg-[#10B981]/20 px-3 py-1 text-sm text-white hover:bg-[#10B981]/30">
          <Headphones className="h-4 w-4" aria-hidden="true" /> Listen
        </Link>
      </div>
      {error && <p className="text-sm text-rose-200">{error}</p>}
      {!ayahs && !error && <Loading />}
      {ayahs?.map((a) => (
        <div key={a.ayahNumber} className="border-t border-white/5 py-3 first:border-0 first:pt-0">
          <p lang="ar" dir="rtl" className="font-quran text-[24px] leading-[2.1] text-[#F5F1E8] sm:text-[28px]">
            {a.textCanonical} <span className="text-[0.7em] text-[#E9C46A]">﴿{a.ayahNumber.toLocaleString('ar-EG')}﴾</span>
          </p>
          {map?.get(a.ayahNumber) && <p className="mt-1 text-[15px] leading-relaxed text-[#C8D2DC]">{map.get(a.ayahNumber)}</p>}
        </div>
      ))}
    </GoldFrame>
  );
}

export function ManzilPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const surahs = useSurahs();
  const [done, setDone] = useLocalState<Record<string, string[]>>('qs.manzil.done', {});
  const today = done[todayKey()] ?? [];
  const [show, setShow] = useState<string>('all');
  const translation = listenStorage.prefs().translations[0] ?? 'en.sahih';
  useEffect(() => setPageSeo({ title: 'Manzil — Ayat for Protection and Healing | Quran Studio', description: 'The Manzil: a collection of ayat from the Quran recited for protection, with translation and recitation.', path: '/manzil' }), []);
  const nameOf = (n: number) => surahs.find((s) => s.surahNumber === n)?.nameTransliteration ?? `Surah ${n}`;
  const toggle = (k: string) => setDone((d) => ({ [todayKey()]: today.includes(k) ? today.filter((x) => x !== k) : [...today, k], ...Object.fromEntries(Object.entries(d).filter(([day]) => day !== todayKey()).slice(-30)) }));
  const parts = show === 'all' ? MANZIL : MANZIL.filter((p) => partKey(p) === show);

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Manzil" title="The" gold="Manzil" arabic="المنزل" subtitle="Ayat from the Quran that Muslims recite daily for protection and healing, with translation." icon={Shield} />
      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[300px_minmax(0,1fr)]`}>
        <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <Panel title="Today's Recitation" icon={CheckCircle2} right={<span className="text-sm text-[#C8D2DC]">{today.length} / {MANZIL.length}</span>}>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] rtl:bg-gradient-to-l" style={{ width: `${(today.length / MANZIL.length) * 100}%` }} />
            </div>
            <div className="mt-3 flex max-h-[520px] flex-col gap-1 overflow-y-auto pe-1">
              <ListButton active={show === 'all'} onClick={() => setShow('all')} icon={Layers} label="Whole Manzil" count={MANZIL.length} />
              {MANZIL.map((p) => {
                const k = partKey(p);
                return (
                  <div key={k} className="flex items-center gap-1">
                    <button type="button" aria-label={today.includes(k) ? 'Mark as not read' : 'Mark as read'} onClick={() => toggle(k)} className="p-1">
                      {today.includes(k) ? <CheckCircle2 className="h-5 w-5 text-[#34D399]" /> : <Circle className="h-5 w-5 text-white/30" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <ListButton active={show === k} onClick={() => setShow(k)} label={nameOf(p.surah)} sub={`${p.surah}:${p.from}${p.to !== p.from ? `–${p.to}` : ''}`} />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-[#9FB0C2]">Your progress is saved on this device only.</p>
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {parts.map((p) => (
            <ManzilPart key={partKey(p)} part={p} name={nameOf(p.surah)} translation={translation} />
          ))}
          <SourceNote sources={[]} extra="Arabic text: our verified Uthmani edition (Tanzil). Translation: the one chosen in the reader or the language menu." />
        </div>
      </div>
    </PageShell>
  );
}

// =====================================================================
// Qira'at
// =====================================================================
interface Reciter {
  identifier: string;
  englishName: string;
  name: string;
  narratorIdentifier?: string;
  syncReady?: boolean;
}
const NARRATIONS: Record<string, { label: string; arabic: string; qari: string; note: string }> = {
  hafs: { label: 'Hafs', arabic: 'حفص عن عاصم', qari: "Hafs, from 'Asim of Kufa", note: 'The most widely recited narration in the world today.' },
  shoba: { label: "Shu'bah", arabic: 'شعبة عن عاصم', qari: "Shu'bah, from 'Asim of Kufa", note: "The second narration of 'Asim's reading." },
  warsh: { label: 'Warsh', arabic: 'ورش عن نافع', qari: "Warsh, from Nafi' of Madinah", note: 'Common in North and West Africa.' },
  qaloon: { label: 'Qalun', arabic: 'قالون عن نافع', qari: "Qalun, from Nafi' of Madinah", note: 'Recited in Libya, Tunisia and parts of Africa.' },
  albazzi: { label: 'Al-Bazzi', arabic: 'البزي عن ابن كثير', qari: 'Al-Bazzi, from Ibn Kathir of Makkah', note: 'The reading of Makkah.' },
  qunbul: { label: 'Qunbul', arabic: 'قنبل عن ابن كثير', qari: 'Qunbul, from Ibn Kathir of Makkah', note: 'The second narration of Makkah.' },
  aldouri: { label: 'Ad-Duri', arabic: 'الدوري عن أبي عمرو', qari: "Ad-Duri, from Abu 'Amr of Basra", note: 'Recited in parts of Sudan and West Africa.' },
  kisai: { label: "Ad-Duri (al-Kisa'i)", arabic: 'الدوري عن الكسائي', qari: "Ad-Duri, from al-Kisa'i of Kufa", note: "One of the two narrations of al-Kisa'i." },
  khalaf: { label: 'Khalaf', arabic: 'خلف عن حمزة', qari: 'Khalaf, from Hamzah of Kufa', note: "One of the two narrations of Hamzah's reading." },
  ibndhakwan: { label: 'Ibn Dhakwan', arabic: 'ابن ذكوان عن ابن عامر', qari: "Ibn Dhakwan, from Ibn 'Amir of Damascus", note: 'The reading of Syria.' },
  yaqub: { label: "Ya'qub", arabic: 'رويس وروح عن يعقوب', qari: "Ruways and Rawh, from Ya'qub of Basra", note: 'One of the ten readings.' },
  alsoosi: { label: 'As-Susi', arabic: 'السوسي عن أبي عمرو', qari: "As-Susi, from Abu 'Amr of Basra", note: "The second narration of Abu 'Amr." },
};
const narrationOf = (r: Reciter) => (r.narratorIdentifier?.replace(/^quran-/, '') || r.identifier.split('.').pop() || 'hafs').toLowerCase();

export function QiraatPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [reciters, setReciters] = useState<Reciter[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  useEffect(() => setPageSeo({ title: "Qira'at — The Authentic Readings of the Quran | Quran Studio", description: "Listen to the Quran in different authentic narrations: Hafs, Warsh, Qalun, ad-Duri and more.", path: '/qiraat' }), []);
  useEffect(() => {
    fetch('/api/v1/discover/reciters?v=6')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { reciters: Reciter[] }) => setReciters(d.reciters))
      .catch(() => setError('The reciter list is not available right now.'));
  }, []);
  const groups = useMemo(() => {
    const m = new Map<string, Reciter[]>();
    for (const r of reciters ?? []) {
      const k = narrationOf(r);
      if (!NARRATIONS[k]) continue;
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return m;
  }, [reciters]);
  const keys = Object.keys(NARRATIONS).filter((k) => groups.has(k));
  const sel = keys.includes(params.get('n') ?? '') ? params.get('n')! : keys[0] ?? 'hafs';
  const info = NARRATIONS[sel];
  const tiles: Tile[] = keys.map((k) => ({ key: k, label: NARRATIONS[k].label, arabic: NARRATIONS[k].arabic, icon: AudioLines }));
  // In-page player: the chosen reciter plays here, no page change.
  const surahs = useSurahs();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [now, setNow] = useState<{ id: string; name: string } | null>(null);
  const [surah, setSurah] = useState(1);
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'paused' | 'error'>('idle');
  const [pos, setPos] = useState({ t: 0, d: 0 });
  const play = async (r: { identifier: string; englishName: string }, s = surah) => {
    const a = audioRef.current;
    if (!a) return;
    if (now?.id === r.identifier && s === surah && state !== 'error' && a.src) {
      if (a.paused) void a.play();
      else a.pause();
      return;
    }
    setNow({ id: r.identifier, name: r.englishName });
    setSurah(s);
    setState('loading');
    try {
      const res = await fetch(`/api/v1/discover/audio?reciter=${encodeURIComponent(r.identifier)}&surah=${s}&v=3`);
      const m = (await res.json()) as { surahAudioUrl?: string; ownAudioUrl?: string | null };
      if (!res.ok || !m.surahAudioUrl) throw new Error();
      const { url, fallback } = pickRecording(m);
      a.src = url!;
      await a.play().catch((e: DOMException) => {
        if (!fallback || e?.name === 'AbortError' || e?.name === 'NotAllowedError') throw e;
        a.src = fallback;
        return a.play();
      });
    } catch {
      setState('error');
    }
  };
  const fullReader = (id: string) => {
    listenStorage.savePrefs({ ...listenStorage.prefs(), reciter: id });
    navigate(`/listen/${surah}`);
  };
  const fmtT = (x: number) => (Number.isFinite(x) ? `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}` : '0:00');

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Qira'at" title="Qira'at" gold="Learning" arabic="القراءات" subtitle="The Quran was revealed with authentic readings, passed down by unbroken chains of reciters. Listen to them here." icon={AudioLines} />
      {tiles.length > 0 && <TileRow tiles={tiles} value={sel} onChange={(n) => setParams({ n }, { replace: true })} label="Narrations" />}
      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_360px]`}>
        <Panel title={`${info?.label ?? ''} narration`} icon={Headphones} right={<span className="text-sm text-[#C8D2DC]">{groups.get(sel)?.length ?? 0} reciters</span>}>
          {!reciters && !error && <Loading />}
          {error && <Failed message={error} />}
          {info && (
            <p className="mb-4 text-sm text-[#D5DCE6]">
              <span lang="ar" dir="rtl" className="font-quran text-lg text-[#F5D27A]">
                {info.arabic}
              </span>{' '}
              — {info.qari}. {info.note}
            </p>
          )}
          <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
            {(groups.get(sel) ?? []).map((r) => (
              <li key={r.identifier}>
                <button
                  type="button"
                  onClick={() => play(r)}
                  aria-label={`${now?.id === r.identifier && state === 'playing' ? 'Pause' : 'Play'} ${r.englishName}`}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start ${now?.id === r.identifier ? 'border-[#34D399]/80 bg-[#10B981]/15' : 'border-white/10 bg-white/[0.03] hover:border-[#34D399]/60'}`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-white">
                    {now?.id === r.identifier && state === 'loading' ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : now?.id === r.identifier && state === 'playing' ? (
                      <Pause className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-white">{r.englishName}</span>
                    <span lang="ar" dir="rtl" className="block truncate text-sm text-[#C8D2DC]">
                      {r.name}
                    </span>
                  </span>
                  {r.syncReady && <span className="shrink-0 rounded-full bg-[#E9C46A]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#F5D27A]">Highlight</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[#9FB0C2]">Recitations from MP3Quran.net. The written text in the reader follows the Hafs narration; for other narrations, listen to the audio.</p>
        </Panel>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <Panel title="Now Playing" icon={Headphones}>
            <audio
              ref={audioRef}
              preload="none"
              onPlay={() => setState('playing')}
              onPause={() => setState((st) => (st === 'loading' ? st : 'paused'))}
              onError={() => now && setState('error')}
              onTimeUpdate={(e) => setPos({ t: e.currentTarget.currentTime, d: e.currentTarget.duration })}
            />
            {now ? (
              <>
                <p className="font-semibold text-white">{now.name}</p>
                <p className="text-sm text-[#C8D2DC]">{info?.label} narration</p>
                <label className="mt-3 block text-xs font-semibold uppercase tracking-wider text-[#9FB0C2]" htmlFor="q-surah">
                  Surah
                </label>
                <select
                  id="q-surah"
                  value={surah}
                  onChange={(e) => {
                    const r = reciters?.find((x) => x.identifier === now.id);
                    if (r) void play(r, Number(e.target.value));
                  }}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#0A1626] px-3 py-2 text-sm text-white"
                >
                  {(surahs.length ? surahs : [{ surahNumber: 1, nameTransliteration: 'Al-Fatihah' } as QuranSurah]).map((x) => (
                    <option key={x.surahNumber} value={x.surahNumber}>
                      {x.surahNumber}. {x.nameTransliteration}
                    </option>
                  ))}
                </select>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    aria-label={state === 'playing' ? 'Pause' : 'Play'}
                    onClick={() => {
                      const a = audioRef.current;
                      if (a) a.paused ? void a.play() : a.pause();
                    }}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#34D399] to-[#059669] text-white shadow-[0_0_20px_rgba(16,185,129,0.45)]"
                  >
                    {state === 'loading' ? <Loader2 className="h-5 w-5 animate-spin" /> : state === 'playing' ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, pos.d || 0)}
                    step={0.5}
                    value={pos.t}
                    aria-label="Seek"
                    onChange={(e) => {
                      if (audioRef.current) audioRef.current.currentTime = Number(e.target.value);
                    }}
                    className="h-1.5 min-w-0 flex-1 accent-[#10B981]"
                  />
                  <span className="text-xs tabular-nums text-[#C8D2DC]">
                    {fmtT(pos.t)} / {fmtT(pos.d)}
                  </span>
                </div>
                {state === 'error' && <p className="mt-2 text-sm text-rose-200">This recitation could not be played. Please try another surah or reciter.</p>}
                <button type="button" onClick={() => fullReader(now.id)} className="mt-3 text-sm text-[#E9C46A] hover:underline">
                  Open in the full reader with the text →
                </button>
              </>
            ) : (
              <p className="text-sm text-[#9FB0C2]">Tap a reciter to listen here.</p>
            )}
          </Panel>
          <Panel title="The ten readings" icon={GraduationCap}>
            <p className="text-sm leading-relaxed text-[#D5DCE6]">
              Scholars recognise ten readings (qira'at), each named after a master reciter (qari), and each passed on through two main narrators (rawi). All are the Quran revealed to the Prophet ﷺ; they differ in pronunciation and some wording, never in
              meaning that contradicts.
            </p>
            <ul className="mt-3 flex flex-col gap-1 text-sm">
              {Object.entries(NARRATIONS).map(([k, n]) => (
                <li key={k} className="flex justify-between gap-2 rounded-lg px-2 py-1 text-[#D5DCE6]">
                  <span>{n.qari}</span>
                  <span className="shrink-0 text-[#9FB0C2]">{groups.get(k)?.length ?? 0}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
    </PageShell>
  );
}

// =====================================================================
// Quiz
// =====================================================================
interface Name {
  number: number;
  arabic: string;
  transliteration: string;
  english: string;
}
interface Question {
  prompt: string;
  arabic?: string;
  options: string[];
  answer: number;
  explain: string;
}
const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
function build<T>(pool: T[], n: number, make: (item: T, others: T[]) => Question): Question[] {
  return shuffle(pool)
    .slice(0, n)
    .map((it) => make(it, shuffle(pool.filter((x) => x !== it)).slice(0, 3)));
}
function withOptions(right: string, wrong: string[], q: Omit<Question, 'options' | 'answer'>): Question {
  const options = shuffle([right, ...wrong]);
  return { ...q, options, answer: options.indexOf(right) };
}

const QUIZZES: Tile[] = [
  { key: 'names', label: '99 Names', arabic: 'الأسماء الحسنى', icon: Sparkles },
  { key: 'surah-meaning', label: 'Surah Meanings', arabic: 'معاني السور', icon: BookOpen },
  { key: 'surah-number', label: 'Surah Order', arabic: 'ترتيب السور', icon: Layers },
  { key: 'ayahs', label: 'Ayah Count', arabic: 'عدد الآيات', icon: Star },
];

export function QuizPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const surahs = useSurahs();
  const names = useContent<{ names: Name[] }>('/names');
  const { lang } = useLang();
  // The meaning quizzes ask for English meanings: on the Arabic site only the Arabic-friendly quizzes are offered.
  const quizzes = lang === 'ar' ? QUIZZES.filter((x) => x.key === 'surah-number' || x.key === 'ayahs') : QUIZZES;
  const [kind, setKind] = useState(lang === 'ar' ? 'surah-number' : 'names');
  const [round, setRound] = useState(0);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useLocalState<Record<string, number>>('qs.quiz.best', {});
  useEffect(() => setPageSeo({ title: 'Islamic Quiz — Test your knowledge | Quran Studio', description: 'Free quizzes on the 99 Names of Allah and the surahs of the Quran.', path: '/competitions' }), []);

  const questions = useMemo<Question[]>(() => {
    if (kind === 'names') {
      const pool = names.data?.names ?? [];
      return pool.length ? build(pool, 10, (n, o) => withOptions(n.english, o.map((x) => x.english), { prompt: 'What does this Name of Allah mean?', arabic: `${n.arabic} — ${n.transliteration}`, explain: `${n.transliteration}: ${n.english}.` })) : [];
    }
    if (!surahs.length) return [];
    if (kind === 'surah-meaning') return build(surahs, 10, (s, o) => withOptions(s.nameEnglish, o.map((x) => x.nameEnglish), { prompt: `What does the name “${s.nameTransliteration}” mean?`, arabic: s.nameArabic, explain: `Surah ${s.surahNumber}, ${s.nameTransliteration}: “${s.nameEnglish}”.` }));
    if (kind === 'surah-number') return build(surahs, 10, (s, o) => withOptions(String(s.surahNumber), o.map((x) => String(x.surahNumber)), { prompt: `Which number is Surah ${s.nameTransliteration} in the Quran?`, arabic: s.nameArabic, explain: `${s.nameTransliteration} is surah number ${s.surahNumber}.` }));
    const pool = surahs.filter((s, idx, all) => all.findIndex((x) => x.ayahCount === s.ayahCount) === idx);
    return build(pool, 10, (s, o) => withOptions(String(s.ayahCount), o.map((x) => String(x.ayahCount)), { prompt: `How many ayahs are in Surah ${s.nameTransliteration}?`, arabic: s.nameArabic, explain: `${s.nameTransliteration} has ${s.ayahCount} ayahs.` }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, round, names.data, surahs]);

  const restart = (k = kind) => {
    setKind(k);
    setRound((r) => r + 1);
    setI(0);
    setPicked(null);
    setScore(0);
  };
  const q = questions[i];
  const finished = questions.length > 0 && i >= questions.length;
  useEffect(() => {
    if (finished && score > (best[kind] ?? 0)) setBest((b) => ({ ...b, [kind]: score }));
  }, [finished, score, kind, best, setBest]);

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Quiz" title="Islamic" gold="Quiz" arabic="المسابقات" subtitle="Test and grow your knowledge with short quizzes built from the Quran and the 99 Names." icon={Trophy} />
      <TileRow tiles={quizzes} value={kind} onChange={(k) => restart(k)} label="Quizzes" />
      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_320px]`}>
        <section className="rounded-2xl border border-[#D4AF6A]/30 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 sm:p-6">
          {!q && !finished && (names.loading || !surahs.length ? <Loading /> : names.error ? <Failed message={names.error} retry={names.retry} /> : null)}
          {q && !finished && (
            <>
              <div className="mb-3 flex items-center justify-between text-sm text-[#C8D2DC]">
                <span>
                  Question {i + 1} of {questions.length}
                </span>
                <span>Score: {score}</span>
              </div>
              <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-[#34D399]" style={{ width: `${(i / questions.length) * 100}%` }} />
              </div>
              <GoldFrame>
                <p className="text-center text-lg font-semibold text-white">{q.prompt}</p>
                {q.arabic && (
                  <p lang="ar" dir="rtl" className="mt-2 text-center font-quran text-3xl text-[#F5D27A]">
                    {q.arabic}
                  </p>
                )}
              </GoldFrame>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {q.options.map((o, k) => {
                  const state = picked === null ? '' : k === q.answer ? 'right' : k === picked ? 'wrong' : 'dim';
                  return (
                    <li key={o}>
                      <button
                        type="button"
                        disabled={picked !== null}
                        onClick={() => {
                          setPicked(k);
                          if (k === q.answer) setScore((s) => s + 1);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl border px-4 py-3 text-start text-[15px] transition ${
                          state === 'right' ? 'border-[#34D399] bg-[#10B981]/25 text-white' : state === 'wrong' ? 'border-rose-400 bg-rose-500/20 text-white' : state === 'dim' ? 'border-white/10 text-[#9FB0C2]' : 'border-white/15 bg-white/[0.03] text-white hover:border-[#D4AF6A]/60'
                        }`}
                      >
                        {state === 'right' && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" />}
                        {state === 'wrong' && <XCircle className="h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />}
                        {o}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {picked !== null && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[#D5DCE6]" aria-live="polite">
                    {picked === q.answer ? 'Correct! ' : 'Not quite. '}
                    {q.explain}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setI((n) => n + 1);
                      setPicked(null);
                    }}
                    className="rounded-full bg-[#10B981] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0EA371]"
                  >
                    {i + 1 < questions.length ? 'Next question' : 'See result'}
                  </button>
                </div>
              )}
            </>
          )}
          {finished && (
            <div className="py-8 text-center">
              <Trophy className="mx-auto h-14 w-14 text-[#E9C46A]" aria-hidden="true" />
              <p className="mt-3 text-3xl font-bold text-white">
                {score} / {questions.length}
              </p>
              <p className="mt-1 text-[#C8D2DC]">{score === questions.length ? 'Masha Allah — a perfect score!' : score >= 7 ? 'Excellent work!' : 'Keep learning — try again.'}</p>
              <button type="button" onClick={() => restart()} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#10B981] px-5 py-2 font-semibold text-white">
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> New questions
              </button>
            </div>
          )}
        </section>
        <aside className="flex flex-col gap-4">
          <Panel title="Your best scores" icon={Trophy}>
            <ul className="flex flex-col gap-1 text-sm">
              {QUIZZES.map((z) => (
                <li key={z.key} className="flex justify-between rounded-lg px-2 py-1.5 text-[#D5DCE6]">
                  {z.label} <span className="tabular-nums text-white">{best[z.key] !== undefined ? `${best[z.key]} / 10` : '—'}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-[#9FB0C2]">Saved on this device. Competitions with prizes will be announced here.</p>
          </Panel>
          <Panel title="Learn first" icon={GraduationCap}>
            <div className="flex flex-col gap-1.5 text-sm">
              <Link to="/ummah?t=names" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                The 99 Names of Allah →
              </Link>
              <Link to="/quran" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                Browse the 114 surahs →
              </Link>
            </div>
            {kind === 'names' && <SourceNote sources={names.sources} />}
          </Panel>
        </aside>
      </div>
    </PageShell>
  );
}

// =====================================================================
// Kids
// =====================================================================
const KIDS_SURAHS = [1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 104, 103, 102, 101, 100, 99, 97, 95, 94, 93];

export function KidsPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const surahs = useSurahs();
  const [learned, setLearned] = useLocalState<number[]>('qs.kids.learned', []);
  const duas = useContent<{ duas: { id: number; title: string; arabic: string; translation?: string; reference?: string }[] }>('/duas/food');
  const sleep = useContent<{ duas: { id: number; title: string; arabic: string; translation?: string; reference?: string }[] }>('/duas/sleep');
  useEffect(() => setPageSeo({ title: "Children's Quran — Learn short surahs | Quran Studio", description: 'Short surahs to learn and memorise, everyday duas and the 99 Names, for children and families.', path: '/kids/quran' }), []);
  const list = KIDS_SURAHS.map((n) => surahs.find((s) => s.surahNumber === n)).filter(Boolean) as QuranSurah[];
  const kidDuas = [...(duas.data?.duas.slice(0, 2) ?? []), ...(sleep.data?.duas.slice(0, 2) ?? [])];
  const colors = ['from-[#10B981]/30', 'from-[#6366F1]/30', 'from-[#F59E0B]/30', 'from-[#EC4899]/25', 'from-[#0EA5E9]/30'];

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Kids" title="Children's" gold="Quran" arabic="قرآن الأطفال" subtitle="Short surahs to learn and memorise, everyday duas, and the beautiful Names of Allah — for young Muslims and their families." icon={GraduationCap} />
      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_360px]`}>
        <Panel title="Short surahs to memorise" icon={Star} right={<span className="text-sm text-[#C8D2DC]">{learned.length} learned</span>}>
          {!list.length && <Loading />}
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((s, k) => (
              <li key={s.surahNumber} className={`rounded-2xl border border-white/10 bg-gradient-to-br ${colors[k % colors.length]} to-transparent p-4`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-lg font-bold text-white">{s.nameTransliteration}</p>
                    <p className="text-sm text-[#D5DCE6]">
                      {lang === 'ar' ? `${s.ayahCount} ayahs` : `${s.nameEnglish} · ${s.ayahCount} ayahs`}
                    </p>
                  </div>
                  <span lang="ar" dir="rtl" className="font-quran text-2xl text-[#F5D27A]">
                    {s.nameArabic}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Link to={`/quran/${s.surahNumber}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#0EA371]">
                    <Headphones className="h-4 w-4" aria-hidden="true" /> Listen & read
                  </Link>
                  <button
                    type="button"
                    onClick={() => setLearned((l) => (l.includes(s.surahNumber) ? l.filter((x) => x !== s.surahNumber) : [...l, s.surahNumber]))}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm ${learned.includes(s.surahNumber) ? 'border-[#E9C46A] bg-[#E9C46A]/20 text-[#FDE68A]' : 'border-white/20 text-white hover:border-[#E9C46A]/60'}`}
                  >
                    <Star className={`h-4 w-4 ${learned.includes(s.surahNumber) ? 'fill-[#E9C46A] text-[#E9C46A]' : ''}`} aria-hidden="true" /> {learned.includes(s.surahNumber) ? 'Learned!' : 'I learned it'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <aside className="flex flex-col gap-4">
          <Panel title="Everyday duas" icon={Sparkles}>
            {(duas.loading || sleep.loading) && <Loading />}
            <ul className="flex flex-col gap-3">
              {kidDuas.map((d) => (
                <li key={d.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <p className="text-sm font-semibold text-white">{d.title}</p>
                  <p lang="ar" dir="rtl" className="mt-1 font-quran text-xl leading-loose text-[#F5F1E8]">
                    {d.arabic}
                  </p>
                  {d.translation && <p className="en-only text-sm text-[#C8D2DC]">{d.translation}</p>}
                </li>
              ))}
            </ul>
            <div className="mt-2">
              <SourceNote sources={duas.sources} />
            </div>
          </Panel>
          <Panel title="Play and learn" icon={Trophy}>
            <div className="flex flex-col gap-1.5 text-sm">
              <Link to="/competitions" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                Take a quiz →
              </Link>
              <Link to="/ummah?t=names" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                Learn the 99 Names →
              </Link>
              <Link to="/daily-adhkar" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                Morning and evening adhkar →
              </Link>
            </div>
          </Panel>
        </aside>
      </div>
    </PageShell>
  );
}
