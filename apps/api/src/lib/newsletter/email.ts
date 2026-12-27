/**
 * The email version of the Daily Islamic Newsletter (design: emerald, ivory and gold).
 * Table layout with inline styles, so Gmail, Outlook and phone mail apps show it the same way;
 * the two-column rows fold into one column on narrow screens. {{UNSUBSCRIBE_URL}} and
 * {{PREFS_URL}} are filled in per recipient when sending. Right to left for Arabic and Urdu.
 */
import { SITE_URL, type IssueContent, type PrayerData, type Section } from './collect.js';
import { localize, type NlLang } from './i18n.js';

const C = {
  emerald: '#0B5D3B',
  deep: '#073D27',
  ivory: '#FBF7EE',
  card: '#FFFDF7',
  gold: '#C9A24B',
  goldSoft: '#F3E7C6',
  ink: '#1E2A23',
  muted: '#5B6B62',
};
const AR = "'Amiri','Scheherazade New','Traditional Arabic','Geeza Pro',serif";
const SANS = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const IMG = `${SITE_URL}/newsletter`;

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

export function issueUrl(date: string) {
  return `${SITE_URL}/daily-newsletter/${date}`;
}

function arrowButton(label: string, href: string, rtl: boolean) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:14px auto 2px"><tr><td bgcolor="${C.emerald}" style="border-radius:22px;background:${C.emerald}">
<a href="${esc(href)}" style="display:inline-block;padding:9px 22px;font:600 14px ${SANS};color:#FFFFFF;text-decoration:none;border-radius:22px">${esc(label)} ${rtl ? '&larr;' : '&rarr;'}</a></td></tr></table>`;
}

function pill(text: string) {
  return `<span style="display:inline-block;margin-top:8px;padding:3px 12px;border-radius:12px;background:${C.goldSoft};font:13px ${SANS};color:${C.ink}">${esc(text)}</span>`;
}

function cardHead(icon: string, title: string) {
  return `<tr><td bgcolor="${C.emerald}" style="background:${C.emerald};background-image:linear-gradient(90deg,${C.deep},${C.emerald});padding:10px 16px;border-radius:14px 14px 0 0;font:600 17px Georgia,'Times New Roman',serif;color:#FFFFFF">
<span style="color:${C.gold};font-size:18px">${icon}</span>&nbsp; ${esc(title)}</td></tr>`;
}

function unavailable(s: Section<unknown>) {
  return s.ok ? '' : `<p style="margin:16px 4px;font:italic 14px ${SANS};color:${C.muted};text-align:center">${esc(s.message)}</p>`;
}

/** One card, half the width on wide screens. */
function half(icon: string, title: string, body: string) {
  return `<!--[if mso]><td width="300" valign="top"><![endif]-->
<div style="display:inline-block;width:100%;max-width:300px;vertical-align:top;padding:8px;box-sizing:border-box">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E7DCC0;border-radius:14px;background:${C.card}">
${cardHead(icon, title)}
<tr><td style="padding:14px 16px 18px;text-align:center">${body}</td></tr></table></div>
<!--[if mso]></td><![endif]-->`;
}

function row(a: string, b: string) {
  return `<tr><td style="padding:0 12px;font-size:0;text-align:center"><!--[if mso]><table role="presentation" width="100%"><tr><![endif]-->${a}${b}<!--[if mso]></tr></table><![endif]--></td></tr>`;
}

function full(icon: string, title: string, body: string) {
  return `<tr><td style="padding:8px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E7DCC0;border-radius:14px;background:${C.card}">
${cardHead(icon, title)}<tr><td style="padding:12px 16px 16px">${body}</td></tr></table></td></tr>`;
}

const arabic = (t: string, size = 24) => `<p dir="rtl" lang="ar" style="margin:4px 0 10px;font:${size}px/1.9 ${AR};color:${C.deep}">${esc(t)}</p>`;
const english = (t: string, dir = 'ltr') => `<p dir="${dir}" style="margin:0 0 4px;font:15px/1.55 Georgia,'Times New Roman',serif;color:${C.ink}">${esc(t)}</p>`;
const translit = (t: string) => (t ? `<p style="margin:0 0 8px;font:italic 13.5px/1.5 ${SANS};color:${C.muted}">${esc(t)}</p>` : '');

/** Marks a text that has no published translation in the reader's language yet. */
const inEnglish = (on: boolean) => (on ? `<p style="margin:0 0 4px;font:12px ${SANS};color:${C.muted}">(English)</p>` : '');

export function renderEmail(issue: IssueContent, opts: { forWeb?: boolean; lang?: NlLang; prayer?: Section<PrayerData> | null } = {}): { subject: string; html: string; text: string } {
  const lang = opts.lang ?? 'en';
  const c = localize(issue, lang, opts.prayer);
  const L = c.labels;
  const rtl = c.dir === 'rtl';
  const comma = rtl ? '،' : ',';
  const subject = lang === 'en' ? `Quran Studio Daily — ${c.weekday}, ${c.longDate}` : `Quran Studio · ${L.title} — ${c.weekday}${comma} ${c.longDate}`;
  const view = `${issueUrl(c.date)}${lang === 'en' ? '' : `?nl=${lang}`}`;
  const button = (label: string, href: string) => arrowButton(label, href, rtl);
  const start = rtl ? 'right' : 'left';
  const end = rtl ? 'left' : 'right';
  /** Translated text in the reader's direction; nothing when there is none (Arabic readers). */
  const text = (t: string, quote = false, ltr = false) => (t ? english(quote ? `“${t}”` : t, ltr ? 'ltr' : c.dir) : '');

  const ayah = c.ayah.ok
    ? arabic(`${c.ayah.data.arabic} ﴿${c.ayah.data.ayah.toLocaleString('ar-EG')}﴾`, 25) +
      text(c.ayah.data.translation, true) +
      pill(`${c.surahLabel} (${c.ayah.data.surah}:${c.ayah.data.ayah})`) +
      (c.ayah.data.translator ? `<p style="margin:6px 0 0;font:12px ${SANS};color:${C.muted}">${esc(c.ayah.data.translator)}</p>` : '') +
      button(L.read, c.ayah.data.link)
    : unavailable(c.ayah);
  const hadith = c.hadith.ok
    ? arabic(c.hadith.data.arabic, 19) +
      inEnglish(c.english.hadith) +
      text(c.hadith.data.english, false, c.english.hadith) +
      pill(c.hadith.data.attribution) +
      (lang === 'en' && c.hadith.data.title ? `<p style="margin:6px 0 0;font:12px ${SANS};color:${C.muted}">${esc(c.hadith.data.title)}</p>` : '') +
      button(L.moreHadith, c.hadith.data.link)
    : unavailable(c.hadith);
  const dua = c.dua.ok
    ? arabic(c.dua.data.arabic, 21) + translit(c.dua.data.transliteration) + inEnglish(c.english.dua) + text(c.dua.data.translation, true, true) + pill(c.dua.data.reference) + button(L.moreDuas, c.dua.data.link)
    : unavailable(c.dua);
  const dhikr = c.dhikr.ok
    ? arabic(c.dhikr.data.arabic, 21) +
      translit(c.dhikr.data.transliteration) +
      inEnglish(c.english.dhikr) +
      text(c.dhikr.data.translation, true, true) +
      (c.dhikr.data.repeat > 1 ? `<span style="display:inline-block;margin-top:8px;padding:4px 14px;border-radius:12px;background:${C.emerald};font:600 13px ${SANS};color:#fff">${esc(L.repeat.replace('{n}', String(c.dhikr.data.repeat)))}</span><br>` : '') +
      (c.dhikr.data.reference ? pill(c.dhikr.data.reference) : '') +
      `<p style="margin:6px 0 0;font:12px ${SANS};color:${C.muted}">${esc(`${lang === 'ar' ? 'حصن المسلم' : 'Hisn al-Muslim'} · ${c.dhikr.data.chapter}`)}</p>` +
      button(L.viewAdhkar, c.dhikr.data.link)
    : unavailable(c.dhikr);

  const news = c.news.ok
    ? inEnglish(c.english.news) +
      c.news.data.items
        .map(
          (n, i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${i ? `border-top:1px solid #EFE6CF;` : ''}"><tr>
<td width="112" valign="top" style="padding:10px 2px;padding-${end}:12px"><img src="${esc(n.picture)}" width="110" height="74" alt="" style="display:block;width:110px;height:74px;border-radius:8px;border:0;object-fit:cover"></td>
<td valign="top" dir="${c.english.news ? 'ltr' : c.dir}" align="${c.english.news ? 'left' : start}" style="padding:10px 2px">
<a href="${esc(n.url)}" style="font:600 15px/1.35 Georgia,'Times New Roman',serif;color:${C.deep};text-decoration:none">${esc(n.title)}</a>
<p style="margin:4px 0 0;font:13px/1.45 ${SANS};color:${C.muted}">${esc(n.text)}</p>
<p style="margin:4px 0 0;font:12px ${SANS};color:${C.gold}">${lang === 'en' ? `${esc(n.category)} &nbsp;|&nbsp; ` : ''}${esc(n.source)} &nbsp;|&nbsp; ${esc(new Date(n.at).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Qatar' }))}</p></td></tr></table>`,
        )
        .join('') + button(L.allNews, c.news.data.link)
    : unavailable(c.news);

  const prayer = c.prayer.ok
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${c.prayerTimes
        .map(
          ({ name: n, time: t }, i) =>
            `<td class="qs-pt" align="center" style="padding:6px 2px;${i ? `border-${start}:1px solid #EFE6CF;` : ''}"><p style="margin:0;font:600 13px ${SANS};color:${C.deep}">${esc(n)}</p><p style="margin:3px 0 0;font:13px ${SANS};color:${C.ink};white-space:nowrap">${esc(t)}</p></td>`,
        )
        .join('')}</tr></table>
<p style="margin:8px 0 0;font:12px ${SANS};color:${C.muted};text-align:center">${esc(c.prayer.data.city)} · ${esc(c.prayer.data.method)} · ${esc(L.mosqueNote)}</p>`
    : unavailable(c.prayer);

  const talk = c.talk.ok
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="44%" valign="top" style="padding-${end}:12px"><a href="${esc(c.talk.data.link)}"><img src="${esc(c.talk.data.thumb)}" width="230" alt="${esc(c.talk.data.title)}" style="display:block;width:100%;max-width:230px;height:auto;border-radius:10px;border:0"></a></td>
<td valign="top" align="${start}">${inEnglish(c.english.talk)}<a href="${esc(c.talk.data.link)}" style="font:600 15px/1.35 Georgia,'Times New Roman',serif;color:${C.deep};text-decoration:none">${esc(c.talk.data.title)}</a>
<p style="margin:6px 0 0;font:13px ${SANS};color:${C.muted}">${esc(c.talk.data.speaker)}</p>
${button(L.watch, c.talk.data.link)}</td></tr></table>`
    : unavailable(c.talk);

  const html = `<!doctype html>
<html lang="${lang}" dir="${c.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
<style>
body{margin:0;padding:0;background:#EDE5D3}
a{color:${C.emerald}}
@media (max-width:620px){.qs-wrap{width:100%!important}.qs-head-text{font-size:13px!important}.qs-pt{display:inline-block!important;width:31%!important;border:0!important;text-align:center!important}}
</style></head>
<body style="margin:0;padding:0;background:#EDE5D3">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.ayah.ok ? `${c.ayah.data.translation ? `“${c.ayah.data.translation}”` : c.ayah.data.arabic} — ${c.surahLabel} ${c.ayah.data.surah}:${c.ayah.data.ayah}` : L.tagline)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EDE5D3" style="background:#EDE5D3"><tr><td align="center" style="padding:${opts.forWeb ? '0' : '16px 8px'}">
<table role="presentation" class="qs-wrap" dir="${c.dir}" width="640" cellpadding="0" cellspacing="0" bgcolor="${C.ivory}" style="width:640px;max-width:640px;background:${C.ivory};border-radius:16px;overflow:hidden">

<tr><td bgcolor="${C.deep}" background="${IMG}/header.jpg" style="background:${C.deep} url('${IMG}/header.jpg') center/cover no-repeat;padding:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:26px 24px;background:linear-gradient(${rtl ? 270 : 90}deg,rgba(7,61,39,.92) 0%,rgba(7,61,39,.70) 55%,rgba(7,61,39,.15) 100%)">
<img src="${IMG}/logo.png" width="190" alt="Quran Studio" style="display:block;width:190px;max-width:60%;height:auto;border:0">
<p style="margin:8px 0 0;font:600 16px Georgia,'Times New Roman',serif;color:${C.gold}">${esc(L.title)}</p>
<p class="qs-head-text" style="margin:6px 0 0;font:14px ${SANS};color:#F4EEDD;max-width:300px">${esc(L.tagline)}</p>
</td></tr></table></td></tr>

<tr><td style="padding:22px 20px 6px;text-align:center">
<p dir="rtl" lang="ar" style="margin:0;font:30px/1.6 ${AR};color:${C.deep}">${esc(c.greeting.arabic)}</p>
${c.greeting.english ? `<p dir="ltr" style="margin:2px 0 0;font:600 16px Georgia,'Times New Roman',serif;color:${C.ink}">${esc(c.greeting.english)}</p>` : ''}
<p style="margin:8px auto 0;max-width:520px;font:14px/1.55 ${SANS};color:${C.muted}">${esc(c.greeting.intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 0"><tr><td align="center" style="text-align:center"><table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto"><tr><td align="center" bgcolor="${C.emerald}" style="background:${C.emerald};border-radius:12px;padding:10px 22px;text-align:center">
<p style="margin:0;font:14px ${SANS};color:#E9F3EC">${esc(c.weekday)}</p>
<p style="margin:2px 0 0;font:600 20px Georgia,'Times New Roman',serif;color:#FFFFFF">${esc(c.longDate)}</p>
${c.hijri ? `<p style="margin:2px 0 0;font:13px ${SANS};color:${C.gold}">${esc(c.hijri)}</p>` : ''}
</td></tr></table></td></tr></table></td></tr>

${row(half('&#10070;', L.ayah, ayah), half('&#10070;', L.hadith, hadith))}
${row(half('&#10070;', L.dua, dua), half('&#10070;', L.dhikr, dhikr))}
${full('&#10070;', L.news, news)}
${full('&#10070;', c.prayer.ok ? `${L.prayer} — ${c.prayer.data.city}` : L.prayer, prayer)}
${full('&#10070;', L.talk, talk)}

<tr><td bgcolor="${C.deep}" style="background:${C.deep};padding:22px 24px;text-align:center">
<p style="margin:0;font:600 20px Georgia,'Times New Roman',serif;color:${C.gold}">${esc(L.bless)}</p>
<p style="margin:6px 0 0;font:14px/1.5 ${SANS};color:#E9F3EC">${esc(L.ameen)}</p>
<p style="margin:16px 0 0;font:13px ${SANS};color:#E9F3EC"><a href="${esc(view)}" style="color:${C.gold}">${esc(L.view)}</a> &nbsp;·&nbsp; <a href="${SITE_URL}" style="color:${C.gold}">quranstudio.org</a>${opts.forWeb ? '' : `<br><br><a href="{{PREFS_URL}}" style="color:${C.gold}">${esc(L.prefs)}</a> &nbsp;·&nbsp; <a href="{{UNSUBSCRIBE_URL}}" style="color:#BFD3C6">${esc(L.unsubscribe)}</a>`}</p>
<p style="margin:10px 0 0;font:11.5px/1.5 ${SANS};color:#9FB8A9">Quran text: verified Uthmani edition · Hadith: Sahih al-Bukhari and Sahih Muslim (hadith-api) · Duas: UmmahAPI · Adhkar: Hisn al-Muslim · News headlines link to their publishers.</p>
</td></tr>
</table></td></tr></table></body></html>`;

  const line = (s: Section<unknown>, f: () => string) => (s.ok ? f() : `(${s.message})`);
  const plain = [
    `Quran Studio — ${L.title}`,
    `${c.weekday}${comma} ${c.longDate}${c.hijri ? ` · ${c.hijri}` : ''}`,
    '',
    c.greeting.arabic,
    c.greeting.english,
    '',
    L.ayah,
    line(c.ayah, () => (c.ayah.ok ? `${c.ayah.data.arabic}\n${c.ayah.data.translation ? `“${c.ayah.data.translation}” ` : ''}(${c.surahLabel} ${c.ayah.data.surah}:${c.ayah.data.ayah})\n${c.ayah.data.link}` : '')),
    '',
    L.hadith,
    line(c.hadith, () => (c.hadith.ok ? `${c.hadith.data.english || c.hadith.data.arabic}\n${c.hadith.data.attribution}\n${c.hadith.data.link}` : '')),
    '',
    L.dua,
    line(c.dua, () => (c.dua.ok ? [c.dua.data.arabic, c.dua.data.transliteration, c.dua.data.translation && `“${c.dua.data.translation}”`, `(${c.dua.data.reference})`].filter(Boolean).join('\n') : '')),
    '',
    L.dhikr,
    line(c.dhikr, () => (c.dhikr.ok ? [c.dhikr.data.arabic, c.dhikr.data.transliteration, c.dhikr.data.translation && `“${c.dhikr.data.translation}”`, c.dhikr.data.reference && `(${c.dhikr.data.reference})`, c.dhikr.data.repeat > 1 && L.repeat.replace('{n}', String(c.dhikr.data.repeat))].filter(Boolean).join('\n') : '')),
    '',
    c.prayer.ok ? `${L.prayer} — ${c.prayer.data.city}` : L.prayer,
    line(c.prayer, () => c.prayerTimes.map((p) => `${p.name} ${p.time}`).join(' · ')),
    '',
    `${L.view}: ${view}`,
    ...(opts.forWeb ? [] : [`${L.prefs}: {{PREFS_URL}}`, `${L.unsubscribe}: {{UNSUBSCRIBE_URL}}`]),
  ].join('\n');
  return { subject, html, text: plain };
}
