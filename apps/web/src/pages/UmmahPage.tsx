/**
 * Islamic Ummah (design 29): the community page (components/ummah/UmmahHome), relief bodies, organisations, and the tools:
 * prayer times, Qibla, the Hijri calendar and the 99 Names of Allah. Data from UmmahAPI through our API; Hijri dates are worked
 * out on the device. The visitor's location is used only after they ask for it (or pick a city) and is kept on this device.
 * Members' questions and discussions: components/community.
 */
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, Building2, CalendarDays, Clock, Compass, HandHeart, LocateFixed, MapPin, MessagesSquare, Newspaper, Search, Sparkles, Users, type LucideIcon } from 'lucide-react';
import { Discussions, LatestPosts } from '../components/community/Discussions.tsx';
import { Board } from '../components/site/Board.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import { OrgsList, ReliefList, ReliefPanel, UmmahFeed, UmmahNumbers, WorldPanel, useUmmahData } from '../components/ummah/UmmahHome.tsx';
import { Failed, Loading, PageShell, Panel, SourceNote, TileRow, useContent, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { setPageSeo } from '../seo.ts';
import { MONTHS, comingDays, hijri as hijriOf, localDay } from '../site/hijri.ts';
import { useLang } from '../site/lang.ts';
import art from '../assets/ummah-banner.webp';
import artRtl from '../assets/ummah-banner-rtl.webp';
import avatar from '../assets/topics/madinah.webp';
import kaaba from '../assets/topics/kaaba.webp';
import lamps from '../assets/topics/lamps.webp';
import moon from '../assets/topics/moon.webp';
import mosque from '../assets/topics/mosque.webp';

export interface Place {
  name: string;
  lat: number;
  lng: number;
}
export const CITIES: Place[] = [
  { name: 'Makkah', lat: 21.42, lng: 39.83 },
  { name: 'Madinah', lat: 24.47, lng: 39.61 },
  { name: 'Doha', lat: 25.29, lng: 51.53 },
  { name: 'Colombo', lat: 6.93, lng: 79.86 },
  { name: 'Dubai', lat: 25.2, lng: 55.27 },
  { name: 'Riyadh', lat: 24.71, lng: 46.68 },
  { name: 'Cairo', lat: 30.04, lng: 31.24 },
  { name: 'Istanbul', lat: 41.01, lng: 28.98 },
  { name: 'Karachi', lat: 24.86, lng: 67.01 },
  { name: 'Dhaka', lat: 23.81, lng: 90.41 },
  { name: 'Jakarta', lat: -6.21, lng: 106.85 },
  { name: 'Kuala Lumpur', lat: 3.14, lng: 101.69 },
  { name: 'London', lat: 51.51, lng: -0.13 },
  { name: 'New York', lat: 40.71, lng: -74.01 },
  { name: 'Toronto', lat: 43.65, lng: -79.38 },
  { name: 'Sydney', lat: -33.87, lng: 151.21 },
];

export function usePlace() {
  const [place, setPlace] = useLocalState<Place | null>('qs.place', null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locate = () => {
    if (!navigator.geolocation) return setError('Your browser cannot share its location. Choose a city instead.');
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPlace({ name: 'My location', lat: Math.round(p.coords.latitude * 100) / 100, lng: Math.round(p.coords.longitude * 100) / 100 });
        setLocating(false);
      },
      () => {
        setError('Location was not shared. Choose a city instead.');
        setLocating(false);
      },
      { timeout: 10000, maximumAge: 3600_000 },
    );
  };
  return { place, setPlace, locate, locating, error };
}

export interface PrayerData {
  prayer: { date: string; timezone: string; calculation_method: string; madhab: string; prayer_times: Record<string, string>; prayer_datetimes: Record<string, string> };
  qibla: { qibla_direction: number; compass_bearing: string; distance_km: number };
}
export const PRAYERS: [string, string][] = [
  ['fajr', 'Fajr'],
  ['sunrise', 'Sunrise'],
  ['dhuhr', 'Dhuhr'],
  ['asr', 'Asr'],
  ['maghrib', 'Maghrib'],
  ['isha', 'Isha'],
];
export function nextPrayer(d: PrayerData['prayer'] | undefined) {
  if (!d) return null;
  const now = Date.now();
  for (const [k, label] of PRAYERS) {
    const t = Date.parse(d.prayer_datetimes[k]);
    if (k !== 'sunrise' && t > now) return { key: k, label, time: d.prayer_times[k], inMin: Math.round((t - now) / 60000) };
  }
  return null;
}

interface CalendarData {
  current_hijri_date: { hijri: { formatted: string; day: number; month: number; month_name: string; month_name_arabic: string; year: number }; gregorian: { formatted: string; date?: string } };
  next_event?: { name: string; hijri_date: string };
  events: { month: number; day: number; name: string; description: string }[];
  note?: string;
}
interface Name {
  number: number;
  arabic: string;
  transliteration: string;
  english: string;
  meaning?: string;
}

const PRAYER_AR: Record<string, string> = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
const TILES: Tile[] = [
  { key: 'community', label: 'Community', arabic: 'المجتمع', icon: Users },
  { key: 'discussions', label: 'Discussions', arabic: 'النقاشات', icon: MessagesSquare },
  { key: 'calendar', label: 'Islamic Events', arabic: 'المناسبات الإسلامية', icon: CalendarDays },
  { key: 'relief', label: 'Charity & Relief', arabic: 'الإغاثة والخير', icon: HandHeart },
  { key: 'orgs', label: 'Organizations', arabic: 'منظمات', icon: Building2 },
  { key: 'prayer', label: 'Prayer Times', arabic: 'مواقيت الصلاة', icon: Clock },
  { key: 'qibla', label: 'Qibla', arabic: 'القبلة', icon: Compass },
  { key: 'names', label: '99 Names', arabic: 'الأسماء الحسنى', icon: Sparkles },
];
/** Pictures beside the Hijri events. */
const EVENT_ART: Record<number, string> = { 7: mosque, 8: lamps, 9: moon, 10: moon, 12: kaaba, 3: avatar };

function PlacePicker({ ctl }: { ctl: ReturnType<typeof usePlace> }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={ctl.locate} disabled={ctl.locating} className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/60 bg-[#10B981]/20 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
        <LocateFixed className="h-4 w-4" aria-hidden="true" /> {ctl.locating ? 'Locating…' : 'Use my location'}
      </button>
      <label className="sr-only" htmlFor="city">
        Choose a city
      </label>
      <select
        id="city"
        value={ctl.place && ctl.place.name !== 'My location' ? ctl.place.name : ''}
        onChange={(e) => {
          const c = CITIES.find((x) => x.name === e.target.value);
          if (c) ctl.setPlace(c);
        }}
        className="rounded-full border border-white/15 bg-[#0A1626] px-3 py-1.5 text-sm text-white"
      >
        <option value="">{ctl.place?.name === 'My location' ? 'My location' : 'Choose a city'}</option>
        {CITIES.map((c) => (
          <option key={c.name} value={c.name}>
            {c.name}
          </option>
        ))}
      </select>
      {ctl.error && <p className="w-full text-xs text-rose-200">{ctl.error}</p>}
    </div>
  );
}

const phone = <K extends 'PrayerPhone' | 'QiblaPhone' | 'CalendarPhone' | 'EventsPhone' | 'NamesPhone'>(k: K) => lazy(() => import('../components/app/Worship.tsx').then((m) => ({ default: m[k] })));
const PHONES: Record<string, ReturnType<typeof phone>> = { prayer: phone('PrayerPhone'), qibla: phone('QiblaPhone'), calendar: phone('CalendarPhone'), events: phone('EventsPhone'), names: phone('NamesPhone') };
const UmmahPhone = lazy(() => import('../components/app/Feeds.tsx').then((m) => ({ default: m.UmmahPhone })));

export function UmmahPage(p: { isAuthenticated: boolean }) {
  const [params] = useSearchParams();
  const mobile = useIsMobile();
  useEffect(() => setPageSeo({ title: 'Islamic Ummah — News, Relief, Prayer Times, Qibla and Hijri Calendar | Quran Studio', description: 'Prayer times for your city, Qibla direction, the Hijri calendar with upcoming Islamic events, and the 99 Names of Allah.', path: '/ummah' }), []);
  if (!mobile) return <UmmahDesk {...p} />;
  const View = PHONES[params.get('t') ?? ''] ?? UmmahPhone;
  return (
    <Suspense fallback={<Loading />}>
      <View />
    </Suspense>
  );
}
function UmmahDesk({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [params, setParams] = useSearchParams();
  // "events" is a screen of its own on the phone only.
  const asked = params.get('t') === 'events' ? 'calendar' : params.get('t');
  const tab = TILES.some((t) => t.key === asked) ? asked! : 'community';
  const ctl = usePlace();
  const prayer = useContent<PrayerData>(ctl.place ? `/prayer-times?lat=${ctl.place.lat}&lng=${ctl.place.lng}` : null);
  const cal = useContent<CalendarData>('/calendar');
  const names = useContent<{ names: Name[] }>('/names');
  const [q, setQ] = useState('');
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const next = nextPrayer(prayer.data?.prayer);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const all = names.data?.names ?? [];
    return s ? all.filter((n) => `${n.transliteration} ${n.english} ${n.meaning ?? ''} ${n.arabic}`.toLowerCase().includes(s)) : all;
  }, [names.data, q]);
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = (t: [string, string]) => t[ar ? 1 : 0];
  const data = useUmmahData();
  const today = hijriOf(localDay());
  const upcoming = useMemo(() => comingDays(cal.data?.events ?? []), [cal.data]);
  const date = (d: Date, long = false) => new Intl.DateTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
  const inDays = (n: number) => new Intl.RelativeTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { numeric: 'auto' }).format(n, 'day');
  const goTo = (t: string) => {
    setParams(t === 'community' ? {} : { t });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const show = (k: string) => tab === k;

  const menu = (label: [string, string], Icon: LucideIcon, t: string) => (
    <li key={t}>
      <button type="button" aria-current={tab === t ? 'page' : undefined} onClick={() => goTo(t)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start ${tab === t ? 'border-[#34D399]/80 bg-gradient-to-b from-[#10B981]/45 to-[#065F46]/40 font-semibold text-white' : 'border-transparent text-[#E3E8EE] hover:bg-white/5'}`}>
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> {say(label)}
      </button>
    </li>
  );
  const link = (label: [string, string], Icon: LucideIcon, to: string) => (
    <li key={to}>
      <Link to={to} className="flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-[#E3E8EE] hover:bg-white/5">
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> {say(label)}
      </Link>
    </li>
  );
  const left = (
    <>
      <section data-no-translate className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4">
        <div className="flex items-center gap-4">
          <img src={avatar} alt="" className="h-20 w-20 shrink-0 rounded-full border-2 border-[#E9C46A] object-cover" />
          <div className="min-w-0">
            <p className={ar ? 'font-quran text-xl text-white' : 'text-lg font-semibold text-white'}>{say(['Assalamu alaikum', 'السلام عليكم'])}</p>
            <p className="text-[#F5D27A]">
              {today.day} {say(MONTHS[today.month - 1])} {today.year}
            </p>
            <p className="text-xs text-[#B6C2CE]">{date(localDay(), true)}</p>
          </div>
        </div>
        {next ? (
          <button type="button" onClick={() => goTo('prayer')} className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-[#34D399]/40 bg-[#10B981]/15 px-3 py-2 text-sm text-white">
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" /> {ar ? PRAYER_AR[next.key] : next.label}
            </span>
            <strong className="tabular-nums">{next.time}</strong>
          </button>
        ) : (
          !ctl.place && (
            <button type="button" onClick={() => goTo('prayer')} className="mt-3 flex w-full items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-sm text-[#E3E8EE] hover:border-[#34D399]">
              <MapPin className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> {say(['Set your city for prayer times', 'اختر مدينتك لمواقيت الصلاة'])}
            </button>
          )
        )}
        <ul className="mt-3 border-t border-white/10 pt-3 text-[15px]">
          {menu(['Community Feed', 'الجديد'], Users, 'community')}
          {menu(['Questions & Discussions', 'الأسئلة والنقاشات'], MessagesSquare, 'discussions')}
          {menu(['Prayer Times', 'مواقيت الصلاة'], Clock, 'prayer')}
          {menu(['Qibla', 'القبلة'], Compass, 'qibla')}
          {menu(['99 Names of Allah', 'أسماء الله الحسنى'], Sparkles, 'names')}
          {link(['Islamic News', 'الأخبار الإسلامية'], Newspaper, '/news')}
          {link(['Saved Articles', 'الأخبار المحفوظة'], Bookmark, '/news?saved=1')}
        </ul>
      </section>
      <UmmahNumbers data={data} />
    </>
  );
  const name = names.data?.names[localDay().getUTCDate() % (names.data.names.length || 1)];
  const right = (
    <>
      {tab !== 'discussions' && <LatestPosts open={(p) => (setParams({ t: 'discussions', ...p }), window.scrollTo({ top: 0 }))} />}
      <Panel
        title={say(['Upcoming Events', 'المناسبات القادمة'])}
        icon={CalendarDays}
        right={
          <button type="button" onClick={() => goTo('calendar')} className="inline-flex items-center gap-1 text-sm text-[#E3E8EE] hover:text-[#F5D27A]">
            {say(['View All', 'عرض الكل'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        }
      >
        {cal.loading && <Loading />}
        {cal.error && <Failed message={cal.error} retry={cal.retry} />}
        <ul>
          {upcoming.slice(0, 3).map((e) => (
            <li key={e.name} className="flex items-center gap-3 border-b border-white/8 py-2.5 first:pt-0 last:border-0">
              <img src={EVENT_ART[e.month] ?? lamps} alt="" loading="lazy" className="h-[68px] w-[92px] shrink-0 rounded-xl border border-white/15 object-cover" />
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold leading-snug text-white">{e.name}</h3>
                <p data-no-translate className="text-sm text-[#D5DCE6]">
                  {e.day} {say(MONTHS[e.month - 1])}
                </p>
                <p data-no-translate className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-[#B6C2CE]">
                  {date(e.date)} <span className="rounded-full border border-[#34D399]/60 bg-[#065F46]/60 px-2 py-0.5 text-white">{inDays(e.inDays)}</span>
                </p>
              </div>
            </li>
          ))}
        </ul>
        {upcoming.length > 0 && (
          <p data-no-translate className="mt-1 text-xs text-[#9FB0C2]">
            {say(['Umm al-Qura dates; they can differ by a day or two with the moon sighting.', 'حسب تقويم أم القرى، وقد تختلف يومًا أو يومين حسب رؤية الهلال.'])}
          </p>
        )}
      </Panel>
      {tab !== 'relief' && <ReliefPanel goTo={goTo} />}
      {tab !== 'names' && name && (
        <Panel title={say(['A Name of Allah', 'من أسماء الله الحسنى'])} icon={Sparkles}>
          <p lang="ar" dir="rtl" className="font-quran text-3xl text-[#F5D27A]">
            {name.arabic}
          </p>
          <p className="en-only font-semibold text-white">
            {name.transliteration} — {name.english}
          </p>
        </Panel>
      )}
      <WorldPanel />
    </>
  );

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner
        crumb={say(['Islamic Ummah', 'الأمة الإسلامية'])}
        en={['Islamic', 'Ummah']}
        ar={['الأمة', 'الإسلامية']}
        subtitle={say(['One Ummah: learn, support one another, and keep the times of prayer together.', 'أمة واحدة: نتعلّم ويدعم بعضنا بعضًا ونحافظ على مواقيت الصلاة معًا.'])}
        art={[art, artRtl]}
      />
      <TileRow tight tiles={TILES} value={tab} onChange={(t) => setParams(t === 'community' ? {} : { t }, { replace: true })} label="Ummah" />
      <Board flow left={left} right={right}>
        {show('discussions') && <Discussions />}
        {show('community') && <UmmahFeed data={data} goTo={goTo} />}
        {show('relief') && <ReliefList news={data.news.data} />}
        {show('orgs') && <OrgsList />}
          {(show('prayer') || show('qibla')) && (
            <Panel className="flex-1" title={show('prayer') ? 'Prayer Times' : 'Qibla Direction'} icon={show('prayer') ? Clock : Compass} right={ctl.place && <span className="inline-flex items-center gap-1 text-sm text-[#C8D2DC]"><MapPin className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" />{ctl.place.name}</span>}>
              <PlacePicker ctl={ctl} />
              {!ctl.place && <p className="mt-4 text-sm text-[#9FB0C2]">Choose your city, or share your location, to see today's prayer times and the Qibla. Your location stays on this device.</p>}
              {prayer.loading && <Loading />}
              {prayer.error && <Failed message={prayer.error} retry={prayer.retry} />}
              {prayer.data && show('prayer') && (
                <>
                  {next && (
                    <p className="mt-4 rounded-xl border border-[#34D399]/40 bg-[#10B981]/15 px-4 py-3 text-white">
                      Next: <strong>{next.label}</strong> at {next.time} · in {Math.floor(next.inMin / 60) ? `${Math.floor(next.inMin / 60)} h ` : ''}
                      {next.inMin % 60} min
                    </p>
                  )}
                  <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {PRAYERS.map(([k, label]) => (
                      <li key={k} className={`rounded-2xl border p-4 text-center ${next?.key === k ? 'border-[#34D399]/80 bg-[#10B981]/25 shadow-[0_0_20px_rgba(16,185,129,0.3)]' : 'border-white/10 bg-white/[0.03]'}`}>
                        <span className="block text-sm text-[#C8D2DC]">{label}</span>
                        <span className="mt-1 block text-2xl font-bold tabular-nums text-white">{prayer.data!.prayer.prayer_times[k]}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-[#9FB0C2]">
                    {prayer.data.prayer.date} · time zone {prayer.data.prayer.timezone} · method: {prayer.data.prayer.calculation_method}, Asr: {prayer.data.prayer.madhab}. Follow your local mosque where it differs.
                  </p>
                </>
              )}
              {prayer.data && show('qibla') && (
                <div className="mt-5 flex flex-col items-center gap-3 sm:flex-row sm:gap-8">
                  <div className="relative h-56 w-56 shrink-0 rounded-full border-2 border-[#D4AF6A]/60 bg-[radial-gradient(circle,#0C2230,#06101C)]">
                    {['N', 'E', 'S', 'W'].map((d, i) => (
                      <span key={d} className="absolute text-sm font-bold text-[#E9C46A]" style={{ left: `${50 + 42 * Math.sin((i * Math.PI) / 2)}%`, top: `${50 - 42 * Math.cos((i * Math.PI) / 2)}%`, transform: 'translate(-50%,-50%)' }}>
                        {d}
                      </span>
                    ))}
                    <div className="absolute inset-0 flex items-center justify-center" style={{ transform: `rotate(${prayer.data.qibla.qibla_direction}deg)` }}>
                      <div className="h-[44%] w-1.5 -translate-y-[45%] rounded-full bg-gradient-to-t from-transparent to-[#34D399]" />
                    </div>
                    <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E9C46A]" />
                  </div>
                  <div>
                    <p className="text-4xl font-bold tabular-nums text-white">{prayer.data.qibla.qibla_direction.toFixed(1)}°</p>
                    <p className="text-[#C8D2DC]">from true north ({prayer.data.qibla.compass_bearing})</p>
                    <p className="mt-2 text-sm text-[#9FB0C2]">Distance to the Kaaba: {Math.round(prayer.data.qibla.distance_km).toLocaleString()} km</p>
                    <p className="mt-2 max-w-sm text-xs text-[#9FB0C2]">A phone compass points to magnetic north, which can differ from true north by a few degrees in some places.</p>
                  </div>
                </div>
              )}
              <div className="mt-3">
                <SourceNote sources={prayer.sources} />
              </div>
            </Panel>
          )}

          {show('calendar') && (
            <Panel className="flex-1" title="Islamic Calendar" icon={CalendarDays}>
              {cal.loading && <Loading />}
              {cal.error && <Failed message={cal.error} retry={cal.retry} />}
              {cal.data && (
                <>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {upcoming.map((e) => (
                      <li key={e.name} className={`rounded-xl border p-3 ${e === upcoming[0] ? 'border-[#E9C46A]/70 bg-[#E9C46A]/10' : 'border-white/10 bg-white/[0.03]'}`}>
                        <p className="flex items-center justify-between gap-2 font-semibold text-white">
                          {e.name}
                          <span className="shrink-0 text-xs font-normal text-[#F5D27A]">
                            {e.day} <span data-no-translate>{say(MONTHS[e.month - 1])}</span>
                          </span>
                        </p>
                        <p className="mt-1 text-sm text-[#C8D2DC]">{e.description}</p>
                        <p className="mt-1 text-xs text-[#9FB0C2]"><span data-no-translate>
                            {date(e.date, true)} · {inDays(e.inDays)}
                          </span></p>
                      </li>
                    ))}
                  </ul>
                  {cal.data.note && <p className="mt-3 text-xs text-[#9FB0C2]">{cal.data.note}</p>}
                </>
              )}
              <div className="mt-3">
                <SourceNote sources={cal.sources} />
              </div>
            </Panel>
          )}

          {show('names') && (
            <Panel
              className="flex-1"
              title="The 99 Names of Allah"
              icon={Sparkles}
              right={
                <label className="relative">
                  <span className="sr-only">Search the names</span>
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0C2]" aria-hidden="true" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="w-36 rounded-full border border-white/15 bg-[#0A1626] py-1.5 ps-8 pe-3 text-sm text-white sm:w-52" />
                </label>
              }
            >
              {names.loading && <Loading />}
              {names.error && <Failed message={names.error} retry={names.retry} />}
              <ul dir="rtl" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {filtered.map((n) => (
                  <li key={n.number} dir="ltr" className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent p-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/50 text-xs text-[#F5D27A]">{n.number}</span>
                      <span lang="ar" dir="rtl" className="font-quran text-3xl text-[#F5D27A]">
                        {n.arabic}
                      </span>
                    </div>
                    <p className="en-only mt-2 font-semibold text-white">{n.transliteration}</p>
                    <p className="en-only text-sm text-[#A7F3D0]">{n.english}</p>
                    {n.meaning && <p className="en-only mt-1 line-clamp-3 text-xs leading-relaxed text-[#9FB0C2]">{n.meaning}</p>}
                  </li>
                ))}
              </ul>
              <div className="mt-3">
                <SourceNote sources={names.sources} />
              </div>
            </Panel>
          )}

      </Board>
    </PageShell>
  );
}
