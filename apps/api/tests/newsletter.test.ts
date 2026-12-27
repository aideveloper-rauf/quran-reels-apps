import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanHadith, type IssueContent } from '../src/lib/newsletter/collect.js';
import { ADHKAR, bookRef, DUAS } from '../src/lib/newsletter/references.js';
import { renderEmail } from '../src/lib/newsletter/email.js';
import { labelsFor, localize, NL_LANGS } from '../src/lib/newsletter/i18n.js';
import { cleanPlace, readerClock, requestPlace } from '../src/lib/newsletter/service.js';

const src = { name: 'x', url: 'https://quranstudio.org' };
const issue: IssueContent = {
  version: 1, date: '2026-12-27', weekday: 'Sunday', longDate: '27 December 2026', hijri: '18 Rajab 1448 AH',
  greeting: { arabic: 'AR-GREETING', english: 'EN-GREETING', intro: 'EN-INTRO' },
  ayah: { ok: true, source: src, data: { surah: 94, ayah: 6, surahAr: 'SURAH-AR', surahName: 'Ash-Sharh', surahMeaning: '', arabic: 'AYAH-AR', translation: 'AYAH-EN', translator: 'Sahih International', link: 'https://quranstudio.org/quran/94' } },
  hadith: { ok: true, source: src, data: { id: '1', title: 't', arabic: 'HADITH-AR', english: 'HADITH-EN', attribution: 'ATT-EN', attributionAr: 'ATT-AR', grade: 'GRADE-EN', gradeAr: 'GRADE-AR', link: 'https://quranstudio.org/hadith', sourceLink: '' } },
  dua: { ok: true, source: src, data: { title: '', arabic: 'DUA-AR', transliteration: 'DUA-TR', translation: 'DUA-EN', reference: 'ref', repeat: 1, link: 'https://quranstudio.org/duas' } },
  dhikr: { ok: false, message: 'EN-MISSING' }, news: { ok: false, message: 'EN-MISSING' }, talk: { ok: false, message: 'EN-MISSING' },
  prayer: { ok: true, source: src, data: { city: 'Doha, Qatar', date: '2026-12-27', method: 'Qatar', times: { fajr: '04:56', sunrise: '06:17', dhuhr: '11:35', asr: '14:32', maghrib: '16:53', isha: '18:23' }, link: '' } },
  l10n: { ta: { ayah: { translation: 'AYAH-TA', translator: 'Jan Trust Foundation' }, hadith: { title: '', english: 'HADITH-TA', attribution: 'ATT-TA', grade: 'GRADE-TA' } } },
};

test('every newsletter language has every label and renders without gaps', () => {
  for (const lang of NL_LANGS) {
    for (const [k, v] of Object.entries(labelsFor(lang))) assert.ok(v, `${lang}.${k}`);
    const { subject, html, text } = renderEmail(issue, { lang });
    assert.doesNotMatch(subject + html + text, /undefined|\[object|\{n\}|\{s\}/, lang);
    assert.ok(html.includes('AYAH-AR') && html.includes('{{UNSUBSCRIBE_URL}}') && html.includes('{{PREFS_URL}}'), lang);
    assert.equal(html.includes('dir="rtl"><head>'), lang === 'ar' || lang === 'ur', lang);
  }
});

test('a reader gets the published translation, or English marked as English', () => {
  const ta = localize(issue, 'ta');
  assert.ok(ta.ayah.ok && ta.ayah.data.translation === 'AYAH-TA' && ta.ayah.data.translator === 'Jan Trust Foundation');
  assert.ok(ta.hadith.ok && ta.hadith.data.english === 'HADITH-TA' && !ta.english.hadith && ta.english.dua);
  assert.ok(localize(issue, 'ms').english.hadith);
  const ar = renderEmail(issue, { lang: 'ar' }).html;
  assert.doesNotMatch(ar, /AYAH-EN|HADITH-EN|DUA-EN|\(English\)|EN-MISSING/);
  assert.match(ar, /ATT-AR/);
  assert.match(renderEmail(issue).html, /AYAH-EN[\s\S]*HADITH-EN[\s\S]*DUA-EN/);
  assert.ok(!('l10n' in ta));
});

test('prayer times are the reader’s own when known, else the issue’s', () => {
  const own = { ...issue.prayer, data: { ...(issue.prayer as { data: object }).data, city: 'Colombo', times: { fajr: '05:05', sunrise: '06:20', dhuhr: '12:13', asr: '15:33', maghrib: '18:03', isha: '19:14' } } } as IssueContent['prayer'];
  assert.match(renderEmail(issue, { lang: 'ta', prayer: own }).html, /Colombo[\s\S]*5:05 AM/);
  assert.match(renderEmail(issue, { prayer: { ok: false, message: '' } }).html, /Doha, Qatar[\s\S]*4:56 AM/);
});

test('each reader is timed by their own clock', () => {
  const now = new Date('2026-12-27T20:30:00Z');
  assert.deepEqual(readerClock('Australia/Sydney', now), { date: '2026-12-28', time: '07:30' });
  assert.deepEqual(readerClock('America/New_York', now), { date: '2026-12-27', time: '15:30' });
  assert.deepEqual(readerClock(null, now), { date: '2026-12-27', time: '23:30' });
  assert.deepEqual(readerClock('Not/AZone', now), { date: '2026-12-27', time: '23:30' });
});

test('places are checked and rounded; a missing or bad one is refused', () => {
  assert.deepEqual(requestPlace({ 'x-qs-lat': '6.92710', 'x-qs-lng': '79.86120', 'x-qs-city': 'S%C3%A3o', 'x-qs-country': 'lk', 'x-qs-tz': 'Asia/Colombo' }), { lat: 6.93, lng: 79.86, city: 'São', country: 'LK', timezone: 'Asia/Colombo' });
  assert.equal(requestPlace({}), null);
  assert.equal(requestPlace({ 'x-qs-city': '%E0%A4%A' }), null);
  assert.equal(cleanPlace({ lat: 95, lng: 0, city: 'x', timezone: 'UTC' }), null);
  assert.equal(cleanPlace({ lat: 1, lng: 1, city: 'x', timezone: 'Bad/Zone' }), null);
});

test('every dua and dhikr names its book and hadith number, in the reader’s script', () => {
  for (const ref of [...DUAS.map((d) => d[2]), ...ADHKAR.map((a) => a[1])])
    for (const one of ref.split(', ')) assert.match(one, /^(Sahih al-Bukhari|Sahih Muslim|Sunan Abi Dawud|Jami at-Tirmidhi|Sunan Ibn Majah) \d+$/);
  assert.equal(bookRef('Sahih al-Bukhari 6346, Sahih Muslim 2730', 'ar'), 'صحيح البخاري ٦٣٤٦، صحيح مسلم ٢٧٣٠');
  assert.equal(bookRef('Sahih Muslim 2730', 'fr'), 'Sahih Muslim 2730');
});

test('leftovers of the hadith editions are removed, the words are not', () => {
  assert.equal(cleanHadith('Narrated Anas:The Prophet (ﷺ) said, "Be kind (See Hadith No. 5)', 'en'), 'Narrated Anas: The Prophet (ﷺ) said, "Be kind."');
  assert.equal(cleanHadith('அவர்கள் அறிவிக்கிறார்கள்.35 அத்தியாயம் : 78', 'ta'), 'அவர்கள் அறிவிக்கிறார்கள்.');
  assert.equal(cleanHadith('সদাকাহ। [৩৫৬৩] (আধুনিক প্রকাশনী- ৫০০৬, ইসলামিক ফাউন্ডেশন)', 'bn'), 'সদাকাহ।');
});

test('the date card stands in the middle of the email', () => {
  assert.match(renderEmail(issue).html, /<td align="center" style="text-align:center"><table role="presentation"[^>]*align="center"/);
  assert.doesNotMatch(renderEmail(issue).html, /display:block!important/);
});
