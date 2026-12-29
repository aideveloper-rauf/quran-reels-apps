/** Reminders, sound, goals and today's dashboard (app designs 9 and 10). Everything is kept and counted on this device. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AudioLines, Bell, BookHeart, BookOpen, BookOpenText, CalendarPlus, CirclePlay, Clock, Flag, Gauge, GraduationCap, Headphones, ListMusic, MonitorSmartphone, MoonStar, Newspaper, Plus, Repeat, SkipForward, Sparkles, Star as StarIcon, Target, Timer, Trash2, Volume2, type LucideIcon } from 'lucide-react';
import { LANGUAGES } from '../../site/lang.ts';
import { hijri, localDay, MONTHS } from '../../site/hijri.ts';
import { CITIES, PRAYERS, usePlace, type PrayerData } from '../../pages/UmmahPage.tsx';
import { adhkarSetsDoneToday } from '../../pages/DuasPages.tsx';
import { useDuaOfTheDay } from '../duas/library.ts';
import { loadAyah, REFS, type Ayah } from '../mobile/MobileHome.tsx';
import { useContent, useLocalState } from '../site/PageKit.tsx';
import { courseName, COURSES, useCourses } from '../learn/learn.ts';
import bell from '../../assets/app/bell.webp';
import phones from '../../assets/app/phones.webp';
import rehal from '../../assets/app/rehal.webp';
import sunrise from '../../assets/app/sunrise.webp';
import { addRange, dayKey, size, TOTAL_AYAHS, useActivity, useGoal, useStats, type Activity } from './activity.ts';
import { QUARTERS, useSurahs } from './Explorer.tsx';
import { ReciterSelect } from './Mine.tsx';
import { Ring } from './Progress.tsx';
import { saveFile, useNames, usePrefs } from './store.ts';
import { QAyah } from '../quran-text/QuranWords.tsx';
import { Bar, CARD, FIELD, GOLD, GOLD_CARD, Group, Header, Heading, Hero, Line, Radio, Row, Screen, Sheet, Toggle, useSay, type Two } from './ui.tsx';

/* ------------------------------------------------ reminders ---- */

const REMIND: { key: string; icon: LucideIcon; name: Two; text: Two; time: string; to: string }[] = [
  { key: 'ayah', icon: BookOpen, name: ['Daily Ayah', 'آية اليوم'], text: ['One ayah every day', 'آية كل يوم'], time: '07:00', to: '/my/today' },
  { key: 'morning', icon: Sparkles, name: ['Morning Adhkar', 'أذكار الصباح'], text: ['Start the day with remembrance', 'ابدأ يومك بالذكر'], time: '06:30', to: '/daily-adhkar?c=morning' },
  { key: 'evening', icon: MoonStar, name: ['Evening Adhkar', 'أذكار المساء'], text: ['End the day with remembrance', 'اختم يومك بالذكر'], time: '17:00', to: '/daily-adhkar?c=evening' },
  { key: 'reading', icon: BookOpenText, name: ['Quran Reading', 'قراءة القرآن'], text: ['Time for your daily reading', 'وقت وردك اليومي'], time: '20:00', to: '/quran' },
  { key: 'hifz', icon: Target, name: ['Memorization & Revision', 'الحفظ والمراجعة'], text: ['Learn a little, revise a little', 'احفظ قليلًا وراجع قليلًا'], time: '21:00', to: '/my/hifz' },
  { key: 'playlist', icon: ListMusic, name: ['My Playlist', 'قائمة التشغيل'], text: ['Listen to your surahs', 'استمع إلى سورك'], time: '22:00', to: '/my/playlists' },
];
type Reminders = Record<string, { on: boolean; time: string }>;

/** A calendar file: each reminder comes back every day at the phone's own time, with an alarm. */
function calendarFile(list: { key: string; title: string; time: string; url: string }[]) {
  const day = dayKey().replaceAll('-', '');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const text = (s: string) => s.replace(/([\\;,])/g, '\\$1');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Quran Studio//Reminders//EN', 'CALSCALE:GREGORIAN',
    ...list.flatMap((r) => [
      'BEGIN:VEVENT', `UID:${r.key}@quranstudio.org`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${r.time.replace(':', '')}00`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY', `SUMMARY:${text(r.title)}`, `URL:${r.url}`,
      'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${text(r.title)}`, 'END:VALARM', 'END:VEVENT',
    ]),
    'END:VCALENDAR', '',
  ].join('\r\n');
}

export function Reminders() {
  const { say } = useSay();
  const [list, setList] = useLocalState<Reminders>('qs.reminders.v1', {});
  const { place, setPlace, locate, locating, error } = usePlace();
  const prayer = useContent<PrayerData>(place ? `/prayer-times?lat=${place.lat}&lng=${place.lng}` : null);
  const [saved, setSaved] = useState(false);
  const of = (r: (typeof REMIND)[number]) => list[r.key] ?? { on: false, time: r.time };
  const chosen = REMIND.filter((r) => of(r).on);
  const put = (r: (typeof REMIND)[number], p: Partial<{ on: boolean; time: string }>) => {
    setSaved(false);
    setList((l) => ({ ...l, [r.key]: { ...of(r), ...p } }));
  };
  const all = chosen.length === REMIND.length;
  const PRAYER_AR: Record<string, string> = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  return (
    <Screen tab="profile" header={<Header back="/my/settings" title={say(['Notification Settings', 'إعدادات التذكير'])} sub={say(['Choose your daily reminders', 'اختر تذكيراتك اليومية'])} />}>
      <Hero src={bell} className="h-[130px]" />
      <section className={`${GOLD_CARD} mb-3 px-4`}>
        <Line icon={Bell} label={say(['All reminders', 'كل التذكيرات'])}>
          <Toggle on={all} label={say(['All reminders', 'كل التذكيرات'])} onChange={(v) => (setSaved(false), setList((l) => Object.fromEntries(REMIND.map((r) => [r.key, { time: l[r.key]?.time ?? r.time, on: v }]))))} />
        </Line>
      </section>
      {REMIND.map((r) => {
        const v = of(r);
        return (
          <div key={r.key} className={`${CARD} mb-2 flex min-h-[66px] items-center gap-3 px-3.5 py-2`}>
            <r.icon className="h-7 w-7 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold leading-snug text-white">{say(r.name)}</span>
              {v.on ? (
                <input type="time" value={v.time} onChange={(e) => e.target.value && put(r, { time: e.target.value })} aria-label={`${say(r.name)}: ${say(['time', 'الوقت'])}`} className="mt-0.5 h-9 rounded-lg border border-white/20 bg-black/25 px-2 text-[16px] text-[#FDE68A] [color-scheme:dark]" />
              ) : (
                <span className="block truncate text-[14px] text-[#C3D4CE]">{say(r.text)}</span>
              )}
            </span>
            <Toggle on={v.on} onChange={(on) => put(r, { on })} label={say(r.name)} />
          </div>
        );
      })}
      <button
        type="button"
        disabled={!chosen.length}
        onClick={() => {
          saveFile('quran-studio-reminders.ics', calendarFile(chosen.map((r) => ({ key: r.key, title: say(r.name), time: of(r).time, url: `https://quranstudio.org${r.to}` }))), 'text/calendar');
          setSaved(true);
        }}
        className={`${GOLD} mt-3`}
      >
        <CalendarPlus className="h-5 w-5" aria-hidden="true" /> {say(['Add to my phone’s calendar', 'أضفها إلى تقويم الهاتف'])}
      </button>
      <p role="status" className="mt-2.5 text-[14.5px] leading-relaxed text-[#D5E2DE]">
        {saved
          ? say(['Open the file and add the events. To change a reminder later, change or delete it in your calendar.', 'افتح الملف وأضف المواعيد. ولتغيير تذكير لاحقًا عدّله أو احذفه في التقويم.'])
          : say(['Your phone’s calendar rings every day at the times you chose, also while the app is closed.', 'يذكّرك تقويم هاتفك كل يوم في الأوقات التي اخترتها، حتى والتطبيق مغلق.'])}
      </p>
      <Heading>{say(['Prayer Times Today', 'مواقيت الصلاة اليوم'])}</Heading>
      <section className={`${GOLD_CARD} px-4 py-3`}>
        <label className="block text-[15px] text-white">
          {say(['City', 'المدينة'])}
          <select value={place?.name ?? ''} onChange={(e) => (e.target.value === 'here' ? locate() : setPlace(CITIES.find((c) => c.name === e.target.value) ?? null))} className={`${FIELD} mt-1.5`}>
            <option value="">{say(['Choose', 'اختر'])}</option>
            <option value="here">{say(['Where I am now', 'موقعي الحالي'])}</option>
            {place && !CITIES.some((c) => c.name === place.name) && <option value={place.name}>{say(['My location', 'موقعي'])}</option>}
            {CITIES.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </label>
        {(locating || prayer.loading) && place !== null && <p className="mt-2 text-[14.5px] text-[#C3D4CE]">{say(['Loading…', 'جارٍ التحميل…'])}</p>}
        {(error || prayer.error) && <p role="alert" className="mt-2 text-[14.5px] text-[#FDE68A]">{say(['That did not work. Please choose a city.', 'لم ينجح ذلك. اختر مدينة من فضلك.'])}</p>}
        {prayer.data && (
          <ul className="mt-2 grid grid-cols-3 gap-2">
            {PRAYERS.map(([k, label]) => (
              <li key={k} className="rounded-xl bg-black/25 py-2 text-center">
                <span className="block text-[14px] text-[#C3D4CE]">{say([label, PRAYER_AR[k]])}</span>
                <bdi dir="ltr" className="text-[16px] font-bold text-white">
                  {prayer.data!.prayer.prayer_times[k]}
                </bdi>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="mt-2.5">
        <Row icon={Newspaper} title={say(['News of the Muslim world', 'أخبار العالم الإسلامي'])} to="/news" />
      </div>
    </Screen>
  );
}

/* ------------------------------------------------ sound ---- */

export function AudioSettings() {
  const { say } = useSay();
  const [prefs, setPrefs] = usePrefs();
  return (
    <Screen tab="profile" header={<Header back="/my/settings" title={say(['Recitation & Audio', 'التلاوة والصوت'])} sub={say(['Set the sound as you like it', 'اضبط الصوت كما تحب'])} />}>
      <Hero src={phones} className="h-[130px]" />
      <Group icon={Headphones} title={say(['Default Reciter', 'القارئ الافتراضي'])}>
        <div className="pb-2">
          <ReciterSelect value={prefs.reciter} onChange={(reciter) => setPrefs({ reciter })} />
        </div>
      </Group>
      <section className={`${GOLD_CARD} mb-3 px-4 py-1`}>
        <Line icon={Gauge} label={say(['Playback Speed', 'سرعة التلاوة'])}>
          <select value={prefs.speed} onChange={(e) => setPrefs({ speed: Number(e.target.value) })} aria-label={say(['Playback speed', 'سرعة التلاوة'])} className={`${FIELD} !h-11 !w-auto`}>
            {[0.75, 1, 1.25, 1.5].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </Line>
        <Line icon={Repeat} label={say(['Repeat', 'التكرار'])}>
          <select value={prefs.repeat === 'range' ? 'none' : prefs.repeat} onChange={(e) => setPrefs({ repeat: e.target.value as 'none' })} aria-label={say(['Repeat', 'التكرار'])} className={`${FIELD} !h-11 !w-auto`}>
            <option value="none">{say(['Off', 'بدون'])}</option>
            <option value="ayah">{say(['Ayah', 'الآية'])}</option>
            <option value="surah">{say(['Surah', 'السورة'])}</option>
          </select>
        </Line>
        <Line icon={SkipForward} label={say(['Auto Play Next Ayah', 'تشغيل الآية التالية'])}>
          <Toggle on={prefs.ayahAuto} onChange={(v) => setPrefs({ ayahAuto: v })} label={say(['Auto play the next ayah', 'تشغيل الآية التالية'])} />
        </Line>
        <Line icon={CirclePlay} label={say(['Auto Play Next Surah', 'تشغيل السورة التالية'])}>
          <Toggle on={prefs.autoNext} onChange={(v) => setPrefs({ autoNext: v })} label={say(['Auto play the next surah', 'تشغيل السورة التالية'])} />
        </Line>
        <Line icon={MonitorSmartphone} label={say(['Keep Screen On', 'إبقاء الشاشة مضاءة'])}>
          <Toggle on={prefs.keepAwake} onChange={(v) => setPrefs({ keepAwake: v })} label={say(['Keep the screen on', 'إبقاء الشاشة مضاءة'])} />
        </Line>
        <Line icon={Volume2} label={say(['Volume', 'مستوى الصوت'])}>
          <input type="range" min={0} max={1} step={0.05} value={prefs.volume} onChange={(e) => setPrefs({ volume: Number(e.target.value) })} aria-label={say(['Volume', 'مستوى الصوت'])} className="h-8 w-[45%] accent-[var(--ap-on1)]" />
        </Line>
      </section>
      <Row icon={Timer} title={say(['Sleep Timer', 'مؤقت النوم'])} sub={say(['In the player, while listening', 'في المشغّل أثناء الاستماع'])} to="/listen" />
      <Row icon={AudioLines} title={say(['Background Playback', 'التشغيل في الخلفية'])} sub={say(['Always on: plays with the screen off', 'يعمل دائمًا حتى والشاشة مطفأة'])} right={null} />
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['On iPhone the volume is set with the buttons of the phone. Every reciter is played in the best quality we have.', 'على الآيفون يُضبط الصوت بأزرار الهاتف. وتُشغَّل كل تلاوة بأفضل جودة متوفرة لدينا.'])}</p>
    </Screen>
  );
}

/* ------------------------------------------------ goals ---- */

interface Goals {
  /** One juz in seven days. */
  week?: boolean;
  /** One whole surah a day. */
  surah?: boolean;
  /** Minutes of listening a day. */
  listen?: number;
  /** Minutes of reading a day. */
  read?: number;
}
/** Ayahs read or heard since a moment, each counted once. */
function ayahsSince(a: Activity, from: number) {
  const m = new Map<number, [number, number][]>();
  for (const s of a.sessions) if (s.end >= from) m.set(s.s, addRange(m.get(s.s) ?? [], s.from, s.to));
  return [...m.values()].reduce((n, l) => n + size(l), 0);
}
const midnight = () => new Date().setHours(0, 0, 0, 0);
const JUZ = Math.round(TOTAL_AYAHS / 30);

export function GoalsPage() {
  const { say } = useSay();
  const surahs = useSurahs();
  const counts = useMemo(() => surahs.map((s) => s.ayahCount), [surahs]);
  const stats = useStats(counts, QUARTERS);
  const [a] = useActivity();
  const [goal, setGoal] = useGoal();
  const [goals, setGoals] = useLocalState<Goals>('qs.goals.v1', {});
  const [sheet, setSheet] = useState(false);
  const end = goal ? new Date(new Date(goal.from).setMonth(new Date(goal.from).getMonth() + goal.months)) : null;
  const left = end ? Math.max(0, Math.ceil((end.getTime() - Date.now()) / 864e5)) : 0;
  const todo = TOTAL_AYAHS - stats.ayahs;
  const gone = goal && end ? (Date.now() - Date.parse(goal.from)) / (end.getTime() - Date.parse(goal.from)) : 0;
  const onTrack = stats.percent / 100 >= gone - 0.02;
  const day = a.days[dayKey()] ?? { r: 0, l: 0 };
  const whole = a.sessions.filter((s) => s.end >= midnight() && s.from === 1 && counts[s.s - 1] === s.to).length;
  const rows: [string, LucideIcon, Two, number, number, Two, () => void][] = [
    ...(goal ? [['all', Flag, ['Complete the Quran', 'ختم القرآن'], stats.ayahs, TOTAL_AYAHS, ['ayahs', 'آية'], () => setGoal(null)] as [string, LucideIcon, Two, number, number, Two, () => void]] : []),
    ...(goals.week ? [['week', BookOpenText, ['One juz a week', 'جزء كل أسبوع'], ayahsSince(a, Date.now() - 7 * 864e5), JUZ, ['ayahs in 7 days', 'آية في ٧ أيام'], () => setGoals((g) => ({ ...g, week: undefined }))] as [string, LucideIcon, Two, number, number, Two, () => void]] : []),
    ...(goals.surah ? [['surah', BookOpen, ['One surah a day', 'سورة كل يوم'], whole, 1, ['surah today', 'سورة اليوم'], () => setGoals((g) => ({ ...g, surah: undefined }))] as [string, LucideIcon, Two, number, number, Two, () => void]] : []),
    ...(goals.read ? [['read', Clock, ['Read every day', 'قراءة كل يوم'], Math.floor(day.r / 60), goals.read, ['minutes today', 'دقيقة اليوم'], () => setGoals((g) => ({ ...g, read: undefined }))] as [string, LucideIcon, Two, number, number, Two, () => void]] : []),
    ...(goals.listen ? [['listen', Headphones, ['Listen every day', 'استماع كل يوم'], Math.floor(day.l / 60), goals.listen, ['minutes today', 'دقيقة اليوم'], () => setGoals((g) => ({ ...g, listen: undefined }))] as [string, LucideIcon, Two, number, number, Two, () => void]] : []),
  ];
  const minutes = (key: 'read' | 'listen', label: Two, icon: LucideIcon) => (
    <Line icon={icon} label={say(label)}>
      <select value={goals[key] ?? 0} onChange={(e) => setGoals((g) => ({ ...g, [key]: Number(e.target.value) || undefined }))} aria-label={say(label)} className={`${FIELD} !h-11 !w-auto`}>
        <option value={0}>{say(['Off', 'بدون'])}</option>
        {[5, 10, 15, 20, 30, 45, 60].map((n) => (
          <option key={n} value={n}>
            {n} {say(['min', 'دقيقة'])}
          </option>
        ))}
      </select>
    </Line>
  );
  const tile = (value: ReactNode, label: string) => (
    <div className={`${GOLD_CARD} px-1.5 py-3 text-center`}>
      <strong className="block text-[19px] leading-tight text-white">{value}</strong>
      <span className="text-[13px] leading-tight text-[#D5E2DE]">{label}</span>
    </div>
  );
  return (
    <Screen tab="profile" header={<Header back="/profile" title={say(['My Quran Goals', 'أهدافي مع القرآن'])} sub={say(['Small steps every day', 'خطوات صغيرة كل يوم'])} />}>
      <Hero src={rehal} className="h-[214px]">
        <div className="relative pt-2">
          <Ring percent={stats.percent}>
            <BookOpen className="h-8 w-8 text-[#FACC15]" aria-hidden="true" />
            <strong className="text-[32px] leading-tight text-white">{stats.percent > 0 && stats.percent < 10 ? stats.percent.toFixed(1) : Math.round(stats.percent)}%</strong>
            <span className="text-[14.5px] text-[#E3ECE9]">{say(['of the Quran', 'من القرآن'])}</span>
          </Ring>
        </div>
      </Hero>
      <div className="mb-3 grid grid-cols-3 gap-2.5">
        {tile(goal ? left : '–', say(['Days Left', 'أيام متبقية']))}
        {tile(30 - stats.juzDone, say(['Juz Remaining', 'أجزاء متبقية']))}
        {tile(goal ? (onTrack ? say(['On track', 'في الموعد']) : say(['Behind', 'متأخر'])) : '–', say(['Pace', 'الوتيرة']))}
      </div>
      {goal && left > 0 && todo > 0 && (
        <p className={`${CARD} mb-3 px-4 py-3 text-[15.5px] leading-relaxed text-white`}>{say([`To finish in time: about ${Math.ceil(todo / left)} ayahs a day.`, `للإتمام في الموعد: نحو ${Math.ceil(todo / left)} آية يوميًا.`])}</p>
      )}
      <Heading>{say(['My Goals', 'أهدافي'])}</Heading>
      {rows.length === 0 && <p className={`${CARD} mb-2 px-4 py-5 text-center text-[16px] text-[#D5E2DE]`}>{say(['No goal yet. Choose one that you can keep every day.', 'لا هدف بعد. اختر ما تستطيع المداومة عليه.'])}</p>}
      {rows.map(([k, Icon, label, have, of, unit, drop]) => (
        <section key={k} className={`${GOLD_CARD} mb-2.5 flex items-center gap-3.5 py-3 pe-1.5 ps-4`}>
          <Icon className="h-8 w-8 shrink-0 text-[#FACC15]" strokeWidth={1.6} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="mb-1.5 flex items-baseline justify-between gap-2 text-[16.5px] font-semibold text-white">
              {say(label)} <span className="text-[14.5px] font-normal">{Math.min(100, Math.floor((have / of) * 100))}%</span>
            </p>
            <Bar share={have / of} label={say(label)} />
            <p className="mt-1 text-[14px] text-[#C3D4CE]">
              <bdi dir="ltr">
                {have.toLocaleString('en')} / {of.toLocaleString('en')}
              </bdi>{' '}
              {say(unit)}
            </p>
          </div>
          <button type="button" onClick={drop} aria-label={`${say(['Remove', 'إزالة'])}: ${say(label)}`} className="flex h-11 w-11 shrink-0 items-center justify-center text-[#E3ECE9]">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </section>
      ))}
      <button type="button" onClick={() => setSheet(true)} className={`${GOLD} mt-3`}>
        <Plus className="h-5 w-5" aria-hidden="true" /> {say(['Add Goal', 'أضف هدفًا'])}
      </button>
      {sheet && (
        <Sheet title={say(['My Goals', 'أهدافي'])} onClose={() => setSheet(false)}>
          <p className="mb-1 text-[16px] font-semibold text-[#FACC15]">{say(['Complete the Quran in', 'ختم القرآن خلال'])}</p>
          <div role="radiogroup" aria-label={say(['Complete the Quran in', 'ختم القرآن خلال'])} className="mb-2 grid grid-cols-2">
            {[1, 2, 3, 6, 12].map((m) => (
              <Radio key={m} on={goal?.months === m} onClick={() => setGoal({ months: m, from: new Date().toISOString() })}>
                {say([`${m} month${m > 1 ? 's' : ''}`, m === 1 ? 'شهر' : m === 2 ? 'شهرين' : m === 12 ? 'سنة' : `${m} أشهر`])}
              </Radio>
            ))}
            <Radio on={!goal} onClick={() => setGoal(null)}>
              {say(['Off', 'بدون'])}
            </Radio>
          </div>
          <Line icon={BookOpenText} label={say(['One juz a week', 'جزء كل أسبوع'])}>
            <Toggle on={Boolean(goals.week)} onChange={(v) => setGoals((g) => ({ ...g, week: v || undefined }))} label={say(['One juz a week', 'جزء كل أسبوع'])} />
          </Line>
          <Line icon={BookOpen} label={say(['One surah a day', 'سورة كل يوم'])}>
            <Toggle on={Boolean(goals.surah)} onChange={(v) => setGoals((g) => ({ ...g, surah: v || undefined }))} label={say(['One surah a day', 'سورة كل يوم'])} />
          </Line>
          {minutes('read', ['Read every day', 'قراءة كل يوم'], Clock)}
          {minutes('listen', ['Listen every day', 'استماع كل يوم'], Headphones)}
          <button type="button" onClick={() => setSheet(false)} className={`${GOLD} mt-4`}>
            {say(['Done', 'تمّ'])}
          </button>
        </Sheet>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ today ---- */

export function TodayPage() {
  const { say, ar, lang } = useSay();
  const names = useNames(useSurahs());
  const [a] = useActivity();
  const [goals] = useLocalState<Goals>('qs.goals.v1', {});
  const [courses] = useCourses();
  const [ayah, setAyah] = useState<Ayah | null>(null);
  const dua = useDuaOfTheDay();
  const adhkar = useState(adhkarSetsDoneToday)[0];
  const n = Math.floor(localDay().getTime() / 864e5);
  const h = hijri(localDay());
  useEffect(() => {
    let alive = true;
    // The first of the ayahs of the home page today.
    const [s, v] = REFS[(n * 4) % REFS.length];
    void loadAyah(s, v, ar ? '' : (LANGUAGES.find((l) => l.code === lang)?.translation ?? 'en.sahih')).then((x) => alive && setAyah(x));
    return () => {
      alive = false;
    };
  }, [n, ar, lang]);
  // Go on with the course begun; otherwise one for this day.
  const begun = COURSES.find((c) => courses[c.id] && courses[c.id].done.length < courses[c.id].of);
  const course = begun ?? COURSES[n % COURSES.length];
  const day = a.days[dayKey()] ?? { r: 0, l: 0 };
  const bar = (label: Two, have: number, of: number, unit: Two) => (
    <div className="mb-3 last:mb-0">
      <p className="mb-1.5 flex justify-between text-[15px] text-white">
        {say(label)}{' '}
        <span>
          <bdi dir="ltr">
            {have} / {of}
          </bdi>{' '}
          {say(unit)}
        </span>
      </p>
      <Bar share={have / of} label={say(label)} />
    </div>
  );
  return (
    <Screen tab="home" header={<Header logo back="/" title={say(['Today’s Learning', 'تعلّم اليوم'])} sub={new Date().toLocaleDateString(ar ? 'ar-u-nu-latn' : lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} />}>
      <Hero src={sunrise} className="h-[110px]">
        <p className="absolute inset-x-0 bottom-5 text-center text-[18px] font-bold text-white [text-shadow:0_2px_10px_#000,0_0_4px_#000]">
          {h.day} {say(MONTHS[h.month - 1])} {h.year} {say(['AH', 'هـ'])}
        </p>
      </Hero>
      {ayah && (
        <section className={`${GOLD_CARD} mb-2.5 px-4 py-3.5`}>
          <h2 className="flex items-center gap-2 text-[16.5px] font-bold text-[#FACC15]">
            <StarIcon className="h-5 w-5 fill-current" aria-hidden="true" /> {say(['Daily Ayah', 'آية اليوم'])}
          </h2>
          <p lang="ar" dir="rtl" className="font-quran mt-1 text-center text-[26px] leading-[2] text-white">
            <QAyah surah={ayah.surah} ayah={ayah.ayah} text={ayah.arabic} />
          </p>
          {ayah.translation && (
            <p dir="auto" className="text-center text-[15.5px] leading-relaxed text-[#D5E2DE]">
              {ayah.translation}
            </p>
          )}
          <p className="mt-2 text-center text-[14px] text-[#FDE68A]">
            {names.surah(ayah.surah)} <bdi dir="ltr">{`${ayah.surah}:${ayah.ayah}`}</bdi>
          </p>
        </section>
      )}
      <Row icon={MoonStar} title={say(['Daily Adhkar', 'أذكار اليوم'])} sub={say([`${adhkar.done} of ${adhkar.total} sets done today`, `${adhkar.done} من ${adhkar.total} مكتملة اليوم`])} to="/daily-adhkar" />
      <Row icon={BookHeart} title={say(['Today’s Dua', 'دعاء اليوم'])} sub={dua ? say([dua.title, dua.titleAr]) : '…'} to={dua ? `/duas?d=${dua.slug}` : '/duas'} />
      <Row icon={GraduationCap} title={begun ? say(['Continue your course', 'تابع دورتك']) : say(['Islamic Lesson', 'درس إسلامي'])} sub={courseName(course, lang)} to={`/learn/courses?c=${course.id}`} />
      <Row icon={CirclePlay} title={say(['Short Bayan', 'موعظة قصيرة'])} sub={say(['Talks to watch', 'محاضرات للمشاهدة'])} to="/talks" />
      <Heading>{say(['Today’s Progress', 'تقدّم اليوم'])}</Heading>
      <section className={`${GOLD_CARD} px-4 py-4`}>
        {bar(['Reading', 'القراءة'], Math.floor(day.r / 60), goals.read ?? 10, ['min', 'دقيقة'])}
        {bar(['Listening', 'الاستماع'], Math.floor(day.l / 60), goals.listen ?? 10, ['min', 'دقيقة'])}
        {bar(['Adhkar', 'الأذكار'], adhkar.done, adhkar.total, ['sets', 'مجموعات'])}
      </section>
      <div className="mt-2.5">
        <Row icon={Target} title={say(['My goals', 'أهدافي'])} to="/my/goals" />
      </div>
    </Screen>
  );
}
