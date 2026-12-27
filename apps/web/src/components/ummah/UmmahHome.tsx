/**
 * The first tab of Islamic Ummah (design 29) and its lists of relief bodies and organisations. The design shows members,
 * posts and collected money; we have none of these, so nothing is made up: the feed holds the latest real talks, nasheeds and
 * news, the numbers are counts of what is on the site, and giving happens on each organisation's own site.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Building2, ExternalLink, Globe, HandHeart, ChartNoAxesColumn, MessageCircleMore, MicVocal, Music, Newspaper, Rss, Share2, Users, type LucideIcon } from 'lucide-react';
import { GREEN } from '../site/Board.tsx';
import { Failed, Loading, Panel, useContent } from '../site/PageKit.tsx';
import { face, short, thumb, type MediaData, type Two } from '../media/media.ts';
import { useLang } from '../../site/lang.ts';
import heroArt from '../../assets/topics/hero-ummah.webp';
import heroArtRtl from '../../assets/topics/hero-ummah-rtl.webp';
import aqsa from '../../assets/topics/aqsa.webp';
import books from '../../assets/topics/books.webp';
import charity from '../../assets/topics/charity.webp';
import dua from '../../assets/topics/dua.webp';
import family from '../../assets/topics/family.webp';
import madinah from '../../assets/topics/madinah.webp';
import mosque from '../../assets/topics/mosque.webp';
import quran from '../../assets/topics/quran.webp';
import world from '../../assets/topics/world.webp';

const GOLD = 'text-[#FACC15]';
const out = { target: '_blank', rel: 'noopener noreferrer' };

export interface NewsData {
  sources: { key: string; name: string; site: string }[];
  items: { url: string; src: string; title: string; text: string; at: string; cat: string; lang: string }[];
}
export function useUmmahData() {
  const talks = useContent<MediaData>('/talks');
  const nasheeds = useContent<MediaData>('/nasheeds');
  const news = useContent<NewsData>('/news');
  return { talks, nasheeds, news };
}
type Data = ReturnType<typeof useUmmahData>;

export interface Org {
  name: Two;
  about: Two;
  url: string;
}
export const RELIEF: Org[] = [
  { name: ['UNRWA', 'الأونروا'], about: ['The UN agency for Palestine refugees: food, health and schools in Gaza, the West Bank and nearby countries.', 'وكالة الأمم المتحدة للاجئي فلسطين: الغذاء والصحة والتعليم في غزة والضفة والدول المجاورة.'], url: 'https://donate.unrwa.org/' },
  { name: ['UNHCR Refugee Zakat Fund', 'صندوق الزكاة للاجئين – المفوضية'], about: ['Zakat for refugees and displaced families, through the UN Refugee Agency.', 'زكاة للاجئين والأسر النازحة عبر مفوضية الأمم المتحدة لشؤون اللاجئين.'], url: 'https://zakat.unhcr.org/' },
  { name: ['Qatar Charity', 'قطر الخيرية'], about: ['Relief and development projects, orphan care and wells, from Qatar.', 'مشاريع إغاثة وتنمية وكفالة أيتام وحفر آبار، من قطر.'], url: 'https://www.qcharity.org/' },
  { name: ['Islamic Relief Worldwide', 'الإغاثة الإسلامية عبر العالم'], about: ['Emergency aid and long-term projects, founded in the United Kingdom.', 'مساعدات طارئة ومشاريع طويلة الأمد، تأسست في بريطانيا.'], url: 'https://islamic-relief.org/' },
  { name: ['KSrelief', 'مركز الملك سلمان للإغاثة'], about: ['The King Salman Humanitarian Aid and Relief Centre, Saudi Arabia.', 'مركز الملك سلمان للإغاثة والأعمال الإنسانية، السعودية.'], url: 'https://www.ksrelief.org/' },
  { name: ['Muslim Hands', 'مسلم هاندز'], about: ['Aid, schools, water and orphan sponsorship, from the United Kingdom.', 'مساعدات ومدارس ومياه وكفالة أيتام، من بريطانيا.'], url: 'https://muslimhands.org.uk/' },
  { name: ['Human Appeal', 'هيومن أبيل'], about: ['Emergency relief and development, from the United Kingdom.', 'إغاثة طارئة وتنمية، من بريطانيا.'], url: 'https://humanappeal.org.uk/' },
  { name: ['Zakat Foundation of America', 'مؤسسة الزكاة الأمريكية'], about: ['Zakat and charity projects, from the United States.', 'مشاريع الزكاة والصدقة، من الولايات المتحدة.'], url: 'https://www.zakat.org/' },
];
export const ORGS: Org[] = [
  { name: ['Organisation of Islamic Cooperation', 'منظمة التعاون الإسلامي'], about: ['The intergovernmental organisation of Muslim countries.', 'المنظمة الحكومية الدولية للدول الإسلامية.'], url: 'https://www.oic-oci.org/' },
  { name: ['International Islamic Fiqh Academy', 'مجمع الفقه الإسلامي الدولي'], about: ['Scholars who study new questions of Islamic law together.', 'علماء يدرسون معًا المسائل الفقهية المستجدة.'], url: 'https://iifa-aifi.org/' },
  { name: ['ICESCO', 'الإيسيسكو'], about: ['Education, science and culture in the Islamic world.', 'التربية والعلوم والثقافة في العالم الإسلامي.'], url: 'https://icesco.org/' },
  { name: ['Muslim World League', 'رابطة العالم الإسلامي'], about: ['An international organisation based in Makkah.', 'منظمة دولية مقرها مكة المكرمة.'], url: 'https://themwl.org/' },
  { name: ['Islamic Development Bank', 'البنك الإسلامي للتنمية'], about: ['Finances development in its member countries, based in Jeddah.', 'يموّل التنمية في دوله الأعضاء، ومقره جدة.'], url: 'https://www.isdb.org/' },
  { name: ['Yaqeen Institute', 'معهد يقين'], about: ['Islamic research, articles and lessons in English.', 'أبحاث ومقالات ودروس إسلامية بالإنجليزية.'], url: 'https://yaqeeninstitute.org/' },
];

const ago = (iso: string, ar: boolean) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  const rel = new Intl.RelativeTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { numeric: 'auto' });
  if (iso.length === 10) return min < 2 * 1440 ? rel.format(-Math.floor(min / 1440), 'day') : rel.format(-Math.floor(min / 1440), 'day');
  return min < 60 ? rel.format(-Math.max(1, min), 'minute') : min < 1440 ? rel.format(-Math.round(min / 60), 'hour') : rel.format(-Math.round(min / 1440), 'day');
};

interface Post {
  key: string;
  kind: 'talks' | 'nasheeds' | 'news';
  who: Two;
  title: string;
  text?: string;
  at: string;
  image: string;
  avatar?: string;
  views?: number;
  to?: string;
  href?: string;
}
const KINDS: { key: string; label: Two; one: Two; icon: LucideIcon }[] = [
  { key: 'all', label: ['All', 'الكل'], one: ['', ''], icon: Rss },
  { key: 'talks', label: ['Talks', 'محاضرات'], one: ['Talk', 'محاضرة'], icon: MicVocal },
  { key: 'news', label: ['News', 'أخبار'], one: ['News', 'خبر'], icon: Newspaper },
  { key: 'nasheeds', label: ['Nasheeds', 'أناشيد'], one: ['Nasheed', 'نشيد'], icon: Music },
];

export function UmmahFeed({ data, goTo }: { data: Data; goTo: (tab: string) => void }) {
  const ar = useLang().lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const [kind, setKind] = useState('all');
  const [shown, setShown] = useState(4);
  const [copied, setCopied] = useState('');

  const media = (k: 'talks' | 'nasheeds'): Post[] => {
    const d = data[k].data;
    if (!d) return [];
    const ch = new Map(d.channels.map((c) => [c.key, c]));
    return d.items.map((i) => {
      const c = ch.get(i.ch);
      return { key: i.id, kind: k, who: [c?.name ?? '', c?.ar ?? ''], title: i.title, at: i.date, image: thumb(i.id), avatar: face(i.ch), views: i.views, to: `/${k}?v=${i.id}` };
    });
  };
  const names = new Map((data.news.data?.sources ?? []).map((s) => [s.key, s.name]));
  const news: Post[] = (data.news.data?.items ?? []).map((i) => ({ key: i.url, kind: 'news', who: [names.get(i.src) ?? i.src, names.get(i.src) ?? i.src], title: i.title, text: i.text, at: i.at, image: /gaza|palestin|israel|aqsa|غزة|فلسطين/i.test(i.title) ? aqsa : i.cat === 'relief' ? charity : i.cat === 'quran' ? quran : i.cat === 'hajj' ? madinah : mosque, href: i.url }));
  const newest = (l: Post[]) => [...l].sort((a, b) => (a.at < b.at ? 1 : -1));
  const lists = { talks: newest(media('talks')), news: newest(news), nasheeds: newest(media('nasheeds')) };
  // "All" takes turns, so that fast news does not push the talks out.
  const posts = kind === 'all' ? Array.from({ length: 20 }, (_, n) => [lists.talks[n], lists.news[n], lists.nasheeds[n]]).flat().filter(Boolean) : lists[kind as 'talks'];
  const waiting = data.talks.loading || data.nasheeds.loading || data.news.loading;

  const talks = data.talks.data?.items ?? [];
  const inCat = (c: string) => talks.filter((i) => i.cats.includes(c)).length;
  const topics: { label: Two; image: string; cat: string }[] = [
    { label: ['Quran & Tafsir', 'القرآن والتفسير'], image: quran, cat: 'quran' },
    { label: ['Hadith & Sunnah', 'الحديث والسنة'], image: books, cat: 'hadith' },
    { label: ['Seerah & Islamic History', 'السيرة والتاريخ'], image: madinah, cat: 'seerah' },
    { label: ['Fiqh & Worship', 'الفقه والعبادة'], image: dua, cat: 'fiqh' },
    { label: ['Family & Society', 'الأسرة والمجتمع'], image: family, cat: 'family' },
    { label: ['Character & Ethics', 'الأخلاق والآداب'], image: charity, cat: 'character' },
  ];
  const share = async (p: Post) => {
    const url = p.href ?? `${location.origin}${p.to}`;
    try {
      if (navigator.share) await navigator.share({ title: p.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(p.key);
        setTimeout(() => setCopied(''), 2000);
      }
    } catch {
      /* closed by the visitor */
    }
  };

  return (
    <div data-no-translate className="contents">
      <section className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/40">
        <img src={ar ? heroArtRtl : heroArt} alt="" aria-hidden="true" className={`absolute inset-0 h-full w-full object-cover ${ar ? 'object-left' : 'object-right'}`} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071226]/90 via-[#071226]/45 to-transparent rtl:bg-gradient-to-l sm:from-[#071226]/80 sm:via-[#071226]/20" />
        <div className="relative flex min-h-[200px] flex-col items-start justify-center gap-3 p-5 sm:p-7">
          <h2 className={`text-[28px] font-bold leading-tight text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.8)] sm:text-[30px] ${ar ? 'font-quran' : 'font-serif italic'}`}>
            {say(['A Global', 'أمة'])} <span className="sm:block">
              <span className="text-[#FDE047]">{say(['Muslim Community', 'واحدة'])}</span>
            </span>
          </h2>
          <p className="text-[15px] text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">{say(['Learn • Support • Serve', 'تعلّم • ادعم • اخدم'])}</p>
          <button type="button" onClick={() => goTo('relief')} className={`inline-flex h-11 items-center gap-2.5 rounded-xl border px-5 font-bold ${GREEN}`}>
            <HandHeart className="h-5 w-5" aria-hidden="true" /> {say(['Support the Ummah', 'ادعم الأمة'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      <Panel
        title={say(['Popular Topics', 'موضوعات مختارة'])}
        icon={MessageCircleMore}
        right={
          <Link to="/talks" className="inline-flex items-center gap-1 text-sm text-[#E3E8EE] hover:text-[#F5D27A]">
            {say(['View All', 'عرض الكل'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      >
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
          {topics.map((t) => (
            <li key={t.cat}>
              <Link to={`/talks?c=${t.cat}`} className="group flex h-full flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0A1826]/90 text-center transition hover:border-[#D4AF6A]/60">
                <img src={t.image} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover transition group-hover:scale-105" />
                <span className="flex flex-1 flex-col justify-between gap-1 p-2.5">
                  <span className="text-[15px] font-semibold leading-snug text-white group-hover:text-[#F5D27A]">{say(t.label)}</span>
                  {talks.length > 0 && (
                    <span className="inline-flex items-center justify-center gap-1.5 text-xs text-[#C8D2DC]">
                      <MicVocal className="h-3.5 w-3.5" aria-hidden="true" /> {inCat(t.cat)} {say(['talks', 'محاضرة'])}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>

      <section aria-label={say(['Latest for the Ummah', 'الجديد'])} className="flex-1 rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4">
        <div className="mb-1 flex flex-wrap items-center gap-2.5">
          <Rss className={`h-6 w-6 shrink-0 ${GOLD}`} aria-hidden="true" />
          <h2 className="min-w-0 flex-1 whitespace-nowrap text-lg font-semibold text-white">{say(['Latest for the Ummah', 'الجديد من الأمة وإليها'])}</h2>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button
                key={k.key}
                type="button"
                aria-pressed={kind === k.key}
                onClick={() => {
                  setKind(k.key);
                  setShown(4);
                }}
                className={`rounded-full border px-4 py-1 text-sm ${kind === k.key ? `font-semibold ${GREEN}` : 'border-white/25 text-[#E3E8EE] hover:border-[#D4AF6A]/60'}`}
              >
                {say(k.label)}
              </button>
            ))}
          </div>
        </div>
        {waiting && posts.length === 0 && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
        {!waiting && posts.length === 0 && (
          <Failed
            message={say(['The latest could not be loaded.', 'تعذّر تحميل الجديد.'])}
            retry={() => {
              data.talks.retry();
              data.nasheeds.retry();
              data.news.retry();
            }}
          />
        )}
        <ul>
          {posts.slice(0, shown).map((p) => {
            const K = KINDS.find((k) => k.key === p.kind)!;
            const title = <span dir="auto" className="line-clamp-2 text-start text-[17px] font-semibold leading-snug text-white group-hover:text-[#F5D27A]">{p.title}</span>;
            return (
              <li key={p.key} className="group relative flex gap-3 border-b border-white/10 py-3.5 last:border-0">
                {p.avatar ? (
                  <img src={p.avatar} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-full border border-[#D4AF6A]/50 object-cover" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/50 bg-[#0B2231]">
                    <K.icon className={`h-5 w-5 ${GOLD}`} aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="truncate text-start font-semibold text-[#F1F5F9]">{say(p.who)}</p>
                  <p className="text-xs text-[#B6C2CE]">
                    {ago(p.at, ar)} • {say(K.one)}
                  </p>
                  <h3 className="mt-1">
                    {p.to ? (
                      <Link to={p.to} className="after:absolute after:inset-0">
                        {title}
                      </Link>
                    ) : (
                      <a href={p.href} {...out} className="after:absolute after:inset-0">
                        {title}
                      </a>
                    )}
                  </h3>
                  {p.text && (
                    <p dir="auto" className="mt-0.5 line-clamp-2 text-start text-sm leading-relaxed text-[#B6C2CE]">
                      {p.text}
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center gap-5 text-sm text-[#D5DCE6]">
                    {p.views ? (
                      <span>
                        {short(p.views, ar ? 'ar' : 'en')} {say(['views', 'مشاهدة'])}
                      </span>
                    ) : null}
                    <button type="button" onClick={() => void share(p)} className="relative z-10 inline-flex items-center gap-1.5 hover:text-[#F5D27A]">
                      <Share2 className="h-4 w-4" aria-hidden="true" /> {copied === p.key ? say(['Link copied', 'نُسخ الرابط']) : say(['Share', 'مشاركة'])}
                    </button>
                    {p.href && (
                      <span className="inline-flex items-center gap-1.5 text-[#E9C46A]">
                        <ExternalLink className="h-4 w-4" aria-hidden="true" /> {say(['Full story', 'الخبر كاملًا'])}
                      </span>
                    )}
                  </div>
                </div>
                <img src={p.image} alt="" loading="lazy" className="hidden aspect-[16/9] w-[200px] shrink-0 self-center rounded-xl border border-white/15 object-cover sm:block 2xl:w-[230px]" />
              </li>
            );
          })}
        </ul>
        {posts.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + 6)} className="mx-auto mt-3 block rounded-full border border-[#34D399]/60 px-8 py-2 text-sm font-semibold text-white hover:bg-[#10B981]/20">
            {say(['Show more', 'عرض المزيد'])}
          </button>
        )}
      </section>
    </div>
  );
}

/** Counts of what the site really holds. */
export function UmmahNumbers({ data }: { data: Data }) {
  const ar = useLang().lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const n = (x: number) => x.toLocaleString('en');
  const rows: [LucideIcon, number | undefined, Two, string][] = [
    [BookOpen, 6236, ['Ayahs to read', 'آية للقراءة'], '/quran'],
    [MicVocal, data.talks.data?.items.length, ['Talks', 'محاضرة'], '/talks'],
    [Music, data.nasheeds.data?.items.length, ['Nasheeds', 'نشيدًا'], '/nasheeds'],
    [Users, data.talks.data && data.nasheeds.data ? data.talks.data.channels.length + data.nasheeds.data.channels.length : undefined, ['Speakers and artists', 'متحدثًا ومنشدًا'], '/talks'],
    [Newspaper, data.news.data?.items.length, ['News stories', 'خبرًا'], '/news'],
  ];
  return (
    <Panel title={say(['On Quran Studio', 'في Quran Studio'])} icon={ChartNoAxesColumn} className="flex-1">
      <ul data-no-translate>
        {rows.map(([Icon, count, label, to]) => (
          <li key={label[0]} className="border-b border-white/8 last:border-0">
            <Link to={to} className="flex items-center gap-3.5 py-2.5 text-[#E3E8EE] hover:text-[#F5D27A]">
              <Icon className="h-6 w-6 shrink-0 text-white" aria-hidden="true" />
              <strong className="min-w-[52px] text-lg tabular-nums text-white">{count === undefined ? '…' : n(count)}</strong> {say(label)}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ReliefPanel({ goTo }: { goTo: (tab: string) => void }) {
  const ar = useLang().lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  return (
    <Panel
      title={say(['Charity & Relief', 'الإغاثة والخير'])}
      icon={HandHeart}
      right={
        <button type="button" onClick={() => goTo('relief')} className="inline-flex items-center gap-1 text-sm text-[#E3E8EE] hover:text-[#F5D27A]">
          {say(['View All', 'عرض الكل'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      }
    >
      <div data-no-translate className="flex gap-3">
        <img src={charity} alt="" loading="lazy" className="h-24 w-28 shrink-0 rounded-xl border border-white/15 object-cover" />
        <div className="min-w-0">
          <h3 className="font-semibold text-white">{say(RELIEF[0].name)}</h3>
          <p className="line-clamp-3 text-[13px] leading-relaxed text-[#C8D2DC]">{say(RELIEF[0].about)}</p>
        </div>
      </div>
      <a data-no-translate href={RELIEF[0].url} {...out} className={`mt-3 flex h-10 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-bold ${GREEN}`}>
        {say(['Give on their site', 'تبرّع في موقعهم'])} <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    </Panel>
  );
}

export function WorldPanel() {
  const ar = useLang().lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const facts: [Two, Two][] = [
    [['2.0 billion', '2.0 مليار'], ['Muslims (2020)', 'مسلم (2020)']],
    [['26%', '26%'], ["of the world's people", 'من سكان العالم']],
    [['+21%', '+21%'], ['since 2010', 'منذ 2010']],
  ];
  return (
    <Panel title={say(['Muslims Around the World', 'المسلمون حول العالم'])} icon={Globe}>
      <div data-no-translate>
        <img src={world} alt="" loading="lazy" className="w-full rounded-xl" />
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          {facts.map(([a, b]) => (
            <div key={b[0]} className="flex flex-col-reverse rounded-xl border border-white/10 bg-white/[0.04] px-1 py-2">
              <dt className="text-xs text-[#C8D2DC]">{say(b)}</dt>
              <dd className="font-bold tabular-nums text-white">{say(a)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-[#9FB0C2]">
          {say(['Source:', 'المصدر:'])}{' '}
          <a href="https://www.pewresearch.org/religion/2025/06/09/muslim-population-change/" {...out} className="text-[#E9C46A] hover:underline">
            Pew Research Center, 2025
          </a>
        </p>
      </div>
    </Panel>
  );
}

function OrgList({ list, action }: { list: Org[]; action: Two }) {
  const ar = useLang().lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  return (
    <ul data-no-translate className="grid gap-3 sm:grid-cols-2">
      {list.map((o) => (
        <li key={o.url} className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <h3 className="text-[17px] font-semibold leading-snug text-white">{say(o.name)}</h3>
          <p className="mb-3 mt-1 flex-1 text-sm leading-relaxed text-[#C8D2DC]">{say(o.about)}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span dir="ltr" className="text-xs text-[#9FB0C2]">{new URL(o.url).hostname.replace('www.', '')}</span>
            <a href={o.url} {...out} aria-label={`${say(action)}: ${say(o.name)}`} className={`inline-flex h-9 items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${GREEN}`}>
              {say(action)} <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ReliefList({ news }: { news: NewsData | null | undefined }) {
  const ar = useLang().lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const stories = (news?.items ?? []).filter((i) => i.cat === 'relief').slice(0, 5);
  return (
    <>
      <Panel title={say(['Charity & Relief', 'الإغاثة والخير'])} icon={HandHeart} className={stories.length ? '' : 'flex-1'}>
        <p data-no-translate className="mb-4 text-sm leading-relaxed text-[#D5DCE6]">
          {say([
            'Quran Studio does not collect money for these organisations. These links open each organisation’s own site. A place in this list is not a recommendation: please check an organisation, and the rules of your country, before you give.',
            'لا يجمع Quran Studio أي أموال لهذه الجهات. تفتح هذه الروابط الموقع الرسمي لكل جهة. وجود الجهة هنا ليس توصية: تحقّق منها ومن أنظمة بلدك قبل التبرع.',
          ])}
        </p>
        <OrgList list={RELIEF} action={['Open site', 'افتح الموقع']} />
      </Panel>
      {stories.length > 0 && (
        <Panel title={say(['Relief News', 'أخبار الإغاثة'])} icon={Newspaper} className="flex-1">
          <ul data-no-translate>
            {stories.map((i) => (
              <li key={i.url} className="border-b border-white/8 py-2.5 last:border-0">
                <a href={i.url} {...out} className="text-white hover:text-[#F5D27A]">
                  <span dir="auto" className="block text-start font-medium">{i.title}</span>
                  <span className="text-xs text-[#B6C2CE]">
                    {news?.sources.find((s) => s.key === i.src)?.name} • {ago(i.at, ar)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

export function OrgsList() {
  const ar = useLang().lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  return (
    <Panel title={say(['Organizations', 'منظمات ومؤسسات'])} icon={Building2} className="flex-1">
      <p data-no-translate className="mb-4 text-sm leading-relaxed text-[#D5DCE6]">
        {say(['International bodies and institutes of the Muslim world, with links to their official sites.', 'هيئات ومعاهد دولية في العالم الإسلامي مع روابط مواقعها الرسمية.'])}
      </p>
      <OrgList list={ORGS} action={['Visit site', 'زيارة الموقع']} />
    </Panel>
  );
}
