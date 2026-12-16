/** Labels, looks and small hooks of the Hadith Library page. */
import { useEffect, useState } from 'react';
import { fetchContent } from '../site/PageKit.tsx';
import { BOOKS, tidy, type Item, type Two } from './hadith.ts';

export const EXPLAINED: Two = ['Explained Hadith', 'أحاديث مشروحة'];
export const FAVORITES: Two = ['My Favorites', 'المفضلة'];
export const GRADES: [string, Two][] = [['', ['All Grades', 'كل الدرجات']], ['Sahih', ['Sahih (Authentic)', 'صحيح']], ['Hasan', ['Hasan (Good)', 'حسن']], ['Da`eef', ["Da'if (Weak)", 'ضعيف']]];
export const SEARCH_GRADE: Record<string, string> = { Sahih: 'sahih', Hasan: 'hasan', 'Da`eef': 'daif' };
export const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ug', 'ku', 'prs', 'kmr']);

export const gradeLook = (g: string) =>
  /da.?.?if|ضعيف|weak/i.test(g) ? 'border-amber-400/60 bg-amber-500/15 text-amber-100' : /sahih|صحيح|authentic/i.test(g) ? 'border-[#34D399]/70 bg-[#10B981]/25 text-[#D1FAE5]' : 'border-sky-400/60 bg-sky-500/15 text-sky-100';
/** The terms in the Muwatta's grades. */
const GRADE_WORDS = { Mauquf: 'موقوف', Maqtu: 'مقطوع', Mursal: 'مرسل', Sahih: 'صحيح', Hasan: 'حسن', Daif: 'ضعيف', Lighairihi: 'لغيره', 'Salim al-Hilali': 'سليم الهلالي' };
export const gradeIn = (g: string, ar: boolean) => {
  const plain = g.split(' - ')[0].toLowerCase().replace(/[`'’]/g, '');
  const known = GRADES.slice(1).find(([k]) => plain === k.toLowerCase().replace('`', '') || (k === 'Da`eef' && plain === 'daif'));
  if (known) return known[1][ar ? 1 : 0];
  return ar ? Object.entries(GRADE_WORDS).reduce((s, [en, word]) => s.replace(en, word), g) : g;
};

/** HadeethEnc's page of one hadith. */
export interface One {
  title: string;
  hadeeth: string;
  attribution?: string;
  grade?: string;
  explanation?: string;
  hints?: string[];
  words_meanings?: { word: string; meaning: string }[];
  words_meanings_ar?: { word: string; meaning: string }[];
  reference?: string;
  attribution_ar?: string;
  grade_ar?: string;
}
/** In the language given; in English or Arabic where it does not exist in that language. */
export function useOne(id: number | null, lang: string) {
  const [state, setState] = useState<{ id: number; asked: string; lang: string; one: One | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    const get = (l: string) => fetchContent<One>(`/hadeethenc/${id}?lang=${l}`).then((r) => ({ id, asked: lang, lang: l, one: r.data as One | null }));
    get(lang)
      .catch(() => get('en'))
      .catch(() => get('ar'))
      .catch(() => ({ id, asked: lang, lang, one: null }))
      .then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, [id, lang]);
  return id && state?.id === id && state.asked === lang ? state : null;
}

/** One result of the search by meaning (Kalimat). */
export interface Hit {
  text?: string;
  translatedText?: string;
  hadithNumber?: number | string;
  chapterEnglish?: string;
  chapterArabic?: string;
  gradeEn?: string;
  sourceBook?: string;
  isnadEn?: string;
  matnAr?: string;
  matnEn?: string;
}
export const fromHit = (h: Hit): Item => {
  const source = h.sourceBook?.toLowerCase() ?? '';
  return {
    book: BOOKS.find((b) => b.search === source || b.lib === source || b.name[0].toLowerCase() === source)?.key ?? h.sourceBook ?? '',
    number: String(h.hadithNumber ?? ''),
    ar: h.matnAr || h.text || '',
    narrator: h.matnEn ? h.isnadEn : undefined,
    en: h.matnEn || h.translatedText || '',
    grade: h.gradeEn,
    chapter: h.chapterEnglish ? { no: '', name: [tidy(h.chapterEnglish), h.chapterArabic || h.chapterEnglish] } : undefined,
  };
};

/** Reads a text with the voice of the visitor's own device; not ready where it has none for the language. */
export function useVoice(text: string, lang: string) {
  const [on, setOn] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    const s = window.speechSynthesis;
    if (!s) return;
    const read = () => setVoices(s.getVoices());
    read();
    s.addEventListener?.('voiceschanged', read);
    return () => {
      s.removeEventListener?.('voiceschanged', read);
      s.cancel();
    };
  }, []);
  useEffect(() => {
    window.speechSynthesis?.cancel();
    setOn(false);
  }, [text, lang]);
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
  const toggle = () => {
    const s = window.speechSynthesis;
    s.cancel();
    if (on || !voice) return setOn(false);
    // In short pieces: browsers stop a long one halfway.
    const pieces = (lang === 'en' ? text.replace(/\(?ﷺ\)?/g, ', peace and blessings be upon him,') : text).match(/[^.!?؟।۔;]+[.!?؟।۔;]*/g) ?? [text];
    pieces.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.95;
      if (i === pieces.length - 1) u.onend = () => setOn(false);
      s.speak(u);
    });
    setOn(true);
  };
  return { on, toggle, ready: Boolean(voice && text) };
}
