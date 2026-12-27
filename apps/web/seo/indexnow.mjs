// Tells Bing, Yandex, Naver, Seznam and other IndexNow engines which pages are new or changed (Google does not take part).
//   node apps/web/seo/indexnow.mjs            every page of the sitemap
//   node apps/web/seo/indexnow.mjs /hadith …  only these pages
const site = 'https://quranstudio.org';
const key = '58ba997fbf8b7f796448105d79e02a11'; // public by design: the same name is served at /<key>.txt
const only = process.argv.slice(2).map((p) => site + p);
const urls = only.length ? only : [...(await (await fetch(site + '/sitemap.xml')).text()).matchAll(/<loc>([^<]*)</g)].map((m) => m[1]);
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host: 'quranstudio.org', key, keyLocation: site + '/' + key + '.txt', urlList: urls }) });
console.log(urls.length + ' pages:', r.status, await r.text());
