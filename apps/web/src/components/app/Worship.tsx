/** Prayer times, Qibla, calendar, Islamic days and the 99 Names on the phone (app designs 16 to 19, 21 and 24). */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, BellOff, Bookmark, CalendarDays, CalendarPlus, CalendarRange, Camera, ChevronLeft, ChevronRight, CircleCheck, Compass, Info, LocateFixed, Map as MapIcon, MapPin, Moon, MoonStar, Search, SlidersHorizontal, Star as StarIcon, Sun, Sunrise, Sunset, Timer, type LucideIcon } from 'lucide-react';
import { CITIES, type Place } from '../../pages/UmmahPage.tsx';
import { comingDays, hijri, localDay, MONTHS } from '../../site/hijri.ts';
import { Failed, Loading, useContent, useLocalState } from '../site/PageKit.tsx';
import court from '../../assets/app/court.webp';
import domes from '../../assets/app/domes.webp';
import haram from '../../assets/app/haram.webp';
import kaabaDot from '../../assets/app/compass-kaaba.webp';
import goldMosque from '../../assets/app/mosque-gold.webp';
import evening from '../../assets/app/evening.webp';
import makkah from '../../assets/app/makkah.webp';
import sleepArt from '../../assets/app/sleep.webp';
import greenDome from '../../assets/app/green-dome.webp';
import night from '../../assets/app/night.webp';
import LAND from './land.json';
import { cityName, clock12, FIVE, moonAt, prayedAll, PRAYER_NAME, qiblaOf, turnTo, useBells, useCompass, usePrayer, useWorship, wayToKaaba, wind, type Prayer } from './prayer.ts';
import { saveFile } from './store.ts';
import { CARD, Empty, FIELD, GOLD, GOLD_CARD, Header, Heading, Hero, More, ON, PicRow, ROUND, Row, Screen, SearchLink, Sheet, Star, Tiles, useSay, type Two } from './ui.tsx';

export const PRAYER_ICON: Record<Prayer, LucideIcon> = { fajr: Sunrise, dhuhr: Sun, asr: Sun, maghrib: Sunset, isha: MoonStar };
const UMM: Two = ['Dates by the Umm al-Qura calendar; they can differ by a day or two where the moon is sighted.', 'التواريخ بتقويم أم القرى، وقد تختلف يومًا أو يومين حسب رؤية الهلال.'];

export function useDates() {
  const { say, ar } = useSay();
  const lang = ar ? 'ar-u-nu-latn' : 'en-GB';
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' });
  return {
    short: (d: Date) => f({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(d),
    month: (d: Date) => f({ month: 'long', year: 'numeric' }).format(d),
    weekday: (d: Date) => f({ weekday: 'short' }).format(d),
    hijri: (d: Date) => {
      const h = hijri(d);
      return `${h.day} ${say(MONTHS[h.month - 1])} ${h.year} ${say(['AH', 'هـ'])}`;
    },
    inDays: (n: number) => new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(n, 'day'),
  };
}
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 864e5);
const left = (ms: number, seconds = true) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}${seconds ? `:${two(s % 60)}` : ''}`;
};

/* ------------------------------------------------ where ---- */

type Ctl = ReturnType<typeof usePrayer>['ctl'];
export function PlaceSheet({ ctl, onClose }: { ctl: Ctl; onClose: () => void }) {
  const { say } = useSay();
  const [q, setQ] = useState('');
  const was = useRef(ctl.place);
  useEffect(() => {
    if (ctl.place !== was.current) onClose();
  }, [ctl.place, onClose]);
  const list = CITIES.filter((c) => cityName(c.name).some((n) => n.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <Sheet title={say(['Where are you?', 'أين أنت؟'])} onClose={onClose}>
      <button type="button" onClick={ctl.locate} disabled={ctl.locating} className={GOLD}>
        <LocateFixed className="h-5 w-5" aria-hidden="true" /> {ctl.locating ? say(['Looking…', 'جارٍ التحديد…']) : say(['Use my location', 'استخدم موقعي'])}
      </button>
      {ctl.error && <p role="alert" className="mt-2 text-[15px] text-rose-200">{say(['Your location was not shared. Please choose a city.', 'لم تتم مشاركة الموقع. اختر مدينة من فضلك.'])}</p>}
      <p className="my-2.5 text-[14px] text-[#C3D4CE]">{say(['Your place stays on this device. Only rounded numbers (about 1 km) are used to ask for the times.', 'يبقى موقعك على هذا الجهاز، ولا نستخدم إلا أرقامًا مقرّبة (نحو كيلومتر) لطلب المواقيت.'])}</p>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={say(['Search a city', 'ابحث عن مدينة'])} aria-label={say(['Search a city', 'ابحث عن مدينة'])} className={`${FIELD} mb-2`} />
      {list.map((c) => (
        <Row key={c.name} icon={MapPin} title={say(cityName(c.name))} right={ctl.place?.name === c.name ? <CircleCheck className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> : null} onClick={() => (ctl.place?.name === c.name ? onClose() : ctl.setPlace(c))} />
      ))}
      {!list.length && <p className="py-3 text-center text-[15.5px] text-[#D5E2DE]">{say(['Not in the list: use your location.', 'ليست في القائمة: استخدم موقعك.'])}</p>}
    </Sheet>
  );
}
const NeedPlace = ({ onPick }: { onPick: () => void }) => {
  const { say } = useSay();
  return (
    <Empty icon={MapPin}>
      <p>{say(['Choose your city, or share your location, to see today’s prayer times and the Qibla.', 'اختر مدينتك أو شارك موقعك لترى مواقيت اليوم والقبلة.'])}</p>
      <button type="button" onClick={onPick} className={`${GOLD} mt-4`}>
        <MapPin className="h-5 w-5" aria-hidden="true" /> {say(['Choose my place', 'اختر موقعي'])}
      </button>
    </Empty>
  );
};

/** City and both dates, side by side. */
function Where({ ctl, onPick }: { ctl: Ctl; onPick: () => void }) {
  const { say } = useSay();
  const dates = useDates();
  const box = `${GOLD_CARD} flex min-h-[58px] min-w-0 items-center gap-2.5 px-3 py-2 text-start`;
  return (
    <div className="mb-3 grid grid-cols-2 gap-2.5">
      <button type="button" onClick={onPick} className={box}>
        <MapPin className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-white">{ctl.place ? say(cityName(ctl.place.name)) : say(['Choose city', 'اختر المدينة'])}</span>
        <ChevronRight className="h-4 w-4 shrink-0 rotate-90 text-white" aria-hidden="true" />
      </button>
      <div className={box}>
        <CalendarDays className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" />
        <span className="min-w-0 leading-tight">
          <span className="block text-[14px] font-semibold text-white">{dates.short(localDay())}</span>
          <span className="block text-[12.5px] text-[#D5E2DE]">{dates.hijri(localDay())}</span>
        </span>
      </div>
    </div>
  );
}

/** The five prayers of today with their bells. */
function PrayerList({ day }: { day: ReturnType<typeof usePrayer> }) {
  const { say, ar } = useSay();
  const [bells, setBells] = useBells();
  const [note, setNote] = useState(false);
  if (!day.p) return null;
  const ring = (k: Prayer) => {
    const on = !bells.includes(k);
    setBells((b) => (on ? [...b, k] : b.filter((x) => x !== k)));
    setNote(on);
    if (on && 'Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
  };
  return (
    <>
      <ul className={`${GOLD_CARD} mb-3 overflow-hidden`}>
        {FIVE.map((k) => {
          const Icon = PRAYER_ICON[k];
          const on = bells.includes(k);
          const here = day.next?.key === k && !day.next.tomorrow;
          return (
            <li key={k} className={`flex min-h-[54px] items-center gap-3.5 border-b border-white/8 ps-4 last:border-0 ${here ? `${ON} rounded-xl border` : ''}`}>
              <Icon className="h-6 w-6 shrink-0 text-[#FACC15]" strokeWidth={1.8} aria-hidden="true" />
              <span className="min-w-0 flex-1 text-[17px] font-semibold text-white">{say(PRAYER_NAME[k])}</span>
              <bdi className="text-[16.5px] text-white">{clock12(day.p!.prayer_times[k], ar)}</bdi>
              <button type="button" aria-pressed={on} aria-label={`${say(['Reminder', 'تذكير'])}: ${say(PRAYER_NAME[k])}`} onClick={() => ring(k)} className="flex h-12 w-12 shrink-0 items-center justify-center">
                <Bell className={`h-[22px] w-[22px] ${on ? 'fill-[#4ADE80] text-[#4ADE80]' : 'text-[#FACC15]'}`} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {note && <p role="status" className="mb-3 text-[14px] leading-relaxed text-[#FDE68A]">{say(['The bell rings at the time of the prayer while Quran Studio is open on your phone. It cannot ring yet when the app is closed.', 'يرنّ الجرس وقت الصلاة ما دام Quran Studio مفتوحًا على هاتفك، ولا يمكنه بعدُ أن يرنّ والتطبيق مغلق.'])}</p>}
    </>
  );
}
const Source = ({ day }: { day: ReturnType<typeof usePrayer> }) => {
  const { say } = useSay();
  return (
    <p className="mt-2 text-[13px] leading-relaxed text-[#9FB5AE]">
      {say(['Calculated times: Muslim World League angles, Asr by the majority (Shafi‘i, Maliki, Hanbali). Follow your local mosque where it differs.', 'مواقيت محسوبة: زوايا رابطة العالم الإسلامي، والعصر على قول الجمهور. واتبع مسجدك إن اختلفت.'])} UmmahAPI
      {day.p ? ` • ${day.p.timezone}` : ''}
    </p>
  );
};

/* ------------------------------------------------ prayer times ---- */

export function PrayerPhone() {
  const { say, ar } = useSay();
  const navigate = useNavigate();
  const day = usePrayer(true);
  const [sheet, setSheet] = useState<'place' | 'method' | null>(null);
  return (
    <Screen tab="library" header={<Header logo back="/ummah" title={say(['Prayer Times', 'مواقيت الصلاة'])} sub={say(['For your location, today', 'لموقعك اليوم'])} right={<SearchLink />} />}>
      <Hero src={domes} className="h-[136px]" />
      <Where ctl={day.ctl} onPick={() => setSheet('place')} />
      {!day.ctl.place && <NeedPlace onPick={() => setSheet('place')} />}
      {day.got.loading && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
      {day.got.error && <Failed message={say(['The prayer times could not be loaded.', 'تعذّر تحميل المواقيت.'])} retry={day.got.retry} />}
      {day.next && (
        <section className={`${GOLD_CARD} mb-3 flex items-center gap-4 overflow-hidden pe-4`}>
          <img src={goldMosque} alt="" className="h-[112px] w-[112px] shrink-0 object-cover" />
          <div className="min-w-0 py-3">
            <p className="text-[15.5px] text-[#E3ECE9]">{day.next.tomorrow ? say(['Next Prayer, tomorrow', 'الصلاة التالية غدًا']) : say(['Next Prayer', 'الصلاة التالية'])}</p>
            <p className="text-[25px] font-bold leading-tight text-white">{say(PRAYER_NAME[day.next.key])}</p>
            <p role="timer" className="text-[23px] font-bold leading-snug text-[#FACC15]">
              {say(['In', 'بعد'])} <bdi dir="ltr" className="tabular-nums">{left(day.next.at - day.now, !day.next.tomorrow)}</bdi>
            </p>
          </div>
        </section>
      )}
      <PrayerList day={day} />
      {day.p && (
        <p className={`${CARD} mb-3 flex items-center justify-between px-4 py-3 text-[15.5px] text-white`}>
          <span className="flex items-center gap-3">
            <Sunrise className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> {say(['Sunrise (Fajr ends)', 'الشروق (نهاية وقت الفجر)'])}
          </span>
          <bdi>{clock12(day.p.prayer_times.sunrise, ar)}</bdi>
        </p>
      )}
      <Tiles
        label={say(['More', 'المزيد'])}
        value={null}
        onChange={(k) => (k === 'place' ? setSheet('place') : k === 'method' ? setSheet('method') : navigate(k))}
        items={[
          ['/my/notifications', say(['Daily Reminders', 'تذكيرات يومية']), Bell],
          ['method', say(['Calculation Method', 'طريقة الحساب']), SlidersHorizontal],
          ['place', say(['Location', 'الموقع']), MapPin],
          ['/ummah?t=qibla', say(['Qibla Finder', 'اتجاه القبلة']), Compass],
        ]}
      />
      <Row icon={CircleCheck} title={say(['Salah & Ibadah Tracker', 'متابعة الصلاة والعبادة'])} sub={say(['Mark the prayers you have prayed', 'علّم على ما أدّيت من الصلوات'])} to="/my/worship" />
      <Row icon={CalendarDays} title={say(['Hijri Calendar', 'التقويم الهجري'])} to="/ummah?t=calendar" />
      <Source day={day} />
      {sheet === 'place' && <PlaceSheet ctl={day.ctl} onClose={() => setSheet(null)} />}
      {sheet === 'method' && (
        <Sheet title={say(['How the times are worked out', 'كيف تُحسب المواقيت'])} onClose={() => setSheet(null)}>
          <div className="space-y-3 pb-2 text-[16px] leading-relaxed text-[#E3ECE9]">
            <p>{say(['The times follow the sun at your place. For Fajr and Isha the angles of the Muslim World League are used: the sun 18° below the horizon at Fajr and 17° at Isha.', 'تتبع المواقيت موضع الشمس في مكانك. وللفجر والعشاء نستخدم زوايا رابطة العالم الإسلامي: 18° تحت الأفق للفجر و17° للعشاء.'])}</p>
            <p>{say(['Asr begins when the shadow of a thing is as long as the thing itself, beyond its noon shadow: the majority view. In the Hanafi school it begins later, when the shadow is twice as long.', 'يبدأ العصر حين يصير ظل الشيء مثله سوى ظل الزوال، وهو قول الجمهور. وعند الحنفية يبدأ حين يصير ظله مثليه.'])}</p>
            <p>{say(['Mosques in your country may use other angles. Where your mosque differs, follow it.', 'قد تعتمد مساجد بلدك زوايا أخرى، فاتبع مسجدك إن اختلفت المواقيت.'])}</p>
          </div>
        </Sheet>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ Qibla ---- */

function Dial({ heading, bearing, aligned }: { heading: number; bearing: number; aligned: boolean }) {
  const { say } = useSay();
  // The dial turns the short way round, also past north.
  const turn = useRef(0);
  turn.current += turnTo(((turn.current % 360) + 360) % 360, (360 - heading) % 360);
  return (
    <div className="relative mx-auto h-[304px] w-[304px]" role="img" aria-label={say([`Qibla ${Math.round(bearing)} degrees from north`, `القبلة على ${Math.round(bearing)} درجة من الشمال`])}>
      <span aria-hidden="true" className={`absolute left-1/2 top-[-9px] z-10 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[16px] border-x-transparent ${aligned ? 'border-t-[#4ADE80]' : 'border-t-white'}`} />
      <div className={`absolute inset-0 rounded-full bg-gradient-to-b from-[#FFE27A] via-[#B87B12] to-[#FFD257] p-[9px] transition-shadow ${aligned ? 'shadow-[0_0_44px_rgba(74,222,128,0.75)]' : 'shadow-[0_0_30px_rgba(234,185,60,0.35)]'}`}>
        <div className="h-full w-full rounded-full bg-[radial-gradient(circle,#0B3A2C,#03130F)]" />
      </div>
      <svg viewBox="-152 -152 304 304" className="absolute inset-0 h-full w-full transition-transform duration-200 ease-linear motion-reduce:transition-none" style={{ transform: `rotate(${turn.current}deg)` }} aria-hidden="true">
        {Array.from({ length: 72 }, (_, i) => (
          <line key={i} x1="0" y1={-136} x2="0" y2={i % 18 === 0 ? -116 : i % 6 === 0 ? -122 : -129} stroke={i % 6 === 0 ? '#FFF' : '#9FB5AE'} strokeWidth={i % 6 === 0 ? 2.2 : 1} transform={`rotate(${i * 5})`} />
        ))}
        <path d="M0-74 8 0 0 74-8 0ZM-74 0 0-8 74 0 0 8Z" fill="#C9962F" opacity="0.28" />
        {(['N', 'E', 'S', 'W'] as const).map((d, i) => (
          <g key={d} transform={`rotate(${i * 90}) translate(0 -92)`}>
            <text textAnchor="middle" dominantBaseline="central" fontSize="27" fontWeight="700" fill={d === 'N' ? '#FACC15' : '#FFF'} transform={`rotate(${-i * 90 - turn.current})`}>
              {d}
            </text>
          </g>
        ))}
        <g transform={`rotate(${bearing})`}>
          <path d="M0-132 17-76 0-88-17-76Z" fill="#4ADE80" stroke="#063" strokeWidth="1.5" />
          <path d="M0-88V-44" stroke="#4ADE80" strokeWidth="7" strokeLinecap="round" />
        </g>
      </svg>
      <img src={kaabaDot} alt="" className="absolute left-1/2 top-1/2 h-[84px] w-[84px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#EAB93C] object-cover" />
    </div>
  );
}

function WorldMap({ place }: { place: Place }) {
  const { say } = useSay();
  const way = wayToKaaba(place);
  const xy = ([lng, lat]: [number, number]) => [lng + 180, 90 - lat];
  let line = '';
  way.forEach((p, i) => {
    const [x, y] = xy(p);
    line += `${i && Math.abs(p[0] - way[i - 1][0]) < 180 ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  // The part of the world with both ends in it, with some room around.
  const xs = way.map((p) => xy(p)[0]);
  const ys = way.map((p) => xy(p)[1]);
  const around = Math.max(...xs) - Math.min(...xs) > 180;
  const w = around ? 360 : Math.min(360, Math.max(50, (Math.max(...xs) - Math.min(...xs)) * 1.5, (Math.max(...ys) - Math.min(...ys)) * 1.7));
  const h = Math.min(160, w * 0.82);
  const x0 = around ? 0 : Math.max(0, Math.min(360 - w, (Math.max(...xs) + Math.min(...xs)) / 2 - w / 2));
  const y0 = Math.max(0, Math.min(160 - h, (Math.max(...ys) + Math.min(...ys)) / 2 - h / 2));
  const [ax, ay] = xy([place.lng, place.lat]);
  const [bx, by] = xy([39.8262, 21.4225]);
  const r = w / 70;
  const label = (x: number, y: number, t: string) => (
    <text x={Math.min(x0 + w - w / 8, Math.max(x0 + w / 8, x))} y={y < y0 + h / 6 ? y + r * 4.2 : y - r * 2} fontSize={w / 24} fontWeight="700" textAnchor="middle" fill="#FFF" stroke="#02110D" strokeWidth={w / 150} paintOrder="stroke">
      {t}
    </text>
  );
  return (
    <svg viewBox={`${x0} ${y0} ${w} ${h}`} role="img" aria-label={say(['Map with the way to the Kaaba', 'خريطة الاتجاه إلى الكعبة'])} className={`${GOLD_CARD} mb-3 block w-full !bg-[#06202B]`}>
      <path d={LAND} fill="#12624A" stroke="#2BA67B" strokeWidth={w / 900} />
      <path d={line} fill="none" stroke="#FACC15" strokeWidth={w / 130} strokeDasharray={`${w / 45} ${w / 80}`} strokeLinecap="round" />
      <circle cx={ax} cy={ay} r={r} fill="#4ADE80" stroke="#FFF" strokeWidth={r / 3} />
      <rect x={bx - r} y={by - r} width={r * 2} height={r * 2} fill="#0A0A0A" stroke="#FACC15" strokeWidth={r / 3} />
      {label(ax, ay, say(cityName(place.name)))}
      {label(bx, by, say(['Kaaba', 'الكعبة']))}
    </svg>
  );
}

/** The camera with the Qibla drawn over it. The picture is only shown, never kept or sent. */
function Look({ bearing, compass }: { bearing: number; compass: ReturnType<typeof useCompass> }) {
  const { say } = useSay();
  const video = useRef<HTMLVideoElement>(null);
  const [cam, setCam] = useState<'off' | 'on' | 'no'>('off');
  const stream = useRef<MediaStream | null>(null);
  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);
  const start = async () => {
    void compass.start();
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      setCam('on');
    } catch {
      setCam('no');
    }
  };
  useEffect(() => {
    if (cam === 'on' && video.current) {
      video.current.srcObject = stream.current;
      void video.current.play().catch(() => undefined);
    }
  }, [cam]);
  const off = turnTo(compass.head.look, bearing);
  const on = compass.state === 'on';
  const inView = on && Math.abs(off) < 28;
  return (
    <section className={`${GOLD_CARD} relative mb-3 h-[430px] overflow-hidden`}>
      {cam === 'on' && <video ref={video} muted playsInline className="absolute inset-0 h-full w-full object-cover" />}
      {cam === 'on' ? (
        <>
          {inView && (
            <div className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2" style={{ left: `${50 + (off / 28) * 50}%` }}>
              <img src={kaabaDot} alt={say(['Kaaba', 'الكعبة'])} className={`h-24 w-24 rounded-full border-4 object-cover ${Math.abs(off) < 4 ? 'border-[#4ADE80] shadow-[0_0_40px_#4ADE80]' : 'border-[#EAB93C]'}`} />
              <span className="rounded-full bg-black/65 px-3 py-1 text-[15px] font-semibold text-white">{say(['Qibla', 'القبلة'])}</span>
            </div>
          )}
          <p role="status" className="absolute inset-x-4 bottom-4 rounded-2xl bg-black/70 px-4 py-3 text-center text-[16px] font-semibold text-white">
            {compass.state === 'waiting' ? say(['Finding the direction…', 'جارٍ تحديد الاتجاه…']) : compass.state === 'denied' ? say(['The direction sensor was not allowed. Allow it in your settings.', 'لم يُسمح بمستشعر الاتجاه. اسمح به من الإعدادات.']) : !on ? say(['This phone gives no compass direction. Use the map instead.', 'لا يعطي هذا الهاتف اتجاه البوصلة. استخدم الخريطة.']) : inView ? (Math.abs(off) < 4 ? say(['You are facing the Qibla', 'أنت تواجه القبلة']) : say(['Almost there', 'اقتربت'])) : off > 0 ? say(['Turn to the right', 'استدر يمينًا']) : say(['Turn to the left', 'استدر يسارًا'])}
          </p>
        </>
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-4 px-7 text-center">
          <Camera className="h-14 w-14 text-[#FACC15]" strokeWidth={1.4} aria-hidden="true" />
          <p className="text-[16px] leading-relaxed text-[#E3ECE9]">{cam === 'no' ? say(['The camera could not be opened. Please allow it in your browser’s settings.', 'تعذّر فتح الكاميرا. اسمح بها من إعدادات المتصفح.']) : say(['Hold your phone upright and turn around: the Kaaba appears where the Qibla is. The picture is not kept or sent.', 'ارفع هاتفك واستدر: تظهر الكعبة في جهة القبلة. لا تُحفظ الصورة ولا تُرسل.'])}</p>
          <button type="button" onClick={() => void start()} className={GOLD}>
            <Camera className="h-5 w-5" aria-hidden="true" /> {say(['Open the camera', 'افتح الكاميرا'])}
          </button>
        </div>
      )}
    </section>
  );
}

const STEPS: Two[] = [
  ['Lay your phone flat on your hand, away from metal, magnets and cars.', 'ضع هاتفك مستويًا على كفك بعيدًا عن المعادن والمغناطيس والسيارات.'],
  ['Press “Start the compass” and allow it to use the direction sensor.', 'اضغط «شغّل البوصلة» واسمح لها باستخدام مستشعر الاتجاه.'],
  ['Turn around until the green arrow stands under the mark at the top.', 'استدر حتى يقف السهم الأخضر تحت العلامة في الأعلى.'],
  ['If the needle jumps, move the phone in the shape of an 8 to set the compass right.', 'إن اضطرب المؤشر فحرّك الهاتف على شكل الرقم 8 لضبط البوصلة.'],
  ['A phone’s compass can be some degrees off. Where there is a mosque, follow its direction.', 'قد تخطئ بوصلة الهاتف بضع درجات. وحيث يوجد مسجد فاتبع قبلته.'],
];
type QiblaTab = 'qibla' | 'map' | 'look' | 'guide';
export function QiblaPhone() {
  const { say } = useSay();
  const { ctl } = usePrayer();
  const [tab, setTab] = useState<QiblaTab>('qibla');
  const [sheet, setSheet] = useState(false);
  const compass = useCompass();
  const q = ctl.place && qiblaOf(ctl.place);
  const live = compass.state === 'on';
  const aligned = Boolean(q && live && Math.abs(turnTo(compass.head.flat, q.bearing)) < 4);
  useEffect(() => {
    if (aligned) navigator.vibrate?.(60);
  }, [aligned]);
  const at = (n: number, a: string, b: string) => `${Math.abs(n).toFixed(2)}° ${n >= 0 ? a : b}`;
  return (
    <Screen tab="library" header={<Header logo back="/ummah" title={say(['Qibla Direction Finder', 'اتجاه القبلة'])} sub={say(['The way to the Kaaba from you', 'جهة الكعبة من مكانك'])} right={<SearchLink />} />}>
      <Hero src={haram} className="h-[132px]" />
      <Tiles<QiblaTab>
        label={say(['Qibla', 'القبلة'])}
        value={tab}
        onChange={setTab}
        items={[
          ['qibla', say(['Qibla', 'القبلة']), Compass],
          ['map', say(['Map', 'الخريطة']), MapIcon],
          ['look', say(['AR View', 'بالكاميرا']), Camera],
          ['guide', say(['Guide', 'الدليل']), Info],
        ]}
      />
      {tab === 'guide' ? (
        <ol>
          {STEPS.map((s, i) => (
            <li key={s[0]} className={`${CARD} mb-2.5 flex items-center gap-3.5 px-4 py-3.5 text-[16px] leading-relaxed text-white`}>
              <Star n={i + 1} className="h-10 w-10 text-[14px]" /> {say(s)}
            </li>
          ))}
        </ol>
      ) : !q || !ctl.place ? (
        <NeedPlace onPick={() => setSheet(true)} />
      ) : (
        <>
          {tab === 'qibla' && (
            <>
              <div className="pb-4 pt-3">
                <Dial heading={live ? compass.head.flat : 0} bearing={q.bearing} aligned={aligned} />
              </div>
              {!live && (
                <button type="button" disabled={compass.state === 'waiting'} onClick={() => void compass.start()} className={`${GOLD} mb-3`}>
                  <Compass className="h-5 w-5" aria-hidden="true" /> {say(['Start the compass', 'شغّل البوصلة'])}
                </button>
              )}
            </>
          )}
          {tab === 'map' && <WorldMap place={ctl.place} />}
          {tab === 'look' && <Look bearing={q.bearing} compass={compass} />}
          <p className="mb-3 flex items-center justify-center gap-2.5 text-[21px] font-bold text-white">
            {aligned && <CircleCheck className="h-6 w-6 text-[#4ADE80]" aria-hidden="true" />}
            {say(['Qibla:', 'القبلة:'])}{' '}
            <bdi>
              {Math.round(q.bearing)}° {say(wind(q.bearing))}
            </bdi>
          </p>
          <div className="mb-3 grid grid-cols-[1.25fr_1fr] gap-2.5">
            <button type="button" onClick={() => setSheet(true)} className={`${GOLD_CARD} flex min-h-[64px] min-w-0 items-center gap-3 px-3 text-start`}>
              <MapPin className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block truncate text-[16px] font-semibold text-white">{say(cityName(ctl.place.name))}</span>
                <bdi dir="ltr" className="block text-[13px] text-[#D5E2DE]">
                  {at(ctl.place.lat, 'N', 'S')}, {at(ctl.place.lng, 'E', 'W')}
                </bdi>
              </span>
            </button>
            <div className={`${GOLD_CARD} flex min-h-[64px] flex-col justify-center px-3`}>
              <span className="text-[13px] text-[#D5E2DE]">{say(['To the Kaaba', 'إلى الكعبة'])}</span>
              <bdi className="text-[17px] font-semibold text-white">
                {Math.round(q.km).toLocaleString('en')} {say(['km', 'كم'])}
              </bdi>
            </div>
          </div>
          <p role="status" className={`${CARD} flex items-center gap-3.5 px-4 py-3.5 text-[15.5px] leading-snug text-white`}>
            <LocateFixed className="h-7 w-7 shrink-0 text-[#FACC15]" aria-hidden="true" />
            {compass.state === 'none'
              ? say(['This device gives no compass direction. North is at the top of the dial: find north first, or use the map.', 'لا يعطي هذا الجهاز اتجاه البوصلة. الشمال في أعلى القرص: حدّد الشمال أولًا أو استخدم الخريطة.'])
              : compass.state === 'denied'
                ? say(['The direction sensor was not allowed. Press the button again, or allow it in your settings.', 'لم يُسمح باستخدام مستشعر الاتجاه. اضغط الزر ثانية أو اسمح به من الإعدادات.'])
                : aligned
                  ? say(['You are facing the Qibla.', 'أنت تواجه القبلة.'])
                  : say(['Hold your phone flat and turn until the green arrow is at the top.', 'ضع الهاتف مستويًا واستدر حتى يصير السهم الأخضر في الأعلى.'])}
          </p>
        </>
      )}
      <div className="mt-2.5">
        <Row icon={Timer} title={say(['Prayer Times', 'مواقيت الصلاة'])} to="/ummah?t=prayer" />
      </div>
      {tab === 'map' && <p className="text-[13px] text-[#9FB5AE]">{say(['Land: Natural Earth. The line is the shortest way over the globe, so it looks bent on a flat map.', 'خريطة اليابسة: Natural Earth. والخط أقصر طريق على الكرة الأرضية، فيبدو منحنيًا على الخريطة المسطحة.'])}</p>}
      {sheet && <PlaceSheet ctl={ctl} onClose={() => setSheet(false)} />}
    </Screen>
  );
}

/* ------------------------------------------------ Islamic days ---- */

interface Day {
  key: string;
  month: number;
  day: number;
  name: Two;
  text: Two;
  art: string;
}
const DAYS: Day[] = [
  { key: 'new-year', month: 1, day: 1, name: ['Islamic New Year', 'رأس السنة الهجرية'], text: ['The first day of Muharram', 'أول أيام شهر محرم'], art: evening },
  { key: 'ashura', month: 1, day: 10, name: ['Day of Ashura', 'يوم عاشوراء'], text: ['A day the Prophet ﷺ fasted', 'يوم صامه النبي ﷺ'], art: greenDome },
  { key: 'rabi', month: 3, day: 12, name: ['12 Rabi‘ al-Awwal', '12 ربيع الأول'], text: ['Commonly given as the birth date of the Prophet ﷺ. Marking it differs among scholars and communities.', 'المشهور في تاريخ مولد النبي ﷺ، والاحتفاء به محل خلاف بين العلماء.'], art: greenDome },
  { key: 'isra', month: 7, day: 27, name: ['27 Rajab', '27 رجب'], text: ['Widely remembered as the Night Journey; its exact date is not established.', 'يشتهر أنها ليلة الإسراء والمعراج، ولم يثبت تعيين تاريخها.'], art: night },
  { key: 'shaban', month: 8, day: 15, name: ['Mid-Sha‘ban', 'منتصف شعبان'], text: ['The middle of the month before Ramadan; marking it differs among scholars.', 'منتصف الشهر السابق لرمضان، وفي تخصيصه خلاف بين العلماء.'], art: sleepArt },
  { key: 'ramadan', month: 9, day: 1, name: ['First day of Ramadan', 'أول رمضان'], text: ['The month of fasting begins', 'بداية شهر الصيام'], art: evening },
  { key: 'last-ten', month: 9, day: 21, name: ['Last ten nights of Ramadan', 'العشر الأواخر من رمضان'], text: ['Laylat al-Qadr is sought in their odd nights', 'تُتحرّى ليلة القدر في أوتارها'], art: sleepArt },
  { key: 'fitr', month: 10, day: 1, name: ['Eid al-Fitr', 'عيد الفطر'], text: ['The feast after Ramadan', 'العيد بعد رمضان'], art: domes },
  { key: 'hajj', month: 12, day: 8, name: ['Hajj begins', 'بداية الحج'], text: ['The Day of Tarwiyah', 'يوم التروية'], art: makkah },
  { key: 'arafah', month: 12, day: 9, name: ['Day of Arafah', 'يوم عرفة'], text: ['The greatest day of Hajj; fasting it is recommended for those not on Hajj', 'أعظم أيام الحج، ويُستحب صيامه لغير الحاج'], art: makkah },
  { key: 'adha', month: 12, day: 10, name: ['Eid al-Adha', 'عيد الأضحى'], text: ['The feast of sacrifice', 'عيد التضحية'], art: makkah },
];
export const upcomingDays = () => comingDays(DAYS);
function pastDays() {
  const out: (Day & { date: Date; ago: number })[] = [];
  const todo = [...DAYS];
  for (let i = 1; i < 356 && todo.length; i += 1) {
    const date = localDay(-i);
    const h = hijri(date);
    const n = todo.findIndex((d) => d.month === h.month && d.day === h.day);
    if (n >= 0) out.push({ ...todo.splice(n, 1)[0], date, ago: i });
  }
  return out;
}

interface Fast {
  date: Date;
  why: Two;
}
const WHITE: Two = ['White day', 'من الأيام البيض'];
/** Days the Prophet ﷺ fasted or recommended, without the days on which fasting is not allowed. */
export function fastingDays(count: number): Fast[] {
  const out: Fast[] = [];
  for (let i = 0; i < 120 && out.length < count; i += 1) {
    const date = localDay(i);
    const h = hijri(date);
    if (h.month === 9 || (h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13)) continue;
    const w = date.getUTCDay();
    const why: Two[] = [];
    if (h.month === 12 && h.day === 9) why.push(['Day of Arafah', 'يوم عرفة']);
    if (h.month === 1 && h.day === 10) why.push(['Ashura', 'عاشوراء']);
    if (h.month === 1 && h.day === 9) why.push(['The day before Ashura', 'تاسوعاء']);
    if (h.day >= 13 && h.day <= 15) why.push(WHITE);
    if (w === 1) why.push(['Monday', 'الاثنين']);
    if (w === 4) why.push(['Thursday', 'الخميس']);
    if (why.length) out.push({ date, why: [why.map((x) => x[0]).join(' • '), why.map((x) => x[1]).join(' • ')] });
  }
  return out;
}
export const FAST_SOURCES: [Two, string][] = [
  [['Mondays and Thursdays: at-Tirmidhi 745', 'الاثنين والخميس: الترمذي 745'], 'https://sunnah.com/tirmidhi:745'],
  [['The 13th, 14th and 15th: at-Tirmidhi 761', 'الأيام البيض: الترمذي 761'], 'https://sunnah.com/tirmidhi:761'],
  [['Arafah and Ashura: Muslim 1162', 'عرفة وعاشوراء: مسلم 1162'], 'https://sunnah.com/muslim:1162b'],
];
export function FastingDays({ count = 10 }: { count?: number }) {
  const { say } = useSay();
  const dates = useDates();
  const list = useMemo(() => fastingDays(count), [count]);
  return (
    <>
      {list.map((f) => (
        <div key={f.date.getTime()} className={`${CARD} mb-2 flex min-h-[62px] items-center gap-3.5 px-4 py-2.5`}>
          <MoonStar className="h-7 w-7 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-white">{say(f.why)}</span>
            <span className="block text-[14px] text-[#C3D4CE]">{dates.hijri(f.date)}</span>
          </span>
          <span className="text-[14px] text-[#FDE68A]">{dates.short(f.date).replace(/,? \d{4}$/, '')}</span>
        </div>
      ))}
      <ul className="mt-2 space-y-1 text-[14px]">
        {FAST_SOURCES.map(([t, url]) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] underline underline-offset-4">
              {say(t)}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The event as a whole day in the phone's calendar, with a reminder the evening before. */
function saveDay(title: string, date: Date, key: string) {
  const d = (x: Date) => x.toISOString().slice(0, 10).replaceAll('-', '');
  saveFile(
    `${key}.ics`,
    ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Quran Studio//Islamic days//EN', 'BEGIN:VEVENT', `UID:${key}-${d(date)}@quranstudio.org`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${d(date)}`, `DTEND;VALUE=DATE:${d(plus(date, 1))}`, `SUMMARY:${title}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT6H', `DESCRIPTION:${title}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'),
    'text/calendar',
  );
}
type EventsTab = 'next' | 'fast' | 'past' | 'mine';
export function EventsPhone() {
  const { say } = useSay();
  const dates = useDates();
  const [params, setParams] = useSearchParams();
  const v = params.get('v') ?? '';
  const tab = (['fast', 'past', 'mine'].includes(v) ? v : 'next') as EventsTab;
  const [mine, setMine] = useLocalState<string[]>('qs.events.mine', []);
  const next = useMemo(upcomingDays, []);
  const past = useMemo(pastDays, []);
  const row = (e: Day & { date: Date }, when: string, future: boolean) => (
    <PicRow key={e.key} src={e.art} title={say(e.name)} sub={<>{dates.short(e.date)}<br />{when}</>} right={null} onClick={() => setOpen({ ...e, future })}>
      <button type="button" aria-pressed={mine.includes(e.key)} aria-label={`${say(['Save', 'حفظ'])}: ${say(e.name)}`} onClick={() => setMine((m) => (m.includes(e.key) ? m.filter((x) => x !== e.key) : [...m, e.key]))} className="flex h-12 w-12 shrink-0 items-center justify-center">
        <Bookmark className={`h-6 w-6 ${mine.includes(e.key) ? 'fill-current text-[#FACC15]' : 'text-[#E3ECE9]'}`} aria-hidden="true" />
      </button>
    </PicRow>
  );
  const [open, setOpen] = useState<(Day & { date: Date; future: boolean }) | null>(null);
  const saved = next.filter((e) => mine.includes(e.key));
  return (
    <Screen tab="library" header={<Header logo back="/ummah" title={say(['Islamic Events', 'المناسبات الإسلامية'])} sub={say(['Important days of the Hijri year', 'الأيام المهمة في السنة الهجرية'])} right={<SearchLink />} />}>
      <Hero src={court} className="h-[136px]" />
      <Tiles<EventsTab>
        label={say(['Events', 'المناسبات'])}
        value={tab}
        onChange={(k) => setParams({ t: 'events', ...(k === 'next' ? {} : { v: k }) }, { replace: true })}
        items={[
          ['next', say(['Upcoming', 'القادمة']), CalendarDays],
          ['fast', say(['Fasting Days', 'أيام الصيام']), MoonStar],
          ['past', say(['Past', 'الماضية']), CalendarRange],
          ['mine', say(['My Events', 'مناسباتي']), Bookmark, mine.length || undefined],
        ]}
      />
      {tab === 'next' && (
        <>
          <Heading>{say(['Upcoming Events', 'المناسبات القادمة'])}</Heading>
          {next.map((e) => row(e, dates.inDays(e.inDays), true))}
        </>
      )}
      {tab === 'fast' && (
        <>
          <Heading>{say(['Recommended Fasting Days', 'أيام يُستحب صيامها'])}</Heading>
          <FastingDays />
        </>
      )}
      {tab === 'past' && past.map((e) => row(e, dates.inDays(-e.ago), false))}
      {tab === 'mine' && (saved.length ? saved.map((e) => row(e, dates.inDays(e.inDays), true)) : <Empty icon={Bookmark}>{say(['Tap the bookmark beside an event to keep it here.', 'اضغط الإشارة بجانب المناسبة لتبقى هنا.'])}</Empty>)}
      <Heading>{say(['Islamic Calendar (Hijri)', 'التقويم الهجري'])}</Heading>
      <Row icon={CalendarDays} title={dates.hijri(localDay())} sub={dates.short(localDay())} to="/ummah?t=calendar" />
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(UMM)}</p>
      {open && (
        <Sheet title={say(open.name)} onClose={() => setOpen(null)}>
          <img src={open.art} alt="" className="mb-3 h-[150px] w-full rounded-2xl object-cover" />
          <p className="text-[17px] leading-relaxed text-white">{say(open.text)}</p>
          <p className="mt-2 text-[16px] text-[#FDE68A]">{dates.hijri(open.date)}</p>
          <p className="mb-4 text-[16px] text-[#D5E2DE]">{dates.short(open.date)}</p>
          {open.future && (
            <button type="button" onClick={() => saveDay(say(open.name), open.date, open.key)} className={GOLD}>
              <CalendarPlus className="h-5 w-5" aria-hidden="true" /> {say(['Add to my phone’s calendar', 'أضفها إلى تقويم الهاتف'])}
            </button>
          )}
          <p className="mt-3 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(UMM)}</p>
        </Sheet>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ calendar ---- */

function MoonPicture({ phase, className = 'h-[92px] w-[92px]' }: { phase: number; className?: string }) {
  const c = Math.cos(2 * Math.PI * phase);
  const waxing = phase < 0.5;
  // The lit half, and the edge of the shadow as half an ellipse.
  const d = `M50 4A46 46 0 0 ${waxing ? 1 : 0} 50 96A${Math.abs(c) * 46} 46 0 0 ${c > 0 === waxing ? 0 : 1} 50 4Z`;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="#14302C" stroke="#C9962F" strokeWidth="1" />
      <path d={d} fill="#FDF3C9" />
    </svg>
  );
}
type CalTab = 'cal' | 'events' | 'dates' | 'moon';
export function CalendarPhone() {
  const { say } = useSay();
  const navigate = useNavigate();
  const dates = useDates();
  const day = usePrayer();
  const [tab, setTab] = useState<CalTab>('cal');
  const [sheet, setSheet] = useState(false);
  const today = localDay();
  const [show, setShow] = useState(today);
  const [worship] = useWorship();
  const h = hijri(show);
  const first = plus(show, 1 - h.day);
  const days = useMemo(() => {
    const out: Date[] = [];
    for (let d = first; hijri(d).month === h.month; d = plus(d, 1)) out.push(d);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first.getTime()]);
  const last = days[days.length - 1];
  const events = useMemo(upcomingDays, []);
  const isEvent = (d: Date) => DAYS.find((e) => e.month === h.month && e.day === hijri(d).day);
  const move = (n: number) => {
    const to = n < 0 ? plus(first, -1) : plus(last, 1);
    setShow(hijri(to).month === hijri(today).month && hijri(to).year === hijri(today).year ? today : n < 0 ? plus(to, 1 - hijri(to).day) : to);
  };
  const moon = moonAt(day.now);
  const inMonth = hijri(today).month === h.month && hijri(today).year === h.year;
  return (
    <Screen tab="library" header={<Header logo back="/ummah" title={say(['Calendar & Prayer Times', 'التقويم والمواقيت'])} sub={say(['Hijri Calendar • Prayer Times • Events', 'التقويم الهجري • المواقيت • المناسبات'])} right={<SearchLink />} />}>
      <Hero src={domes} className="h-[120px]" />
      <Where ctl={day.ctl} onPick={() => setSheet(true)} />
      <Tiles<CalTab>
        label={say(['Calendar', 'التقويم'])}
        value={tab}
        onChange={(k) => (k === 'events' ? navigate('/ummah?t=events') : k === 'dates' ? navigate('/ummah?t=events&v=fast') : setTab(k))}
        items={[
          ['cal', say(['Hijri Calendar', 'التقويم الهجري']), CalendarDays],
          ['events', say(['Islamic Events', 'المناسبات']), StarIcon],
          ['dates', say(['Fasting Days', 'أيام الصيام']), MoonStar],
          ['moon', say(['Moon', 'الهلال']), Moon],
        ]}
      />
      {tab === 'moon' ? (
        <section className={`${GOLD_CARD} mb-3 px-4 py-4`}>
          <div className="flex items-center gap-5">
            <MoonPicture phase={moon.phase} />
            <div>
              <p className="text-[19px] font-bold text-white">{say([`${Math.round(moon.lit * 100)}% lit`, `المضاء ${Math.round(moon.lit * 100)}%`])}</p>
              <p className="text-[15.5px] text-[#D5E2DE]">{say([`${moon.days.toFixed(1)} days after the new moon`, `عمر القمر ${moon.days.toFixed(1)} يومًا`])}</p>
              <p className="mt-1 text-[15px] text-[#FDE68A]">
                {say(['Next new moon:', 'المحاق القادم:'])} {new Date(moon.next).toLocaleString(say(['en-GB', 'ar-u-nu-latn']), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}
              </p>
            </div>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-[#E3ECE9]">
            {say(['The new moon itself cannot be seen. The thin crescent may show in the west after sunset, one or two evenings later, and the month begins when it is sighted.', 'المحاق نفسه لا يُرى، وقد يظهر الهلال الرفيع غربًا بعد الغروب بليلة أو ليلتين، ويبدأ الشهر برؤيته.'])}{' '}
            <a href="https://sunnah.com/bukhari:1909" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] underline underline-offset-4">
              {say(['Al-Bukhari 1909', 'البخاري 1909'])}
            </a>
          </p>
          <p className="mt-2 text-[13.5px] text-[#9FB5AE]">{say(['Worked out on your phone; not a sighting report. Follow the announcement in your country.', 'حساب فلكي على هاتفك وليس إعلان رؤية. واتبع إعلان بلدك.'])}</p>
        </section>
      ) : (
        <section className={`${GOLD_CARD} mb-3 px-2.5 pb-3 pt-2`} aria-label={say(['Hijri month', 'الشهر الهجري'])}>
          <div className="mb-1 flex items-center justify-between">
            <button type="button" onClick={() => move(-1)} aria-label={say(['Previous month', 'الشهر السابق'])} className="flex h-11 w-11 items-center justify-center text-[#FACC15]">
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <div className="text-center leading-tight" aria-live="polite">
              <p className="text-[17.5px] font-bold text-white">
                {say(MONTHS[h.month - 1])} {h.year} {say(['AH', 'هـ'])}
              </p>
              <p className="text-[14px] text-[#D5E2DE]">{dates.month(first) === dates.month(last) ? dates.month(first) : `${dates.month(first)} – ${dates.month(last)}`}</p>
            </div>
            <button type="button" onClick={() => move(1)} aria-label={say(['Next month', 'الشهر التالي'])} className="flex h-11 w-11 items-center justify-center text-[#FACC15]">
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className="pb-1 text-[12.5px] text-[#FDE68A]">
                {dates.weekday(new Date(Date.UTC(2023, 0, 1 + i, 12)))}
              </span>
            ))}
            {Array.from({ length: first.getUTCDay() }, (_, i) => (
              <span key={`x${i}`} />
            ))}
            {days.map((d, i) => {
              const now = d.getTime() === today.getTime();
              const e = isEvent(d);
              return (
                <span key={i} title={e && say(e.name)} className={`mx-0.5 flex h-[46px] flex-col items-center justify-center rounded-xl border leading-none ${now ? ON : e ? 'border-[#EAB93C]/80' : 'border-transparent'}`}>
                  <span className={`text-[17px] font-semibold ${e && !now ? 'text-[#FDE68A]' : 'text-white'}`}>{i + 1}</span>
                  <span className="mt-1 text-[11.5px] text-[#B9CCC5]">{d.getUTCDate()}</span>
                  {prayedAll(worship[d.toISOString().slice(0, 10)]) && <span className="mt-0.5 h-1 w-1 rounded-full bg-[#4ADE80]" />}
                </span>
              );
            })}
          </div>
          {!inMonth && (
            <button type="button" onClick={() => setShow(today)} className="mx-auto mt-2 block min-h-10 rounded-full border border-white/25 px-5 text-[14.5px] text-white">
              {say(['Back to today', 'العودة إلى اليوم'])}
            </button>
          )}
        </section>
      )}
      <Heading right={<More to="/ummah?t=prayer">{day.next ? `${say(['Next:', 'التالية:'])} ${say(PRAYER_NAME[day.next.key])}` : say(['Open', 'افتح'])}</More>}>{say(['Prayer Times (Today)', 'مواقيت اليوم'])}</Heading>
      {!day.ctl.place && <NeedPlace onPick={() => setSheet(true)} />}
      {day.got.loading && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
      {day.got.error && <Failed message={say(['The prayer times could not be loaded.', 'تعذّر تحميل المواقيت.'])} retry={day.got.retry} />}
      <PrayerList day={day} />
      <Heading right={<More to="/ummah?t=events">{say(['View all', 'عرض الكل'])}</More>}>{say(['Upcoming Event', 'المناسبة القادمة'])}</Heading>
      {events.slice(0, 1).map((e) => (
        <PicRow key={e.key} src={e.art} title={say(e.name)} sub={`${dates.short(e.date)} • ${dates.inDays(e.inDays)}`} to="/ummah?t=events" />
      ))}
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(UMM)}</p>
      {sheet && <PlaceSheet ctl={day.ctl} onClose={() => setSheet(false)} />}
    </Screen>
  );
}

/* ------------------------------------------------ 99 names ---- */

interface Name {
  number: number;
  arabic: string;
  transliteration: string;
  english: string;
  meaning?: string;
}
export function NamesPhone() {
  const { say, ar } = useSay();
  const { data, error, loading, retry } = useContent<{ names: Name[] }>('/names');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Name | null>(null);
  const plain = (s: string) => s.toLowerCase().replace(/[ً-ْٰ]/g, '');
  const list = (data?.names ?? []).filter((n) => plain(`${n.transliteration} ${n.english} ${n.arabic}`).includes(plain(q.trim())));
  return (
    <Screen tab="library" header={<Header logo back="/ummah" title={say(['99 Names of Allah', 'أسماء الله الحسنى'])} sub={say(['Al-Asma al-Husna', 'تسعة وتسعون اسمًا'])} right={<SearchLink />} />}>
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute start-3.5 top-3.5 h-5 w-5 text-[#FACC15]" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={say(['Search the names', 'ابحث في الأسماء'])} aria-label={say(['Search the names', 'ابحث في الأسماء'])} className={`${FIELD} ps-11`} />
      </label>
      {loading && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
      {error && <Failed message={say(['The names could not be loaded.', 'تعذّر تحميل الأسماء.'])} retry={retry} />}
      <ul dir="rtl" className="grid grid-cols-2 gap-2.5">
        {list.map((n) => (
          <li key={n.number}>
            <button type="button" disabled={ar} onClick={() => setOpen(n)} className={`${GOLD_CARD} relative flex h-full min-h-[112px] w-full flex-col items-center justify-center px-2 pb-2.5 pt-3 text-center`}>
              <span className="absolute right-2.5 top-2 text-[12.5px] text-[#FDE68A]">{n.number}</span>
              <span lang="ar" dir="rtl" className="font-quran text-[29px] leading-[1.7] text-[#FDE9B0]">{n.arabic}</span>
              {!ar && (
                <>
                  <span dir="ltr" className="text-[15.5px] font-semibold text-white">{n.transliteration}</span>
                  <span dir="ltr" className="line-clamp-2 text-[13.5px] leading-tight text-[#C3D4CE]">{n.english}</span>
                </>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] text-[#9FB5AE]">UmmahAPI</p>
      {open && (
        <Sheet title={open.transliteration} onClose={() => setOpen(null)}>
          <p lang="ar" dir="rtl" className="font-quran text-center text-[48px] leading-[1.8] text-[#FDE9B0]">{open.arabic}</p>
          <p className="text-center text-[19px] font-semibold text-white">{open.english}</p>
          {open.meaning && <p className="mt-3 text-[16.5px] leading-relaxed text-[#D5E2DE]">{open.meaning}</p>}
        </Sheet>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ the bell ---- */

/** Stands behind every page while a prayer's bell is on: a soft tone and a note at its time. */
export function PrayerBell() {
  const { say } = useSay();
  const [bells, setBells] = useBells();
  const { p, at, now } = usePrayer();
  const [ringing, setRinging] = useState<Prayer | null>(null);
  const rung = useRef('');
  const due = p && bells.find((k) => now >= at(k) && now - at(k) < 60_000);
  useEffect(() => {
    if (!due || rung.current === `${p?.date}${due}`) return;
    rung.current = `${p?.date}${due}`;
    setRinging(due);
    const title = say([`Time for ${PRAYER_NAME[due][0]}`, `حان وقت صلاة ${PRAYER_NAME[due][1]}`]);
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted')
      void navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { icon: '/icons/icon-192.png', tag: 'prayer' })).catch(() => undefined);
    try {
      const a = new AudioContext();
      [523, 659, 784].forEach((hz, i) => {
        const [o, g] = [a.createOscillator(), a.createGain()];
        o.frequency.value = hz;
        o.connect(g).connect(a.destination);
        g.gain.setValueAtTime(0, a.currentTime + i * 0.5);
        g.gain.linearRampToValueAtTime(0.22, a.currentTime + i * 0.5 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + i * 0.5 + 1.4);
        o.start(a.currentTime + i * 0.5);
        o.stop(a.currentTime + i * 0.5 + 1.5);
      });
      window.setTimeout(() => void a.close(), 4000);
    } catch {
      /* no sound allowed yet */
    }
  }, [due, p?.date]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ringing) return null;
  return (
    <div data-no-translate role="alertdialog" aria-label={say(['Prayer time', 'وقت الصلاة'])} className="fixed inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-[70] mx-auto flex max-w-[480px] items-center gap-3 rounded-2xl border border-[#EAB93C] bg-[var(--ap-sheet)] px-4 py-3 text-white shadow-2xl">
      <Bell className="h-7 w-7 shrink-0 fill-[#FACC15] text-[#FACC15]" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-[17px] font-bold">{say([`Time for ${PRAYER_NAME[ringing][0]}`, `حان وقت صلاة ${PRAYER_NAME[ringing][1]}`])}</p>
      <button type="button" aria-label={say(['Turn this bell off', 'أوقف هذا الجرس'])} onClick={() => (setBells((b) => b.filter((x) => x !== ringing)), setRinging(null))} className={ROUND}>
        <BellOff className="h-5 w-5" aria-hidden="true" />
      </button>
      <button type="button" onClick={() => setRinging(null)} className="h-11 rounded-full bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] px-4 text-[15px] font-bold text-[#1A1405]">
        {say(['OK', 'حسنًا'])}
      </button>
    </div>
  );
}
