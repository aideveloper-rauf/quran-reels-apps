/**
 * Daily Islamic Newsletter (design: emerald, ivory and gold). Today's issue at /daily-newsletter,
 * every earlier one at /daily-newsletter/YYYY-MM-DD, the archive, share, print / save as PDF and
 * the subscription form. The issue is made every morning by the server from Quran Studio's own
 * sources; this page only shows it.
 */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BookOpen, CalendarDays, Clock, Copy, ExternalLink, HandHeart, Mail, MapPin, Moon, Newspaper, PlayCircle, Printer, ScrollText, Share2, Sparkles, Sun, Sunrise, Sunset,
  type LucideIcon,
} from 'lucide-react';
import { PageShell } from '../components/site/PageKit.tsx';
import { apiRequest } from '../services/api.ts';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import { CITIES } from './UmmahPage.tsx';

/** The newsletter's languages (more than the site's own menu). */
const NL_LANGS: [string, string][] = [
  ['en', 'English'], ['ar', 'العربية'], ['ur', 'اردو'], ['ta', 'தமிழ்'], ['hi', 'हिन्दी'], ['bn', 'বাংলা'], ['si', 'සිංහල'],
  ['id', 'Bahasa Indonesia'], ['ms', 'Bahasa Melayu'], ['tr', 'Türkçe'], ['fr', 'Français'], ['es', 'Español'], ['de', 'Deutsch'], ['ru', 'Русский'],
];
const ZONES: Record<string, [zone: string, country: string]> = {
  Makkah: ['Asia/Riyadh', 'SA'], Madinah: ['Asia/Riyadh', 'SA'], Doha: ['Asia/Qatar', 'QA'], Colombo: ['Asia/Colombo', 'LK'], Dubai: ['Asia/Dubai', 'AE'],
  Riyadh: ['Asia/Riyadh', 'SA'], Cairo: ['Africa/Cairo', 'EG'], Istanbul: ['Europe/Istanbul', 'TR'], Karachi: ['Asia/Karachi', 'PK'], Dhaka: ['Asia/Dhaka', 'BD'],
  Jakarta: ['Asia/Jakarta', 'ID'], 'Kuala Lumpur': ['Asia/Kuala_Lumpur', 'MY'], London: ['Europe/London', 'GB'], 'New York': ['America/New_York', 'US'],
  Toronto: ['America/Toronto', 'CA'], Sydney: ['Australia/Sydney', 'AU'],
};

interface Source { name: string; url: string }
type Section<T> = { ok: true; data: T; source: Source } | { ok: false; message: string };
interface Issue {
  date: string;
  content: {
    date: string;
    weekday: string;
    longDate: string;
    hijri: string;
    lang: string;
    dir: 'ltr' | 'rtl';
    labels: Record<string, string>;
    surahLabel: string;
    english: Record<'hadith' | 'dua' | 'dhikr' | 'news' | 'talk', boolean>;
    prayerTimes: { key: string; name: string; time: string }[];
    greeting: { arabic: string; english: string; intro: string };
    ayah: Section<{ surah: number; ayah: number; surahAr: string; surahName: string; surahMeaning: string; arabic: string; translation: string; translator: string; link: string }>;
    hadith: Section<{ title: string; arabic: string; english: string; attribution: string; grade: string; link: string; sourceLink: string }>;
    dua: Section<{ title: string; arabic: string; transliteration: string; translation: string; reference: string; repeat: number; link: string }>;
    dhikr: Section<{ chapter: string; reference?: string; arabic: string; transliteration: string; translation: string; repeat: number; link: string }>;
    news: Section<{ items: { title: string; text: string; source: string; at: string; url: string; category: string; picture: string }[]; link: string }>;
    prayer: Section<{ city: string; date: string; method: string; times: Record<'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', string>; link: string }>;
    talk: Section<{ id: string; title: string; speaker: string; text: string; date: string; thumb: string; link: string }>;
  };
}
interface ArchiveItem { date: string; hijri: string; ayah: string; surah: string }

const EMERALD = 'bg-gradient-to-r from-[#073D27] to-[#0B5D3B]';
const BTN = 'inline-flex items-center justify-center gap-2 rounded-full bg-[#0B5D3B] px-5 py-2 text-[14.5px] font-semibold text-white shadow-sm hover:bg-[#073D27] print:hidden';
const AR = 'font-quran text-[#073D27]';
/** Links in an issue are absolute (they are also used in the email); on the site they stay inside the app. */
const local = (u: string) => u.replace(/^https:\/\/quranstudio\.org/, '');

const PRAYER_ICONS: Record<string, LucideIcon> = { fajr: Sunrise, sunrise: Sun, dhuhr: Sun, asr: Sun, maghrib: Sunset, isha: Moon };

export function NewsletterPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { date } = useParams();
  const [params, setParams] = useSearchParams();
  const site = useLang();
  const asked = params.get('nl');
  const lang = NL_LANGS.some(([c]) => c === asked) ? asked! : site.lang;
  const [issue, setIssue] = useState<Issue | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let off = false;
    setIssue(null);
    setError(null);
    apiRequest<{ issue: Issue | null }>(`${date ? `/newsletter/issue/${encodeURIComponent(date)}` : '/newsletter/latest'}?lang=${lang}`)
      .then((r) => !off && (r.issue ? setIssue(r.issue) : setError('The first newsletter has not been published yet. Please come back tomorrow morning.')))
      .catch((e: unknown) => !off && setError(e instanceof Error ? e.message : 'The newsletter could not be loaded.'));
    return () => {
      off = true;
    };
  }, [date, lang]);

  useEffect(() => {
    const c = issue?.content;
    setPageSeo({
      title: c ? `Daily Islamic Newsletter — ${c.longDate}` : 'Daily Islamic Newsletter',
      description: c?.ayah.ok ? `“${c.ayah.data.translation}” — Quran ${c.ayah.data.surah}:${c.ayah.data.ayah}. Today's ayah, hadith, dua, adhkar, Islamic news and prayer times from Quran Studio.` : 'Every morning: the Quran ayah, hadith, dua and adhkar of the day, Islamic news and prayer times from Quran Studio.',
      path: date ? `/daily-newsletter/${date}` : '/daily-newsletter',
    });
  }, [issue, date]);

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <style>{`@media print{body{background:#fff!important}header,footer,nav,.qs-noprint{display:none!important}main{padding:0!important}.qs-paper{box-shadow:none!important;border:0!important;margin:0!important;max-width:none!important}}`}</style>
      <div className="bg-[#EDE5D3] px-2 py-5 text-[#1E2A23] sm:px-4 sm:py-8 print:bg-white print:p-0">
        <Notices params={params} />
        <Toolbar
          issue={issue}
          lang={lang}
          onLang={(code) => {
            const next = new URLSearchParams(params);
            next.set('nl', code);
            setParams(next, { replace: true });
          }}
        />
        {issue ? <Paper issue={issue} /> : <div className="mx-auto max-w-[1100px] rounded-3xl bg-[#FBF7EE] p-10 text-center text-[16px] text-[#5B6B62]">{error ?? 'Loading today’s newsletter…'}</div>}
        <div className="qs-noprint mx-auto mt-6 grid max-w-[1100px] gap-5 lg:grid-cols-[1fr_380px]">
          <Archive current={issue?.date} />
          <Subscribe lang={lang} />
        </div>
      </div>
    </PageShell>
  );
}

/** Language and city of the reader who opened the link in their own email. */
function Preferences({ s, t }: { s: string; t: string }) {
  const [state, setState] = useState<{ lang: string; city: string | null } | null>(null);
  const [city, setCity] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    apiRequest<{ lang: string; city: string | null }>(`/newsletter/preferences?${new URLSearchParams({ s, t })}`)
      .then(setState)
      .catch((e: unknown) => setMsg({ ok: false, text: e instanceof Error ? e.message : 'Please try again.' }));
  }, [s, t]);
  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      let place: object | undefined;
      if (city === 'here') {
        const w = await apiRequest<{ lat: number | null; lng: number | null; city: string | null; country: string | null }>('/where');
        if (w.lat == null || !w.city) throw new Error('Your city could not be found. Please choose one from the list.');
        place = { ...w, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      } else if (city) {
        const c = CITIES.find((x) => x.name === city)!;
        place = { lat: c.lat, lng: c.lng, city: c.name, country: ZONES[city][1], timezone: ZONES[city][0] };
      }
      await apiRequest('/newsletter/preferences', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s, t, lang: state!.lang, place }) });
      setMsg({ ok: true, text: 'Saved. Your next newsletter will use these choices.' });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Please try again.' });
    }
  }
  const field = 'mt-1 h-11 w-full rounded-xl border border-[#E7DCC0] bg-white px-3 text-[15px] text-[#1E2A23]';
  return (
    <form onSubmit={(e) => void save(e)} className="qs-noprint mx-auto mb-4 max-w-[1100px] rounded-2xl border border-[#E7DCC0] bg-[#FFFDF7] p-5">
      <h2 className="font-display text-[20px] font-semibold text-[#073D27]">Your newsletter</h2>
      {state && (
        <div className="mt-3 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="text-[14px] text-[#5B6B62]">
            Language
            <select value={state.lang} onChange={(e) => setState({ ...state, lang: e.target.value })} className={field}>
              {NL_LANGS.map(([c, name]) => <option key={c} value={c}>{name}</option>)}
            </select>
          </label>
          <label className="text-[14px] text-[#5B6B62]">
            City for prayer times
            <select value={city} onChange={(e) => setCity(e.target.value)} className={field}>
              <option value="">{state.city ?? 'Doha'}</option>
              <option value="here">Where I am now</option>
              {CITIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </label>
          <button type="submit" className={`${BTN} h-11`}>Save</button>
        </div>
      )}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-3 text-[14.5px] ${msg.ok ? 'text-[#0B5D3B]' : 'text-[#92400E]'}`}>{msg.text}</p>}
    </form>
  );
}

function Notices({ params }: { params: URLSearchParams }) {
  const [unsub, setUnsub] = useState<'ask' | 'done' | 'bad' | null>(params.get('unsubscribe') ? 'ask' : null);
  const subscribed = params.get('subscribed');
  async function doUnsub() {
    try {
      await apiRequest('/newsletter/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: params.get('s'), t: params.get('t') }) });
      setUnsub('done');
    } catch {
      setUnsub('bad');
    }
  }
  const box = 'qs-noprint mx-auto mb-4 max-w-[1100px] rounded-2xl border px-5 py-4 text-[15px]';
  return (
    <>
      {params.get('prefs') && <Preferences s={params.get('s') ?? ''} t={params.get('t') ?? ''} />}
      {subscribed === '1' && <p role="status" className={`${box} border-[#0B5D3B]/30 bg-[#E6F2EA] text-[#073D27]`}>Your subscription is confirmed. The newsletter arrives every morning, in sha Allah.</p>}
      {subscribed === 'invalid' && <p role="alert" className={`${box} border-[#B45309]/30 bg-[#FEF3C7] text-[#78350F]`}>That confirmation link is not valid or has expired. Please subscribe again below.</p>}
      {unsub === 'ask' && (
        <div className={`${box} flex flex-wrap items-center gap-3 border-[#E7DCC0] bg-[#FFFDF7]`}>
          <span className="flex-1">Do you want to stop receiving the Daily Islamic Newsletter?</span>
          <button type="button" onClick={() => void doUnsub()} className={BTN}>Unsubscribe</button>
        </div>
      )}
      {unsub === 'done' && <p role="status" className={`${box} border-[#0B5D3B]/30 bg-[#E6F2EA] text-[#073D27]`}>You are unsubscribed. You will not receive the newsletter again.</p>}
      {unsub === 'bad' && <p role="alert" className={`${box} border-[#B45309]/30 bg-[#FEF3C7] text-[#78350F]`}>This unsubscribe link is not valid. Use the link in your latest newsletter email.</p>}
    </>
  );
}

function Toolbar({ issue, lang, onLang }: { issue: Issue | null; lang: string; onLang: (code: string) => void }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const url = issue ? `https://quranstudio.org/daily-newsletter/${issue.date}${lang === 'en' ? '' : `?nl=${lang}`}` : 'https://quranstudio.org/daily-newsletter';
  const title = issue ? `Quran Studio Daily — ${issue.content.longDate}` : 'Quran Studio Daily Islamic Newsletter';
  async function share() {
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }
  const enc = encodeURIComponent;
  const social = [
    ['WhatsApp', `https://wa.me/?text=${enc(`${title} ${url}`)}`],
    ['Telegram', `https://t.me/share/url?url=${enc(url)}&text=${enc(title)}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`],
    ['X', `https://x.com/intent/post?url=${enc(url)}&text=${enc(title)}`],
  ];
  const tool = 'inline-flex h-10 items-center gap-2 rounded-full border border-[#C9A24B]/50 bg-[#FFFDF7] px-4 text-[14px] font-semibold text-[#073D27] hover:border-[#0B5D3B]';
  return (
    <div className="qs-noprint mx-auto mb-4 flex max-w-[1100px] flex-wrap items-center gap-2">
      <h1 className="me-auto flex items-center gap-2 text-[20px] font-bold text-[#073D27]">
        <Mail className="h-5 w-5 text-[#C9A24B]" aria-hidden="true" /> Daily Islamic Newsletter
      </h1>
      <label className={`${tool} cursor-pointer`}>
        <CalendarDays className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Open the newsletter of a date</span>
        <input
          type="date"
          max={new Date().toISOString().slice(0, 10)}
          min="2026-12-20"
          value={issue?.date ?? ''}
          onChange={(e) => e.target.value && navigate(`/daily-newsletter/${e.target.value}?nl=${lang}`)}
          className="w-[8.6rem] bg-transparent outline-none"
        />
      </label>
      <select value={lang} onChange={(e) => onLang(e.target.value)} aria-label="Newsletter language" data-no-translate className={tool}>
        {NL_LANGS.map(([c, name]) => <option key={c} value={c}>{name}</option>)}
      </select>
      <button type="button" onClick={() => void share()} className={tool}>
        {copied ? <Copy className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />} {copied ? 'Link copied' : 'Share'}
      </button>
      <button type="button" onClick={() => window.print()} className={tool} title="Print, or choose “Save as PDF” in the print window">
        <Printer className="h-4 w-4" aria-hidden="true" /> Print / PDF
      </button>
      <div className="flex w-full flex-wrap gap-2 sm:w-auto">
        {social.map(([name, href]) => (
          <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#073D27] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#0B5D3B]">
            {name}
          </a>
        ))}
      </div>
    </div>
  );
}

function Card({ icon: Icon, title, image, children, className = '' }: { icon: LucideIcon; title: string; image?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`relative overflow-hidden rounded-2xl border border-[#E7DCC0] bg-[#FFFDF7] shadow-[0_6px_18px_rgba(7,61,39,0.08)] ${className}`}>
      <h2 className={`${EMERALD} flex items-center gap-2.5 px-4 py-2.5 font-display text-[19px] font-semibold text-white`}>
        <Icon className="h-5 w-5 text-[#E3C77A]" aria-hidden="true" /> {title}
      </h2>
      {image && <img src={image} alt="" aria-hidden="true" className="pointer-events-none absolute bottom-0 end-0 h-[62%] w-[42%] object-cover opacity-[0.16] [mask-image:linear-gradient(to_left,black,transparent)] rtl:[mask-image:linear-gradient(to_right,black,transparent)] print:hidden" />}
      <div className="relative px-5 pb-5 pt-4 text-center">{children}</div>
    </section>
  );
}

const Missing = ({ s }: { s: { ok: false; message: string } }) => <p className="py-6 text-[15px] italic text-[#5B6B62]">{s.message}</p>;
const Pill = ({ children }: { children: ReactNode }) => <span className="mt-2 inline-block rounded-full bg-[#F3E7C6] px-3 py-1 text-[13.5px] text-[#1E2A23]">{children}</span>;
const Go = ({ to, children }: { to: string; children: ReactNode }) => (
  <p className="mt-4">
    <Link to={local(to)} className={BTN}>
      {children} <span aria-hidden="true" className="rtl:-scale-x-100">→</span>
    </Link>
  </p>
);
/** Marks a text that has no published translation in the chosen language yet. */
const En = ({ on }: { on: boolean }) => (on ? <p className="text-[12.5px] text-[#5B6B62]">(English)</p> : null);

function Paper({ issue }: { issue: Issue }) {
  const c = issue.content;
  const L = c.labels;
  return (
    <article data-no-translate lang={c.lang} dir={c.dir} className="qs-paper mx-auto max-w-[1100px] overflow-hidden rounded-3xl border border-[#E7DCC0] bg-[#FBF7EE] bg-[radial-gradient(circle_at_1px_1px,rgba(201,162,75,0.13)_1px,transparent_0)] bg-[length:26px_26px] shadow-[0_18px_50px_rgba(7,61,39,0.18)]">
      <header className="relative min-h-[190px] overflow-hidden bg-[#073D27] sm:min-h-[220px]">
        <img src="/newsletter/header.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[70%_50%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#073D27] via-[#073D27]/85 to-[#073D27]/5 rtl:bg-gradient-to-l" />
        <div className="relative flex flex-col gap-2 px-6 py-7 sm:flex-row sm:items-center sm:gap-7 sm:px-9">
          <div>
            <img src="/newsletter/logo.png" alt="Quran Studio" width={240} height={78} className="h-auto w-[200px] sm:w-[240px]" />
            <p className="mt-1 font-display text-[18px] font-semibold text-[#E3C77A]">{L.title}</p>
          </div>
          <p className="max-w-[260px] border-[#C9A24B]/60 text-[15px] leading-snug text-[#F4EEDD] sm:border-s sm:ps-6">{L.tagline}</p>
        </div>
      </header>

      <div className="relative grid justify-items-center gap-4 px-5 pb-2 pt-6 text-center md:px-8">
        <div>
          <p dir="rtl" lang="ar" className={`${AR} text-[30px] leading-[1.7] sm:text-[38px]`}>{c.greeting.arabic}</p>
          {c.greeting.english && <p dir="ltr" className="font-display text-[18px] font-semibold">{c.greeting.english}</p>}
          <p className="mx-auto mt-2 max-w-[640px] text-[15px] leading-relaxed text-[#5B6B62]">{c.greeting.intro}</p>
        </div>
        <div className={`${EMERALD} rounded-2xl px-8 py-3 text-center text-white shadow-md`}>
          <p className="flex items-center justify-center gap-2 text-[15px] text-[#DDEBE2]"><CalendarDays className="h-4 w-4 text-[#E3C77A]" aria-hidden="true" /> {c.weekday}</p>
          <p className="font-display text-[24px] font-semibold">{c.longDate}</p>
          {c.hijri && <p className="text-[14px] text-[#E3C77A]">{c.hijri}</p>}
        </div>
      </div>

      <div className="grid gap-5 p-4 sm:p-6 md:grid-cols-2">
        <Card icon={BookOpen} title={L.ayah} image="/newsletter/quran.jpg">
          {c.ayah.ok ? (
            <>
              <p dir="rtl" lang="ar" className={`${AR} text-[28px] leading-[2] sm:text-[32px]`}>
                {c.ayah.data.arabic} <span className="text-[#C9A24B]">﴿{c.ayah.data.ayah.toLocaleString('ar-EG')}﴾</span>
              </p>
              {c.ayah.data.translation && <p className="mt-2 font-display text-[17px] leading-relaxed">“{c.ayah.data.translation}”</p>}
              <Pill>{c.surahLabel} ({c.ayah.data.surah}:{c.ayah.data.ayah})</Pill>
              {c.ayah.data.translator && <p className="mt-1 text-[12.5px] text-[#5B6B62]">{c.ayah.data.translator}</p>}
              <Go to={c.ayah.data.link}>{L.read}</Go>
            </>
          ) : <Missing s={c.ayah} />}
        </Card>
        <Card icon={ScrollText} title={L.hadith}>
          {c.hadith.ok ? (
            <>
              <p dir="rtl" lang="ar" className={`${AR} text-[21px] leading-[1.9]`}>{c.hadith.data.arabic}</p>
              <En on={c.english.hadith} />
              {c.hadith.data.english && <p dir={c.english.hadith ? 'ltr' : undefined} className="mt-2 text-[15.5px] leading-relaxed">{c.hadith.data.english}</p>}
              <Pill>{c.hadith.data.attribution}</Pill>
              {c.lang === 'en' && c.hadith.data.title && <p className="mt-1 text-[12.5px] text-[#5B6B62]">{c.hadith.data.title}</p>}
              <Go to={c.hadith.data.link}>{L.moreHadith}</Go>
            </>
          ) : <Missing s={c.hadith} />}
        </Card>
        <Card icon={HandHeart} title={L.dua} image="/newsletter/arches.jpg">
          {c.dua.ok ? (
            <>
              <p dir="rtl" lang="ar" className={`${AR} text-[24px] leading-[1.9]`}>{c.dua.data.arabic}</p>
              {c.dua.data.transliteration && <p className="mt-1 text-[14.5px] italic text-[#5B6B62]">{c.dua.data.transliteration}</p>}
              <En on={c.english.dua} />
              {c.dua.data.translation && <p dir="ltr" className="mt-2 font-display text-[16.5px] leading-relaxed">“{c.dua.data.translation}”</p>}
              <Pill>{c.dua.data.reference}</Pill>
              <Go to={c.dua.data.link}>{L.moreDuas}</Go>
            </>
          ) : <Missing s={c.dua} />}
        </Card>
        <Card icon={Sparkles} title={L.dhikr} image="/newsletter/night.jpg">
          {c.dhikr.ok ? (
            <>
              <p dir="rtl" lang="ar" className={`${AR} text-[24px] leading-[1.9]`}>{c.dhikr.data.arabic}</p>
              {c.dhikr.data.transliteration && <p className="mt-1 text-[14.5px] italic text-[#5B6B62]">{c.dhikr.data.transliteration}</p>}
              <En on={c.english.dhikr} />
              {c.dhikr.data.translation && <p dir="ltr" className="mt-2 font-display text-[16.5px] leading-relaxed">“{c.dhikr.data.translation}”</p>}
              {c.dhikr.data.repeat > 1 && <p className="mt-2"><span className="rounded-full bg-[#0B5D3B] px-4 py-1 text-[14px] font-semibold text-white">{L.repeat.replace('{n}', String(c.dhikr.data.repeat))}</span></p>}
              {c.dhikr.data.reference && <Pill>{c.dhikr.data.reference}</Pill>}
              <p className="mt-1 text-[12.5px] text-[#5B6B62]">{c.lang === 'ar' ? 'حصن المسلم' : 'Hisn al-Muslim'} · {c.dhikr.data.chapter}</p>
              <Go to={c.dhikr.data.link}>{L.viewAdhkar}</Go>
            </>
          ) : <Missing s={c.dhikr} />}
        </Card>

        <Card icon={Newspaper} title={L.news} className="md:row-span-2">
          {c.news.ok ? (
            <>
              <En on={c.english.news} />
              <ul dir={c.english.news ? 'ltr' : undefined} className="divide-y divide-[#EFE6CF] text-start">
                {c.news.data.items.map((n) => (
                  <li key={n.url}>
                    <a href={n.url} target="_blank" rel="noopener noreferrer" className="group flex gap-3 py-3">
                      <img src={n.picture} alt="" width={120} height={80} className="h-[80px] w-[120px] shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0">
                        <span className="line-clamp-2 font-display text-[16.5px] font-semibold leading-snug text-[#073D27] group-hover:underline">{n.title}</span>
                        <span className="mt-1 line-clamp-2 text-[13.5px] text-[#5B6B62]">{n.text}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[12.5px] text-[#9A7B2F]">
                          {c.lang === 'en' && `${n.category} · `}{n.source} · {new Date(n.at).toLocaleDateString(c.lang === 'en' ? 'en-GB' : c.lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Qatar' })}
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              <Go to={c.news.data.link}>{L.allNews}</Go>
            </>
          ) : <Missing s={c.news} />}
        </Card>
        <Card icon={Clock} title={L.prayer}>
          {c.prayer.ok ? (
            <>
              <p className="-mt-1 mb-2 flex items-center justify-center gap-1.5 text-[14px] text-[#5B6B62]"><MapPin className="h-4 w-4 text-[#C9A24B]" aria-hidden="true" /> {c.prayer.data.city}</p>
              <ul className="grid grid-cols-3 gap-y-3 sm:grid-cols-6">
                {c.prayerTimes.map(({ key, name, time }) => ({ key, name, time, Icon: PRAYER_ICONS[key] })).map(({ key, name, time, Icon }) => (
                  <li key={key} className="flex flex-col items-center gap-0.5 sm:border-s sm:border-[#EFE6CF] sm:first:border-s-0">
                    <Icon className="h-6 w-6 text-[#C9A24B]" aria-hidden="true" />
                    <span className="text-[14.5px] font-semibold text-[#073D27]">{name}</span>
                    <span className="whitespace-nowrap text-[14px] tabular-nums">{time}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12.5px] text-[#5B6B62]">{c.prayer.data.method} · {L.mosqueNote}</p>
            </>
          ) : <Missing s={c.prayer} />}
        </Card>
        <Card icon={PlayCircle} title={L.talk}>
          {c.talk.ok ? (
            <div className="grid items-center gap-4 text-start sm:grid-cols-[46%_1fr]">
              <Link to={local(c.talk.data.link)} className="relative block overflow-hidden rounded-xl">
                <img src={`/api/v1/media/v/${c.talk.data.id}.jpg`} alt="" className="aspect-video w-full object-cover" />
                <PlayCircle className="absolute inset-0 m-auto h-14 w-14 text-white/90 drop-shadow" aria-hidden="true" />
              </Link>
              <div>
                <En on={c.english.talk} />
                <p className="line-clamp-3 font-display text-[17px] font-semibold leading-snug text-[#073D27]">{c.talk.data.title}</p>
                <p className="mt-1 text-[14px] text-[#5B6B62]">{c.talk.data.speaker}</p>
                <div className="mt-3">
                  <Link to={local(c.talk.data.link)} className={BTN}>{L.watch} <span aria-hidden="true" className="rtl:-scale-x-100">→</span></Link>
                </div>
              </div>
            </div>
          ) : <Missing s={c.talk} />}
        </Card>
      </div>

      <footer className="bg-[#073D27] px-6 py-7 text-center text-[#E9F3EC]">
        <p className="font-display text-[24px] font-semibold text-[#E3C77A]">{L.bless}</p>
        <p className="mx-auto mt-1 max-w-[560px] text-[15px]">{L.ameen}</p>
        <p dir="ltr" className="mx-auto mt-4 max-w-[760px] text-[12.5px] leading-relaxed text-[#9FB8A9]">
          Sources: Quran text from our verified Uthmani edition{c.ayah.ok && c.ayah.data.translator ? `, translation: ${c.ayah.data.translator}` : ''} · Hadith from {c.hadith.ok ? <a className="underline" href={c.hadith.data.sourceLink} target="_blank" rel="noopener noreferrer">HadeethEnc.com</a> : 'HadeethEnc.com'} · Duas from UmmahAPI · Adhkar from Hisn al-Muslim · Prayer times calculated for Doha · News headlines link to their publishers.
        </p>
      </footer>
    </article>
  );
}

function Archive({ current }: { current?: string }) {
  const site = useLang();
  const [month, setMonth] = useState('');
  const [items, setItems] = useState<ArchiveItem[] | null>(null);
  useEffect(() => {
    let off = false;
    apiRequest<{ items: ArchiveItem[] }>(`/newsletter/archive${month ? `?month=${month}` : ''}`)
      .then((r) => !off && setItems(r.items))
      .catch(() => !off && setItems([]));
    return () => {
      off = true;
    };
  }, [month]);
  return (
    <section className="rounded-3xl border border-[#E7DCC0] bg-[#FFFDF7] p-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="me-auto font-display text-[20px] font-semibold text-[#073D27]">Newsletter Archive</h2>
        <label className="flex items-center gap-2 text-[14px] text-[#5B6B62]">
          Month
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-full border border-[#E7DCC0] bg-white px-3 text-[#1E2A23]" />
        </label>
      </div>
      {items === null ? (
        <p className="text-[#5B6B62]">Loading…</p>
      ) : items.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((i) => (
            <li key={i.date}>
              <Link to={`/daily-newsletter/${i.date}`} className={`block rounded-xl border px-4 py-3 hover:border-[#0B5D3B] ${i.date === current ? 'border-[#0B5D3B] bg-[#E6F2EA]' : 'border-[#EFE6CF] bg-white'}`}>
                <span className="block text-[15px] font-semibold text-[#073D27]">
                  {new Date(`${i.date}T12:00:00Z`).toLocaleDateString(site.lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
                </span>
                {i.hijri && <span className="block text-[12.5px] text-[#9A7B2F]">{i.hijri}</span>}
                {i.ayah && <span className="mt-1 line-clamp-2 block text-[13.5px] text-[#5B6B62]">“{i.ayah}” {i.surah && `— ${i.surah}`}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[#5B6B62]">No newsletters {month ? 'in that month' : 'yet'}.</p>
      )}
    </section>
  );
}

function Subscribe({ lang }: { lang: string }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await apiRequest<{ message: string }>('/newsletter/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, lang }) });
      setMsg({ ok: true, text: r.message });
      setEmail('');
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Please try again.' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={`${EMERALD} rounded-3xl p-6 text-white`}>
      <h2 className="flex items-center gap-2 font-display text-[21px] font-semibold"><Mail className="h-5 w-5 text-[#E3C77A]" aria-hidden="true" /> Get it every morning</h2>
      <p className="mt-1 text-[14.5px] text-[#DDEBE2]">One email a day, in the language you choose above and with your city’s prayer times: the Quran ayah, hadith, dua and adhkar of the day, Islamic news and prayer times. Unsubscribe any time with one tap.</p>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-2 sm:flex-row lg:flex-col">
        <label htmlFor="nl-email" className="sr-only">Email address</label>
        <input id="nl-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" className="h-11 min-h-[44px] min-w-0 flex-1 rounded-full border border-white/30 lg:flex-none bg-white px-4 text-[15px] text-[#1E2A23] outline-none focus:border-[#E3C77A]" />
        <button type="submit" disabled={busy} className="h-11 rounded-full bg-[#C9A24B] px-6 text-[15px] font-bold text-[#073D27] hover:bg-[#E3C77A] disabled:opacity-60">{busy ? 'Please wait…' : 'Subscribe'}</button>
      </form>
      {msg && <p role="status" className={`mt-3 text-[14px] ${msg.ok ? 'text-[#E3C77A]' : 'text-[#FECACA]'}`}>{msg.text}</p>}
      <p className="mt-3 text-[12.5px] text-[#9FB8A9]">Members receive it automatically. Every email has a link to change the language or city, or to unsubscribe.</p>
    </section>
  );
}
