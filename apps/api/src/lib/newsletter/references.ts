/**
 * What the newsletter may quote, by reference only: the texts are always fetched from their source.
 * Every number here was checked on 27 Dec 2026 against the Arabic of the book itself (the words of
 * the dua or dhikr stand in the hadith of that number), and hadiths of the Sunan are only listed
 * when graded sahih or hasan. Bukhari and Muslim use the numbering of sunnah.com.
 */

/** [book, number in the hadith library]. Short hadiths on faith, manners, the Quran and remembrance. */
export const HADITHS: ['bukhari' | 'muslim', number][] = [
  ['bukhari', 13], ['bukhari', 5028], ['bukhari', 6114], ['bukhari', 6406], ['bukhari', 6012], ['muslim', 6516], ['bukhari', 6464], ['bukhari', 6136],
  ['bukhari', 6021], ['bukhari', 6412], ['bukhari', 5986], ['bukhari', 6307], ['bukhari', 69], ['muslim', 6592], ['bukhari', 6011], ['bukhari', 6407],
  ['bukhari', 6035], ['bukhari', 5373], ['bukhari', 6446], ['bukhari', 6340], ['bukhari', 6094], ['bukhari', 5991], ['bukhari', 55], ['muslim', 550],
  ['bukhari', 6116], ['bukhari', 6405], ['bukhari', 6014], ['bukhari', 5009], ['bukhari', 6236], ['bukhari', 6039], ['bukhari', 6168], ['bukhari', 6065],
  ['bukhari', 6389], ['bukhari', 6013], ['bukhari', 33], ['muslim', 6578], ['bukhari', 6490], ['bukhari', 6005], ['bukhari', 5409], ['bukhari', 6339],
  ['bukhari', 6234], ['bukhari', 6092], ['bukhari', 56], ['bukhari', 6410], ['bukhari', 5984], ['bukhari', 6237], ['bukhari', 15], ['bukhari', 6416],
  ['bukhari', 5380], ['bukhari', 6133], ['bukhari', 6369],
];

/** UmmahAPI duas: [category, id, checked reference]. */
export const DUAS: [string, number, string][] = [
  ['distress', 25, 'Sahih al-Bukhari 6346, Sahih Muslim 2730'],
  ['after_prayer', 59, 'Sahih al-Bukhari 6389'],
  ['knowledge', 85, 'Sahih Muslim 2722'],
  ['home', 21, 'Sunan Abi Dawud 5095, Jami at-Tirmidhi 3426'],
  ['protection', 93, 'Sahih Muslim 588'],
  ['masjid', 23, 'Sahih Muslim 713'],
  ['distress', 27, 'Sahih al-Bukhari 6363'],
  ['guidance', 88, 'Jami at-Tirmidhi 2140'],
  ['after_prayer', 60, 'Sunan Abi Dawud 1522'],
  ['illness', 81, 'Sahih Muslim 2202'],
  ['wudu', 42, 'Sahih Muslim 234'],
  ['distress', 26, 'Jami at-Tirmidhi 3505'],
  ['masjid', 72, 'Sahih al-Bukhari 614'],
  ['business', 116, 'Jami at-Tirmidhi 3563'],
  ['prayer', 57, 'Sahih al-Bukhari 1377, Sahih Muslim 588'],
  ['food', 17, 'Jami at-Tirmidhi 3458, Sunan Ibn Majah 3285'],
  ['grief', 108, 'Sahih Muslim 918'],
  ['travel', 71, 'Sahih Muslim 1342'],
  ['forgiveness', 28, 'Jami at-Tirmidhi 3577'],
  ['distress', 76, 'Sahih al-Bukhari 6384, Sahih Muslim 2704'],
  ['illness', 82, 'Sunan Abi Dawud 3106, Jami at-Tirmidhi 2083'],
  ['prayer', 56, 'Sahih al-Bukhari 3370'],
  ['food', 66, 'Sahih Muslim 2055'],
  ['masjid', 24, 'Sahih Muslim 713'],
  ['knowledge', 84, 'Jami at-Tirmidhi 3599, Sunan Ibn Majah 251'],
  ['children', 112, 'Sahih al-Bukhari 3371'],
  ['travel', 68, 'Sahih Muslim 2708'],
  ['night_prayer', 121, 'Sunan Abi Dawud 1425'],
  ['weather', 33, 'Sahih al-Bukhari 846, Sahih Muslim 71'],
  ['grief', 109, 'Sahih Muslim 963'],
  ['distress', 75, 'Sahih al-Bukhari 4563'],
  ['wudu', 43, 'Jami at-Tirmidhi 55'],
  ['food', 127, 'Sunan Abi Dawud 2357'],
  ['prayer', 6, 'Sunan Abi Dawud 775'],
  ['illness', 30, 'Sahih al-Bukhari 3616'],
  ['marriage', 103, 'Sunan Abi Dawud 2130, Jami at-Tirmidhi 1091'],
  ['night_prayer', 123, 'Sahih Muslim 770'],
  ['travel', 70, 'Sunan Abi Dawud 2600, Jami at-Tirmidhi 3443'],
  ['food', 67, 'Sunan Abi Dawud 3854, Sunan Ibn Majah 1747'],
  ['grief', 111, 'Sahih Muslim 974'],
  ['hajj', 104, 'Sahih al-Bukhari 1549, Sahih Muslim 1184'],
];

/** Hisn al-Muslim adhkar (the website's own list): [item, checked reference, tab of the adhkar page]. */
export const ADHKAR: [number, string, 'morning' | 'after_prayer' | 'sleep'][] = [
  [86, 'Sunan Abi Dawud 5088, Jami at-Tirmidhi 3388', 'morning'],
  [79, 'Sahih al-Bukhari 6306', 'morning'],
  [91, 'Sahih Muslim 2692', 'morning'],
  [78, 'Sunan Abi Dawud 5068, Jami at-Tirmidhi 3391', 'morning'],
  [94, 'Sahih Muslim 2726', 'morning'],
  [84, 'Sunan Abi Dawud 5074', 'morning'],
  [95, 'Sunan Ibn Majah 925', 'morning'],
  [77, 'Sahih Muslim 2723', 'morning'],
  [97, 'Sahih Muslim 2709', 'morning'],
  [85, 'Jami at-Tirmidhi 3392', 'morning'],
  [82, 'Sunan Abi Dawud 5090', 'morning'],
  [66, 'Sahih Muslim 591', 'after_prayer'],
  [67, 'Sahih al-Bukhari 844', 'after_prayer'],
  [68, 'Sahih Muslim 594', 'after_prayer'],
  [102, 'Sahih al-Bukhari 6320', 'sleep'],
  [103, 'Sahih Muslim 2712', 'sleep'],
  [104, 'Sunan Abi Dawud 5045', 'sleep'],
  [105, 'Sahih al-Bukhari 6324', 'sleep'],
  [108, 'Sahih Muslim 2715', 'sleep'],
  [1, 'Sahih al-Bukhari 6312', 'sleep'],
];

const BOOKS: [RegExp, Record<string, string>][] = [
  [/Sahih al-Bukhari/g, { ar: 'صحيح البخاري', ur: 'صحیح بخاری', ta: 'ஸஹீஹுல் புகாரி' }],
  [/Sahih Muslim/g, { ar: 'صحيح مسلم', ur: 'صحیح مسلم', ta: 'ஸஹீஹ் முஸ்லிம்' }],
  [/Sunan Abi Dawud/g, { ar: 'سنن أبي داود', ur: 'سنن ابی داؤد', ta: 'சுனன் அபூதாவூத்' }],
  [/Jami at-Tirmidhi/g, { ar: 'جامع الترمذي', ur: 'جامع ترمذی', ta: 'ஜாமிஉத் திர்மிதீ' }],
  [/Sunan Ibn Majah/g, { ar: 'سنن ابن ماجه', ur: 'سنن ابن ماجہ', ta: 'சுனன் இப்னு மாஜா' }],
];
/** A reference with the book named in the reader's language (Arabic, Urdu, Tamil; others in Latin letters). */
export function bookRef(ref: string, lang: string): string {
  let out = ref;
  for (const [re, names] of BOOKS) if (names[lang]) out = out.replace(re, names[lang]);
  return lang === 'ar' ? out.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]).replace(/,/g, '،') : out;
}
