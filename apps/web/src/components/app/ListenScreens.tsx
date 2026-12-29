/** Listening on a phone (app designs, pages 5 and 6): full screen player, ayah list, audio only, word by word, repeat and range. */
import { useEffect, useRef, useState } from 'react';
import { BookOpen, BookText, ChevronDown, ChevronRight, Flag, Heart, Languages, Layers, ListMusic, Loader2, MonitorSmartphone, MoreVertical, Pause, Play, Repeat, Repeat1, Scan, Settings, Shuffle, SkipBack, SkipForward, SquareStack, Timer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo.tsx';
import { ReciterAvatar } from '../listen/ListenChrome.tsx';
import { QURAN_FONT, usePassage } from '../listen/ReaderPanel.tsx';
import { splitBasmala } from '../home/MushafView.tsx';
import { arabicNumber, formatClock } from '../listen/listenData.ts';
import { useClockValue, useCurrentAyah } from '../listen/useListenPlayer.ts';
import night from '../../assets/app/night.webp';
import kaaba from '../../assets/app/kaaba.webp';
import { Seek } from './Seek.tsx';
import { AyahEnd, QWords } from '../quran-text/QuranWords.tsx';
import { FRAME, SurahPlate, useChosen, useSpelling, WordRow } from './Reader.tsx';
import { Controls, editionDir, SayButton, SpeedButton, TimerSheet, tool, TranslationPick, useAwake, type ReaderContext } from './readerParts.tsx';
import { CARD, FIELD, GOLD, GOLD_CARD, Group, Header, Pills, PlayDot, Radio, ROUND, Star, Toggle, useSay } from './ui.tsx';
import { useWordInfo } from './words.ts';
import { TOP_BAR, TOP_BAR_ON, useBack, useScrolled } from '../../site/back.ts';

export type ListenView = 'player' | 'audio' | 'ayahs' | 'words' | 'range';
export const LISTEN_VIEWS: ListenView[] = ['player', 'audio', 'ayahs', 'words', 'range'];

export interface ListenContext extends ReaderContext {
  onPrev: () => void;
  onNext: () => void;
  onRepeat: () => void;
  onPlaylists: () => void;
  openView: (v: ListenView | null) => void;
  flash: (m: string) => void;
}

export function ListenScreen({ view, ...c }: ListenContext & { view: ListenView }) {
  useAwake(c.prefs.keepAwake && view !== 'audio');
  if (!c.meta || !c.verses.length)
    return (
      <div role="status" className="flex justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-[#FACC15]" aria-hidden="true" />
      </div>
    );
  return <div data-no-translate>{view === 'range' ? <RangeView {...c} /> : view === 'ayahs' ? <AyahList {...c} /> : view === 'words' ? <WordAudio {...c} /> : <Player {...c} audioOnly={view === 'audio'} />}</div>;
}

/* ------------------------------------------------ player and audio only ---- */

function Waves({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className="flex h-16 flex-1 items-center justify-center gap-[5px]">
      {[16, 30, 46, 28, 56, 34, 20].map((h, i) => (
        <span key={i} className={`w-[4px] rounded-full bg-[#EAB93C] ${on ? 'motion-safe:animate-pulse' : 'opacity-60'}`} style={{ height: h, animationDelay: `${i * 140}ms` }} />
      ))}
    </span>
  );
}

function Player(c: ListenContext & { audioOnly: boolean }) {
  const { say, ar } = useSay();
  const { player, prefs, setPrefs, meta, audioOnly } = c;
  const [timer, setTimer] = useState(false);
  const closePlayer = useBack(`/listen/${meta!.surahNumber}`);
  const scrolled = useScrolled();
  const next = c.surahs[meta!.surahNumber];
  const RepeatIcon = prefs.repeat === 'ayah' ? Repeat1 : Repeat;
  const ctl = 'flex h-12 w-12 items-center justify-center rounded-full text-[#E3ECE9] active:bg-white/10';
  const name = ar ? `سورة ${meta!.nameArabic}` : `Surah ${meta!.nameTransliteration}`;
  return (
    <>
      <div className="absolute inset-x-0 top-0 h-[330px]">
        <img src={night} alt="" className="h-full w-full object-cover [mask-image:linear-gradient(black_60%,transparent)]" />
      </div>
      <div className="relative">
        {audioOnly ? (
          <Header
            back={`/listen/${meta!.surahNumber}`}
            title={say(['Audio-Only Player', 'الاستماع الصوتي'])}
            right={
              <button type="button" aria-pressed={c.isMarked(1)} aria-label={say(['Keep this surah', 'احفظ هذه السورة'])} onClick={() => c.onBookmark(1)} className={`${ROUND} !bg-black/40`}>
                <Heart className={`h-5 w-5 ${c.isMarked(1) ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" />
              </button>
            }
          />
        ) : (
          <header className={`flex items-center gap-2 px-4 pb-2 pt-[max(10px,env(safe-area-inset-top))] ${TOP_BAR} ${scrolled ? TOP_BAR_ON : ''}`}>
            <button type="button" onClick={closePlayer} aria-label={say(['Close the full screen player', 'أغلق المشغّل'])} className={`${ROUND} !bg-black/40`}>
              <ChevronDown className="h-6 w-6" aria-hidden="true" />
            </button>
            <span className="flex-1" />
            <button type="button" onClick={c.onPlaylists} aria-label={say(['Playlists', 'قوائم التشغيل'])} className={`${ROUND} !bg-black/40`}>
              <ListMusic className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={c.onMore} aria-label={say(['More', 'المزيد'])} className={`${ROUND} !bg-black/40`}>
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>
        )}
        <div className="px-4">
          {audioOnly ? (
            <>
              <div className="mt-[clamp(4px,5dvh,48px)] flex items-center gap-2">
                <Waves on={player.isPlaying} />
                <div className="flex h-[clamp(140px,23dvh,196px)] w-[clamp(140px,23dvh,196px)] shrink-0 flex-col items-center justify-center rounded-full border-[6px] border-[#EAB93C] bg-[radial-gradient(circle_at_50%_35%,#0E2A3C,#050D14)] shadow-[0_0_44px_rgba(234,185,60,0.55)]">
                  <BrandLogo variant="mark" className="h-[52%] w-[52%]" />
                  <p className="mt-1 text-[clamp(14px,2.5dvh,21px)] font-bold text-white">
                    Quran <span className="text-[#E9C46A]">Studio</span>
                  </p>
                </div>
                <Waves on={player.isPlaying} />
              </div>
              <h2 className="mt-5 text-center text-[24px] font-bold text-white">{name}</h2>
              <p className="mb-2 mt-2 text-center text-[15px] text-[#CFDDD8]">{say(['Recitation by', 'بتلاوة'])}</p>
            </>
          ) : (
            <div className="pb-5 pt-[clamp(84px,23dvh,196px)] text-center">
              <p lang="ar" dir="rtl" className="text-[38px] leading-[1.7] text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.8)]" style={{ fontFamily: QURAN_FONT }}>
                سُورَةُ {meta!.nameArabic}
              </p>
              {!ar && <h2 className="text-[18px] text-[#E3ECE9]">{name}</h2>}
            </div>
          )}
          <button type="button" onClick={c.onReciters} className={`${CARD} flex w-full items-center gap-3 !rounded-full px-2.5 py-2 text-start`}>
            <ReciterAvatar reciter={c.reciter} className="h-14 w-14 shrink-0 rounded-full ring-2 ring-[#D4AF6A]/80" />
            <span className="min-w-0 flex-1">
              {!audioOnly && <span className="block text-[14px] text-[#CFDDD8]">{say(['Recitation by', 'بتلاوة'])}</span>}
              <span className="block truncate text-[17px] font-semibold text-white">{ar && c.reciter ? c.reciter.name : c.reciterLabel}</span>
            </span>
            {audioOnly ? <ChevronDown className="me-3 h-5 w-5" aria-hidden="true" /> : <ChevronRight className="me-3 h-5 w-5" aria-hidden="true" />}
          </button>
          <Seek player={player} label={say(['Position in the recitation', 'موضع التلاوة'])} />
          <div dir="ltr" className="mt-0.5 flex items-center justify-between">
            <button type="button" aria-pressed={prefs.shuffle} aria-label={say(['Shuffle surahs', 'سور عشوائية'])} onClick={() => setPrefs({ shuffle: !prefs.shuffle })} className={`${ctl} ${prefs.shuffle ? '!text-[color:var(--ap-on)]' : ''}`}>
              <Shuffle className="h-6 w-6" aria-hidden="true" />
            </button>
            <button type="button" aria-label={say(['Previous surah', 'السورة السابقة'])} onClick={c.onPrev} className={ctl}>
              <SkipBack className="h-7 w-7 fill-current" aria-hidden="true" />
            </button>
            <button type="button" aria-label={player.isPlaying ? say(['Pause', 'إيقاف مؤقت']) : say(['Play', 'تشغيل'])} onClick={player.toggle} className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-gradient-to-b from-[var(--ap-on)] to-[var(--ap-on2)] text-white shadow-[0_0_28px_var(--ap-glow)] active:scale-95">
              {player.loading && !player.isPlaying ? <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" /> : player.isPlaying ? <Pause className="h-8 w-8 fill-current" aria-hidden="true" /> : <Play className="ml-1 h-8 w-8 fill-current" aria-hidden="true" />}
            </button>
            <button type="button" aria-label={say(['Next surah', 'السورة التالية'])} onClick={c.onNext} className={ctl}>
              <SkipForward className="h-7 w-7 fill-current" aria-hidden="true" />
            </button>
            <button type="button" aria-label={say(['Repeat', 'تكرار'])} onClick={c.onRepeat} className={`${ctl} ${prefs.repeat !== 'none' ? '!text-[color:var(--ap-on)]' : ''}`}>
              <RepeatIcon className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
          {audioOnly ? (
            <div className="mt-4 grid grid-cols-4 gap-2.5">
              <SpeedButton prefs={prefs} setPrefs={setPrefs} />
              <button type="button" onClick={() => setTimer(true)} className={tool(player.sleepEndsAt !== null)}>
                <Timer className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Timer', 'المؤقت'])}
              </button>
              <button type="button" onClick={c.onPlaylists} className={tool()}>
                <ListMusic className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Playlist', 'قائمة التشغيل'])}
              </button>
              <button type="button" onClick={() => c.flash(say(['The recitation goes on when the screen is off or another app is open.', 'تستمر التلاوة عند إطفاء الشاشة أو فتح تطبيق آخر.']))} className={tool()}>
                <MonitorSmartphone className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Background Play', 'في الخلفية'])}
              </button>
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-5 gap-2">
                <Link to={`/quran/${meta!.surahNumber}?view=translation&ayah=${c.here}`} className={`${tool()} !text-[12px]`}>
                  <Languages className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Translation', 'الترجمة'])}
                </Link>
                <Link to={`/quran/${meta!.surahNumber}?view=tafsir&ayah=${c.here}`} className={`${tool()} !text-[12px]`}>
                  <Layers className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Tafsir', 'التفسير'])}
                </Link>
                <button type="button" onClick={() => setTimer(true)} className={`${tool(player.sleepEndsAt !== null)} !text-[12px]`}>
                  <Timer className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Timer', 'المؤقت'])}
                </button>
                <SpeedButton prefs={prefs} setPrefs={setPrefs} />
                <button type="button" onClick={() => c.openView('range')} className={`${tool(prefs.repeat !== 'none')} !text-[12px]`}>
                  <Repeat className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Repeat', 'تكرار'])}
                </button>
              </div>
              {next && (
                <button type="button" onClick={c.onNext} className={`${GOLD_CARD} mt-3 flex w-full items-center gap-3.5 px-4 py-3 text-start text-[16px] text-white`}>
                  <BookOpen className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">
                    {prefs.shuffle ? say(['Next: a surah by chance', 'التالي: سورة عشوائية']) : <>{say(['Next:', 'التالي:'])} {ar ? next.nameArabic : <>{next.nameTransliteration} <bdi lang="ar">{next.nameArabic}</bdi></>}</>}
                  </span>
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {timer && <TimerSheet player={player} onClose={() => setTimer(false)} />}
    </>
  );
}

/* ------------------------------------------------ the ayahs one under the other ---- */

function AyahList(c: ListenContext) {
  const { say, ar } = useSay();
  const { player, prefs, setPrefs, meta, verses } = c;
  const [tab, setTab] = useState<'ayah' | 'translation' | 'tafsir'>('ayah');
  const [timer, setTimer] = useState(false);
  const translation = usePassage(meta!.surahNumber, prefs.translations[0] ?? 'en.sahih');
  const tafsir = usePassage(meta!.surahNumber, tab === 'tafsir' ? prefs.tafsir : null);
  const box = useRef<HTMLDivElement>(null);
  const current = useCurrentAyah(player);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>(`[data-n="${c.here}"]`);
    if (el && box.current) box.current.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' });
  }, [c.here, tab]);
  const map = tab === 'tafsir' ? tafsir.map : translation.map;
  const dir = tab === 'tafsir' ? editionDir(c.tafsirEditions, prefs.tafsir) : editionDir(c.translationEditions, prefs.translations[0]);
  const r = player.range;
  return (
    <>
      <Header
        back={`/listen/${meta!.surahNumber}`}
        title={say(['Ayah-by-Ayah', 'آية بآية'])}
        sub={
          <>
            {ar ? meta!.nameArabic : meta!.nameTransliteration} • <bdi dir="ltr">{c.here} / {meta!.ayahCount}</bdi>
          </>
        }
        right={
          <Link to="/my/quran" aria-label={say(['Quran settings', 'إعدادات القرآن'])} className={ROUND}>
            <Settings className="h-5 w-5" aria-hidden="true" />
          </Link>
        }
      />
      <div className="px-4">
        <div className="-mx-4 mb-3 h-[clamp(56px,14dvh,118px)] overflow-hidden">
          <img src={kaaba} alt="" className="h-full w-full object-cover [mask-image:linear-gradient(black_70%,transparent)]" />
        </div>
        <Pills label={say(['Show', 'اعرض'])} value={tab} onChange={setTab} items={[['ayah', say(['Ayah-by-Ayah', 'آية بآية'])], ['translation', say(['Translation', 'الترجمة'])], ['tafsir', say(['Tafsir', 'التفسير'])]]} />
        <div ref={box} className="relative h-[calc(100dvh-560px)] min-h-[172px] overflow-y-auto overscroll-contain pe-0.5">
          {verses.map((v) => {
            const on = v.ayahNumber === (player.isPlaying ? current : c.here);
            return (
              <button key={v.ayahNumber} type="button" data-n={v.ayahNumber} onClick={() => c.goTo(meta!.surahNumber, v.ayahNumber, { autoplay: true })} className={`mb-2 flex w-full items-center gap-3 rounded-2xl border px-3 py-2 text-start [content-visibility:auto] [contain-intrinsic-size:auto_86px] ${on ? 'border-[color:var(--ap-on)] bg-gradient-to-b from-[var(--ap-on2)] to-[var(--ap-c1)]' : 'border-[color:var(--ap-line)] bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]'}`}>
                <Star n={v.ayahNumber} className={`h-11 w-11 ${v.ayahNumber > 99 ? 'text-[12px]' : 'text-[14px]'}`} />
                <span className="min-w-0 flex-1">
                  <span lang="ar" dir="rtl" className={`leading-[2.2] text-white ${tab === 'ayah' ? 'line-clamp-2' : 'line-clamp-1'}`} style={{ fontFamily: QURAN_FONT, fontSize: Math.round(21 * prefs.fontScale) }}>
                    <QWords words={splitBasmala(v).rest} /><AyahEnd surah={meta!.surahNumber} ayah={v.ayahNumber} />
                  </span>
                  <span dir={dir} style={{ fontSize: Math.round(14.5 * prefs.fontScale) }} className={`leading-snug text-[#D5E2DE] ${tab === 'ayah' ? 'line-clamp-2' : on ? 'block' : 'line-clamp-4'}`}>
                    {map?.get(v.ayahNumber) ?? ''}
                  </span>
                </span>
                <PlayDot on={on} />
              </button>
            );
          })}
        </div>
        <Controls {...c} />
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          <div className={tool()}>
            <SkipForward className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            <span>{say(['Auto Next', 'التالي تلقائيًا'])}</span>
            <span className="-my-1 origin-center scale-75">
              <Toggle on={prefs.ayahAuto} onChange={(v) => setPrefs({ ayahAuto: v, mode: 'ayah' })} label={say(['Go on to the next ayah', 'الانتقال إلى الآية التالية'])} />
            </span>
          </div>
          <div className={tool()}>
            <Repeat1 className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            <span>{say(['Repeat', 'تكرار'])}</span>
            <span className="-my-1 origin-center scale-75">
              <Toggle on={prefs.repeat === 'ayah'} onChange={(v) => setPrefs({ repeat: v ? 'ayah' : 'none' })} label={say(['Repeat this ayah', 'كرّر هذه الآية'])} />
            </span>
          </div>
          <button type="button" onClick={() => c.openView('range')} className={tool(prefs.repeat === 'range' && Boolean(r))}>
            <Scan className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Range', 'النطاق'])}
            <bdi dir="ltr">{prefs.repeat === 'range' && r ? `${r.from} – ${r.to}` : `1 – ${meta!.ayahCount}`}</bdi>
          </button>
          <button type="button" onClick={() => setTimer(true)} className={tool(player.sleepEndsAt !== null)}>
            <Timer className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Timer', 'المؤقت'])}
            <span>{player.sleepEndsAt === null ? say(['Off', 'متوقف']) : say(['On', 'يعمل'])}</span>
          </button>
        </div>
      </div>
      {timer && <TimerSheet player={player} onClose={() => setTimer(false)} />}
    </>
  );
}

/* ------------------------------------------------ word by word, listening ---- */

function WordAudio(c: ListenContext) {
  const { say, ar } = useSay();
  const { meta, prefs } = c;
  const { groups, index, pick } = useChosen(c);
  const spelling = useSpelling(c);
  const [tab, setTab] = useState<'word' | 'translation' | 'tafsir'>('word');
  const translation = usePassage(meta!.surahNumber, prefs.translations[0] ?? 'en.sahih');
  const tafsir = usePassage(meta!.surahNumber, tab === 'tafsir' ? prefs.tafsir : null);
  const g = groups[index];
  const { info } = useWordInfo(meta!.surahNumber, c.here, g?.position ?? 1, g?.words[0].tokenCanonical);
  const text = translation.map?.get(c.here) ?? '…';
  return (
    <>
      <Header
        back={`/listen/${meta!.surahNumber}`}
        title={say(['Word-by-Word Audio', 'الاستماع كلمة بكلمة'])}
        sub={`${ar ? meta!.nameArabic : meta!.nameTransliteration} • ${say(['Ayah', 'الآية'])} ${c.here}`}
        right={
          <Link to="/my/quran" aria-label={say(['Quran settings', 'إعدادات القرآن'])} className={ROUND}>
            <Settings className="h-5 w-5" aria-hidden="true" />
          </Link>
        }
      />
      <div className="px-4">
        <div className={FRAME}>
        <SurahPlate name={meta!.nameArabic} />
        <div className="bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)] px-3 pb-3 pt-2 text-center">
          <WordRow c={c} groups={groups} index={index} pick={pick} meanings={false} end />
        </div>
        </div>
        <section className={`${GOLD_CARD} my-3 flex items-start gap-3 px-3.5 py-3 text-[16px] leading-relaxed text-[#E9F0ED]`}>
          <span className="mt-0.5 rounded-md bg-[var(--ap-on2)] px-2 text-[14px] font-bold text-white">{(prefs.translations[0] ?? 'en').split('.')[0].toUpperCase()}</span>
          <p dir={editionDir(c.translationEditions, prefs.translations[0])} className="min-w-0 flex-1">
            {text}
          </p>
        </section>
        <Controls {...c} />
        {!c.player.wordTimings && c.player.wordSync === 'failed' && <p className="mt-2 text-center text-[14px] text-[#FDE68A]">{say(['This reciter’s words are not timed yet: the ayah is followed instead.', 'لم تُضبط كلمات هذا القارئ بعد: تُتابَع الآية بدلًا منها.'])}</p>}
        <div className="mt-3">
          <Pills label={say(['Show', 'اعرض'])} value={tab} onChange={setTab} items={[['word', say(['Word', 'الكلمة'])], ['translation', say(['Translation', 'الترجمة'])], ['tafsir', say(['Tafsir', 'التفسير'])]]} />
        </div>
        {tab === 'word' && g && (
          <section className="flex items-stretch gap-3 rounded-2xl border border-[color:var(--ap-line)] bg-gradient-to-r from-[var(--ap-on2)] to-[var(--ap-c2)] px-3.5 py-3">
            <div className="flex min-w-[92px] flex-col items-center justify-center">
              <span lang="ar" dir="rtl" className="text-[26px] leading-[2.1] text-white" style={{ fontFamily: QURAN_FONT }}>
                <QWords words={g.words} />
              </span>
              {!ar && spelling && <span className="text-[14.5px] text-[#E3ECE9]">{spelling.slice(g.position - 1, g.position - 1 + g.words.length).join(' ')}</span>}
            </div>
            <div className="flex items-center border-e border-white/20 pe-3">{info && <SayButton url={info.audio} />}</div>
            <div className="min-w-0 flex-1 self-center">
              <p className="text-[15px] font-semibold text-[#FDE68A]">{ar ? 'الجذر:' : 'Meaning:'}</p>
              <p className="text-[16px] text-white">{ar ? (info?.root ? [...info.root].join(' ') : '—') : (g.meaning ?? '—')}</p>
            </div>
          </section>
        )}
        {tab === 'translation' && (
          <div className={`${CARD} px-4 py-3 text-[16px] leading-relaxed text-[#E9F0ED]`}>
            <span dir={editionDir(c.translationEditions, prefs.translations[0])} className="block">{text}</span>
            <TranslationPick {...c} className="mt-2 flex items-center gap-2 text-[15px] text-[#FDE68A]">
              <Languages className="h-5 w-5" aria-hidden="true" /> {say(['Another translation', 'ترجمة أخرى'])}
            </TranslationPick>
          </div>
        )}
        {tab === 'tafsir' && (
          <p dir={editionDir(c.tafsirEditions, prefs.tafsir)} className={`${CARD} whitespace-pre-line px-4 py-3 text-[16px] leading-relaxed text-[#E9F0ED]`}>
            {tafsir.error ?? (tafsir.map ? tafsir.map.get(c.here) || say(['Explained together with the ayahs around it.', 'شُرحت مع الآيات المجاورة لها.']) : '…')}
          </p>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------ repeat and range ---- */

function RangeView(c: ListenContext) {
  const { say } = useSay();
  const { meta, player, prefs, setPrefs } = c;
  const max = meta!.ayahCount;
  const was = prefs.repeat === 'range' ? player.range : null;
  const [kind, setKind] = useState<'one' | 'custom' | 'surah' | 'rest'>(was ? (was.from === was.to ? 'one' : 'custom') : prefs.repeat === 'ayah' ? 'one' : prefs.repeat === 'surah' ? 'surah' : 'custom');
  const [from, setFrom] = useState(was?.from ?? c.here);
  const [to, setTo] = useState(was?.to ?? Math.min(max, c.here + 4));
  const [times, setTimes] = useState(Number.isFinite(was?.times ?? 3) ? (was?.times ?? 3) : 3);
  const [each, setEach] = useState(was?.each ?? false);
  const [after, setAfter] = useState<'next' | 'stop' | 'again'>(was?.after ?? 'next');
  const a = kind === 'one' ? from : kind === 'surah' ? 1 : from;
  const b = kind === 'one' ? from : kind === 'custom' ? Math.max(from, to) : max;
  const duration = useClockValue(player, (s) => s.duration);
  const t = player.ayahTimings?.ayahs;
  const secs = t && duration ? ((t[b - 1]?.endMs ?? 0) - (t[a - 1]?.startMs ?? 0)) / 1000 : 0;
  const numbers = Array.from({ length: max }, (_, i) => i + 1);
  const apply = () => {
    setPrefs({ repeat: 'range', memorize: false });
    player.setRange(a, b, { times, each: each && a !== b, after });
    player.seekToAyah(a, true);
    c.onFocusAyah(a);
    c.openView('ayahs');
  };
  const select = (label: string, value: number, set: (n: number) => void, disabled = false) => (
    <label className="min-w-0 flex-1 text-[15px] text-white">
      {label}
      <select value={value} disabled={disabled} onChange={(e) => set(Number(e.target.value))} className={`${FIELD} mt-1.5 disabled:opacity-60`}>
        {numbers.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <Header back={`/listen/${meta!.surahNumber}`} title={say(['Repeat & Range', 'التكرار والنطاق'])} sub={say([`Surah ${meta!.nameTransliteration}`, `سورة ${meta!.nameArabic}`])} />
      <div className="px-4">
        <Group icon={BookText} title={say(['Recitation Range', 'نطاق التلاوة'])}>
          <div role="radiogroup" aria-label={say(['Recitation range', 'نطاق التلاوة'])}>
            <Radio on={kind === 'one'} onClick={() => setKind('one')}>{say(['Single Ayah', 'آية واحدة'])}</Radio>
            <Radio on={kind === 'custom'} onClick={() => setKind('custom')}>{say([`Custom Range (${from} – ${Math.max(from, to)})`, `نطاق مخصص (${from} – ${Math.max(from, to)})`])}</Radio>
            <Radio on={kind === 'surah'} onClick={() => setKind('surah')}>{say(['Full Surah', 'السورة كاملة'])}</Radio>
            <Radio
              on={kind === 'rest'}
              onClick={() => {
                setKind('rest');
                setFrom(c.here);
              }}
            >
              {say(['From Current Ayah to End', 'من الآية الحالية إلى النهاية'])}
            </Radio>
          </div>
        </Group>
        <Group icon={Scan} title={say(['Select Ayah Range', 'اختر الآيات'])}>
          <div className="flex gap-4 pb-2 pt-1">
            {select(say(['From Ayah', 'من الآية']), a, setFrom, kind === 'surah')}
            {select(say(['To Ayah', 'إلى الآية']), b, setTo, kind !== 'custom')}
          </div>
        </Group>
        <Group icon={Repeat} title={say(['Repeat Settings', 'إعدادات التكرار'])}>
          <div className="flex items-center justify-between py-1.5 text-[16px] text-white">
            {say(['Repeat Count', 'عدد المرات'])}
            <span dir="ltr" className="flex items-center rounded-full border border-[color:var(--ap-line)] bg-black/25">
              <button type="button" aria-label={say(['Fewer', 'أقل'])} onClick={() => setTimes(Math.max(1, times - 1))} className="flex h-11 w-12 items-center justify-center rounded-full bg-[var(--ap-on2)] text-[22px] text-white">
                −
              </button>
              <span role="status" className="w-12 text-center text-[18px] font-bold tabular-nums">{times}</span>
              <button type="button" aria-label={say(['More', 'أكثر'])} onClick={() => setTimes(Math.min(99, times + 1))} className="flex h-11 w-12 items-center justify-center rounded-full bg-[var(--ap-on2)] text-[22px] text-white">
                +
              </button>
            </span>
          </div>
          <div role="radiogroup" aria-label={say(['Repeat mode', 'طريقة التكرار'])}>
            <Radio on={each} onClick={() => setEach(true)}>{say(['Repeat Each Ayah', 'كرّر كل آية'])}</Radio>
            <Radio on={!each} onClick={() => setEach(false)}>{say([`Repeat Full Range (${a} – ${b})`, `كرّر النطاق كله (${a} – ${b})`])}</Radio>
          </div>
        </Group>
        <Group icon={Flag} title={say(['After Completion', 'بعد الانتهاء'])}>
          <div role="radiogroup" aria-label={say(['After completion', 'بعد الانتهاء'])}>
            <Radio on={after === 'next'} onClick={() => setAfter('next')}>{say(['Continue to Next Ayah', 'تابع إلى الآية التالية'])}</Radio>
            <Radio on={after === 'stop'} onClick={() => setAfter('stop')}>{say(['Stop Playback', 'أوقف التشغيل'])}</Radio>
            <Radio on={after === 'again'} onClick={() => setAfter('again')}>{say(['Repeat the Same Range Again', 'كرّر النطاق نفسه مجددًا'])}</Radio>
          </div>
        </Group>
        {secs > 0 && (
          <p className="mb-2 flex items-center justify-center gap-2 text-[14.5px] text-[#CFDDD8]">
            <SquareStack className="h-4 w-4 text-[#FACC15]" aria-hidden="true" /> {say(['About', 'نحو'])} {formatClock((secs * times) / prefs.speed)}
          </p>
        )}
        <button type="button" onClick={apply} disabled={!player.ayahTimings} className={GOLD}>
          <Play className="h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" /> {say(['Apply and Play', 'طبّق وشغّل'])}
        </button>
        {!player.ayahTimings && player.ayahSync === 'failed' && <p className="mt-2 text-center text-[14.5px] text-[#FDE68A]">{say(['This reciter’s ayahs are not timed, so a range cannot be repeated. Please choose another reciter.', 'آيات هذا القارئ غير مضبوطة زمنيًا، فلا يمكن تكرار نطاق. يُرجى اختيار قارئ آخر.'])}</p>}
      </div>
    </>
  );
}
