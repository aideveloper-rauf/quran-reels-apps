/**
 * Word by word: the English meaning of each word (GlobalQuran, matched to our verified text at build time by
 * word-sync/glosses.py), and a word's root and grammar with its recording (Qurani.ai). Grammar names are ours, in both languages.
 */
const QURANI = 'https://api.qurani.ai/gw/qh/v1/morphology';
export type Two = [en: string, ar: string];

const KINDS: Array<[code: string, kind: Two]> = [
  ['فع', ['Verb', 'فعل']],
  ['حر', ['Particle', 'حرف']],
  ['ضم', ['Pronoun', 'ضمير']],
  ['عل', ['Proper noun', 'اسم علم']],
  ['سم', ['Noun', 'اسم']],
];
const FEATURES: Record<string, Two> = {
  ضي: ['Past tense', 'فعل ماضٍ'], ضع: ['Present tense', 'فعل مضارع'], مر: ['Command', 'فعل أمر'],
  رد: ['Singular', 'مفرد'], مث: ['Dual', 'مثنى'], جع: ['Plural', 'جمع'],
  ذك: ['Masculine', 'مذكر'], نث: ['Feminine', 'مؤنث'],
  كل: ['First person', 'للمتكلم'], طب: ['Second person', 'للمخاطب'], غب: ['Third person', 'للغائب'],
  عف: ['Definite', 'معرفة'], كر: ['Indefinite', 'نكرة'],
};

interface Tag { code: string; meaning?: string; user_meaning?: string }
interface RawWord { word: { id: number; location: string; text: string }; morphology: { tags_by_category: Record<string, Tag[]> } }
interface RawRoot { root: string; root_info: { total_occurrences: number; surahs_count: number }; derivatives: Array<{ location: string; text: string }> }

async function ask<T>(path: string): Promise<T | null> {
  const res = await fetch(`${QURANI}/${path}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(9000), cf: { cacheTtlByStatus: { '200-299': 2_592_000, '400-599': 0 } } } as RequestInit);
  if (!res.ok) return null;
  const body = (await res.json()) as { code?: number; data?: T };
  return body.code === 200 && body.data && typeof body.data === 'object' ? body.data : null;
}

export async function wordInfo(location: string) {
  const d = await ask<RawWord>(`word/${location}`);
  if (!d || d.word.location !== location || !Number.isInteger(d.word.id)) return null;
  const by = d.morphology.tags_by_category;
  const all = Object.values(by).flat();
  const has = new Set(all.map((t) => t.code));
  return {
    location,
    text: d.word.text,
    root: by.Root?.map((t) => t.code).find((c) => c !== 'خص' && /^[ء-ي]{2,5}$/.test(c)) ?? null,
    kind: KINDS.find(([c]) => has.has(c))?.[1] ?? null,
    features: Object.entries(FEATURES).filter(([c]) => has.has(c)).map(([, v]) => v),
    pattern: all.map((t) => /^وزن الكلمة: (.+)$/.exec(t.user_meaning ?? '')?.[1]).find(Boolean) ?? null,
    audio: `https://quranhub.b-cdn.net/quran/audio/wordbyword/128/ar.wordbyword.hafs/${d.word.id}.mp3`,
  };
}

export async function rootInfo(root: string) {
  const d = await ask<RawRoot>(`roots/${encodeURIComponent(root)}?limit=100`);
  if (!d || d.root !== root) return null;
  const forms = new Map<string, { text: string; location: string }>();
  for (const w of d.derivatives) {
    const text = w.text.replace(/[ۖ-ۭ]+$/u, ''); // without the pause marks
    if (!forms.has(text)) forms.set(text, { text, location: w.location });
  }
  return { root, total: d.root_info.total_occurrences, surahs: d.root_info.surahs_count, forms: [...forms.values()].slice(0, 24), places: d.derivatives.map((w) => w.location) };
}
