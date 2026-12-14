/**
 * Hadith translations in many languages, from hadith-api (public domain), fetched through our API.
 * A translation is matched to a hadith by collection and number, and only shown when its Arabic
 * agrees with the Arabic on screen: numbering differs between editions, so we never guess.
 */
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchContent } from '../site/PageKit.tsx';
import { getLang, useLang } from '../../site/lang.ts';

export interface HadithLang {
  code: string;
  label: string;
  english: string;
  rtl?: boolean;
  /** HadeethEnc language code for the same language. */
  he: string;
}
export const HADITH_LANGS: HadithLang[] = [
  // "Arabic only": no translation under the Arabic (the default on the Arabic site).
  { code: 'ara', label: 'العربية', english: 'Arabic', rtl: true, he: 'ar' },
  { code: 'eng', label: 'English', english: 'English', he: 'en' },
  { code: 'tam', label: 'தமிழ்', english: 'Tamil', he: 'ta' },
  { code: 'urd', label: 'اردو', english: 'Urdu', rtl: true, he: 'ur' },
  { code: 'ben', label: 'বাংলা', english: 'Bengali', he: 'bn' },
  { code: 'ind', label: 'Bahasa Indonesia', english: 'Indonesian', he: 'id' },
  { code: 'tur', label: 'Türkçe', english: 'Turkish', he: 'tr' },
  { code: 'fra', label: 'Français', english: 'French', he: 'fr' },
  { code: 'rus', label: 'Русский', english: 'Russian', he: 'ru' },
];
export const langInfo = (code: string) => HADITH_LANGS.find((l) => l.code === code) ?? HADITH_LANGS[0];

const SITE_TO_HADITH: Record<string, string> = { ar: 'ara', ur: 'urd', id: 'ind', tr: 'tur', fr: 'fra' };
const KEY = 'qs.hadith.lang';
export function initialHadithLang() {
  const saved = localStorage.getItem(KEY);
  if (saved && HADITH_LANGS.some((l) => l.code === saved)) return saved;
  return SITE_TO_HADITH[getLang()] ?? 'eng';
}
/** One language choice for the whole Hadith page: search, browsing and Hadith Explained follow it. */
export function useHadithLang() {
  const [lang, set] = useState(initialHadithLang);
  useEffect(() => {
    const on = (e: Event) => set((e as CustomEvent<string>).detail);
    window.addEventListener('qs:hadith-lang', on);
    return () => window.removeEventListener('qs:hadith-lang', on);
  }, []);
  const setLang = (code: string) => {
    localStorage.setItem(KEY, code);
    window.dispatchEvent(new CustomEvent('qs:hadith-lang', { detail: code }));
  };
  return [lang, setLang] as const;
}

/** The language a search was typed in, when its script says so. */
export function detectLang(text: string): string | null {
  if (/[஀-௿]/.test(text)) return 'tam';
  if (/[ঀ-৿]/.test(text)) return 'ben';
  if (/[Ѐ-ӿ]/.test(text)) return 'rus';
  if (/[ٹڈڑںھہے]/.test(text)) return 'urd'; // letters used in Urdu, not Arabic
  return null;
}

/** Collection names in hadith-api, from Kalimat's and HadithAPI's names. */
const LIB_BOOK: Record<string, string> = {
  bukhari: 'bukhari', muslim: 'muslim', abudaud: 'abudawud', tirmizi: 'tirmidhi', nesai: 'nasai', ibnmaja: 'ibnmajah',
  'sahih-bukhari': 'bukhari', 'sahih-muslim': 'muslim', 'abu-dawood': 'abudawud', 'al-tirmidhi': 'tirmidhi', 'sunan-nasai': 'nasai', 'ibn-e-majah': 'ibnmajah',
};
export const libBook = (name?: string) => (name ? LIB_BOOK[name.toLowerCase()] : undefined);

export const AVAILABLE: Record<string, string[]> = {
  bukhari: ['eng', 'urd', 'tam', 'ben', 'ind', 'tur', 'fra', 'rus'],
  muslim: ['eng', 'urd', 'tam', 'ben', 'ind', 'tur', 'fra', 'rus'],
  abudawud: ['eng', 'urd', 'ben', 'ind', 'tur', 'fra', 'rus'],
  tirmidhi: ['eng', 'urd', 'ben', 'ind', 'tur'],
  nasai: ['eng', 'urd', 'ben', 'ind', 'tur', 'fra'],
  ibnmajah: ['eng', 'urd', 'ben', 'ind', 'tur', 'fra'],
};

const wordList = (s: string) =>
  s
      .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^ء-ي\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
const words = (s: string) => new Set(wordList(s));
/** True when two Arabic texts are the same hadith (one may hold only the matn, the other the full chain). */
export function sameHadith(a: string, b: string) {
  const A = words(a);
  const B = words(b);
  const [small, big] = A.size < B.size ? [A, B] : [B, A];
  if (small.size < 3) return false;
  let hit = 0;
  for (const w of small) if (big.has(w)) hit++;
  return hit / small.size >= 0.6;
}

type State = { status: 'loading' } | { status: 'ok'; text: string } | { status: 'none' };
const memo = new Map<string, Promise<{ text: string; arabic: string } | null>>();

export function useHadithTranslation(book: string | undefined, number: string | number | undefined, lang: string, arabic: string): State {
  const n = Number(String(number ?? '').replace(/[^0-9]/g, ''));
  const ok = !!book && n > 0 && lang !== 'eng' && AVAILABLE[book]?.includes(lang);
  const [state, setState] = useState<State>({ status: 'loading' });
  useEffect(() => {
    if (!ok) return setState({ status: 'none' });
    let live = true;
    setState({ status: 'loading' });
    // The last words of the hadith (its text, not the chain of narrators) let the server find it
    // even when the two collections number it differently.
    const hint = wordList(arabic).slice(-14).join(' ');
    const key = `${book}/${n}/${lang}/${hint}`;
    if (!memo.has(key))
      memo.set(
        key,
        fetchContent<{ text: string; arabic: string }>(`/hadith-translations/${book}/${n}?lang=${lang}${hint ? `&hint=${encodeURIComponent(hint)}` : ''}`)
          .then((r) => r.data)
          .catch(() => null),
      );
    void memo.get(key)!.then((r) => {
      if (!live) return;
      // Different editions number some hadith differently: show it only when the Arabic agrees.
      if (r && (!arabic || sameHadith(arabic, r.arabic))) setState({ status: 'ok', text: r.text });
      else setState({ status: 'none' });
    });
    return () => {
      live = false;
    };
  }, [ok, book, n, lang, arabic]);
  return ok ? state : { status: 'none' };
}

/** The translation of a hadith, or a plain note when the chosen language has none for it. */
export function HadithTranslation({ book, number, lang, arabic, clamp, english }: { book?: string; number?: string | number; lang: string; arabic: string; clamp?: boolean; english?: string }) {
  const t = useHadithTranslation(book, number, lang, arabic);
  const info = langInfo(lang);
  if (t.status === 'loading')
    return (
      <p className="flex items-center gap-2 text-sm text-[#9FB0C2]">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading the {info.english} translation…
      </p>
    );
  if (t.status === 'none')
    return (
      <>
        <p className="text-sm italic text-[#9FB0C2]">No {info.english} translation is available for this hadith{english ? '; here is the English:' : '.'}</p>
        {english && <p className={`mt-1 text-[15px] leading-relaxed text-[#D5DCE6] ${clamp ? 'line-clamp-4' : ''}`}>{english}</p>}
      </>
    );
  return (
    <>
      <p lang={info.he} dir={info.rtl ? 'rtl' : 'ltr'} className={`whitespace-pre-line text-[15px] leading-relaxed text-[#ECFDF5] ${info.rtl ? 'text-right text-lg leading-loose' : ''} ${clamp ? 'line-clamp-5' : ''}`}>
        {t.text}
      </p>
      {english && !clamp && (
        <details className="mt-2 text-sm text-[#C8D2DC]">
          <summary className="cursor-pointer text-[#A7F3D0]">Show the English</summary>
          <p className="mt-1 leading-relaxed">{english}</p>
        </details>
      )}
    </>
  );
}

export function LangSelect({ value, onChange, id, codes }: { value: string; onChange: (code: string) => void; id?: string; codes?: string[] }) {
  const ar = useLang().lang === 'ar';
  return (
    <select id={id} aria-label="Translation language" value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 rounded-xl border border-white/15 bg-[#06101C] px-3 py-3 text-sm text-white">
      {HADITH_LANGS.filter((l) => !codes || l.code === 'ara' || codes.includes(l.code)).map((l) => (
        <option key={l.code} value={l.code}>
          {l.label === l.english || ar ? l.label : `${l.label} · ${l.english}`}
        </option>
      ))}
    </select>
  );
}
