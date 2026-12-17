/** Quran Pronunciation Practice (app design 12): hear the ayah, record yourself, compare. The recording never leaves the device, and nobody but the person judges it. */
import { useEffect, useRef, useState } from 'react';
import { AudioLines, ChevronLeft, ChevronRight, CircleCheck, CirclePlay, ListMusic, Mic, Pause, Play, Square, Star } from 'lucide-react';
import { useKidSurah, useSound } from '../kids/kids.ts';
import { usePassage } from '../listen/ReaderPanel.tsx';
import { Failed, Loading } from '../site/PageKit.tsx';
import dusk from '../../assets/app/dusk.webp';
import { PlacePicker } from '../app/Mine.tsx';
import { useSurahs } from '../app/Explorer.tsx';
import { useNames, usePrefs } from '../app/store.ts';
import { Bar, CARD, GOLD, GOLD_CARD, Header, Heading, Hero, ON, ROUND, Screen, Sheet, Tiles, useSay } from '../app/ui.tsx';
import { usePractice } from './learn.ts';

/** Records with the microphone; the sound lives only as long as the screen. */
function useRecorder() {
  const [state, setState] = useState<'idle' | 'recording' | 'refused'>('idle');
  const [url, setUrl] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  useEffect(
    () => () => {
      if (rec.current) rec.current.onstop = null;
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const parts: Blob[] = [];
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setUrl(URL.createObjectURL(new Blob(parts, { type: r.mimeType })));
        setState('idle');
      };
      rec.current = r;
      r.start();
      setState('recording');
    } catch {
      setState('refused');
    }
  };
  /** Ends the recording; `drop`: without keeping it. */
  const stop = (drop = false) => {
    const r = rec.current;
    if (r?.state !== 'recording') return;
    if (drop) {
      r.onstop = null;
      r.stream.getTracks().forEach((t) => t.stop());
      setState('idle');
    }
    r.stop();
  };
  return { state, url, start, stop, clear: () => setUrl(null) };
}

export function PracticeScreen({ surah, ayah, onGo }: { surah: number; ayah: number; onGo: (surah: number, ayah: number) => void }) {
  const { say, ar } = useSay();
  const surahs = useSurahs();
  const names = useNames(surahs);
  const [prefs] = usePrefs();
  const { text, failed, retry } = useKidSurah(surah);
  const meaning = usePassage(surah, ar ? null : (prefs.translations[0] ?? 'en.sahih'));
  const sound = useSound();
  const rec = useRecorder();
  const mine = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [compare, setCompare] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [rate, setRate] = useState(false);
  const [stars, setStars] = usePractice();
  const count = text?.ayahs.length ?? surahs[surah - 1]?.ayahCount ?? 1;
  const now = text?.ayahs.find((a) => a.n === ayah);
  const on = rec.state === 'recording';
  const key = `${surah}:${ayah}`;
  const rated = Array.from({ length: count }, (_, i) => stars[`${surah}:${i + 1}`] ?? 0);
  const share = rated.reduce((n, s) => n + s, 0) / (count * 3);

  const quiet = () => {
    setCompare(false);
    sound.stop();
    mine.current?.pause();
  };
  useEffect(() => {
    quiet();
    rec.stop(true);
    rec.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // Comparing: first the reciter, then the own recording.
  const was = useRef<string | null>(null);
  useEffect(() => {
    if (compare && was.current && !sound.key) {
      setCompare(false);
      if (!sound.failed) void mine.current?.play().catch(() => undefined);
    }
    was.current = sound.key;
  }, [sound.key, sound.failed, compare]);

  const record = () => {
    if (on) return rec.stop();
    quiet();
    void rec.start();
  };
  const listen = () => {
    const was = sound.key;
    quiet();
    if (!was) sound.ayah1(surah, ayah);
  };
  const both = () => {
    const a = mine.current;
    if (!a) return;
    quiet();
    // Phones let a sound start by itself only after it was started by a tap once.
    a.muted = true;
    void a
      .play()
      .catch(() => undefined)
      .then(() => {
        a.pause();
        a.currentTime = 0;
        a.muted = false;
        setCompare(true);
        sound.ayah1(surah, ayah);
      });
  };
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          back="/learn"
          title={say(['Pronunciation Practice', 'التدرّب على النطق'])}
          sub={say(['Practice, Record and Improve', 'تدرّب وسجّل وحسّن تلاوتك'])}
          right={
            <button type="button" aria-label={say(['Choose the ayah', 'اختر الآية'])} onClick={() => setSheet(true)} className={ROUND}>
              <ListMusic className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <Hero src={dusk} className="h-[196px]">
        <div className="absolute inset-0 flex items-center justify-center gap-3">
          <AudioLines className={`h-11 w-11 text-[#FACC15] ${on ? 'animate-pulse' : ''}`} aria-hidden="true" />
          <button type="button" onClick={record} aria-pressed={on} className={`flex h-[148px] w-[148px] flex-col items-center justify-center gap-2 rounded-full border-[7px] bg-[#03140f]/90 text-[16px] font-semibold text-white active:scale-95 ${on ? 'border-rose-500 shadow-[0_0_34px_rgba(244,63,94,0.7)]' : 'border-[color:var(--ap-on)] shadow-[0_0_34px_var(--ap-glow)]'}`}>
            {on ? <Square className="h-11 w-11 fill-current text-rose-300" aria-hidden="true" /> : <Mic className="h-12 w-12 text-[#FACC15]" aria-hidden="true" />}
            {on ? say(['Tap to stop', 'اضغط للإيقاف']) : say(['Tap to Record', 'اضغط للتسجيل'])}
          </button>
          <AudioLines className={`h-11 w-11 text-[#FACC15] ${on ? 'animate-pulse' : ''}`} aria-hidden="true" />
        </div>
      </Hero>
      {rec.state === 'refused' && <p role="alert" className="mb-3 text-center text-[15px] text-[#FDE68A]">{say(['The microphone could not be used. Please allow it in your browser.', 'تعذّر استخدام الميكروفون. الرجاء السماح به في المتصفح.'])}</p>}
      {failed && <Failed message={say(['The ayah could not be loaded.', 'تعذّر تحميل الآية.'])} retry={retry} />}
      {!text && !failed && <Loading />}
      {now && (
        <section className={`${GOLD_CARD} mb-3 px-3.5 py-3`}>
          <div className="flex items-center gap-2">
            <bdi dir="ltr" className="rounded-full border border-[#FACC15]/60 px-2.5 py-0.5 text-[14px] tabular-nums text-[#FDE68A]">
              {ayah}/{count}
            </bdi>
            <button type="button" onClick={() => setSheet(true)} className="min-h-11 min-w-0 flex-1 truncate text-start text-[15.5px] font-semibold text-white">
              {names.surah(surah)} : {say(['Ayah', 'الآية'])} {ayah}
            </button>
            <button type="button" disabled={ayah <= 1} onClick={() => onGo(surah, ayah - 1)} aria-label={say(['Previous ayah', 'الآية السابقة'])} className={`${ROUND} disabled:opacity-35`}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" disabled={ayah >= count} onClick={() => onGo(surah, ayah + 1)} aria-label={say(['Next ayah', 'الآية التالية'])} className={`${ROUND} disabled:opacity-35`}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p lang="ar" dir="rtl" className={`font-quran mt-2 text-center leading-[2.1] text-white ${now.words.length > 40 ? 'text-[23px]' : 'text-[29px]'}`}>
            {now.words.map((w) => (
              <span key={w.id}>
                <button type="button" onClick={() => (quiet(), sound.word1(surah, w.id))} className={sound.word === w.id ? 'text-[#FACC15]' : ''}>
                  {w.text}
                </button>{' '}
              </span>
            ))}
          </p>
          {meaning.map?.get(ayah) && (
            <p dir="auto" className="mt-2 border-t border-white/10 pt-2 text-center text-[15.5px] leading-relaxed text-[#D5E2DE]">
              {meaning.map.get(ayah)}
            </p>
          )}
          <p className="mt-1.5 text-center text-[13.5px] text-[#9FB5AE]">{say(['Tap a word to hear it alone.', 'اضغط كلمة لتسمعها وحدها.'])}</p>
        </section>
      )}
      {sound.failed && <p role="alert" className="mb-2 text-center text-[15px] text-rose-200">{say(['The recitation could not be played. Please check your connection.', 'تعذّر تشغيل التلاوة. تحقق من الاتصال.'])}</p>}
      <Heading>{say(['Practice Tools', 'أدوات التدرّب'])}</Heading>
      <Tiles
        label={say(['Practice Tools', 'أدوات التدرّب'])}
        value={on ? 'rec' : compare ? 'both' : sound.key ? 'ref' : null}
        onChange={(k) => (k === 'rec' ? record() : k === 'ref' ? listen() : k === 'both' ? (rec.url ? both() : record()) : setRate(true))}
        items={[
          ['rec', on ? say(['Stop', 'إيقاف']) : say(['Record', 'سجّل']), on ? Square : Mic],
          ['ref', say(['Listen (Reciter)', 'استمع للقارئ']), sound.key ? Pause : CirclePlay],
          ['both', say(['Compare', 'قارن']), AudioLines],
          ['rate', say(['My Feedback', 'تقييمي']), CircleCheck],
        ]}
      />
      {rec.url ? (
        <div className={`${CARD} mb-3 flex min-h-[62px] items-center gap-3 px-3.5`}>
          <button
            type="button"
            aria-label={playing ? say(['Pause', 'إيقاف']) : say(['Play my recording', 'شغّل تسجيلي'])}
            onClick={() => {
              const was = playing;
              quiet();
              if (!was) void mine.current?.play().catch(() => undefined);
            }}
            className={`flex h-11 w-11 items-center justify-center rounded-full border ${ON}`}
          >
            {playing ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="ms-0.5 h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" />}
          </button>
          <span className="text-[16px] font-semibold text-white">{say(['My recording', 'تسجيلي'])}</span>
          <audio ref={mine} src={rec.url} onPlay={() => setPlaying(!mine.current?.muted)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
        </div>
      ) : (
        <p className="mb-3 text-[14px] leading-relaxed text-[#9FB5AE]">{say(['Record first, then compare with Mishary Alafasy’s recitation. Your recording stays on your device and is gone when you leave this screen.', 'سجّل أولًا ثم قارن بتلاوة مشاري العفاسي. يبقى تسجيلك على جهازك ويُحذف عند مغادرة الشاشة.'])}</p>
      )}
      <section className={`${GOLD_CARD} px-4 py-3.5`}>
        <p className="mb-2 flex justify-between text-[17px] font-bold text-white">
          {say(['My rating of this surah', 'تقييمي لهذه السورة'])} <span>{Math.round(share * 100)}%</span>
        </p>
        <Bar share={share} label={say(['My rating', 'تقييمي'])} />
        <p className="mt-2 text-[14px] leading-relaxed text-[#C3D4CE]">{say([`You rated ${rated.filter(Boolean).length} of ${count} ayahs yourself. A teacher’s ear is still the best judge.`, `قيّمت ${rated.filter(Boolean).length} من ${count} بنفسك، ويبقى التلقّي عن معلّم أفضل حَكَم.`])}</p>
      </section>
      {rate && (
        <Sheet title={say(['How was it?', 'كيف كانت تلاوتك؟'])} onClose={() => setRate(false)}>
          {(
            [
              [1, ['I need to practise it more', 'أحتاج إلى مزيد من التدرّب']],
              [2, ['Nearly the same as the reciter', 'قريبة من تلاوة القارئ']],
              [3, ['I recite it like the reciter', 'أقرؤها كما يقرؤها القارئ']],
            ] as [number, [string, string]][]
          ).map(([n, label]) => (
            <button
              key={n}
              type="button"
              aria-pressed={stars[key] === n}
              onClick={() => {
                setStars((s) => ({ ...s, [key]: n }));
                setRate(false);
              }}
              className={`mb-2 flex min-h-[60px] w-full items-center gap-3 rounded-2xl border px-4 text-start text-[16px] text-white ${stars[key] === n ? ON : 'border-white/15'}`}
            >
              <span className="flex shrink-0" aria-hidden="true">
                {[1, 2, 3].map((i) => (
                  <Star key={i} className={`h-5 w-5 text-[#FACC15] ${i <= n ? 'fill-current' : ''}`} />
                ))}
              </span>
              {say(label)}
            </button>
          ))}
        </Sheet>
      )}
      {sheet && (
        <Sheet title={say(['Choose the ayah', 'اختر الآية'])} onClose={() => setSheet(false)}>
          <PlacePicker surah={surah} ayah={ayah} onSurah={(s) => onGo(s, 1)} onAyah={(a) => onGo(surah, a)} />
          <button type="button" onClick={() => setSheet(false)} className={`${GOLD} mt-4`}>
            {say(['Practise', 'تدرّب'])}
          </button>
        </Sheet>
      )}
    </Screen>
  );
}
