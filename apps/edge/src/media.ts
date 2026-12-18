/**
 * Talks and Nasheeds: the public feeds of the speakers' and artists' own YouTube channels. Titles, dates and views are theirs;
 * the videos play in YouTube's own player. `scripts/media-feeds.mjs` collects everything into data/media/*.json (older videos stay
 * listed); the Worker adds what is new since then.
 */
export type MediaKind = 'talks' | 'nasheeds';
export interface Channel {
  key: string;
  id: string;
  name: string;
  ar: string;
  /** What they do, in our words: [English, Arabic]. */
  role: [string, string];
  lang: string;
  handle: string;
  /** Only titles that match / do not match are ours to show (Alafasy's channel is mostly Quran recitation). */
  skip?: RegExp;
}
export interface MediaItem {
  id: string;
  ch: string;
  title: string;
  date: string;
  views: number;
  text?: string;
  cats: string[];
  lang: string;
}
export interface Playlist {
  id: string;
  ch: string;
  title: [string, string];
  cat: string;
  count?: number;
  items?: string[];
}
export interface MediaFile {
  updated: string;
  items: MediaItem[];
  playlists: Playlist[];
}

export const CHANNELS: Record<MediaKind, Channel[]> = {
  talks: [
    { key: 'menk', id: 'UCNB_OaI4524fASt8h0IL8dw', name: 'Mufti Menk', ar: 'المفتي إسماعيل منك', role: ['Lectures and reminders', 'محاضرات وتذكير'], lang: 'en', handle: 'muftimenkofficial' },
    { key: 'qadhi', id: 'UClUa7-iHJNKEM2e_zWYSPQg', name: 'Yasir Qadhi', ar: 'ياسر قاضي', role: ['Lectures, seerah and library chats', 'محاضرات وسيرة وحوارات'], lang: 'en', handle: 'YasirQadhi' },
    { key: 'bayyinah', id: 'UCRtiU-lpcBSi-ipFKyfIkug', name: 'Nouman Ali Khan (Bayyinah)', ar: 'نعمان علي خان (بيّنة)', role: ['Quran studies', 'دراسات قرآنية'], lang: 'en', handle: 'bayyinah' },
    { key: 'yaqeen', id: 'UC3vHW2h22WE-pNi5WJtRIjg', name: 'Yaqeen Institute (Omar Suleiman)', ar: 'معهد يقين (عمر سليمان)', role: ['Series and research', 'سلاسل وأبحاث'], lang: 'en', handle: 'yaqeeninstituteofficial' },
    { key: 'zad', id: 'UCOll3M-P7oKs5cSrQ9ytt6g', name: 'Zad TV', ar: 'قناة زاد الفضائية', role: ['Arabic programmes', 'برامج عربية'], lang: 'ar', handle: 'ZadTVchannel' },
    { key: 'islamweb', id: 'UCeH0M5ZjsNE1BDBs-AeH4sA', name: 'Islamweb', ar: 'إسلام ويب', role: ['Arabic lessons and lectures', 'دروس ومحاضرات عربية'], lang: 'ar', handle: 'islamweb' },
    { key: 'assim', id: 'UCWsdcrre0WbCWML_PnuzoAg', name: 'Assim Al-Hakeem', ar: 'عاصم الحكيم', role: ['Questions and answers', 'أسئلة وأجوبة'], lang: 'en', handle: 'assimalhakeem' },
    { key: 'qalam', id: 'UCVp5Ze24V2iFiUY1y0WtRaA', name: 'Qalam Institute', ar: 'معهد قلم', role: ['Khutbahs and classes', 'خطب ودروس'], lang: 'en', handle: 'QalamInstitute' },
    { key: 'epic', id: 'UCa9qP2KdOiWsBzWe6YD2ILw', name: 'EPIC Masjid', ar: 'مسجد إيبك', role: ['Khutbahs and tafsir', 'خطب وتفسير'], lang: 'en', handle: 'EpicMasjid' },
    { key: 'webb', id: 'UC4KC9OS3dZZcoNhY__KFSog', name: 'Suhaib Webb', ar: 'صهيب ويب', role: ['Khutbahs and short lessons', 'خطب ودروس قصيرة'], lang: 'en', handle: 'imamsuhaibwebb' },
    { key: 'onepath', id: 'UCQHRLH8RQIrdGWMhf5heWiA', name: 'OnePath Network', ar: 'شبكة ون باث', role: ['Reminders and documentaries', 'تذكير وأفلام وثائقية'], lang: 'en', handle: 'OnePathNetwork' },
    { key: 'onemessage', id: 'UCvJyEIx_it2jFYP5M1OzGng', name: 'One Message Foundation', ar: 'مؤسسة الرسالة الواحدة', role: ['Reminders and stories', 'تذكير وقصص'], lang: 'en', handle: 'OneMessageFoundation' },
    { key: 'fqe', id: 'UCNdUFOtzSx3FS71pHkQLxhQ', name: 'FreeQuranEducation', ar: 'تعليم القرآن المجاني', role: ['Animated lessons', 'دروس مصوّرة'], lang: 'en', handle: 'FreeQuranEducation' },
  ],
  nasheeds: [
    { key: 'maher', id: 'UCMBXjVFU51CJ047U1Wp3JKQ', name: 'Maher Zain', ar: 'ماهر زين', role: ['Nasheed artist', 'منشد'], lang: 'en', handle: 'MaherZain', skip: /shorts|behind the scenes|livestream|teaser/i },
    { key: 'sami', id: 'UCMBNjDVgy1lc_FyePVg60_Q', name: 'Sami Yusuf', ar: 'سامي يوسف', role: ['Nasheed artist', 'منشد'], lang: 'en', handle: 'SamiYusuf', skip: /shorts|q&amp;a|q&a|vlog|teaser/i },
    { key: 'alafasy', id: 'UCmMcOjsVehVlEOteyrhjI2Q', name: 'Mishary Alafasy', ar: 'مشاري راشد العفاسي', role: ['Reciter and munshid', 'قارئ ومنشد'], lang: 'ar', handle: 'Alafasy', skip: /سورة|سوره|تلاو|أذان|اذان|رقية|القرآن|القران|quran|surah|sura |athan|adhan|تراويح|دعاء ختم|آية|أذكار|اذكار|برنامج/i },
    { key: 'humood', id: 'UCB9Iev_eM4rQBlaaVr0qVxw', name: 'Humood AlKhudher', ar: 'حمود الخضر', role: ['Nasheed artist', 'منشد'], lang: 'ar', handle: 'HumoodAlkhudher', skip: /إعلان|teaser/i },
    { key: 'mesut', id: 'UCzVyRGnKoxIXPxnx31ZfiOQ', name: 'Mesut Kurtis', ar: 'مسعود كُرتس', role: ['Qasidah and nasheed artist', 'منشد قصائد وأناشيد'], lang: 'ar', handle: 'MesutKurtis', skip: /making of|behind the scenes/i },
    { key: 'bukhatir', id: 'UC-2pqFUafqKCnACEfQasZGg', name: 'Ahmed Bukhatir', ar: 'أحمد بوخاطر', role: ['Nasheed artist', 'منشد'], lang: 'ar', handle: 'AhmedBukhatir' },
    { key: 'zain', id: 'UCTV8sHvXq5VUiTGfZv9JWjg', name: 'Zain Bhikha', ar: 'زين بيكا', role: ['Nasheeds for the family', 'أناشيد للعائلة'], lang: 'en', handle: 'ZainBhikhaOfficial', skip: /behind|vlog|interview/i },
    { key: 'esa', id: 'UC4d8OKjmN_ggVVbo00DM_3Q', name: 'Omar Esa', ar: 'عمر عيسى', role: ['Nasheed artist', 'منشد'], lang: 'en', handle: 'OmarEsa' },
    { key: 'labbayk', id: 'UC7oYY3yXJKw7ZU7ORlNOF2A', name: 'Labbayk', ar: 'فرقة لبيك', role: ['Nasheed group', 'فرقة إنشاد'], lang: 'en', handle: 'labbayk' },
    { key: 'deen', id: 'UCU0ngFlg5tmFfLYs_dAdMaQ', name: 'Native Deen', ar: 'نيتف دين', role: ['Nasheed group', 'فرقة إنشاد'], lang: 'en', handle: 'NativeDeen', skip: /podcast|gearing/i },
  ],
};

/** The channels' own playlists, chosen by hand. Our titles; [playlist, channel, English, Arabic, category]. */
export const PLAYLISTS: Record<MediaKind, [string, string, string, string, string][]> = {
  talks: [
    ['PLs-QYOYqew74JJwSE0pPhIRqV6gPKZuzq', 'menk', "Qur'an", 'القرآن', 'quran'],
    ['PLYZxc42QNctUnn09Of4rBuakQhu-Q2qpc', 'qadhi', 'The Message of the Quran in 30 Lessons', 'رسالة القرآن في 30 درسًا', 'quran'],
    ['PLutdSTmJ7bAJQlocaDcl-4WYduO1QTu5M', 'bayyinah', 'Striking Examples in the Quran', 'أمثلة بليغة في القرآن', 'quran'],
    ['PLutdSTmJ7bAIRI04Wy6GOlyA-r2C7xODT', 'bayyinah', 'Surah Ar-Rahman: A Deeper Look', 'سورة الرحمن: نظرة أعمق', 'quran'],
    ['PLs-QYOYqew76Z4YWPpTibjJ5AfWrslIeJ', 'menk', 'Life of the Final Messenger ﷺ', 'حياة خاتم الرسل ﷺ', 'seerah'],
    ['PLYZxc42QNctXcCQZyZs48hAN90YJgnOnJ', 'qadhi', 'The Stories of the Prophets', 'قصص الأنبياء', 'seerah'],
    ['PLs-QYOYqew76JNPySHbgTq96aIdvAdxuA', 'menk', 'The Sahabah (Companions)', 'الصحابة', 'seerah'],
    ['PLYZxc42QNctWxkUZ7WSsUYC7yo8D85igl', 'qadhi', 'The Manners of the Believers', 'أخلاق المؤمنين', 'character'],
    ['PLYZxc42QNctWeXvciIWtItbjhod9PjcCN', 'qadhi', 'Heart Matters', 'أعمال القلوب', 'character'],
    ['PLs-QYOYqew76s59HXF0TR0tRqgC0O4MNT', 'menk', 'Dealing with Difficulty', 'التعامل مع الشدائد', 'character'],
    ['PLYZxc42QNctWpaUoIWezGeaw6VN-5db1M', 'qadhi', 'The Fiqh of Salah', 'فقه الصلاة', 'fiqh'],
    ['PLs-QYOYqew75OJykDXidM0W9CCo4ubL4o', 'menk', 'Questions & Answers', 'أسئلة وأجوبة', 'fiqh'],
    ['PLQ02IYL5pmhH0KWBrGxxR-lCCwlTFIVbm', 'yaqeen', "Allah's Names", 'أسماء الله', 'aqidah'],
    ['PLQ02IYL5pmhFk-O5DTwL83ZgkVZSVpuQV', 'yaqeen', 'Signs of the Hour', 'أشراط الساعة', 'aqidah'],
    ['PLs-QYOYqew76hbH3XWno4JCz5EOFvkD5-', 'menk', 'Marriage Talk', 'حديث عن الزواج', 'family'],
    ['PLQ02IYL5pmhE9zggGHngljtFvK3x24tmY', 'yaqeen', "Qur'an 30 for 30", 'القرآن: 30 جزءًا في 30 يومًا', 'ramadan'],
    ['PLYO6Oz7uwCSgmg_PFA5uxvO32A8cUcY-z', 'epic', 'Etiquettes of Dua (Yasir Qadhi)', 'آداب الدعاء (ياسر قاضي)', 'fiqh'],
  ],
  nasheeds: [
    ['PLzVyR2YF2-aSEKEDaxUddsdjPQSfBnjGj', 'maher', 'Maher Zain: Vocals Only', 'ماهر زين: أصوات فقط', 'voice'],
    ['PLzVyR2YF2-aQJ27uBi6_NSMQXGeq_xDZR', 'maher', 'Thank You Allah (album)', 'ألبوم «شكرًا يا الله»', 'album'],
    ['PLzVyR2YF2-aRsESHg3cRq_hgXxtb6fuce', 'maher', 'Forgive Me (album)', 'ألبوم «اغفر لي»', 'album'],
    ['PLMr26AtWb8RroD34w5juXaSXN0YTQsEfB', 'mesut', 'Qasidat al-Burdah', 'قصيدة البردة', 'qasidah'],
    ['PLMr26AtWb8Rp4OxDMm-BIubGNKr2hm1jU', 'mesut', 'Salawat (album)', 'ألبوم «صلوات»', 'madih'],
    ['PLMr26AtWb8Ro4D0E4uACeF-JSASQzSxiy', 'mesut', 'Balaghal Ula (album)', 'ألبوم «بلغ العلا»', 'madih'],
    ['PLzVyR2YF2-aQ2Qs5XH1g7mxhJii0Rmyy-', 'maher', 'Mawlid songs', 'أناشيد المولد', 'mawlid'],
    ['PL5o_KkeMzDVLdpqQkgKF195Bf7sBkcYvb', 'sami', 'Sami Yusuf: Ramadan', 'سامي يوسف: رمضان', 'ramadan'],
    ['PL5o_KkeMzDVI1t6YK8GB04Rcu50v2Sd-q', 'sami', 'Sami Yusuf: Eid', 'سامي يوسف: العيد', 'ramadan'],
    ['PLLcWiqA97Q2VfYasiBTWfoEEKpkAXIvBv', 'humood', 'Humood: classical Arabic', 'حمود الخضر: أناشيد بالفصحى', 'nasheed'],
    ['PLpjJZZ-pDD3MTmTGaKYURV47uWAnWzZMI', 'zain', 'Allah Knows (album)', 'ألبوم «الله يعلم»', 'album'],
    ['PLpjJZZ-pDD3Nba76RTKyQpsuNnu5ggbuL', 'zain', 'Cotton Candy Sky (for children)', 'أناشيد للأطفال: زين بيكا', 'kids'],
  ],
};

/** Subjects found by words in the title. A video whose title names none is listed under "All" only. */
const CATS: Record<MediaKind, [string, RegExp][]> = {
  talks: [
    ['quran', /qur'?’?an|surah|sura\b|tafs[ie]e?r|\bayah?s?\b|verses?\b|سورة|القرآن|القران|تفسير|آية|آيات/i],
    ['hadith', /hadith|sunnah|nawawi|bukhari|حديث|الحديث|أحاديث|السنة|الأربعون/i],
    ['aqidah', /aqee?dah|tawh?ee?d|\bfaith\b|\biman\b|names? of allah|allah'?’?s names?|paradise|jannah|jahannam|hellfire|hereafter|judge?ment day|day of judge?ment|of the hour|mahdi|dajjal|\bshirk\b|angels?\b|jinn|العقيدة|التوحيد|الإيمان|الجنة|الساعة|أسماء الله|الشيطان/i],
    ['fiqh', /\bfiqh\b|salah\b|salat\b|pray(er|ing)?s?\b|wud[uh]+|ruling|halal|haram\b|permissible|allowed|can (i|we)\b|hajj|umrah|zakat?h?\b|\bfast(ing)?\b|\bdua['’]?s?\b|فقه|حكم|الصلاة|الحج|العمرة|الزكاة|الصيام|الدعاء|فتاوى|هل يجوز/i],
    ['character', /manners?|character|akhlaq|patien(t|ce)|ang(er|ry)|grat(itude|eful)|hearts?\b|\bsins?\b|repent|forgiv|kindness|humili|arrogan|jealous|envy|sincer|taw[ak]+kul|difficult|hope\b|أخلاق|الصبر|الشكر|القلب|القلوب|التوبة|الرزق/i],
    ['family', /marri|spouse|wife|wives|husband|parent|children|child\b|mother|father|famil|divorc|daughter|الزواج|الأسرة|الوالدين|الأبناء|الزوج/i],
    ['youth', /youth|young|student|teen|school|universit|college|generation|الشباب|الطلاب/i],
    ['seerah', /seerah|prophets?\b|messenger|muhammad|companion|sahab|caliph|histor|abu bakr|\bumar\b|uthman|\bali\b(?! khan)|khadija|aisha|mongol|salahuddin|السيرة|النبي|الصحابة|الأنبياء|تاريخ/i],
    ['ramadan', /ramad|laylat|\beid\b|dhul.?hijj|rajab|muharram|ashura|sha'?’?ban|رمضان|العيد|ذي الحجة|عاشوراء|رجب|شعبان/i],
  ],
  nasheeds: [
    ['qasidah', /qas[ie]+da|burdah?|قصيدة|البردة|القصيدة/i],
    ['mawlid', /mawlid|milad|mevlid|المولد|مولد/i],
    ['madih', /muhammad|rasul|rasool|nabi\b|salawat|\bsalam\b|mustafa|medina|madina|taha\b|habibi|rahmatun|محمد|النبي|الرسول|رسول|المصطفى|طه|صلوات|المدينة|طيبة/i],
    ['ramadan', /ramad|\beid\b|hajj|labb?ai?y?k|umrah|رمضان|العيد|الحج|لبيك/i],
    ['kids', /\bkids?\b|child|alphabet|أطفال|طفل/i],
    ['voice', /voca?ls? only|voice.?only|no music|without (music|instruments)|percussion|daff|بدون موسيقى|بدون إيقاع|مؤثرات/i],
  ],
};
/** Not talks: adverts and short clips of other things. */
export const NOT_TALK = /#?shorts\b|trailer|promo\b|introducing|announc|coming soon|fundrais|donat|campaign|tour highlights|thank you,|ticket/i;

const ent: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" };
const text = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, e: string) => ent[e]).replace(/\s+/g, ' ').trim();
const ID = /^[\w-]{11}$/;

export function parseFeed(xml: string, kind: MediaKind, ch: Channel, extra?: string): MediaItem[] {
  const out: MediaItem[] = [];
  for (const e of xml.split('<entry>').slice(1)) {
    const one = (re: RegExp) => re.exec(e)?.[1] ?? '';
    const id = one(/<yt:videoId>([^<]+)</);
    const title = text(one(/<title>([^<]*)</));
    // A playlist can hold other people's videos: only the channel's own are listed.
    if (!ID.test(id) || !title || one(/<yt:channelId>([^<]+)</) !== ch.id || NOT_TALK.test(title) || ch.skip?.test(title)) continue;
    const cats = CATS[kind].filter(([, re]) => re.test(title)).map(([k]) => k);
    if (extra && extra !== 'album' && extra !== 'nasheed' && !cats.includes(extra)) cats.push(extra);
    const about = text(one(/<media:description>([^<]*)</)).replace(/https?:\/\/\S+/g, '').slice(0, 220);
    out.push({ id, ch: ch.key, title, date: one(/<published>([^<]+)</).slice(0, 10), views: Number(one(/views="(\d+)"/)) || 0, cats, lang: /[؀-ۿ]{3}/.test(title) ? 'ar' : ch.lang === 'ar' && kind === 'talks' ? 'ar' : /[a-z]{3}/i.test(title) ? 'en' : ch.lang, ...(about ? { text: about } : {}) });
  }
  return out;
}

const FEED = 'https://www.youtube.com/feeds/videos.xml?playlist_id=';
/** A channel's latest full-length videos ("UULF") or its most watched ones ("UULP"). */
export const feedUrl = (c: Channel, list: 'UULF' | 'UULP') => FEED + list + c.id.slice(2);
export const playlistUrl = (id: string) => FEED + id;

export function merge(...lists: MediaItem[][]): MediaItem[] {
  const by = new Map<string, MediaItem>();
  for (const i of lists.flat()) {
    const old = by.get(i.id);
    by.set(i.id, old ? { ...old, ...i, views: Math.max(old.views, i.views), cats: [...new Set([...old.cats, ...i.cats])] } : i);
  }
  return [...by.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/** What the page receives: the collected list plus what the channels published since. */
export async function liveMedia(kind: MediaKind, saved: MediaFile | null) {
  const channels = CHANNELS[kind];
  const fresh = await Promise.all(
    channels.map(async (c) => {
      try {
        const r = await fetch(feedUrl(c, 'UULF'), { signal: AbortSignal.timeout(6000) });
        return r.ok ? parseFeed(await r.text(), kind, c) : [];
      } catch {
        return [];
      }
    }),
  );
  const items = merge(saved?.items ?? [], ...fresh);
  return { channels: channels.map(({ key, name, ar, role, handle }) => ({ key, name, ar, role, handle })), playlists: saved?.playlists ?? [], items };
}

/** A video's picture or a channel's, through our own address: visitors' browsers do not contact YouTube until they press play. */
export async function mediaImage(kind: string, id: string): Promise<Response | null> {
  let url: string | null = null;
  if (kind === 'v' && ID.test(id)) url = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  if (kind === 'h' && ID.test(id)) url = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  if (kind === 'c') {
    const c = [...CHANNELS.talks, ...CHANNELS.nasheeds].find((x) => x.key === id);
    if (!c) return null;
    const page = await fetch(`https://www.youtube.com/channel/${c.id}`, { headers: { Cookie: 'SOCS=CAI', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(8000) });
    url = /<meta property="og:image" content="(https:\/\/yt3\.(?:googleusercontent|ggpht)\.com\/[^"]+)"/.exec(await page.text())?.[1].replace(/=s\d+-/, '=s176-') ?? null;
  }
  if (!url) return null;
  let r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok && kind === 'h') r = await fetch(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
  if (!r.ok || !/^image\//.test(r.headers.get('content-type') ?? '')) return null;
  return new Response(r.body, { headers: { 'Content-Type': r.headers.get('content-type')!, 'Cache-Control': 'public, max-age=604800, stale-while-revalidate=2592000', 'X-Content-Type-Options': 'nosniff' } });
}
