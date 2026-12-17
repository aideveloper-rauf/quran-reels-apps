/** Parts shared by the phone's reading and listening screens: the player controls, what can be done with an ayah, reading time. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BookOpenText, Bookmark, Gauge, Headphones, Languages, Layers, Loader2, NotebookPen, Pause, Play, Repeat, Share2, SkipBack, SkipForward, Sparkles, Volume2 } from 'lucide-react';
import type { DiscoverEdition, DiscoverReciter, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { languageName } from '../listen/ReaderPanel.tsx';
import type { ListenPrefs } from '../listen/listenData.ts';
import type { ListenPlayer } from '../listen/useListenPlayer.ts';
import { track, useNotes } from './activity.ts';
import { editionName } from './store.ts';
import { FIELD, GOLD, ON, ROUND, Row, Sheet, useSay } from './ui.tsx';
import { Seek } from './Seek.tsx';
import { sayWord } from './words.ts';

export type ReadView = 'read' | 'word' | 'ayah' | 'translation' | 'tafsir' | 'meaning';
export const READ_VIEWS: ReadView[] = ['read', 'word', 'ayah', 'translation', 'tafsir', 'meaning'];

export interface ReaderContext {
  player: ListenPlayer;
  meta: QuranSurah | null;
  surahs: QuranSurah[];
  verses: QuranAyah[];
  versesError: string | null;
  prefs: ListenPrefs;
  setPrefs: (p: Partial<ListenPrefs>) => void;
  /** The ayah being recited, or the one in view. */
  here: number;
  onFocusAyah: (a: number) => void;
  revealed: Set<number>;
  onReveal: (a: number) => void;
  reciter: DiscoverReciter | null;
  reciterLabel: string;
  translationEditions: DiscoverEdition[];
  tafsirEditions: DiscoverEdition[];
  isMarked: (ayah: number) => boolean;
  onBookmark: (ayah: number) => void;
  goTo: (surah: number, ayah?: number | null, opts?: { autoplay?: boolean }) => void;
  onShare: () => void;
  onReciters: () => void;
  onRange: () => void;
  onMore: () => void;
  setView: (v: ReadView, extra?: Record<string, string>) => void;
  /** The word the address asks for, from 1. */
  word: number;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
export const editionDir = (list: DiscoverEdition[], id: string) => (list.find((e) => e.identifier === id)?.direction === 'rtl' ? 'rtl' : 'ltr');

/** Seconds spent reading count while the page is in sight and the recitation is silent. */
export function useReading(surah: number, from: number, to: number, words: number, on: boolean) {
  const touched = useRef(Date.now());
  useEffect(() => {
    const t = () => (touched.current = Date.now());
    window.addEventListener('pointerdown', t);
    window.addEventListener('scroll', t, { passive: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', t);
      window.removeEventListener('scroll', t, { capture: true });
    };
  }, []);
  useEffect(() => {
    touched.current = Date.now();
    if (!on || !words) return;
    let spent = 0;
    const need = Math.min(45, Math.max(5, words * 0.3));
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || Date.now() - touched.current > 240_000) return;
      const before = spent;
      spent += 5;
      track('r', surah, from, to, 5, { done: before < need && spent >= need });
    }, 5000);
    return () => window.clearInterval(id);
  }, [surah, from, to, words, on]);
}

/** The screen stays on while reading, when asked for. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const take = () => {
      if (document.visibilityState === 'visible')
        navigator.wakeLock
          .request('screen')
          .then((l) => (lock = l))
          .catch(() => undefined);
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      document.removeEventListener('visibilitychange', take);
      void lock?.release().catch(() => undefined);
    };
  }, [on]);
}

/** What can be done with one ayah. */
export function AyahMenu({ ayah, onClose, ...c }: ReaderContext & { ayah: number; onClose: () => void }) {
  const { say, ar } = useSay();
  const [notes, setNotes] = useNotes();
  const surah = c.meta!.surahNumber;
  const note = notes.find((n) => n.surah === surah && n.ayah === ayah);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState(note?.text ?? '');
  const go = (v: ReadView) => () => {
    c.onFocusAyah(ayah);
    onClose();
    c.setView(v, { ayah: String(ayah) });
  };
  const close = (f: () => void) => () => {
    f();
    onClose();
  };
  return (
    <Sheet title={`${ar ? c.meta!.nameArabic : c.meta!.nameTransliteration} ${surah}:${ayah}`} onClose={onClose}>
      {writing ? (
        <>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={2000} dir="auto" autoFocus placeholder={say(['Your note about this ayah…', 'ملاحظتك على هذه الآية…'])} aria-label={say(['Note', 'ملاحظة'])} className={`${FIELD} !h-auto py-3`} />
          <p className="my-2 text-[13.5px] text-[#B6C9C3]">{say(['Kept on this device only.', 'تُحفظ على هذا الجهاز فقط.'])}</p>
          <button type="button" className={GOLD} onClick={close(() => setNotes([...(text.trim() ? [{ id: crypto.randomUUID(), surah, ayah, text: text.trim(), at: Date.now() }] : []), ...notes.filter((n) => n !== note)]))}>
            {say(['Save note', 'احفظ الملاحظة'])}
          </button>
        </>
      ) : (
        <>
          <Row icon={Play} title={say(['Play from this ayah', 'شغّل من هذه الآية'])} right={null} onClick={close(() => c.goTo(surah, ayah, { autoplay: true }))} />
          {c.prefs.memorize && c.prefs.memorizeHide && <Row icon={Sparkles} right={null} title={c.revealed.has(ayah) ? say(['Hide the text', 'أخفِ النص']) : say(['Show the text', 'أظهر النص'])} onClick={close(() => c.onReveal(ayah))} />}
          <Row icon={BookOpenText} title={say(['Word by word', 'كلمة بكلمة'])} onClick={go('word')} />
          <Row icon={Headphones} title={say(['Ayah by ayah', 'آية بآية'])} onClick={go('ayah')} />
          <Row icon={Languages} title={say(['Translation', 'الترجمة'])} onClick={go('translation')} />
          <Row icon={Layers} title={say(['Tafsir', 'التفسير'])} onClick={go('tafsir')} />
          <Row icon={Bookmark} right={null} title={c.isMarked(ayah) ? say(['Remove the bookmark', 'أزل الإشارة المرجعية']) : say(['Bookmark', 'إشارة مرجعية'])} onClick={close(() => c.onBookmark(ayah))} />
          <Row icon={NotebookPen} right={null} title={note ? say(['Edit my note', 'عدّل ملاحظتي']) : say(['Write a note', 'اكتب ملاحظة'])} sub={note?.text} onClick={() => setWriting(true)} />
          <Row
            icon={Share2}
            right={null}
            title={say(['Share', 'مشاركة'])}
            onClick={close(() => {
              c.onFocusAyah(ayah);
              c.onShare();
            })}
          />
        </>
      )}
    </Sheet>
  );
}

function step(c: ReaderContext, d: 1 | -1) {
  const n = c.here + d;
  const s = c.meta!.surahNumber;
  if (n < 1) {
    if (s > 1) c.goTo(s - 1, null, { autoplay: c.player.isPlaying });
  } else if (n > c.meta!.ayahCount) {
    if (s < 114) c.goTo(s + 1, null, { autoplay: c.player.isPlaying });
  } else {
    c.onFocusAyah(n);
    c.player.seekToAyah(n, c.player.isPlaying);
  }
}

/** Where the recitation is, reciter, ayah before and after, play, repeat. */
export function Controls(c: ReaderContext) {
  const { say } = useSay();
  const { player, prefs } = c;
  const ctl = 'flex h-12 w-12 items-center justify-center rounded-full text-[#E3ECE9] active:bg-white/10';
  const start = () => {
    const t = player.clock.get().time;
    if (player.isPlaying) player.pause();
    else if (c.here === 1 || (t > 0 && player.ayahAt(t) === c.here)) player.play();
    else player.seekToAyah(c.here, true);
  };
  return (
    <>
      <Seek player={player} label={say(['Position in the recitation', 'موضع التلاوة'])} />
      <div dir="ltr" className="mt-0.5 flex items-center justify-between">
        <button type="button" aria-label={`${say(['Reciter', 'القارئ'])}: ${c.reciterLabel}`} onClick={c.onReciters} className={ctl}>
          <Headphones className="h-6 w-6" aria-hidden="true" />
        </button>
        <button type="button" aria-label={say(['Previous ayah', 'الآية السابقة'])} onClick={() => step(c, -1)} className={ctl}>
          <SkipBack className="h-7 w-7 fill-current" aria-hidden="true" />
        </button>
        <button type="button" aria-label={player.isPlaying ? say(['Pause', 'إيقاف مؤقت']) : say(['Play', 'تشغيل'])} onClick={start} className="flex h-[66px] w-[66px] items-center justify-center rounded-full bg-gradient-to-b from-[var(--ap-on)] to-[var(--ap-on2)] text-white shadow-[0_0_26px_var(--ap-glow)] active:scale-95">
          {player.loading && !player.isPlaying ? <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" /> : player.isPlaying ? <Pause className="h-7 w-7 fill-current" aria-hidden="true" /> : <Play className="ml-1 h-7 w-7 fill-current" aria-hidden="true" />}
        </button>
        <button type="button" aria-label={say(['Next ayah', 'الآية التالية'])} onClick={() => step(c, 1)} className={ctl}>
          <SkipForward className="h-7 w-7 fill-current" aria-hidden="true" />
        </button>
        <button type="button" aria-label={say(['Repeat and range', 'التكرار والنطاق'])} onClick={c.onRange} className={`${ctl} ${prefs.repeat !== 'none' ? '!text-[color:var(--ap-on)]' : ''}`}>
          <Repeat className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
    </>
  );
}

export const tool = (on = false) =>
  `flex h-[74px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-center text-[13px] font-medium leading-tight text-white active:scale-[0.97] ${on ? ON : 'border-[#8B7B3A]/60 bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]'}`;

/** A button that opens the phone's own list of translations. */
export function TranslationPick({ children, className = ROUND, prefs, setPrefs, translationEditions }: ReaderContext & { children: ReactNode; className?: string }) {
  const { say } = useSay();
  return (
    <label className={`relative ${className}`}>
      {children}
      <select aria-label={say(['Translation', 'الترجمة'])} value={prefs.translations[0]} onChange={(e) => setPrefs({ translations: [e.target.value], showTranslation: true })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        <TranslationOptions editions={translationEditions} />
      </select>
    </label>
  );
}
export const TranslationOptions = ({ editions }: { editions: DiscoverEdition[] }) => (
  <>
    {[...editions]
      .sort((a, b) => languageName(a.language).localeCompare(languageName(b.language)) || a.englishName.localeCompare(b.englishName))
      .map((e) => (
        <option key={e.identifier} value={e.identifier}>
          {languageName(e.language)} — {editionName(e)}
        </option>
      ))}
  </>
);

export function SayButton({ url }: { url: string }) {
  const { say } = useSay();
  return (
    <button type="button" onClick={() => sayWord(url)} aria-label={say(['Hear this word', 'استمع إلى الكلمة'])} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#B8923F]/70 bg-[var(--ap-c1)] text-white active:scale-95">
      <Volume2 className="h-6 w-6" aria-hidden="true" />
    </button>
  );
}

export function SpeedButton({ prefs, setPrefs }: { prefs: ListenPrefs; setPrefs: (p: Partial<ListenPrefs>) => void }) {
  const { say } = useSay();
  return (
    <button type="button" onClick={() => setPrefs({ speed: SPEEDS[(SPEEDS.indexOf(prefs.speed) + 1) % SPEEDS.length] })} className={tool(prefs.speed !== 1)}>
      <Gauge className="h-6 w-6 text-[#FACC15]" aria-hidden="true" />
      <span>
        {say(['Speed', 'السرعة'])} <bdi dir="ltr">{prefs.speed}×</bdi>
      </span>
    </button>
  );
}

export function TimerSheet({ player, onClose }: { player: ListenPlayer; onClose: () => void }) {
  const { say } = useSay();
  const set = (v: number | 'surah' | null) => () => {
    player.setSleep(v);
    onClose();
  };
  const b = 'rounded-xl border border-white/15 bg-[var(--ap-c1)] px-2 py-3.5 text-[15px] text-white';
  return (
    <Sheet title={say(['Sleep timer', 'مؤقت النوم'])} onClose={onClose}>
      {typeof player.sleepEndsAt === 'number' && <p className="mb-3 text-[15px] text-[#FDE68A]">{say([`Stops at ${new Date(player.sleepEndsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`, `يتوقف عند ${new Date(player.sleepEndsAt).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}`])}</p>}
      <div className="grid grid-cols-3 gap-2.5">
        {[5, 15, 30, 45, 60].map((m) => (
          <button key={m} type="button" onClick={set(m)} className={b}>
            {say([`${m} min`, `${m} دقيقة`])}
          </button>
        ))}
        <button type="button" onClick={set('surah')} className={`${b} ${player.sleepEndsAt === 'surah' ? '!border-[color:var(--ap-on)]' : ''}`}>
          {say(['End of surah', 'نهاية السورة'])}
        </button>
      </div>
      {player.sleepEndsAt !== null && (
        <button type="button" onClick={set(null)} className="mt-3 w-full rounded-xl border border-rose-400/50 py-3 text-rose-200">
          {say(['Turn the timer off', 'أوقف المؤقت'])}
        </button>
      )}
    </Sheet>
  );
}
