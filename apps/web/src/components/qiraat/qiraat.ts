/**
 * The ten canonical readings (qira'at), their two narrators each, the lessons of the Qira'at page and its data files.
 * Texts of the narrations, where they differ and the ayah times: apps/web/public/qiraat, made by qiraat/make_data.py.
 */
import { splitBasmala } from '../home/MushafView.tsx';
import { api } from '../../services/api.ts';

export type Two = [en: string, ar: string];

export interface Narrator {
  id: string;
  /** This narration in the catalogue of recordings; null while we have none. */
  key: string | null;
  name: Two;
  full: Two;
  /** Year of death, Hijri and CE. */
  died: [number, number];
  /** Where it is mostly recited today. */
  today?: Two;
}
export interface Reading {
  id: string;
  name: Two;
  full: Two;
  city: Two;
  died: [number, number];
  narrators: [Narrator, Narrator];
}

/** Narrations whose own written text we have. The others are shown with the Hafs text, and the page says so. */
const WITH_TEXT = new Set(['hafs', 'warsh', 'qaloon', 'albazzi', 'qunbul', 'aldouri', 'alsoosi', 'shoba']);
export const hasText = (n: Narrator) => n.key !== null && WITH_TEXT.has(n.key);

export const READINGS: Reading[] = [
  {
    id: 'nafi', name: ['Nāfiʿ', 'نافع'], full: ['Nāfiʿ ibn ʿAbd al-Raḥmān al-Laythī', 'نافع بن عبد الرحمن الليثي'], city: ['Madinah', 'المدينة المنورة'], died: [169, 785],
    narrators: [
      { id: 'qalun', key: 'qaloon', name: ['Qālūn', 'قالون'], full: ['ʿĪsā ibn Mīnā', 'عيسى بن مينا'], died: [220, 835], today: ['Libya and most of Tunisia', 'ليبيا ومعظم تونس'] },
      { id: 'warsh', key: 'warsh', name: ['Warsh', 'ورش'], full: ['ʿUthmān ibn Saʿīd', 'عثمان بن سعيد'], died: [197, 812], today: ['Morocco, Algeria, Mauritania and West Africa', 'المغرب والجزائر وموريتانيا وغرب أفريقيا'] },
    ],
  },
  {
    id: 'ibnkathir', name: ['Ibn Kathīr', 'ابن كثير'], full: ['ʿAbdullāh ibn Kathīr al-Dārī', 'عبد الله بن كثير الداري'], city: ['Makkah', 'مكة المكرمة'], died: [120, 738],
    narrators: [
      { id: 'bazzi', key: 'albazzi', name: ['Al-Bazzī', 'البزي'], full: ['Aḥmad ibn Muḥammad', 'أحمد بن محمد'], died: [250, 864] },
      { id: 'qunbul', key: 'qunbul', name: ['Qunbul', 'قنبل'], full: ['Muḥammad ibn ʿAbd al-Raḥmān', 'محمد بن عبد الرحمن'], died: [291, 904] },
    ],
  },
  {
    id: 'abuamr', name: ['Abū ʿAmr', 'أبو عمرو'], full: ['Zabbān ibn al-ʿAlāʾ al-Baṣrī', 'زبان بن العلاء البصري'], city: ['Basra', 'البصرة'], died: [154, 770],
    narrators: [
      { id: 'duri', key: 'aldouri', name: ['Ad-Dūrī', 'الدوري'], full: ['Ḥafṣ ibn ʿUmar', 'حفص بن عمر'], died: [246, 860], today: ['Sudan, Chad and parts of East Africa', 'السودان وتشاد وأجزاء من شرق أفريقيا'] },
      { id: 'susi', key: 'alsoosi', name: ['As-Sūsī', 'السوسي'], full: ['Ṣāliḥ ibn Ziyād', 'صالح بن زياد'], died: [261, 874] },
    ],
  },
  {
    id: 'ibnamir', name: ['Ibn ʿĀmir', 'ابن عامر'], full: ['ʿAbdullāh ibn ʿĀmir al-Yaḥṣubī', 'عبد الله بن عامر اليحصبي'], city: ['Damascus', 'دمشق'], died: [118, 736],
    narrators: [
      { id: 'hisham', key: null, name: ['Hishām', 'هشام'], full: ['Hishām ibn ʿAmmār', 'هشام بن عمار'], died: [245, 859] },
      { id: 'ibndhakwan', key: 'ibndhakwan', name: ['Ibn Dhakwān', 'ابن ذكوان'], full: ['ʿAbdullāh ibn Aḥmad', 'عبد الله بن أحمد'], died: [242, 856] },
    ],
  },
  {
    id: 'asim', name: ['ʿĀṣim', 'عاصم'], full: ['ʿĀṣim ibn Abī al-Najūd', 'عاصم بن أبي النجود'], city: ['Kufa', 'الكوفة'], died: [127, 745],
    narrators: [
      { id: 'shubah', key: 'shoba', name: ['Shuʿbah', 'شعبة'], full: ['Shuʿbah ibn ʿAyyāsh', 'شعبة بن عياش'], died: [193, 809] },
      { id: 'hafs', key: 'hafs', name: ['Ḥafṣ', 'حفص'], full: ['Ḥafṣ ibn Sulaymān', 'حفص بن سليمان'], died: [180, 796], today: ['Most of the Muslim world', 'معظم العالم الإسلامي'] },
    ],
  },
  {
    id: 'hamzah', name: ['Ḥamzah', 'حمزة'], full: ['Ḥamzah ibn Ḥabīb al-Zayyāt', 'حمزة بن حبيب الزيات'], city: ['Kufa', 'الكوفة'], died: [156, 773],
    narrators: [
      { id: 'khalaf', key: 'khalaf', name: ['Khalaf', 'خلف'], full: ['Khalaf ibn Hishām al-Bazzār', 'خلف بن هشام البزار'], died: [229, 844] },
      { id: 'khallad', key: null, name: ['Khallād', 'خلاد'], full: ['Khallād ibn Khālid', 'خلاد بن خالد'], died: [220, 835] },
    ],
  },
  {
    id: 'kisai', name: ['Al-Kisāʾī', 'الكسائي'], full: ['ʿAlī ibn Ḥamzah al-Asadī', 'علي بن حمزة الأسدي'], city: ['Kufa', 'الكوفة'], died: [189, 804],
    narrators: [
      { id: 'abulharith', key: null, name: ['Abū al-Ḥārith', 'أبو الحارث'], full: ['Al-Layth ibn Khālid', 'الليث بن خالد'], died: [240, 854] },
      { id: 'durikisai', key: 'kisai', name: ['Ad-Dūrī', 'الدوري'], full: ['Ḥafṣ ibn ʿUmar', 'حفص بن عمر'], died: [246, 860] },
    ],
  },
  {
    id: 'abujafar', name: ['Abū Jaʿfar', 'أبو جعفر'], full: ['Yazīd ibn al-Qaʿqāʿ al-Madanī', 'يزيد بن القعقاع المدني'], city: ['Madinah', 'المدينة المنورة'], died: [130, 748],
    narrators: [
      { id: 'ibnwardan', key: null, name: ['Ibn Wardān', 'ابن وردان'], full: ['ʿĪsā ibn Wardān', 'عيسى بن وردان'], died: [160, 777] },
      { id: 'ibnjammaz', key: null, name: ['Ibn Jammāz', 'ابن جماز'], full: ['Sulaymān ibn Muslim', 'سليمان بن مسلم'], died: [170, 787] },
    ],
  },
  {
    id: 'yaqub', name: ['Yaʿqūb', 'يعقوب'], full: ['Yaʿqūb ibn Isḥāq al-Ḥaḍramī', 'يعقوب بن إسحاق الحضرمي'], city: ['Basra', 'البصرة'], died: [205, 821],
    narrators: [
      { id: 'ruways', key: 'yaqub', name: ['Ruways', 'رويس'], full: ['Muḥammad ibn al-Mutawakkil', 'محمد بن المتوكل'], died: [238, 853] },
      { id: 'rawh', key: 'yaqub', name: ['Rawḥ', 'روح'], full: ['Rawḥ ibn ʿAbd al-Muʾmin', 'روح بن عبد المؤمن'], died: [234, 849] },
    ],
  },
  {
    id: 'khalafashir', name: ['Khalaf', 'خلف العاشر'], full: ['Khalaf ibn Hishām al-Bazzār', 'خلف بن هشام البزار'], city: ['Baghdad', 'بغداد'], died: [229, 844],
    narrators: [
      { id: 'ishaq', key: null, name: ['Isḥāq', 'إسحاق'], full: ['Isḥāq ibn Ibrāhīm', 'إسحاق بن إبراهيم'], died: [286, 899] },
      { id: 'idris', key: null, name: ['Idrīs', 'إدريس'], full: ['Idrīs ibn ʿAbd al-Karīm', 'إدريس بن عبد الكريم'], died: [292, 905] },
    ],
  },
];
export const NARRATORS = READINGS.flatMap((r) => r.narrators);
/** The narration of a recording ("quran-warsh"): Warsh from Nafi'. Recordings of Ya'qub do not say which of his two narrators they follow. */
export function narrationName(identifier: string | null): Two | null {
  const key = identifier?.replace(/^quran-/, '');
  if (!key) return null;
  const reading = READINGS.find((r) => r.narrators.some((n) => n.key === key));
  if (!reading) return null;
  const own = reading.narrators.filter((n) => n.key === key);
  return own.length > 1 ? reading.name : [`${own[0].name[0]} from ${reading.name[0]}`, `${own[0].name[1]} عن ${reading.name[1]}`];
}
export const narratorOf = (id: string | null) => NARRATORS.find((n) => n.id === id);
export const readingOf = (n: Narrator) => READINGS.find((r) => r.narrators.includes(n))!;
/** The narrations that can be compared ayah by ayah, in the order of the readings. */
export const COMPARED = NARRATORS.filter(hasText);

// ---------- data files ----------
export interface NarrationText {
  t: string[];
  /** For each ayah, the first and last Hafs ayah it covers: narrations divide some ayahs differently. */
  h: [number, number][];
}
export interface Differences {
  c: string[];
  /** [Hafs ayah, word numbers, words, narrations (index in DIFF_KEYS), index in c] */
  d: [number, number[], string, number[], number][];
}
export interface QiraatIndex {
  times: Record<string, number[]>;
  rules: Record<string, [count: number, rule: string, words: string[], at: string][]>;
}
export const DIFF_KEYS = ['warsh', 'qaloon', 'albazzi', 'qunbul', 'aldouri', 'alsoosi', 'shoba'];

const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, get: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = get();
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return p;
}
const file = <T,>(path: string) =>
  once(path, async () => {
    const r = await fetch(`/qiraat/${path}`);
    if (!r.ok) throw new Error(path);
    return (await r.json()) as T;
  });
export const loadIndex = () => file<QiraatIndex>('index.json');
export const loadDifferences = (surah: number) => file<Differences>(`differences/${surah}.json`);
export const loadText = (n: Narrator, surah: number): Promise<NarrationText> =>
  hasText(n) && n.key !== 'hafs'
    ? file<NarrationText>(`${n.key}/${surah}.json`)
    : once(`hafs/${surah}`, async () => {
        const { ayahs } = await api.getSurahAyahs(surah);
        return { t: ayahs.map((a) => (a.ayahNumber === 1 && a.words.length ? splitBasmala(a).rest.map((w) => w.tokenCanonical).join(' ') : a.textCanonical)), h: ayahs.map((a) => [a.ayahNumber, a.ayahNumber]) };
      });
/** Start of each ayah in the recording and the end of the last one, in ms; null where they are not known. */
export async function loadStarts(reciter: string, n: Narrator, surah: number): Promise<number[] | null> {
  try {
    if (n.key === 'hafs') {
      const t = await api.discover.timings(reciter, surah);
      return [...t.ayahs.map((a) => a.startMs), t.ayahs[t.ayahs.length - 1].endMs];
    }
    if (!(await loadIndex()).times[reciter]?.includes(surah)) return null;
    return (await file<Record<string, number[]>>(`times/${reciter}.json`))[surah] ?? null;
  } catch {
    return null;
  }
}
/** This narration's ayah that holds a Hafs ayah. */
export const ayahFor = (text: NarrationText, hafs: number) => Math.max(1, text.h.findIndex(([a, b]) => hafs >= a && hafs <= b) + 1);

/** A short English explanation of how a word is read; the source describes it in Arabic. */
const TERMS: [RegExp, string][] = [
  [/صلة ميم الجمع|ضم ميم الجمع، ووصلها/, 'Ṣilah: the plural mīm is joined to the next word with a wāw sound'],
  [/صلة هاء الضمير/, 'Ṣilah: the vowel of the pronoun hāʾ is lengthened'],
  [/بالنقل|بنقل/, 'Naql: the vowel of the hamzah moves to the silent letter before it'],
  [/ترقيق الراء/, 'Tarqīq: the rāʾ is read light'],
  [/بالتقليل/, 'Taqlīl: the alif leans slightly towards yāʾ'],
  [/بالإمالة|بإمالة/, 'Imālah: the alif leans strongly towards yāʾ'],
  [/الإدغام الكبير/, 'Major idghām: a letter with a vowel merges into the next'],
  [/إبدال الهمزة/, 'Ibdāl: the hamzah becomes a long vowel'],
  [/مد البدل/, 'Madd al-badal: the long vowel after a hamzah may be read short, medium or long'],
  [/اللين المهموز/, 'Madd al-līn: the soft letter before a hamzah is lengthened'],
  [/تغليظ اللام/, 'Taghlīẓ: the lām is read heavy'],
  [/تسهيل/, 'Tashīl: the hamzah is softened'],
  [/بفتح ياء الإضافة/, 'The yāʾ of “my” is read with a fatḥah'],
  [/بإسكان ياء الإضافة/, 'The yāʾ of “my” is read with a sukūn'],
  [/إثبات الياء الزائدة/, 'An extra yāʾ is pronounced at the end'],
  [/إسقاط الهمزة الأولى/, 'The first of two meeting hamzahs is dropped'],
  [/بإسكان الهاء/, 'The hāʾ is read with a sukūn'],
  [/ياء الغيب/, 'Read with yāʾ: “they” instead of “you”'],
  [/تاء الخطاب/, 'Read with tāʾ: “you” instead of “they”'],
  [/بالسين بدلا من الصاد/, 'Read with sīn in place of ṣād'],
  [/بإدغام|أدغم|^قرأ بالإدغام/, 'Idghām: one letter merges into the next'],
  [/^قرأ \(.*\) بحذف الألف|^قرأ بحذف الألف/, 'Read without the long alif'],
  [/^قرأ بإثبات الألف/, 'Read with a long alif'],
  [/^قرأ بالرفع\.$/, 'The word ends in a ḍammah (nominative)'],
  [/^قرأ بالنصب\.$/, 'The word ends in a fatḥah (accusative)'],
  [/^قرأ بالخفض\.$/, 'The word ends in a kasrah (genitive)'],
  [/^قرأ بالجمع\.$/, 'Read in the plural'],
  [/^قرأ بالإفراد\.$/, 'Read in the singular'],
  [/^قرأ بنون العظمة\.$/, 'Read with nūn: “We”'],
];
const VOWELS: Record<string, string> = { فتح: 'a fatḥah', ضم: 'a ḍammah', كسر: 'a kasrah', إسكان: 'a sukūn', تشديد: 'a shaddah' };
const LETTERS: Record<string, string> = {
  الهمزة: 'hamzah', الباء: 'bāʾ', التاء: 'tāʾ', الثاء: 'thāʾ', الجيم: 'jīm', الحاء: 'ḥāʾ', الخاء: 'khāʾ', الدال: 'dāl', الذال: 'dhāl', الراء: 'rāʾ', الزاي: 'zāy', السين: 'sīn', الشين: 'shīn', الصاد: 'ṣād', الضاد: 'ḍād', الطاء: 'ṭāʾ', الظاء: 'ẓāʾ', العين: 'ʿayn',
  الغين: 'ghayn', الفاء: 'fāʾ', القاف: 'qāf', الكاف: 'kāf', اللام: 'lām', الميم: 'mīm', النون: 'nūn', الهاء: 'hāʾ', الواو: 'wāw', الياء: 'yāʾ',
};
export function termOf(rule: string) {
  const [, vowel, letter] = /^قرأ ب(\S+) (\S+)\.$/.exec(rule) ?? [];
  return VOWELS[vowel] && LETTERS[letter] ? `The ${LETTERS[letter]} is read with ${VOWELS[vowel]}` : TERMS.find(([re]) => re.test(rule))?.[1];
}

// ---------- lessons ----------
export const MODULES: Two[] = [
  ['Introduction to Qira’at', 'مدخل إلى القراءات'],
  ['The 10 Canonical Qira’at', 'القراءات العشر'],
  ['Riwayat and Their Chains', 'الروايات وأسانيدها'],
  ['Rules and Aḥkām', 'الأصول والأحكام'],
  ['Practical Recitation', 'التلاوة التطبيقية'],
  ['Comparison Between Qira’at', 'المقارنة بين القراءات'],
];
export interface Lesson {
  module: number;
  title: Two;
  /** Empty for the readers' lessons: their text is made from READINGS. */
  text: Two[];
  narrator?: string;
  view?: string;
  tab?: string;
  /** Surah and Hafs ayah of the example. */
  at?: [number, number];
}
export const LESSONS: Lesson[] = [
  {
    module: 0, title: ['What are the Qira’at?', 'ما القراءات؟'], narrator: 'hafs', at: [1, 4],
    text: [
      ['The qira’at are the authentic ways of reciting the Quran, passed on from teacher to student back to the Prophet ﷺ. They are all the Quran: they differ in pronunciation and in the form of some words.', 'القراءات هي الأوجه الصحيحة لتلاوة القرآن الكريم، أُخذت بالتلقي شيخًا عن شيخ إلى النبي ﷺ. وكلها قرآن، وتختلف في الأداء وفي صيغ بعض الكلمات.'],
      ['The Prophet ﷺ said: “This Quran was revealed in seven aḥruf, so recite what is easy for you of it.” (Sahih al-Bukhari 4992)', 'قال النبي ﷺ: «إن هذا القرآن أنزل على سبعة أحرف، فاقرؤوا ما تيسر منه» (صحيح البخاري 4992).'],
    ],
  },
  {
    module: 0, title: ['When is a reading accepted?', 'متى تُقبل القراءة؟'], narrator: 'warsh', at: [1, 4],
    text: [
      ['Scholars such as Ibn al-Jazarī named three conditions: an authentic chain of transmission, agreement with the script of the ʿUthmānic muṣḥafs, and agreement with Arabic.', 'ذكر العلماء، ومنهم ابن الجزري، ثلاثة شروط: صحة السند، وموافقة رسم المصاحف العثمانية، وموافقة العربية.'],
      ['Ten readings are recognised, each named after the master reciter who was known for it.', 'والقراءات المعتمدة عشر، تُنسب كل منها إلى الإمام الذي اشتهر بها.'],
    ],
  },
  ...READINGS.map((r): Lesson => ({ module: 1, title: [`The Reading of ${r.name[0]}`, `قراءة ${r.name[1]}`], text: [], narrator: (r.narrators.find(hasText) ?? r.narrators.find((n) => n.key) ?? r.narrators[0]).id })),
  {
    module: 2, title: ['Qārī, rāwī and ṭarīq', 'القارئ والراوي والطريق'], narrator: 'warsh', view: 'riwayat',
    text: [
      ['A qira’ah is named after the master reciter (qārī), a riwāyah after the narrator who passed it on (rāwī), and a ṭarīq after those who took it from the narrator. “Warsh ʿan Nāfiʿ” is the riwāyah of Warsh from the reading of Nāfiʿ.', 'تُنسب القراءة إلى الإمام القارئ، والرواية إلى الراوي عنه، والطريق إلى من أخذ عن الراوي. فـ«ورش عن نافع» هي رواية ورش لقراءة نافع.'],
      ['Two narrators are known for each of the ten readings: twenty riwāyāt in all.', 'ولكل قراءة من العشر راويان، فالروايات عشرون.'],
    ],
  },
  {
    module: 2, title: ['An example of a chain', 'مثال على السند'], narrator: 'hafs',
    text: [
      ['The riwāyah of Ḥafṣ: Ḥafṣ took it from ʿĀṣim, who took it from Abū ʿAbd al-Raḥmān al-Sulamī, who learned from ʿUthmān, ʿAlī and other Companions, who learned from the Prophet ﷺ.', 'رواية حفص: أخذها حفص عن عاصم، عن أبي عبد الرحمن السلمي، عن عثمان وعلي وغيرهما من الصحابة رضي الله عنهم، عن النبي ﷺ.'],
      ['This is why a reading is learned from a qualified teacher, and not from a book or a page like this one alone.', 'ولهذا تُؤخذ القراءة بالتلقي عن شيخ متقن، لا من كتاب أو صفحة كهذه وحدها.'],
    ],
  },
  {
    module: 3, title: ['Uṣūl and farsh', 'الأصول والفرش'], narrator: 'warsh', tab: 'rules',
    text: [
      ['Differences are of two kinds. Uṣūl are rules that apply throughout the Quran, such as how a reader treats the hamzah. Farsh are single words read in their own way in their own place.', 'الخلاف نوعان: الأصول، وهي قواعد مطردة في القرآن كله كأحكام الهمز، والفرش، وهو كلمات مفردة لكل منها حكمها في موضعها.'],
      ['Open “Rules” below to see the rules that occur most often in this riwāyah, with an example of each.', 'افتح «الأحكام» أدناه لترى أكثر الأحكام ورودًا في هذه الرواية، مع مثال لكل منها.'],
    ],
  },
  {
    module: 3, title: ['Words you will meet', 'مصطلحات تمر بك'], narrator: 'susi', tab: 'rules', at: [1, 3],
    text: [
      ['Naql moves the vowel of a hamzah to the silent letter before it. Imālah leans the alif towards yāʾ, and taqlīl does so slightly. Idghām merges a letter into the next. Tashīl softens a hamzah. Ṣilah joins the plural mīm to the next word with a wāw sound.', 'النقل: نقل حركة الهمزة إلى الساكن قبلها. الإمالة: تقريب الألف من الياء، والتقليل دونها. الإدغام: إدخال حرف في الذي يليه. التسهيل: تليين الهمزة. الصلة: وصل ميم الجمع بواو لفظية.'],
    ],
  },
  {
    module: 4, title: ['Listen, repeat, record', 'استمع وردد وسجّل'], narrator: 'warsh', view: 'learn',
    text: [['Choose an ayah, listen to it several times with “Repeat ayah”, then record yourself and compare. Your recording stays on your device.', 'اختر آية، واستمع إليها مرارًا مع «تكرار الآية»، ثم سجّل تلاوتك وقارنها. ويبقى تسجيلك على جهازك.']],
  },
  {
    module: 5, title: ['One ayah, eight narrations', 'آية واحدة بثماني روايات'], narrator: 'warsh', view: 'comparison', at: [1, 4],
    text: [['Read and hear the same ayah in eight narrations side by side. Begin with Al-Fatihah 4, which is read with a long and with a short “mā”.', 'اقرأ الآية نفسها واستمع إليها بثماني روايات. ابدأ بالآية الرابعة من الفاتحة، وتُقرأ بالألف وبحذفها.']],
  },
];

export const RESOURCES: { title: Two; text: Two; url: string; lang: Two }[] = [
  { title: ['Al-Nashr fī al-Qirāʾāt al-ʿAshr', 'النشر في القراءات العشر'], text: ['Ibn al-Jazarī’s classic work on the ten readings', 'كتاب ابن الجزري، العمدة في القراءات العشر'], url: 'https://shamela.ws/book/22642', lang: ['Arabic', 'بالعربية'] },
  { title: ['N Quran', 'موقع ن للقرآن وعلومه'], text: ['Study the ten readings word by word', 'تعلّم القراءات العشر كلمة كلمة'], url: 'https://www.nquran.com/', lang: ['Arabic', 'بالعربية'] },
  { title: ['King Fahd Quran Printing Complex', 'مجمع الملك فهد لطباعة المصحف الشريف'], text: ['Printed and digital muṣḥafs in several narrations', 'مصاحف مطبوعة ورقمية بعدة روايات'], url: 'https://qurancomplex.gov.sa/', lang: ['Arabic, English', 'بالعربية والإنجليزية'] },
  { title: ['Origins of the Variant Readings', 'أصول القراءات'], text: ['A research paper by Yaqeen Institute', 'بحث من معهد يقين'], url: 'https://yaqeeninstitute.org/read/paper/the-origins-of-the-variant-readings-of-the-quran', lang: ['English', 'بالإنجليزية'] },
  { title: ['Corpus Coranicum', 'كوربوس كورانيكوم'], text: ['An academic database of readings and manuscripts', 'قاعدة بيانات أكاديمية للقراءات والمخطوطات'], url: 'https://corpuscoranicum.de/en', lang: ['English, German', 'بالإنجليزية والألمانية'] },
  { title: ['MP3Quran.net', 'المكتبة الصوتية للقرآن الكريم'], text: ['Recordings of the whole Quran in many narrations', 'تسجيلات للقرآن كاملًا بروايات كثيرة'], url: 'https://mp3quran.net', lang: ['Many languages', 'بلغات كثيرة'] },
];
