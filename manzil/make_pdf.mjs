// node manzil/make_pdf.mjs : the Manzil as PDF files for the site (apps/web/public/downloads), from the site's own verified
// text and Saheeh International's translation. Needs Chrome and puppeteer-core (NODE_PATH or a folder beside this one).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const p = createRequire(process.env.PUPPETEER_FROM ?? import.meta.url)('puppeteer-core');
const SITE = 'https://quranstudio.org', OUT = new URL('../apps/web/public/downloads/', import.meta.url);
const src = fs.readFileSync(new URL('../apps/web/src/components/manzil/manzil.ts', import.meta.url), 'utf8');
const MANZIL = [...src.matchAll(/\{ surah: (\d+), ranges: (\[\[.*?\]\]) \}/g)].map((x) => ({ s: +x[1], r: JSON.parse(x[2]) }));
const get = (u) => fetch(`${SITE}/api/v1${u}`, { headers: { 'User-Agent': 'curl/8' } }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${u} ${r.status}`))));
const { surahs } = await get('/quran/surahs');
const parts = [];
for (const m of MANZIL) {
  const [{ ayahs }, en] = await Promise.all([get(`/quran/surahs/${m.s}/ayahs`), get(`/discover/surah/${m.s}?edition=en.sahih`)]);
  const meaning = new Map(en.ayahs.map((a) => [a.numberInSurah, a.text]));
  const list = m.r.flatMap(([a, b]) => ayahs.filter((v) => v.ayahNumber >= a && v.ayahNumber <= b));
  // Our text opens ayah 1 with the four words of the Bismillah, except in surahs 1 and 9.
  const lead = m.s !== 1 && m.r[0][0] === 1 ? ayahs[0].words.slice(0, 4).map((w) => w.tokenCanonical).join(' ') : '';
  const rows = list.map((v) => ({ n: v.ayahNumber, ar: lead && v.ayahNumber === 1 ? v.words.slice(4).map((w) => w.tokenCanonical).join(' ') : v.textCanonical, en: meaning.get(v.ayahNumber) }));
  if (rows.some((x) => !x.ar || !x.en)) throw new Error('empty ayah in ' + m.s);
  parts.push({ ...m, lead, rows, info: surahs[m.s - 1] });
}
console.log(parts.length, 'surahs', parts.reduce((n, x) => n + x.rows.length, 0), 'ayahs');
const num = (n) => n.toLocaleString('ar-EG'), refs = (x, d, c) => x.r.map(([a, b]) => (a === b ? d(a) : `${d(a)}–${d(b)}`)).join(c);
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const page = (arOnly) => `<style>
 *{box-sizing:border-box;margin:0} html,body{background:#fff!important;color:#111!important;-webkit-print-color-adjust:exact} body{font-family:Georgia,serif}
 header{text-align:center;border:2px solid #C9962E;border-radius:14px;padding:16px;margin-bottom:18px;background:#F6FBF8}
 h1{font-size:30px;color:#065F46;line-height:1.5} h1 .font-quran{color:#A9761B} header p{font-size:14px;margin-top:6px;color:#333}
 h2{font-size:16px;color:#fff;background:#065F46;border-radius:8px;padding:5px 14px;display:flex;justify-content:space-between;align-items:center;margin:16px 0 8px;break-after:avoid;font-weight:600} h2 .font-quran{font-size:19px;line-height:1.7}
 .b{text-align:center;font-size:22px;line-height:2;color:#A9761B;break-after:avoid} .a{break-inside:avoid;padding:8px 2px 13px;border-bottom:1px solid #E5DCC5}
 .ar{direction:rtl;text-align:right;font-size:27px;line-height:2.15} .n{color:#A9761B;font-size:.75em;white-space:nowrap} .en{display:grid;grid-template-columns:62px 1fr;align-items:baseline;font-size:16.5px;line-height:1.6;color:#222;margin-top:5px} .en b{color:#065F46;font-size:14.5px}
 .run+.run{border-top:1px solid #E5DCC5;margin-top:6px;padding-top:4px} .run{direction:rtl;text-align:justify;font-size:27px;line-height:2.25} footer{margin-top:18px;font-size:10.5px;color:#555;line-height:1.6;text-align:center}
</style>
<header>${arOnly ? '<h1 class="font-quran" dir="rtl">آيات المنزل</h1>' : '<h1>Manzil <span class="font-quran">(منزل)</span></h1>'}
<p ${arOnly ? 'dir="rtl"' : ''}>${arOnly ? 'آيات من القرآن الكريم تُقرأ طلبًا للحفظ والشفاء — ١٤ سورة، ٧٩ آية' : 'Selected ayahs of the Quran, recited for protection and healing — 14 surahs, 79 ayahs'}</p></header>
${parts.map((x) => `<section><h2 ${arOnly ? 'dir="rtl"' : ''}>${arOnly ? `<span class="font-quran">سورة ${x.info.nameArabic}</span><span>${refs(x, num, '، ')}</span>` : `<span>Surah ${x.info.nameTransliteration} · ${x.s}:${refs(x, String, ', ')}</span><span class="font-quran" dir="rtl">${x.info.nameArabic}</span>`}</h2>
${x.lead ? `<p class="b font-quran" dir="rtl">${x.lead}</p>` : ''}
${arOnly ? x.r.map(([a, b]) => `<p class="run font-quran">${x.rows.filter((v) => v.n >= a && v.n <= b).map((v) => `${esc(v.ar)} <span class="n">﴿${num(v.n)}﴾</span>`).join(' ')}</p>`).join('') : x.rows.map((v) => `<div class="a"><p class="ar font-quran">${esc(v.ar)} <span class="n">﴿${num(v.n)}﴾</span></p><p class="en"><b>${x.s}:${v.n}</b><span>${esc(v.en)}</span></p></div>`).join('')}</section>`).join('')}
<footer>${arOnly ? '<span dir="rtl">النص القرآني: الرسم العثماني الموثّق (تنزيل) · quranstudio.org/manzil</span>' : 'Quran text: verified Uthmani edition (Tanzil) · Translation: Saheeh International · Selection as compiled in the family of Shaykh Muhammad Zakariyya al-Kandhlawi<br>Listen with word-by-word highlighting: quranstudio.org/manzil'}</footer>`;
const b = await p.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const g = await b.newPage();
for (const arOnly of [false, true]) {
  await g.goto(`${SITE}/duas`, { waitUntil: 'networkidle2' }); // for the site's Quran font
  await g.evaluate((h) => { document.body.className = ''; document.body.innerHTML = h; document.title = 'Manzil — Quran Studio'; }, page(arOnly));
  await g.evaluate(async () => { await document.fonts.load("25px 'Amiri Quran'", 'ٱلله'); await document.fonts.ready; });
  console.log('font ready:', await g.evaluate(() => document.fonts.check("25px 'Amiri Quran'", 'ٱلله')));
  await g.pdf({ path: new URL(`quran-studio-manzil${arOnly ? '-ar' : ''}.pdf`, OUT).pathname.slice(1), format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' }, displayHeaderFooter: true, headerTemplate: '<i></i>', footerTemplate: '<div style="width:100%;text-align:center;font-size:8px;color:#777"><span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
}
await b.close();
