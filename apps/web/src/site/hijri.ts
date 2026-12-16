/** Hijri dates worked out on the device with the Umm al-Qura calendar (the browser's own), so "today" is never an old answer. */
const FMT = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Noon UTC of the visitor's own calendar day, `add` days from today. */
export function localDay(add = 0): Date {
  const n = new Date();
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate() + add, 12));
}
export function hijri(d: Date): { day: number; month: number; year: number } {
  const p = Object.fromEntries(FMT.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: Number(p.day), month: Number(p.month), year: Number(p.year) };
}
export const MONTHS: [string, string][] = [
  ['Muharram', 'محرم'],
  ['Safar', 'صفر'],
  ["Rabi' al-Awwal", 'ربيع الأول'],
  ["Rabi' al-Thani", 'ربيع الآخر'],
  ['Jumada al-Ula', 'جمادى الأولى'],
  ['Jumada al-Akhirah', 'جمادى الآخرة'],
  ['Rajab', 'رجب'],
  ["Sha'ban", 'شعبان'],
  ['Ramadan', 'رمضان'],
  ['Shawwal', 'شوال'],
  ["Dhu al-Qa'dah", 'ذو القعدة'],
  ['Dhu al-Hijjah', 'ذو الحجة'],
];
export interface Dated {
  month: number;
  day: number;
  date: Date;
  inDays: number;
}
/** The next time each Hijri day comes round, soonest first. */
export function comingDays<T extends { month: number; day: number }>(events: T[]): (T & Dated)[] {
  const left = [...events];
  const out: (T & Dated)[] = [];
  for (let i = 0; i < 356 && left.length; i++) {
    const date = localDay(i);
    const h = hijri(date);
    for (let n = left.length - 1; n >= 0; n--) if (left[n].month === h.month && left[n].day === h.day) out.push({ ...left.splice(n, 1)[0], date, inDays: i });
  }
  return out;
}
