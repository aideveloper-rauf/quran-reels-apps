/**
 * Islamic News: headlines, a short excerpt and the link, from the publishers' public RSS feeds. General newspapers are filtered
 * by words about Islam and Muslims; subjects and regions are found by words too. Nothing is rewritten. Publishers' photos are
 * not taken over.
 */
export interface NewsItem {
  url: string;
  src: string;
  title: string;
  text: string;
  at: string;
  cat: string;
  region: string;
  lang: 'en' | 'ar';
}
interface Feed {
  key: string;
  name: string;
  site: string;
  feed: string;
  lang: 'en' | 'ar';
  /** Writes about Islam only: nothing is filtered out. */
  all?: boolean;
  /** The subject when no word decides. */
  cat?: string;
  region?: string;
}

export const FEEDS: Feed[] = [
  { key: 'aljazeera', name: 'Al Jazeera', site: 'aljazeera.com', feed: 'https://www.aljazeera.com/xml/rss/all.xml', lang: 'en' },
  { key: 'saudigazette', name: 'Saudi Gazette', site: 'saudigazette.com.sa', feed: 'https://saudigazette.com.sa/rssFeed/74', lang: 'en', region: 'mideast' },
  { key: 'arabnews', name: 'Arab News', site: 'arabnews.com', feed: 'https://www.arabnews.com/rss.xml', lang: 'en' },
  { key: 'dailysabah', name: 'Daily Sabah', site: 'dailysabah.com', feed: 'https://www.dailysabah.com/rssFeed/world', lang: 'en' },
  { key: 'un', name: 'UN News', site: 'news.un.org', feed: 'https://news.un.org/feed/subscribe/en/news/region/middle-east/feed/rss.xml', lang: 'en', region: 'mideast' },
  { key: 'hajj', name: 'Hajj Reporters', site: 'hajjreporters.com', feed: 'https://www.hajjreporters.com/feed/', lang: 'en', all: true, cat: 'hajj' },
  { key: 'halal', name: 'Halal Times', site: 'halaltimes.com', feed: 'https://www.halaltimes.com/feed/', lang: 'en', all: true, cat: 'science' },
  { key: 'aboutislam', name: 'About Islam', site: 'aboutislam.net', feed: 'https://aboutislam.net/feed/', lang: 'en', all: true, cat: 'quran' },
  { key: 'muslimmatters', name: 'MuslimMatters', site: 'muslimmatters.org', feed: 'https://muslimmatters.org/feed/', lang: 'en', all: true, cat: 'opinion' },
  { key: 'una', name: 'يونا (وكالات أنباء التعاون الإسلامي)', site: 'una-oic.org', feed: 'https://una-oic.org/feed/', lang: 'ar', all: true, cat: 'ummah' },
  { key: 'aljazeeranet', name: 'الجزيرة نت', site: 'aljazeera.net', feed: 'https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9', lang: 'ar' },
];

const ABOUT = /\b(muslims?|islam(ic)?|islamophobi\w*|mosques?|masjid|quran|qur'an|koran|hajj|umrah|pilgrims?|ramadan|eid|mecca|makkah|madinah|medina|aqsa|imams?|halal|hijab|zakat|sharia|sunnah|prophet|gaza|palestin\w*|west bank|rohingya|uygh?urs?|oic|azhar)\b|مسلم|إسلام|الاسلام|مسجد|مساجد|القرآن|الحج\b|الحجاج|العمرة|المعتمر|رمضان|عيد ال|مكة|المدينة المنورة|الأقصى|الأزهر|غزة|فلسطين|الروهينغا|الزكاة|النبوي/i;
/** Not for this page: match reports, film, markets and the like. */
const NOT = /\b(football|soccer|premier league|world cup|la liga|cricket|tennis|grand prix|golf|box office|celebrit|netflix|crypto|bitcoin|podcast|horoscope)\b|كرة القدم|الدوري|مباراة|كأس العالم|الكونفدرالية|ليغا/i;
const CATS: [string, RegExp][] = [
  ['hajj', /\b(hajj|umrah|pilgrims?|mecca|makkah|grand mosque|prophet'?’?s mosque|nusuk|kaaba)\b|الحج\b|الحجاج|العمرة|المعتمر|المسجد الحرام|المسجد النبوي|الكعبة/i],
  ['events', /\b(ramadan|eid|muharram|mawlid|laylat|conference|summit|exhibition|festival|competition|forum)\b|رمضان|عيد ال|مؤتمر|قمة|معرض|مسابقة|منتدى/i],
  ['quran', /\b(quran|qur'an|koran|hadith|sunnah|tafsir|surah|memoriz\w+)\b|القرآن|الحديث النبوي|السنة النبوية/i],
  ['relief', /\b(aid|relief|humanitarian|charit\w+|donat\w+|famine|hunger|refugees?|displaced|unrwa|zakat|shelter|orphans?)\b|مساعدات|إغاث|إنساني|لاجئ|نازح|الزكاة|تبرع|مجاعة/i],
  ['scholars', /\b(scholars?|imams?|sheikh|shaykh|mufti|lecture|sermon|khutbah|azhar|fatwa)\b|علماء|مفتي|الشيخ|خطبة|الأزهر|فتوى/i],
  ['science', /\b(scien\w+|technolog\w+|health|medic\w+|universit\w+|schools?|education|research|halal|study|students?|artificial intelligence)\b|علمي|تقني|صحة|صحي|جامعة|تعليم|مدرس|بحث|حلال/i],
  ['opinion', /\b(opinion|op-ed|editorial|comment|analysis|why)\b|رأي|مقال|تحليل/i],
];
const REGIONS: [string, RegExp][] = [
  ['mideast', /\b(saudi|riyadh|jeddah|makkah|mecca|madinah|medina|gaza|palestin\w*|israel\w*|west bank|jerusalem|aqsa|syria\w*|lebanon|lebanese|iraq\w*|iran\w*|yemen\w*|jordan|qatar|doha|kuwait|bahrain|oman|uae|emirat\w*|dubai|turkiye|türkiye|turkey|turkish|istanbul|ankara)\b|السعودية|غزة|فلسطين|إسرائيل|سوريا|لبنان|العراق|إيران|اليمن|الأردن|قطر|الكويت|البحرين|عُمان|الإمارات|تركيا|القدس|مكة|المدينة/i],
  ['africa', /\b(africa\w*|nigeria\w*|sudan\w*|egypt\w*|cairo|libya\w*|tunisia\w*|algeria\w*|morocc\w*|somali\w*|kenya\w*|mali|senegal\w*|ethiopia\w*|ghana\w*|uganda|tanzania)\b|مصر|السودان|ليبيا|تونس|الجزائر|المغرب|الصومال|نيجيريا|أفريقيا|إفريقيا/i],
  ['asia', /\b(asia\w*|india\w*|pakistan\w*|bangladesh\w*|indonesia\w*|malaysia\w*|afghan\w*|china|chinese|xinjiang|uygh?ur\w*|rohingya|myanmar|sri lanka\w*|philippin\w*|uzbek\w*|kazakh\w*|thai\w*|japan\w*|singapore|brunei|maldives|australia\w*)\b|باكستان|الهند|بنغلاديش|إندونيسيا|ماليزيا|أفغانستان|الصين|آسيا|أستراليا/i],
  ['europe', /\b(europe\w*|uk|brit\w+|london|england|france|french|paris|german\w*|berlin|spain|spanish|ital\w+|sweden|swedish|denmark|danish|netherlands|dutch|belgi\w+|bosnia\w*|kosovo|albania\w*|russia\w*|ukrain\w*|austria\w*)\b|بريطانيا|فرنسا|ألمانيا|إسبانيا|إيطاليا|السويد|البوسنة|روسيا|أوروبا/i],
  ['americas', /\b(us|u\.s\.|usa|united states|america\w*|trump|washington|new york|canad\w+|texas|michigan|california|minnesota|brazil\w*|mexico)\b|أمريك|أميرك|الولايات المتحدة|واشنطن|كندا|البرازيل/i],
];

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
const plain = (s: string) =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => (e[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, Number(e[1]?.toLowerCase() === 'x' ? `0x${e.slice(2)}` : e.slice(1)) || 32)) : (ENT[e] ?? m)))
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function parseNews(xml: string, f: Feed): NewsItem[] {
  const out: NewsItem[] = [];
  for (const raw of xml.split(/<item[ >]/).slice(1, 61)) {
    const tag = (t: string) => new RegExp(`<${t}(?: [^>]*)?>([\\s\\S]*?)</${t}>`).exec(raw.slice(0, 12000))?.[1] ?? '';
    const title = plain(tag('title')).slice(0, 220);
    const link = plain(tag('link')).replace(/[?#]?(utm_|traffic_source=).*$/, '');
    const at = new Date(plain(tag('pubDate')));
    let host = '';
    try {
      const u = new URL(link);
      if (u.protocol === 'https:') host = u.hostname;
    } catch {
      /* not a link */
    }
    if (!title || !(host === f.site || host.endsWith(`.${f.site}`)) || Number.isNaN(+at) || +at > Date.now() + 864e5) continue;
    // Double decoding: some feeds put escaped HTML in the description.
    let text = plain(plain(tag('description')));
    text = text.replace(/(The post .* appeared first on .*|Continue reading.*|Read more.*|ظهرت المقالة .*)$/i, '').trim();
    if (text.length > 230) text = `${text.slice(0, 230).replace(/\s+\S*$/, '')}…`;
    const all = `${title} ${text}`;
    if (NOT.test(all) || (!f.all && !ABOUT.test(all))) continue;
    if (/^(far away, book|\[?podcast)/i.test(title)) continue;
    const find = (list: [string, RegExp][]) => (list.find(([, re]) => re.test(title)) ?? list.find(([, re]) => re.test(text)))?.[0];
    // Reports of the wars are news of the Ummah or of relief, whatever else is in them; weaker subjects count in titles only.
    const war = /\b(gaza\w*|palestin\w*|israel\w*|west bank|killed|kills|strikes?)\b|غزة|فلسطين|الاحتلال|الضفة/i.test(title);
    const weak = ['science', 'opinion', 'events'];
    let cat = CATS.find(([k, re]) => (!war || k === 'relief' || k === 'hajj') && re.test(title))?.[0] ?? CATS.find(([k, re]) => !war && !f.all && !weak.includes(k) && re.test(text))?.[0] ?? (war ? 'ummah' : f.cat) ?? 'ummah';
    if (f.key === 'muslimmatters' && cat !== 'quran') cat = 'opinion';
    out.push({ url: link, src: f.key, title, text, at: at.toISOString(), cat, region: find(REGIONS) ?? f.region ?? 'global', lang: f.lang });
  }
  return out;
}

export async function liveNews(key: string): Promise<{ source: { key: string; name: string; site: string }; items: NewsItem[] } | null> {
  const f = FEEDS.find((x) => x.key === key);
  if (!f) return null;
  const r = await fetch(f.feed, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; feed reader)', Accept: 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(`feed ${key} ${r.status}`);
  return { source: { key: f.key, name: f.name, site: f.site }, items: parseNews(await r.text(), f) };
}
