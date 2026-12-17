/** What the prayer, Qibla, calendar and worship screens share: the day's prayers, the compass, the moon, the kept marks. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePlace, type Place, type PrayerData } from '../../pages/UmmahPage.tsx';
import { useContent, useLocalState } from '../site/PageKit.tsx';
import { dayKey } from './activity.ts';
import type { Two } from './ui.tsx';

export const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Prayer = (typeof FIVE)[number];
export const PRAYER_NAME: Record<Prayer, Two> = { fajr: ['Fajr', 'الفجر'], dhuhr: ['Dhuhr', 'الظهر'], asr: ['Asr', 'العصر'], maghrib: ['Maghrib', 'المغرب'], isha: ['Isha', 'العشاء'] };
const CITY_AR: Record<string, string> = {
  Makkah: 'مكة المكرمة', Madinah: 'المدينة المنورة', Doha: 'الدوحة', Colombo: 'كولومبو', Dubai: 'دبي', Riyadh: 'الرياض', Cairo: 'القاهرة', Istanbul: 'إسطنبول',
  Karachi: 'كراتشي', Dhaka: 'دكا', Jakarta: 'جاكرتا', 'Kuala Lumpur': 'كوالالمبور', London: 'لندن', 'New York': 'نيويورك', Toronto: 'تورونتو', Sydney: 'سيدني', 'My location': 'موقعي',
};
export const cityName = (name: string): Two => [name, CITY_AR[name] ?? name];

/** "14:27" as "2:27 PM". */
export function clock12(t: string, ar: boolean) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${ar ? (h < 12 ? 'ص' : 'م') : h < 12 ? 'AM' : 'PM'}`;
}

/** Today's prayers where the visitor is; `now` goes on by itself. */
export function usePrayer(everySecond = false) {
  const ctl = usePlace();
  const [day, setDay] = useState(dayKey);
  const got = useContent<PrayerData>(ctl.place ? `/prayer-times?lat=${ctl.place.lat}&lng=${ctl.place.lng}${day === FIRST_DAY ? '' : `&d=${day}`}` : null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => {
      setNow(Date.now());
      setDay(dayKey());
    }, everySecond ? 1000 : 20_000);
    return () => clearInterval(t);
  }, [everySecond]);
  const p = got.data?.prayer;
  const at = (k: Prayer) => Date.parse(p?.prayer_datetimes[k] ?? '');
  const key = p && FIVE.find((k) => at(k) > now);
  /** After Isha: Fajr of tomorrow, which is within a minute or two of today's. */
  const next = p ? (key ? { key, at: at(key), tomorrow: false } : { key: 'fajr' as Prayer, at: at('fajr') + 864e5, tomorrow: true }) : null;
  return { ctl, got, p, at, next, now };
}
/** An app left open overnight asks for the new day's times under another address. */
const FIRST_DAY = dayKey();

/* ---------- Qibla ---------- */

const KAABA = { lat: 21.4225, lng: 39.8262 };
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
/** Where the Kaaba is from here: degrees from true north on the great circle, and km. Works without a connection. */
export function qiblaOf(p: Place) {
  const [a, b, d] = [rad(p.lat), rad(KAABA.lat), rad(KAABA.lng - p.lng)];
  const bearing = (deg(Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d))) + 360) % 360;
  const h = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(d / 2) ** 2;
  return { bearing, km: 2 * 6371 * Math.asin(Math.sqrt(h)) };
}
/** Points of the shortest way to the Kaaba, for the map. */
export function wayToKaaba(p: Place, n = 48): [lng: number, lat: number][] {
  const v = (lat: number, lng: number) => [Math.cos(rad(lat)) * Math.cos(rad(lng)), Math.cos(rad(lat)) * Math.sin(rad(lng)), Math.sin(rad(lat))];
  const [a, b] = [v(p.lat, p.lng), v(KAABA.lat, KAABA.lng)];
  const w = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) || 1e-6;
  return Array.from({ length: n + 1 }, (_, i) => {
    const [x, y] = [Math.sin((1 - i / n) * w) / Math.sin(w), Math.sin((i / n) * w) / Math.sin(w)];
    const c = [0, 1, 2].map((k) => x * a[k] + y * b[k]);
    return [deg(Math.atan2(c[1], c[0])), deg(Math.asin(Math.max(-1, Math.min(1, c[2]))))];
  });
}
const WIND: Two[] = [['N', 'شمال'], ['NE', 'شمال شرق'], ['E', 'شرق'], ['SE', 'جنوب شرق'], ['S', 'جنوب'], ['SW', 'جنوب غرب'], ['W', 'غرب'], ['NW', 'شمال غرب']];
export const wind = (d: number) => WIND[Math.round(d / 45) % 8];

export type CompassState = 'off' | 'waiting' | 'on' | 'none' | 'denied';
/** The phone's compass: where its top points when it lies flat, and where its back looks when it is held up. */
export function useCompass() {
  const [state, setState] = useState<CompassState>('off');
  const [head, setHead] = useState({ flat: 0, look: 0 });
  const stop = useRef<() => void>(() => undefined);
  const start = useCallback(async () => {
    const api = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (!api) return setState('none');
    try {
      if (api.requestPermission && (await api.requestPermission()) !== 'granted') return setState('denied');
    } catch {
      return setState('denied');
    }
    stop.current();
    setState('waiting');
    let seen = false;
    const on = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      const turn = window.screen.orientation?.angle ?? 0;
      let flat: number;
      let look: number;
      if (typeof e.webkitCompassHeading === 'number') flat = look = e.webkitCompassHeading;
      else if (e.absolute && e.alpha !== null && e.beta !== null && e.gamma !== null) {
        flat = 360 - e.alpha;
        const [x, y, z] = [rad(e.beta), rad(e.gamma), rad(e.alpha)];
        look = deg(Math.atan2(-Math.cos(z) * Math.sin(y) - Math.sin(z) * Math.sin(x) * Math.cos(y), -Math.sin(z) * Math.sin(y) + Math.cos(z) * Math.sin(x) * Math.cos(y)));
      } else return;
      seen = true;
      setState('on');
      setHead({ flat: (flat + turn + 360) % 360, look: (look + 360) % 360 });
    };
    const kind = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(kind, on as EventListener);
    const t = window.setTimeout(() => !seen && setState('none'), 3000);
    stop.current = () => {
      window.removeEventListener(kind, on as EventListener);
      window.clearTimeout(t);
    };
  }, []);
  useEffect(() => () => stop.current(), []);
  return { state, head, start };
}
/** The way from one direction to another, -180 to 180. */
export const turnTo = (from: number, to: number) => ((to - from + 540) % 360) - 180;

/* ---------- the moon ---------- */

/** New moon number k since January 2000 (Meeus, Astronomical Algorithms, chapter 49; the large terms: right to some minutes). */
function newMoon(k: number) {
  const t = k / 1236.85;
  const s = (d: number) => Math.sin(rad(d));
  const m = 2.5534 + 29.1053567 * k;
  const n = 201.5643 + 385.81693528 * k + 0.0107582 * t * t;
  const f = 160.7108 + 390.67050284 * k - 0.0016118 * t * t;
  const e = 1 - 0.002516 * t;
  const jd = 2451550.09766 + 29.530588861 * k + 0.00015437 * t * t - 0.4072 * s(n) + 0.17241 * e * s(m) + 0.01608 * s(2 * n) + 0.01039 * s(2 * f) + 0.00739 * e * s(n - m) - 0.00514 * e * s(n + m) + 0.00208 * e * e * s(2 * m) - 0.00111 * s(n - 2 * f);
  return (jd - 2440587.5) * 864e5 - 70_000;
}
export function moonAt(now: number) {
  let k = Math.floor((now - Date.UTC(2000, 0, 6)) / 864e5 / 29.530588861) + 1;
  while (newMoon(k) > now) k -= 1;
  const [last, next] = [newMoon(k), newMoon(k + 1)];
  const phase = (now - last) / (next - last);
  return { next, phase, days: (now - last) / 864e5, lit: (1 - Math.cos(2 * Math.PI * phase)) / 2 };
}

/* ---------- kept on this device ---------- */

export interface WorshipDay {
  /** Prayer → the time it was marked, or '' when marked later. */
  p: Partial<Record<Prayer, string>>;
  fast?: boolean;
  gave?: boolean;
  /** Not counted: travel, illness, or days without prayer. */
  off?: boolean;
  /** Voluntary rak'ahs. */
  sunnah?: number;
  dhikr?: number;
}
export type Worship = Record<string, WorshipDay>;
export const NO_DAY: WorshipDay = { p: {} };
export const useWorship = () => useLocalState<Worship>('qs.worship.v1', {});
export const prayedAll = (d: WorshipDay | undefined) => FIVE.every((k) => d?.p[k] !== undefined);
export const useBells = () => useLocalState<Prayer[]>('qs.prayer.bells', []);
