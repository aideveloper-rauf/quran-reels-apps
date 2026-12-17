/** What the Learn screens teach. Data files: learn/make_data.py. */
import { useLocalState } from '../site/PageKit.tsx';
import type { Two } from '../app/ui.tsx';
import TAJWEED from './data/tajweed.json';
import COURSES_JSON from './data/courses.json';
import STORIES_JSON from './data/stories.json';

/** [surah, ayah, first word, second word or 0, the words] */
export type RuleExample = [surah: number, ayah: number, first: number, last: number, text: string];
export interface Rule {
  key: string;
  name: Two;
  text: Two;
  ex: RuleExample[];
}
export const RULES = TAJWEED as unknown as { key: string; name: Two; rules: Rule[] }[];

/** Where the letters come from (the seventeen places of Ibn al-Jazari), from the chest outwards. */
export interface Place {
  key: string;
  /** Letters as they stand in LETTERS of kids.ts. */
  letters: string[];
  area: Two;
  text: Two;
  /** About where it is in the drawing, in percent. */
  at: [x: number, y: number];
}
const JAWF: Two = ['Al-Jawf (open mouth and throat)', 'الجوف'];
const THROAT: Two = ['Al-Halq (throat)', 'الحلق'];
const TONGUE: Two = ['Al-Lisan (tongue)', 'اللسان'];
const LIPS: Two = ['Ash-Shafatan (lips)', 'الشفتان'];
export const PLACES: Place[] = [
  { key: 'jawf', letters: ['ا'], area: JAWF, at: [58, 27], text: ['The empty space of the mouth and throat: the three long vowels, alif, waw and ya.', 'الخلاء الداخل في الحلق والفم: حروف المد الثلاثة، الألف والواو والياء.'] },
  { key: 'deep', letters: ['ه'], area: THROAT, at: [81, 74], text: ['The deepest part of the throat, nearest the chest. The hamza (ء) comes from here too.', 'أقصى الحلق مما يلي الصدر، ومنه الهمزة أيضًا.'] },
  { key: 'mid', letters: ['ع', 'ح'], area: THROAT, at: [86, 60], text: ['The middle of the throat.', 'وسط الحلق.'] },
  { key: 'near', letters: ['غ', 'خ'], area: THROAT, at: [84, 45], text: ['The top of the throat, nearest the mouth. Both are heavy letters.', 'أدنى الحلق مما يلي الفم، وهما مفخّمان.'] },
  { key: 'qaf', letters: ['ق'], area: TONGUE, at: [76, 35], text: ['The very back of the tongue with the soft palate above it. A heavy letter.', 'أقصى اللسان مع ما يحاذيه من الحنك اللحمي، وهو مفخّم.'] },
  { key: 'kaf', letters: ['ك'], area: TONGUE, at: [68, 32], text: ['The back of the tongue, a little further forward than Qaf.', 'أقصى اللسان أسفل من مخرج القاف قليلًا.'] },
  { key: 'middle', letters: ['ج', 'ش', 'ي'], area: TONGUE, at: [52, 30], text: ['The middle of the tongue with the roof of the mouth. Ya here is the consonant, not the long vowel.', 'وسط اللسان مع ما يحاذيه من الحنك الأعلى، والياء هنا غير المدّية.'] },
  { key: 'side', letters: ['ض'], area: TONGUE, at: [50, 43], text: ['One edge of the tongue, or both, against the upper molars. A heavy letter.', 'إحدى حافتي اللسان أو كلتاهما مع الأضراس العليا، وهو مفخّم.'] },
  { key: 'lam', letters: ['ل'], area: TONGUE, at: [37, 34], text: ['The front edges of the tongue up to its tip, with the gums of the upper front teeth.', 'أدنى حافتي اللسان إلى منتهى طرفه مع لثة الأسنان العليا.'] },
  { key: 'noon', letters: ['ن'], area: TONGUE, at: [33, 36], text: ['The tip of the tongue with the gum, a little below the place of Lam.', 'طرف اللسان تحت مخرج اللام قليلًا مع اللثة.'] },
  { key: 'ra', letters: ['ر'], area: TONGUE, at: [35, 33], text: ['The tip of the tongue, near Noon, using a little of its upper side.', 'طرف اللسان قريبًا من مخرج النون مع شيء من ظهره.'] },
  { key: 'ta', letters: ['ط', 'د', 'ت'], area: TONGUE, at: [29, 34], text: ['The tip of the tongue with the roots of the two upper front teeth. Taa (ط) is heavy.', 'طرف اللسان مع أصول الثنايا العليا، والطاء مفخّمة.'] },
  { key: 'seen', letters: ['ص', 'ز', 'س'], area: TONGUE, at: [28, 43], text: ['The tip of the tongue just above the lower front teeth, with a whistle. Saad (ص) is heavy.', 'طرف اللسان فويق الثنايا السفلى، مع صفير، والصاد مفخّمة.'] },
  { key: 'tha', letters: ['ظ', 'ذ', 'ث'], area: TONGUE, at: [24, 38], text: ['The tip of the tongue with the edges of the two upper front teeth. Zaa (ظ) is heavy.', 'طرف اللسان مع أطراف الثنايا العليا، والظاء مفخّمة.'] },
  { key: 'fa', letters: ['ف'], area: LIPS, at: [20, 42], text: ['The inside of the lower lip with the edges of the upper front teeth.', 'باطن الشفة السفلى مع أطراف الثنايا العليا.'] },
  { key: 'lips', letters: ['ب', 'م', 'و'], area: LIPS, at: [15, 40], text: ['Both lips: closed for Ba and Meem, rounded for Waw. Waw here is the consonant, not the long vowel.', 'الشفتان: بانطباقهما في الباء والميم، وباستدارتهما في الواو غير المدّية.'] },
  { key: 'nose', letters: [], area: ['Al-Khayshum (nasal passage)', 'الخيشوم'], at: [16, 17], text: ['The sound of the ghunnah in Noon and Meem comes through the nose.', 'منه يخرج صوت الغنّة في النون والميم.'] },
];
export const HEAVY = [...'خصضغطقظ'];
export const QALQALAH = [...'قطبجد'];

export type Field = 'aqeedah' | 'fiqh' | 'seerah' | 'hadith' | 'manners' | 'family' | 'companions';
export interface Course {
  id: number;
  field: Field;
  count: number;
  name: Record<string, string>;
}
export const COURSES = COURSES_JSON as unknown as Course[];
export const FIELDS: [Field, Two][] = [
  ['aqeedah', ['Aqeedah (Belief)', 'العقيدة']],
  ['fiqh', ['Fiqh (Worship)', 'الفقه']],
  ['seerah', ['Seerah (Biography)', 'السيرة النبوية']],
  ['hadith', ['Hadith & Quran', 'الحديث والقرآن']],
  ['manners', ['Islamic Manners', 'الآداب والأخلاق']],
  ['family', ['Family & Society', 'الأسرة والمجتمع']],
  ['companions', ['The Companions', 'الصحابة']],
];
export const courseName = (c: Course, lang: string) => c.name[lang] ?? c.name.en;

export interface Story {
  field: 'prophets' | 'others';
  key: string;
  name: Two;
  sub?: Two;
  parts: [surah: number, from: number, to: number][];
}
export const STORIES = STORIES_JSON as unknown as Story[];

/* ---------- kept on this device ---------- */

/** Course → lessons done, and how many there were. */
export const useCourses = () => useLocalState<Record<string, { done: number[]; of: number }>>('qs.courses.v1', {});
/** "surah:ayah" → what the person thought of the own recitation, 1 to 3. */
export const usePractice = () => useLocalState<Record<string, number>>('qs.practice.v1', {});
