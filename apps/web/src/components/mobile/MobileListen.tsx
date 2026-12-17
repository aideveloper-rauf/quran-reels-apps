/**
 * Quran Listening on phones (app design, screen 4): picture, surah, reciter, player, four tools and the ayah being recited
 * with the spoken word lit. The text is our verified edition; a tap on the ayah's number opens it in the reader.
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, ChevronDown, ChevronRight, Clock, Heart, Languages, List, Loader2, MapPin, Pause, Play, Repeat, Repeat1, Share2, Shuffle, SkipBack, SkipForward, Timer, X } from 'lucide-react';
import type { DiscoverReciter, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { useLang } from '../../site/lang.ts';
import { ReciterAvatar } from '../listen/ListenChrome.tsx';
import { coverFor, RecitedWords } from '../listen/ListenStage.tsx';
import { usePassage } from '../listen/ReaderPanel.tsx';
import { formatClock, type ListenPrefs } from '../listen/listenData.ts';
import { useClockValue, useCurrentAyah, type ListenPlayer } from '../listen/useListenPlayer.ts';
import kaaba from '../../assets/app/kaaba.webp';
import corner from '../../assets/dua-corner.webp';

type Two = [string, string];

function Seek({ player, label }: { player: ListenPlayer; label: string }) {
  const time = useClockValue(player, (s) => Math.floor(s.time));
  const duration = useClockValue(player, (s) => s.duration);
  const { rtl } = useLang();
  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  return (
    <div className="mt-3">
      <input
        type="range"
        min={0}
        max={Math.max(1, Math.floor(duration))}
        value={Math.min(time, duration || 0)}
        onChange={(e) => player.seek(Number(e.target.value))}
        aria-label={label}
        aria-valuetext={formatClock(time)}
        style={{ background: `linear-gradient(to ${rtl ? 'left' : 'right'}, #22E35B ${pct}%, rgba(255,255,255,0.18) 0)` }}
        className="h-2 w-full cursor-pointer appearance-none rounded-full outline-none [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-[#22E35B] [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#22E35B] [&::-webkit-slider-thumb]:shadow-[0_0_12px_rgba(34,227,91,0.8)]"
      />
      <div className="mt-1.5 flex justify-between text-[14px] tabular-nums text-[#E3ECE9]">
        <span>{formatClock(time)}</span>
        <span>{formatClock(Math.floor(duration))}</span>
      </div>
    </div>
  );
}

export function MobileListen({
  player,
  meta,
  reciter,
  reciterLabel,
  verses,
  prefs,
  setPrefs,
  bookmarked,
  onBookmark,
  onPrev,
  onNext,
  onRepeat,
  onReciters,
  onSurahs,
  onShare,
  onRepeatSettings,
}: {
  player: ListenPlayer;
  meta: QuranSurah | null;
  reciter: DiscoverReciter | null;
  reciterLabel: string;
  verses: QuranAyah[];
  prefs: ListenPrefs;
  setPrefs: (p: Partial<ListenPrefs>) => void;
  bookmarked: boolean;
  onBookmark: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRepeat: () => void;
  onReciters: () => void;
  onSurahs: () => void;
  onShare: () => void;
  onRepeatSettings: () => void;
}) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const navigate = useNavigate();
  const [timer, setTimer] = useState(false);
  const duration = useClockValue(player, (s) => Math.floor(s.duration));
  const surah = meta?.surahNumber ?? 1;
  const n = useCurrentAyah(player) ?? 1;
  const ayah = verses.find((v) => v.ayahNumber === n);
  const translation = usePassage(surah, prefs.showTranslation ? (prefs.translations[0] ?? 'en.sahih') : null);
  const meaning = prefs.showTranslation ? translation.map?.get(n) : undefined;
  const size = (ayah?.textCanonical.length ?? 0) > 260 ? 'text-[21px]' : (ayah?.textCanonical.length ?? 0) > 90 ? 'text-[25px]' : 'text-[31px]';
  const RepeatIcon = prefs.repeat === 'ayah' ? Repeat1 : Repeat;
  const round = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#0C2723] text-white active:scale-95';
  const ctl = 'flex h-12 w-12 items-center justify-center rounded-full text-[#E3ECE9] active:bg-white/10';
  const tool = (on: boolean) => `flex h-[74px] flex-col items-center justify-center gap-1.5 rounded-xl border text-[13px] font-medium text-white active:scale-[0.97] ${on ? 'border-[#4ADE80] bg-gradient-to-b from-[#12614B] to-[#083B2E]' : 'border-[#8B7B3A]/60 bg-gradient-to-b from-[#0B2D27] to-[#061A17]'}`;
  const cover = surah === 2 ? kaaba : coverFor(surah);

  return (
    <div data-no-translate className="px-4 pt-[max(10px,env(safe-area-inset-top))]">
      <header className="flex items-center gap-2">
        <button type="button" onClick={() => navigate('/')} aria-label={say(['Back to home', 'العودة إلى الرئيسية'])} className={round}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[20px] font-bold text-white">{say(['Quran Listening', 'الاستماع للقرآن'])}</h1>
        <button type="button" onClick={onBookmark} aria-pressed={bookmarked} aria-label={say(bookmarked ? ['Remove from bookmarks', 'إزالة من المحفوظات'] : ['Keep this ayah', 'احفظ هذه الآية'])} className={round}>
          <Heart className={`h-5 w-5 ${bookmarked ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" />
        </button>
      </header>

      <div className="relative mt-3 overflow-hidden rounded-2xl">
        <img src={cover} alt="" className="aspect-[21/9] w-full object-cover [mask-image:linear-gradient(black_72%,transparent)]" />
        <button type="button" onClick={onShare} aria-label={say(['Share', 'مشاركة'])} className="absolute end-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white">
          <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
      <button type="button" onClick={onSurahs} aria-label={say(['Choose a surah', 'اختر سورة'])} className="-mt-1 block w-full text-center">
        <span className="flex items-center justify-center gap-2 text-[24px] font-bold leading-tight text-white">
          {meta ? say([`Surah ${meta.nameTransliteration}`, `سورة ${meta.nameArabic}`]) : '…'} <ChevronDown className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
        </span>
        {!ar && <span className="block text-[16px] text-[#FACC15]">{meta?.nameEnglish}</span>}
      </button>
      <p className="mt-1.5 flex items-center justify-center gap-x-6 text-[14.5px] text-white">
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="h-4 w-4 text-[#FACC15]" aria-hidden="true" /> {say([`${meta?.ayahCount ?? ''} Ayahs`, `عدد الآيات ${meta?.ayahCount ?? ''}`])}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-4 w-4 text-[#FACC15]" aria-hidden="true" /> {meta?.revelationPlace === 'madinah' ? say(['Madani', 'مدنية']) : say(['Makki', 'مكية'])}
        </span>
        {duration > 0 && (
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="h-4 w-4 text-[#FACC15]" aria-hidden="true" /> {formatClock(duration)}
          </span>
        )}
      </p>

      <button type="button" onClick={onReciters} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[#1F6B55]/80 bg-gradient-to-r from-[#0B332D] to-[#061D19] px-3 py-2.5 text-start">
        <ReciterAvatar reciter={reciter} className="h-12 w-12 shrink-0 rounded-full ring-2 ring-[#D4AF6A]/70" />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] text-[#D5E2DE]">{say(['Recitation by', 'بتلاوة'])}</span>
          <span className="block truncate text-[17px] font-semibold text-white">{ar && reciter ? reciter.name : reciterLabel}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
      </button>

      <Seek player={player} label={say(['Position in the recitation', 'موضع التلاوة'])} />
      <div dir="ltr" className="mt-0.5 flex items-center justify-between">
        <button type="button" aria-pressed={prefs.shuffle} aria-label={say(['Shuffle surahs', 'سور عشوائية'])} onClick={() => setPrefs({ shuffle: !prefs.shuffle })} className={`${ctl} ${prefs.shuffle ? '!text-[#22E35B]' : ''}`}>
          <Shuffle className="h-6 w-6 rtl:scale-x-100" aria-hidden="true" />
        </button>
        <button type="button" aria-label={say(['Previous surah', 'السورة السابقة'])} onClick={onPrev} className={ctl}>
          <SkipBack className="h-7 w-7 fill-current" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={player.isPlaying ? say(['Pause', 'إيقاف مؤقت']) : say(['Play', 'تشغيل'])}
          onClick={player.toggle}
          className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-gradient-to-b from-[#3BF06F] to-[#14A83E] text-white shadow-[0_0_28px_rgba(34,227,91,0.6)] active:scale-95"
        >
          {player.loading && !player.isPlaying ? <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" /> : player.isPlaying ? <Pause className="h-8 w-8 fill-current" aria-hidden="true" /> : <Play className="ml-1 h-8 w-8 fill-current" aria-hidden="true" />}
        </button>
        <button type="button" aria-label={say(['Next surah', 'السورة التالية'])} onClick={onNext} className={ctl}>
          <SkipForward className="h-7 w-7 fill-current" aria-hidden="true" />
        </button>
        <button type="button" aria-label={`${say(['Repeat', 'تكرار'])}: ${prefs.repeat === 'none' ? say(['off', 'متوقف']) : prefs.repeat === 'ayah' ? say(['ayah', 'الآية']) : say(['surah', 'السورة'])}`} onClick={onRepeat} className={`${ctl} ${prefs.repeat !== 'none' ? '!text-[#22E35B]' : ''}`}>
          <RepeatIcon className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2.5">
        <button type="button" aria-pressed={prefs.showTranslation} onClick={() => setPrefs({ showTranslation: !prefs.showTranslation })} className={tool(prefs.showTranslation)}>
          <Languages className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Translation', 'الترجمة'])}
        </button>
        <Link to={`/quran/${surah}?ayah=${n}&tab=tafsir`} className={tool(false)}>
          <BookOpen className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Tafsir', 'التفسير'])}
        </Link>
        <button type="button" onClick={onRepeatSettings} className={tool(prefs.memorize)}>
          <Repeat className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Repeat', 'تكرار'])}
        </button>
        <button type="button" aria-expanded={timer} onClick={() => setTimer(true)} className={tool(player.sleepEndsAt !== null)}>
          <Timer className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Timer', 'المؤقت'])}
        </button>
      </div>

      <section className="mt-3 rounded-2xl border border-[#8B7B3A]/60 bg-gradient-to-b from-[#0B2D27] to-[#061A17] p-2.5">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold text-white">{say(['Now Reciting', 'يُتلى الآن'])}</h2>
          <Link to={`/quran/${surah}?ayah=${n}`} className="inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-[#22C55E] to-[#15803D] px-3.5 py-1 text-[14px] font-semibold text-white">
            {say(['Ayah', 'الآية'])} {n} <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="relative rounded-xl border border-[#D4AF6A]/80 px-6 py-6 text-center">
          {['start-0 top-0 rtl:-scale-x-100', 'end-0 top-0 -scale-x-100 rtl:scale-x-100', 'bottom-0 start-0 -scale-y-100 rtl:-scale-x-100', 'bottom-0 end-0 -scale-100 rtl:scale-x-100'].map((c) => (
            <img key={c} src={corner} alt="" className={`pointer-events-none absolute h-11 w-11 ${c}`} />
          ))}
          {ayah ? (
            <p lang="ar" dir="rtl" className={`font-quran leading-[2] text-white ${size}`}>
              <RecitedWords ayah={ayah} fallback={ayah.textCanonical} player={player} highlight={prefs.showWordHighlight} />
            </p>
          ) : (
            <div className="mx-auto h-12 w-2/3 animate-pulse rounded-xl bg-white/5" aria-hidden="true" />
          )}
          {meaning && (
            <p dir="auto" className="mt-2 text-[16px] leading-relaxed text-[#E3ECE9]">
              {meaning}
            </p>
          )}
        </div>
      </section>
      <button type="button" onClick={onSurahs} className="mx-auto mt-3 flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-[15px] text-white">
        <List className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> {say(['All 114 surahs', 'جميع السور'])}
      </button>

      {timer && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm" onClick={() => setTimer(false)} role="presentation">
          <div role="dialog" aria-modal="true" aria-label={say(['Sleep timer', 'مؤقت النوم'])} onClick={(e) => e.stopPropagation()} className="w-full rounded-t-3xl border-t border-[#D4AF6A]/40 bg-[#051A17] p-4 pb-[max(20px,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">{say(['Sleep timer', 'مؤقت النوم'])}</h2>
              <button type="button" onClick={() => setTimer(false)} aria-label={say(['Close', 'إغلاق'])} className={round}>
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {([...[5, 15, 30, 45, 60].map((m) => [m, [`${m} min`, `${m} دقيقة`]]), ['surah', ['End of surah', 'نهاية السورة']]] as [number | 'surah', Two][]).map(([v, l]) => (
                <button
                  key={String(v)}
                  type="button"
                  onClick={() => {
                    player.setSleep(v);
                    setTimer(false);
                  }}
                  className={`rounded-xl border px-2 py-3.5 text-[15px] text-white ${player.sleepEndsAt === v ? 'border-[#4ADE80] bg-[#12614B]' : 'border-white/15 bg-[#0A211E]'}`}
                >
                  {say(l)}
                </button>
              ))}
            </div>
            {player.sleepEndsAt !== null && (
              <button
                type="button"
                onClick={() => {
                  player.setSleep(null);
                  setTimer(false);
                }}
                className="mt-3 w-full rounded-xl border border-rose-400/50 py-3 text-rose-200"
              >
                {say(['Turn the timer off', 'أوقف المؤقت'])}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
