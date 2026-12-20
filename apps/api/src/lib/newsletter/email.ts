/**
 * The email version of the Daily Islamic Newsletter (design: emerald, ivory and gold).
 * Table layout with inline styles, so Gmail, Outlook and phone mail apps show it the same way;
 * the two-column rows fold into one column on narrow screens. {{UNSUBSCRIBE_URL}} is filled in
 * per recipient when sending.
 */
import { SITE_URL, type IssueContent, type Section } from './collect.js';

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

function button(label: string, href: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:14px auto 2px"><tr><td bgcolor="${C.emerald}" style="border-radius:22px;background:${C.emerald}">
<a href="${esc(href)}" style="display:inline-block;padding:9px 22px;font:600 14px ${SANS};color:#FFFFFF;text-decoration:none;border-radius:22px">${esc(label)} &rarr;</a></td></tr></table>`;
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
const english = (t: string) => `<p style="margin:0 0 4px;font:15px/1.55 Georgia,'Times New Roman',serif;color:${C.ink}">${esc(t)}</p>`;
const translit = (t: string) => (t ? `<p style="margin:0 0 8px;font:italic 13.5px/1.5 ${SANS};color:${C.muted}">${esc(t)}</p>` : '');

function to12(t: string) {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function renderEmail(c: IssueContent, opts: { forWeb?: boolean } = {}): { subject: string; html: string; text: string } {
  const subject = `Quran Studio Daily — ${c.weekday}, ${c.longDate}`;
  const view = issueUrl(c.date);

  const ayah = c.ayah.ok
    ? arabic(`${c.ayah.data.arabic} ﴿${c.ayah.data.ayah.toLocaleString('ar-EG')}﴾`, 25) +
      english(`“${c.ayah.data.translation}”`) +
      pill(`Surah ${c.ayah.data.surahName} (${c.ayah.data.surah}:${c.ayah.data.ayah})`) +
      button('Read & Listen', c.ayah.data.link)
    : unavailable(c.ayah);
  const hadith = c.hadith.ok
    ? arabic(c.hadith.data.arabic, 19) +
      english(c.hadith.data.english) +
      pill(`${c.hadith.data.attribution}${c.hadith.data.grade ? ` · ${c.hadith.data.grade}` : ''}`) +
      button('Read More Hadith', c.hadith.data.link)
    : unavailable(c.hadith);
  const dua = c.dua.ok
    ? arabic(c.dua.data.arabic, 21) + translit(c.dua.data.transliteration) + english(`“${c.dua.data.translation}”`) + pill(c.dua.data.reference) + button('Explore More Duas', c.dua.data.link)
    : unavailable(c.dua);
  const dhikr = c.dhikr.ok
    ? arabic(c.dhikr.data.arabic, 21) +
      translit(c.dhikr.data.transliteration) +
      english(`“${c.dhikr.data.translation}”`) +
      (c.dhikr.data.repeat > 1 ? `<span style="display:inline-block;margin-top:8px;padding:4px 14px;border-radius:12px;background:${C.emerald};font:600 13px ${SANS};color:#fff">Repeat: ${c.dhikr.data.repeat} times</span><br>` : '') +
      pill(`Hisn al-Muslim · ${c.dhikr.data.chapter}`) +
      button('View Full Adhkar', c.dhikr.data.link)
    : unavailable(c.dhikr);

  const news = c.news.ok
    ? c.news.data.items
        .map(
          (n, i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${i ? `border-top:1px solid #EFE6CF;` : ''}"><tr>
<td width="112" valign="top" style="padding:10px 12px 10px 2px"><img src="${esc(n.picture)}" width="110" height="74" alt="" style="display:block;width:110px;height:74px;border-radius:8px;border:0;object-fit:cover"></td>
<td valign="top" style="padding:10px 2px">
<a href="${esc(n.url)}" style="font:600 15px/1.35 Georgia,'Times New Roman',serif;color:${C.deep};text-decoration:none">${esc(n.title)}</a>
<p style="margin:4px 0 0;font:13px/1.45 ${SANS};color:${C.muted}">${esc(n.text)}</p>
<p style="margin:4px 0 0;font:12px ${SANS};color:${C.gold}">${esc(n.category)} &nbsp;|&nbsp; ${esc(n.source)} &nbsp;|&nbsp; ${esc(new Date(n.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Qatar' }))}</p></td></tr></table>`,
        )
        .join('') + button('Read All Islamic News', c.news.data.link)
    : unavailable(c.news);

  const prayer = c.prayer.ok
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${(
        [
          ['Fajr', c.prayer.data.times.fajr],
          ['Sunrise', c.prayer.data.times.sunrise],
          ['Dhuhr', c.prayer.data.times.dhuhr],
          ['Asr', c.prayer.data.times.asr],
          ['Maghrib', c.prayer.data.times.maghrib],
          ['Isha', c.prayer.data.times.isha],
        ] as const
      )
        .map(
          ([n, t], i) =>
            `<td align="center" style="padding:6px 2px;${i ? 'border-left:1px solid #EFE6CF;' : ''}"><p style="margin:0;font:600 13.5px ${SANS};color:${C.deep}">${n}</p><p style="margin:3px 0 0;font:13px ${SANS};color:${C.ink};white-space:nowrap">${to12(t)}</p></td>`,
        )
        .join('')}</tr></table>
<p style="margin:8px 0 0;font:12px ${SANS};color:${C.muted};text-align:center">${esc(c.prayer.data.city)} · ${esc(c.prayer.data.method)} · Local mosque times may differ by a few minutes.</p>`
    : unavailable(c.prayer);

  const talk = c.talk.ok
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="44%" valign="top" style="padding-right:12px"><a href="${esc(c.talk.data.link)}"><img src="${esc(c.talk.data.thumb)}" width="230" alt="${esc(c.talk.data.title)}" style="display:block;width:100%;max-width:230px;height:auto;border-radius:10px;border:0"></a></td>
<td valign="top"><a href="${esc(c.talk.data.link)}" style="font:600 15px/1.35 Georgia,'Times New Roman',serif;color:${C.deep};text-decoration:none">${esc(c.talk.data.title)}</a>
<p style="margin:6px 0 0;font:13px ${SANS};color:${C.muted}">${esc(c.talk.data.speaker)}</p>
${button('Watch Now', c.talk.data.link)}</td></tr></table>`
    : unavailable(c.talk);

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
<style>
body{margin:0;padding:0;background:#EDE5D3}
a{color:${C.emerald}}
@media (max-width:620px){.qs-wrap{width:100%!important}.qs-head-text{font-size:13px!important}.qs-date{display:block!important;margin:12px auto 0!important}}
</style></head>
<body style="margin:0;padding:0;background:#EDE5D3">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.ayah.ok ? `“${c.ayah.data.translation}” — Surah ${c.ayah.data.surahName} ${c.ayah.data.surah}:${c.ayah.data.ayah}` : 'Your daily Quran, hadith, dua and adhkar from Quran Studio.')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EDE5D3" style="background:#EDE5D3"><tr><td align="center" style="padding:${opts.forWeb ? '0' : '16px 8px'}">
<table role="presentation" class="qs-wrap" width="640" cellpadding="0" cellspacing="0" bgcolor="${C.ivory}" style="width:640px;max-width:640px;background:${C.ivory};border-radius:16px;overflow:hidden">

<tr><td bgcolor="${C.deep}" background="${IMG}/header.jpg" style="background:${C.deep} url('${IMG}/header.jpg') center/cover no-repeat;padding:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:26px 24px;background:linear-gradient(90deg,rgba(7,61,39,.92) 0%,rgba(7,61,39,.70) 55%,rgba(7,61,39,.15) 100%)">
<img src="${IMG}/logo.png" width="190" alt="Quran Studio" style="display:block;width:190px;max-width:60%;height:auto;border:0">
<p style="margin:8px 0 0;font:600 16px Georgia,'Times New Roman',serif;color:${C.gold}">Daily Islamic Newsletter</p>
<p class="qs-head-text" style="margin:6px 0 0;font:14px ${SANS};color:#F4EEDD;max-width:300px">Your daily companion for Quran, Hadith, Dua &amp; Islamic knowledge</p>
</td></tr></table></td></tr>

<tr><td style="padding:22px 20px 6px;text-align:center">
<p dir="rtl" lang="ar" style="margin:0;font:30px/1.6 ${AR};color:${C.deep}">${esc(c.greeting.arabic)}</p>
<p style="margin:2px 0 0;font:600 16px Georgia,'Times New Roman',serif;color:${C.ink}">${esc(c.greeting.english)}</p>
<p style="margin:8px auto 0;max-width:520px;font:14px/1.55 ${SANS};color:${C.muted}">${esc(c.greeting.intro)}</p>
<table role="presentation" class="qs-date" cellpadding="0" cellspacing="0" align="center" style="margin:14px auto 0"><tr><td bgcolor="${C.emerald}" style="background:${C.emerald};border-radius:12px;padding:10px 22px;text-align:center">
<p style="margin:0;font:14px ${SANS};color:#E9F3EC">${esc(c.weekday)}</p>
<p style="margin:2px 0 0;font:600 20px Georgia,'Times New Roman',serif;color:#FFFFFF">${esc(c.longDate)}</p>
${c.hijri ? `<p style="margin:2px 0 0;font:13px ${SANS};color:${C.gold}">${esc(c.hijri)}</p>` : ''}
</td></tr></table></td></tr>

${row(half('&#10070;', 'Quran Ayah of the Day', ayah), half('&#10070;', 'Hadith of the Day', hadith))}
${row(half('&#10070;', 'Dua of the Day', dua), half('&#10070;', 'Daily Adhkar', dhikr))}
${full('&#10070;', 'Today’s Islamic News', news)}
${full('&#10070;', `Today’s Prayer Times — ${c.prayer.ok ? c.prayer.data.city : 'Doha, Qatar'}`, prayer)}
${full('&#10070;', 'Today’s Islamic Talk', talk)}

<tr><td bgcolor="${C.deep}" style="background:${C.deep};padding:22px 24px;text-align:center">
<p style="margin:0;font:600 20px Georgia,'Times New Roman',serif;color:${C.gold}">May Allah bless your day.</p>
<p style="margin:6px 0 0;font:14px/1.5 ${SANS};color:#E9F3EC">May Allah increase us in knowledge, strengthen our iman and guide us to the straight path. Ameen.</p>
<p style="margin:16px 0 0;font:13px ${SANS};color:#E9F3EC"><a href="${esc(view)}" style="color:${C.gold}">View on the website</a> &nbsp;·&nbsp; <a href="${SITE_URL}" style="color:${C.gold}">quranstudio.org</a>${opts.forWeb ? '' : ` &nbsp;·&nbsp; <a href="{{UNSUBSCRIBE_URL}}" style="color:#BFD3C6">Unsubscribe</a>`}</p>
<p style="margin:10px 0 0;font:11.5px/1.5 ${SANS};color:#9FB8A9">Quran text: verified Uthmani edition · Hadith: HadeethEnc.com · Duas: UmmahAPI · Adhkar: Hisn al-Muslim · News headlines link to their publishers.</p>
</td></tr>
</table></td></tr></table></body></html>`;

  const line = (s: Section<unknown>, f: () => string) => (s.ok ? f() : `(${s.message})`);
  const text = [
    `Quran Studio — Daily Islamic Newsletter`,
    `${c.weekday}, ${c.longDate}${c.hijri ? ` · ${c.hijri}` : ''}`,
    '',
    c.greeting.arabic,
    c.greeting.english,
    '',
    'QURAN AYAH OF THE DAY',
    line(c.ayah, () => (c.ayah.ok ? `${c.ayah.data.arabic}\n“${c.ayah.data.translation}” (Surah ${c.ayah.data.surahName} ${c.ayah.data.surah}:${c.ayah.data.ayah})\n${c.ayah.data.link}` : '')),
    '',
    'HADITH OF THE DAY',
    line(c.hadith, () => (c.hadith.ok ? `${c.hadith.data.english}\n${c.hadith.data.attribution} · ${c.hadith.data.grade}\n${c.hadith.data.link}` : '')),
    '',
    'DUA OF THE DAY',
    line(c.dua, () => (c.dua.ok ? `${c.dua.data.arabic}\n${c.dua.data.transliteration}\n“${c.dua.data.translation}” (${c.dua.data.reference})` : '')),
    '',
    'DAILY ADHKAR',
    line(c.dhikr, () => (c.dhikr.ok ? `${c.dhikr.data.arabic}\n${c.dhikr.data.transliteration}\n“${c.dhikr.data.translation}”${c.dhikr.data.repeat > 1 ? ` — repeat ${c.dhikr.data.repeat} times` : ''}` : '')),
    '',
    'PRAYER TIMES — DOHA, QATAR',
    line(c.prayer, () => (c.prayer.ok ? Object.entries(c.prayer.data.times).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)} ${to12(v)}`).join(' · ') : '')),
    '',
    `View on the website: ${view}`,
    opts.forWeb ? '' : 'Unsubscribe: {{UNSUBSCRIBE_URL}}',
  ].join('\n');
  return { subject, html, text };
}
