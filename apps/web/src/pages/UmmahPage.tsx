/**
 * Ummah (design 29, first part): prayer times, Qibla direction, the Islamic (Hijri) calendar with
 * upcoming events, and the 99 Names of Allah. Data from UmmahAPI through our API. The visitor's
 * location is used only after they ask for it (or pick a city) and is kept on this device.
 * Community posts (design 29's feed) need moderation and come later.
 */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, Clock, Compass, LocateFixed, MapPin, MoonStar, Search, Sparkles, Users } from 'lucide-react';
import { CONTAINER, Failed, Loading, PageHero, PageShell, Panel, SourceNote, TileRow, useContent, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';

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

const TILES: Tile[] = [
  { key: 'prayer', label: 'Prayer Times', arabic: 'مواقيت الصلاة', icon: Clock },
  { key: 'qibla', label: 'Qibla', arabic: 'القبلة', icon: Compass },
  { key: 'calendar', label: 'Islamic Calendar', arabic: 'التقويم الهجري', icon: CalendarDays },
  { key: 'names', label: '99 Names', arabic: 'الأسماء الحسنى', icon: Sparkles },
  { key: 'community', label: 'Community', arabic: 'المجتمع', icon: Users },
];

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

export function UmmahPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [params, setParams] = useSearchParams();
  const tab = TILES.some((t) => t.key === params.get('t')) ? params.get('t')! : 'prayer';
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
  useEffect(() => setPageSeo({ title: 'Ummah — Prayer Times, Qibla, Hijri Calendar and 99 Names | Quran Studio', description: 'Prayer times for your city, Qibla direction, the Hijri calendar with upcoming Islamic events, and the 99 Names of Allah.', path: '/ummah' }), []);

  const next = nextPrayer(prayer.data?.prayer);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const all = names.data?.names ?? [];
    return s ? all.filter((n) => `${n.transliteration} ${n.english} ${n.meaning ?? ''} ${n.arabic}`.toLowerCase().includes(s)) : all;
  }, [names.data, q]);
  const hijri = cal.data?.current_hijri_date.hijri;
  const { lang } = useLang();
  const gIso = cal.data?.current_hijri_date.gregorian.date;
  const gDate = gIso ? new Date(`${gIso}T00:00:00Z`) : null;
  const upcoming = useMemo(() => {
    if (!cal.data || !hijri) return [];
    const ord = (m: number, d: number) => ((m - hijri.month + 12) % 12) * 30 + (d - hijri.day);
    return [...cal.data.events].map((e) => ({ ...e, o: ord(e.month, e.day) < 0 ? ord(e.month, e.day) + 360 : ord(e.month, e.day) })).sort((a, b) => a.o - b.o);
  }, [cal.data, hijri]);

  const show = (k: string) => tab === k;

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Ummah" title="The" gold="Ummah" arabic="الأمة" subtitle="Prayer times, Qibla, the Hijri calendar and the beautiful Names of Allah — for Muslims everywhere." icon={Users} />
      <TileRow tiles={TILES} value={tab} onChange={(t) => setParams({ t }, { replace: true })} label="Ummah tools" />

      <div className={`${CONTAINER} grid gap-4 py-5 xl:grid-cols-[minmax(0,1fr)_380px]`}>
        <div className="flex min-w-0 flex-col gap-4">
          {(show('prayer') || show('qibla')) && (
            <Panel title={show('prayer') ? 'Prayer Times' : 'Qibla Direction'} icon={show('prayer') ? Clock : Compass} right={ctl.place && <span className="inline-flex items-center gap-1 text-sm text-[#C8D2DC]"><MapPin className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" />{ctl.place.name}</span>}>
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
            <Panel title="Islamic Calendar" icon={CalendarDays}>
              {cal.loading && <Loading />}
              {cal.error && <Failed message={cal.error} retry={cal.retry} />}
              {cal.data && (
                <>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {upcoming.map((e) => (
                      <li key={e.name} className={`rounded-xl border p-3 ${e.name === cal.data!.next_event?.name ? 'border-[#E9C46A]/70 bg-[#E9C46A]/10' : 'border-white/10 bg-white/[0.03]'}`}>
                        <p className="flex items-center justify-between gap-2 font-semibold text-white">
                          {e.name}
                          <span className="shrink-0 text-xs font-normal text-[#F5D27A]">
                            {e.day} {monthName(e.month)}
                          </span>
                        </p>
                        <p className="mt-1 text-sm text-[#C8D2DC]">{e.description}</p>
                        <p className="mt-1 text-xs text-[#9FB0C2]">{e.o === 0 ? 'Today' : `in about ${e.o} days`}</p>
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
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {filtered.map((n) => (
                  <li key={n.number} className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent p-4">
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

          {show('community') && (
            <Panel title="Community" icon={Users}>
              <p className="text-sm leading-relaxed text-[#D5DCE6]">
                Sharing stories, initiatives and good news from the Ummah needs careful moderation, so community posts will open once our review team and tools are ready. Until then, the prayer times, Qibla, calendar and 99 Names here are free for
                everyone.
              </p>
            </Panel>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <Panel title="Today" icon={MoonStar}>
            {cal.data ? (
              <>
                <p lang="ar" dir="rtl" className="font-quran text-2xl text-[#F5D27A]">
                  {hijri!.day} {hijri!.month_name_arabic} {hijri!.year}
                </p>
                <p className="en-only text-xl font-semibold text-white">{hijri!.formatted}</p>
                <p className="text-sm text-[#C8D2DC]">{lang === 'ar' && gDate ? new Intl.DateTimeFormat('ar-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(gDate) : cal.data.current_hijri_date.gregorian.formatted}</p>
                {cal.data.next_event && (
                  <p className="mt-3 rounded-xl border border-[#E9C46A]/40 bg-[#E9C46A]/10 px-3 py-2 text-sm text-[#FDE68A]">
                    Next: {cal.data.next_event.name} · {cal.data.next_event.hijri_date}
                  </p>
                )}
              </>
            ) : (
              <Loading />
            )}
          </Panel>
          {prayer.data && tab !== 'prayer' && (
            <Panel title="Prayer Times" icon={Clock}>
              <ul className="flex flex-col gap-1 text-sm">
                {PRAYERS.map(([k, label]) => (
                  <li key={k} className={`flex justify-between rounded-lg px-2 py-1.5 ${next?.key === k ? 'bg-[#10B981]/20 text-white' : 'text-[#D5DCE6]'}`}>
                    {label} <span className="tabular-nums">{prayer.data!.prayer.prayer_times[k]}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {names.data && tab !== 'names' && (
            <Panel title="A Name of Allah" icon={Sparkles}>
              {(() => {
                const n = names.data.names[new Date().getDate() % names.data.names.length];
                return (
                  <>
                    <p lang="ar" dir="rtl" className="font-quran text-3xl text-[#F5D27A]">
                      {n.arabic}
                    </p>
                    <p className="en-only font-semibold text-white">
                      {n.transliteration} — {n.english}
                    </p>
                    {n.meaning && <p className="en-only mt-1 text-sm text-[#C8D2DC]">{n.meaning}</p>}
                  </>
                );
              })()}
            </Panel>
          )}
        </aside>
      </div>
    </PageShell>
  );
}

const MONTHS = ['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah'];
const monthName = (m: number) => MONTHS[m - 1] ?? '';
