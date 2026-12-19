/** Content Management (design "Quran Studio Content Dashboard"): every section, the Quran, editions, templates and Ummah moderation. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen, BookOpenText, Check, ChevronLeft, ChevronRight, Eye, EyeOff, ExternalLink, Flag, FolderOpen, Hand, HandHeart, Headphones, LayoutTemplate, Library, Mic, Music,
  Newspaper, Plus, Search, ShieldCheck, Sparkles, Trash2, Trophy, Users, Waves, X, type LucideIcon,
} from 'lucide-react';
import { apiRequest } from '../services/api.ts';
import { getSession } from '../site/session.ts';
import { BOOKS } from '../components/hadith/hadith.ts';
import { LESSONS as KIDS_LESSONS } from '../components/kids/kids.ts';
import { LESSONS as QIRAAT_LESSONS } from '../components/qiraat/qiraat.ts';
import { QUIZZES } from '../components/quiz/quiz.ts';
import { HISN_ID_BASE, QURANIC_ID_BASE, loadDuaLibrary } from '../components/duas/library.ts';
import { SITE, adminSend, ago, date, num, useAdmin, type Overview } from './data.ts';
import { BTN_GHOST, Banner, Empty, INPUT, Loading, PANEL, Panel, Pill } from './ui.tsx';
import { ADDABLE, Dialog, CompetitionsSection, DuasSection, HadithSection, KidsSection, ManzilSection, MediaSection, NewsSection, QiraatSection } from './ContentSections.tsx';

interface Surah { surahNumber: number; nameArabic: string; nameTransliteration: string; nameEnglish: string; revelationPlace: string; ayahCount: number }
interface Edition { id: string; code: string; name: string; reading: string; script_type: string; source_name: string; license_name: string; version: string; is_approved: number; is_active: number; created_at: string }
interface Tpl { id: string; name: string; category: string; aspectRatio: string; isActive: boolean; preview: string | null; look: string | null; font: string | null; credit: { author?: string; license?: string; source?: string } | null; projects: number }
interface Post { id: string; kind: string; topic: string; title: string; body: string; at: string; author: { name: string }; answers: number; likes: number }
interface Report { type: 'posts' | 'answers'; id: string; postId: string; title: string; body: string; author: { name: string }; reports: number; reasons: string[]; hidden: boolean; at: string }

const CAT: Record<string, string> = { cinematic_nature: 'Nature', sea_sky: 'Sea & Sky', dark_luxury: 'Night & Moon', gardens: 'Gardens', minimal_arabic: 'Minimal', mosque_architecture: 'Masjid', reflection_inspiration: 'Reflection' };
const auth = () => ({ Authorization: `Bearer ${getSession().token ?? ''}`, 'Content-Type': 'application/json' });
type Tab = 'quran' | 'editions' | 'templates' | 'ummah' | 'hadith' | 'duas' | 'adhkar' | 'manzil' | 'qiraat' | 'news' | 'talks' | 'nasheeds' | 'kids' | 'competitions';
/** The Quran tab's own sub-tabs (surahs, editions); every other tile is one screen. */
const QURAN_TABS = new Set<Tab>(['quran', 'editions', 'templates', 'ummah']);
const TABS: [Tab, string, LucideIcon][] = [
  ['quran', 'Surahs (114)', BookOpen],
  ['editions', 'Quran Editions', Library],
  ['templates', 'Video Templates', LayoutTemplate],
  ['ummah', 'Ummah Moderation', ShieldCheck],
];

/** Counts of the public sections, read from the same files and feeds the website uses. */
function useCounts() {
  const [c, setC] = useState<Record<string, number | null>>({});
  useEffect(() => {
    const set = (k: string, v: number | null) => setC((x) => ({ ...x, [k]: v }));
    const feed = (k: string) =>
      fetch(`/api/v1/content/${k}`)
        .then((r) => r.json() as Promise<{ data?: { items?: unknown[] } }>)
        .then((d) => set(k, d.data?.items?.length ?? null))
        .catch(() => set(k, null));
    ['news', 'talks', 'nasheeds'].forEach(feed);
    loadDuaLibrary()
      .then((l) => {
        set('duas', l.length);
        set('adhkar', l.filter((d) => d.id >= HISN_ID_BASE && d.id < QURANIC_ID_BASE).length);
      })
      .catch(() => {
        set('duas', null);
        set('adhkar', null);
      });
  }, []);
  return c;
}

export function ContentPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab | null) ?? 'quran';
  const overview = useAdmin<Overview>('/overview');
  const c = useCounts();
  const adding = params.get('add') === '1';
  const chooser = params.get('add') === 'choose' || (adding && !['duas', 'talks', 'nasheeds', 'news'].includes(tab));
  const doneAdding = useCallback(() => setParams({ tab }, { replace: true }), [setParams, tab]);
  const show = (v: number | null | undefined, unit: string) => (v == null ? '…' : `${num(v)} ${unit}`);
  const tiles: [LucideIcon, string, string, string, string][] = [
    [BookOpen, 'Quran', '114 Surahs', '?tab=quran', 'from-[#16A34A] to-[#14532D] border-[#4ADE80]/70'],
    [BookOpenText, 'Hadith', `${BOOKS.length} Collections`, '?tab=hadith', 'from-[#0E7490] to-[#164E63] border-[#22D3EE]/60'],
    [HandHeart, 'Duas', show(c.duas, 'Duas'), '?tab=duas', 'from-[#7C3AED] to-[#4C1D95] border-[#C084FC]/60'],
    [Hand, 'Adhkar', show(c.adhkar, 'Adhkar'), '?tab=adhkar', 'from-[#0F766E] to-[#134E4A] border-[#2DD4BF]/60'],
    [FolderOpen, 'Manzil', '1 Collection', '?tab=manzil', 'from-[#B45309] to-[#78350F] border-[#FBBF24]/60'],
    [Waves, "Qira'at", `${QIRAAT_LESSONS.length} Lessons`, '?tab=qiraat', 'from-[#1D4ED8] to-[#1E3A8A] border-[#60A5FA]/60'],
    [Newspaper, 'News', show(c.news, 'Articles'), '?tab=news', 'from-[#6D28D9] to-[#3B0764] border-[#A78BFA]/60'],
    [Mic, 'Talks', show(c.talks, 'Videos'), '?tab=talks', 'from-[#BE123C] to-[#4C0519] border-[#FB7185]/60'],
    [Music, 'Nasheeds', show(c.nasheeds, 'Audio'), '?tab=nasheeds', 'from-[#9D174D] to-[#500724] border-[#F472B6]/60'],
    [Sparkles, 'Kids', `${KIDS_LESSONS} Lessons`, '?tab=kids', 'from-[#047857] to-[#064E3B] border-[#34D399]/60'],
    [Trophy, 'Competitions', `${QUIZZES.length} Quizzes`, '?tab=competitions', 'from-[#A16207] to-[#713F12] border-[#FACC15]/60'],
    [Users, 'Ummah', overview.data ? `${num(overview.data.content.posts)} Posts` : '…', '?tab=ummah', 'from-[#4338CA] to-[#1E1B4B] border-[#818CF8]/60'],
  ];

  return (
    <>
      <Banner
        icon={FolderOpen}
        title="Content Management"
        sub="Every section of Quran Studio: what it holds, where it comes from, and what can be changed here."
        right={
          <button type="button" onClick={() => setParams({ tab, add: 'choose' }, { replace: true })} className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#FACC15]/60 bg-gradient-to-b from-[#F5C842] to-[#B8860B] px-5 text-[15px] font-bold text-[#1A1405] shadow-[0_0_18px_rgba(250,204,21,0.3)] hover:brightness-110">
            <Plus className="h-5 w-5" aria-hidden="true" /> Add Content
          </button>
        }
      />
      {chooser && (
        <Dialog title="What would you like to add?" onClose={doneAdding}>
          <div className="grid gap-3 sm:grid-cols-2">
            {ADDABLE.map(({ tab: t, label, text, icon: Icon }) => (
              <button key={t} type="button" onClick={() => setParams({ tab: t, add: '1' }, { replace: true })} className="flex items-start gap-3 rounded-xl border border-white/12 bg-white/[0.03] p-4 text-left hover:border-[#A78BFA] hover:bg-[#7C3AED]/15">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED]/25 text-[#C4B5FD]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[16px] font-semibold text-white">{label}</span>
                  <span className="block text-[13px] leading-snug text-[#9AA8C7]">{text}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-[12.5px] text-[#9AA8C7]">The Quran text, hadith and the built-in duas and adhkar come from verified sources and are not added here. Video templates are managed under Video Templates.</p>
        </Dialog>
      )}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 min-[1800px]:grid-cols-12">
        {tiles.map(([Icon, name, count, to, look]) => {
          const inside = to.startsWith('?');
          const active = inside && to === `?tab=${tab}`;
          const cls = `flex flex-col items-center justify-center rounded-2xl border bg-gradient-to-b px-2 py-2.5 text-center text-white transition hover:brightness-110 ${look} ${active ? 'ring-2 ring-[#4ADE80] shadow-[0_0_18px_rgba(34,197,94,0.45)]' : ''}`;
          const body = (
            <>
              <Icon className="h-7 w-7" aria-hidden="true" />
              <span className="mt-1 text-[16px] font-semibold leading-tight">{name}</span>
              <span className="text-[12.5px] text-white/85">{count}</span>
            </>
          );
          return inside ? (
            <button key={name} type="button" onClick={() => setParams({ tab: to.slice(5) }, { replace: true })} aria-pressed={active} className={cls}>
              {body}
            </button>
          ) : (
            <a key={name} href={to} target="_blank" rel="noreferrer" className={cls} title="Open on the website">
              {body}
            </a>
          );
        })}
      </div>
      <p className="rounded-xl border border-[#38BDF8]/30 bg-[#0C4A6E]/20 px-4 py-2.5 text-[13.5px] leading-relaxed text-[#BAE6FD]">
        Press a section to manage it here. The Quran text, hadith and the built-in duas and adhkar come from verified published sources and are not edited. You can add your own duas, talks,
        nasheeds and news articles, and hide items collected automatically.
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1" hidden={!QURAN_TABS.has(tab)}>
        {TABS.map(([t, label, Icon]) => (
          <Pill key={t} on={tab === t} onClick={() => setParams({ tab: t }, { replace: true })}>
            <span className="flex items-center gap-1.5">
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </span>
          </Pill>
        ))}
      </div>
      {tab === 'hadith' && <HadithSection />}
      {tab === 'duas' && <DuasSection startAdding={adding} onAdding={doneAdding} />}
      {tab === 'adhkar' && <DuasSection adhkar />}
      {tab === 'manzil' && <ManzilSection />}
      {tab === 'qiraat' && <QiraatSection />}
      {tab === 'news' && <NewsSection startAdding={adding} onAdding={doneAdding} />}
      {tab === 'talks' && <MediaSection kind="talks" startAdding={adding} onAdding={doneAdding} />}
      {tab === 'nasheeds' && <MediaSection kind="nasheeds" startAdding={adding} onAdding={doneAdding} />}
      {tab === 'kids' && <KidsSection />}
      {tab === 'competitions' && <CompetitionsSection />}
      {tab === 'quran' && <QuranTab />}
      {tab === 'editions' && <EditionsTab />}
      {tab === 'templates' && <TemplatesTab />}
      {tab === 'ummah' && <UmmahTab />}
    </>
  );
}

/* ---------------------------------- Quran ---------------------------------- */

function QuranTab() {
  const [list, setList] = useState<Surah[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [place, setPlace] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(1);
  useEffect(() => {
    fetch('/api/v1/quran/surahs')
      .then((r) => r.json() as Promise<{ surahs: Surah[] }>)
      .then((d) => setList(d.surahs))
      .catch(() => setError('Could not load the surahs.'));
  }, []);
  useEffect(() => setPage(0), [q, place]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (list ?? []).filter((s) => (!place || s.revelationPlace === place) && (!n || `${s.surahNumber} ${s.nameTransliteration} ${s.nameEnglish} ${s.nameArabic}`.toLowerCase().includes(n)));
  }, [list, q, place]);
  if (!list) return <Loading error={error} />;
  const PAGE = 12;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const s = list.find((x) => x.surahNumber === open) ?? list[0];
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_360px] 2xl:grid-cols-[1fr_420px]">
      <Panel icon={BookOpen} title="Quran Content" right={<a href={`${SITE}/quran`} target="_blank" rel="noreferrer" className={`${BTN_GHOST} h-9`}>Open the reader <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}>
        <div className="mb-3 flex flex-wrap gap-2">
          <label className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search surah by name or number…" aria-label="Search surahs" className={`${INPUT} w-full ps-9`} />
          </label>
          <select value={place} onChange={(e) => setPlace(e.target.value)} aria-label="Revelation" className={INPUT}>
            <option value="">Makki and Madani</option>
            <option value="makkah">Makki</option>
            <option value="madinah">Madani</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-[14.5px]">
            <thead>
              <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                {['#', 'Surah (Arabic)', 'Surah (English)', 'Meaning', 'Ayahs', 'Revelation', 'Status'].map((h) => (
                  <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.slice(page * PAGE, page * PAGE + PAGE).map((x) => (
                <tr key={x.surahNumber} onClick={() => setOpen(x.surahNumber)} className={`cursor-pointer border-b border-white/6 ${open === x.surahNumber ? 'bg-[#16A34A]/12' : 'hover:bg-white/[0.03]'}`}>
                  <td className="px-2 py-2 text-[#9AA8C7]">{x.surahNumber}</td>
                  <td className="px-2 py-2 text-left font-['Amiri_Quran',serif] text-[18px] text-white" dir="rtl" lang="ar">
                    سورة {x.nameArabic}
                  </td>
                  <td className="px-2 py-2">
                    <button type="button" onClick={() => setOpen(x.surahNumber)} className="text-white hover:text-[#F5D27A]">
                      {x.nameTransliteration}
                    </button>
                  </td>
                  <td className="px-2 py-2 text-[#C9D3EA]">{x.nameEnglish}</td>
                  <td className="px-2 py-2 tabular-nums text-white">{x.ayahCount}</td>
                  <td className="px-2 py-2 text-[#C9D3EA]">{x.revelationPlace === 'makkah' ? 'Makki' : 'Madani'}</td>
                  <td className="px-2 py-2">
                    <span className="inline-flex h-6 items-center gap-1 rounded-md bg-[#15803D] px-2.5 text-[12.5px] font-semibold text-white">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" /> Verified
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && <Empty>No surah matches.</Empty>}
        </div>
        <Pager page={page} pages={pages} total={shown.length} size={PAGE} unit="surahs" onPage={setPage} />
      </Panel>
      <aside className={`${PANEL} h-fit space-y-3`} aria-label="Surah details">
        <h2 className="text-[17px] font-bold text-white">
          Surah Details – {s.nameTransliteration} ({s.surahNumber})
        </h2>
        <div className="rounded-xl border border-[#F5C842]/40 bg-gradient-to-b from-[#1E3A5F] to-[#0B1B33] py-5 text-center">
          <p className="font-['Amiri_Quran',serif] text-[40px] leading-snug text-[#F5D27A]" dir="rtl" lang="ar">
            سورة {s.nameArabic}
          </p>
          <p className="text-[17px] font-semibold text-white">Surah {s.nameTransliteration}</p>
        </div>
        <dl className="space-y-1.5 text-[14.5px]">
          {(
            [
              ['Surah number', String(s.surahNumber)],
              ['Name (English)', `${s.nameTransliteration} — ${s.nameEnglish}`],
              ['Ayahs', String(s.ayahCount)],
              ['Revelation', s.revelationPlace === 'makkah' ? 'Makki (Makkah)' : 'Madani (Madinah)'],
              ['Text', 'Verified Uthmani script (read-only)'],
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-white/6 pb-1.5">
              <dt className="text-[#9AA8C7]">{k}</dt>
              <dd className="text-end text-white">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              [BookOpen, 'Read', `/quran/${s.surahNumber}`],
              [Headphones, 'Listen', `/listen/${s.surahNumber}`],
              [BookOpenText, 'Tafsir', `/quran/${s.surahNumber}?view=tafsir`],
              [Sparkles, 'Tajweed', `/quran/${s.surahNumber}?view=tafsir&tab=tajweed`],
            ] as [LucideIcon, string, string][]
          ).map(([Icon, l, p]) => (
            <a key={l} href={`${SITE}${p}`} target="_blank" rel="noreferrer" className={BTN_GHOST}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {l}
            </a>
          ))}
        </div>
      </aside>
    </div>
  );
}

function Pager({ page, pages, total, size, unit, onPage }: { page: number; pages: number; total: number; size: number; unit: string; onPage: (p: number) => void }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[#C9D3EA]">
      <span>
        Showing {total ? page * size + 1 : 0}–{Math.min(total, page * size + size)} of {num(total)} {unit}
      </span>
      <span className="flex items-center gap-1.5">
        <button type="button" disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Previous page" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 disabled:opacity-40">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-[80px] text-center">
          Page {page + 1} of {pages}
        </span>
        <button type="button" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Next page" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 disabled:opacity-40">
          <ChevronRight className="h-4 w-4" />
        </button>
      </span>
    </div>
  );
}

function Switch({ on, disabled, label, onChange }: { on: boolean; disabled?: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition disabled:opacity-50 ${on ? 'border-[#4ADE80] bg-[#16A34A]' : 'border-white/25 bg-white/10'}`}
    >
      <span className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white transition-all ${on ? 'start-[22px]' : 'start-0.5'}`} />
    </button>
  );
}

/* --------------------------------- Editions -------------------------------- */

function EditionsTab() {
  const { data, error, reload } = useAdmin<{ editions: Edition[] }>('/editions');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  async function toggle(e: Edition, field: 'isActive' | 'isApproved', v: boolean) {
    setBusy(e.id);
    setMsg(null);
    try {
      await adminSend(`/editions/${e.id}`, 'PATCH', { [field]: v });
      reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(null);
    }
  }
  return (
    <Panel icon={Library} title="Quran Editions" note="text sources used by the Studio">
      {!data ? (
        <Loading error={error} onRetry={reload} />
      ) : data.editions.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-[14.5px]">
            <thead>
              <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                {['Edition', 'Code', 'Reading', 'Source', 'Licence', 'Added', 'Approved', 'In use'].map((h) => (
                  <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.editions.map((e) => (
                <tr key={e.id} className="border-b border-white/6">
                  <td className="px-2 py-2.5 text-white">{e.name}</td>
                  <td className="px-2 py-2.5 font-mono text-[13px] text-[#C9D3EA]">{e.code}</td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{e.reading?.replace(/_/g, ' ')}</td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{e.source_name}</td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{e.license_name}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-[#C9D3EA]">{date(e.created_at)}</td>
                  <td className="px-2 py-2.5">
                    <Switch on={Boolean(e.is_approved)} disabled={busy === e.id} label={`Approved: ${e.name}`} onChange={(v) => void toggle(e, 'isApproved', v)} />
                  </td>
                  <td className="px-2 py-2.5">
                    <Switch on={Boolean(e.is_active)} disabled={busy === e.id} label={`In use: ${e.name}`} onChange={(v) => void toggle(e, 'isActive', v)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No editions yet.</Empty>
      )}
      {msg && (
        <p role="alert" className="mt-3 text-[14px] text-[#FDA4AF]">
          {msg}
        </p>
      )}
    </Panel>
  );
}

/* --------------------------------- Templates ------------------------------- */

function TemplatesTab() {
  const { data, error, reload } = useAdmin<{ templates: Tpl[] }>('/templates');
  const [cat, setCat] = useState('');
  const [state, setState] = useState<'' | 'on' | 'off'>('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => setPage(0), [cat, state, q]);
  const list = data?.templates ?? [];
  const cats = [...new Set(list.map((t) => t.category))];
  const shown = list.filter((t) => (!cat || t.category === cat) && (!state || (state === 'on') === t.isActive) && (!q.trim() || t.name.toLowerCase().includes(q.trim().toLowerCase())));
  const PAGE = 24;
  async function toggle(t: Tpl, v: boolean) {
    setBusy(t.id);
    setMsg(null);
    try {
      await adminSend(`/templates/${t.id}`, 'PATCH', { isActive: v });
      reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(null);
    }
  }
  return (
    <Panel
      icon={LayoutTemplate}
      title="Video Templates"
      note={data ? `${list.filter((t) => t.isActive).length} shown in the Studio, ${list.filter((t) => !t.isActive).length} hidden` : undefined}
    >
      <div className="mb-3 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates…" aria-label="Search templates" className={`${INPUT} w-full ps-9`} />
        </label>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kind" className={INPUT}>
          <option value="">All kinds</option>
          {cats.map((c) => (
            <option key={c} value={c}>
              {CAT[c] ?? c}
            </option>
          ))}
        </select>
        <select value={state} onChange={(e) => setState(e.target.value as '' | 'on' | 'off')} aria-label="Shown or hidden" className={INPUT}>
          <option value="">Shown and hidden</option>
          <option value="on">Shown</option>
          <option value="off">Hidden</option>
        </select>
      </div>
      {!data ? (
        <Loading error={error} onRetry={reload} />
      ) : shown.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-8">
          {shown.slice(page * PAGE, page * PAGE + PAGE).map((t) => (
            <li key={t.id} className={`overflow-hidden rounded-xl border bg-[#0B1330] ${t.isActive ? 'border-white/12' : 'border-[#FB7185]/40 opacity-70'}`}>
              <div className="relative aspect-[9/16] max-h-[230px] w-full overflow-hidden bg-black">
                {t.preview && <img src={t.preview} alt="" loading="lazy" className="h-full w-full object-cover" />}
                {!t.isActive && <span className="absolute start-2 top-2 rounded-md bg-[#BE123C] px-2 py-0.5 text-[12px] font-semibold text-white">Hidden</span>}
              </div>
              <div className="space-y-1 p-2.5">
                <p className="truncate text-[14px] font-semibold text-white" title={t.name}>
                  {t.name}
                </p>
                <p className="truncate text-[12.5px] text-[#9AA8C7]">
                  {CAT[t.category] ?? t.category} · {t.font ?? 'Amiri'} · {num(t.projects)} {t.projects === 1 ? 'video' : 'videos'}
                </p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[12.5px] text-[#C9D3EA]">{t.isActive ? 'In Studio' : 'Hidden'}</span>
                  <Switch on={t.isActive} disabled={busy === t.id} label={`Show ${t.name} in the Studio`} onChange={(v) => void toggle(t, v)} />
                </div>
                {t.credit?.source && (
                  <a href={t.credit.source} target="_blank" rel="noreferrer" className="block truncate text-[12px] text-[#A5B4FC] hover:text-white" title={`Photo by ${t.credit.author ?? 'unknown'} (${t.credit.license ?? ''})`}>
                    Photo: {t.credit.author ?? 'unknown'}, {t.credit.license}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No template matches.</Empty>
      )}
      {msg && (
        <p role="alert" className="mt-3 text-[14px] text-[#FDA4AF]">
          {msg}
        </p>
      )}
      {data && <Pager page={page} pages={Math.max(1, Math.ceil(shown.length / PAGE))} total={shown.length} size={PAGE} unit="templates" onPage={setPage} />}
    </Panel>
  );
}

/* ----------------------------------- Ummah --------------------------------- */

function UmmahTab() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    let off = false;
    Promise.all([
      apiRequest<{ reports: Report[] }>('/community/reports', { headers: auth() }),
      apiRequest<{ posts: Post[] }>('/community/posts?sort=new', { headers: auth() }),
    ])
      .then(([r, p]) => {
        if (off) return;
        setReports(r.reports);
        setPosts(p.posts);
      })
      .catch((e: unknown) => !off && setError(e instanceof Error ? e.message : 'Could not load the community.'));
    return () => {
      off = true;
    };
  }, [tick]);
  async function act(type: 'posts' | 'answers', id: string, action: 'keep' | 'hide' | 'delete' | 'block', done: string) {
    if (action === 'delete' && !window.confirm('Delete this for good? This cannot be undone.')) return;
    if (action === 'block' && !window.confirm('Block the writer? They will not be able to post or answer any more, and this is hidden.')) return;
    setBusy(id);
    setMsg(null);
    try {
      await apiRequest('/community/moderate', { method: 'POST', headers: auth(), body: JSON.stringify({ type, id, action }) });
      setMsg({ ok: true, text: done });
      setTick((t) => t + 1);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' });
    } finally {
      setBusy(null);
    }
  }
  if (!reports || !posts) return <Loading error={error} onRetry={() => setTick((t) => t + 1)} />;
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel icon={Flag} title="Reported by Users" note={`${reports.length} waiting`}>
        {reports.length ? (
          <ul className="space-y-3">
            {reports.map((r) => (
              <li key={`${r.type}${r.id}`} className="rounded-xl border border-[#FB7185]/35 bg-[#4C0519]/20 p-3">
                <p className="text-[13px] text-[#FDA4AF]">
                  {r.reports} {r.reports === 1 ? 'report' : 'reports'}: {r.reasons.join(', ')} · {r.type === 'posts' ? 'Post' : 'Answer'} by {r.author.name} · {ago(r.at)}
                </p>
                {r.title && <p className="mt-1 font-semibold text-white" dir="auto">{r.title}</p>}
                <p className="mt-1 line-clamp-3 text-[14px] text-[#DCE3F2]" dir="auto">
                  {r.body}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={busy === r.id} onClick={() => void act(r.type, r.id, 'keep', 'Kept, reports closed.')} className={`${BTN_GHOST} h-9 text-[#86EFAC]`}>
                    <Check className="h-4 w-4" aria-hidden="true" /> Keep
                  </button>
                  <button type="button" disabled={busy === r.id} onClick={() => void act(r.type, r.id, 'hide', 'Hidden.')} className={`${BTN_GHOST} h-9`}>
                    <EyeOff className="h-4 w-4" aria-hidden="true" /> Hide
                  </button>
                  <button type="button" disabled={busy === r.id} onClick={() => void act(r.type, r.id, 'delete', 'Deleted.')} className={`${BTN_GHOST} h-9 text-[#FDA4AF]`}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                  </button>
                  <button type="button" disabled={busy === r.id} onClick={() => void act(r.type, r.id, 'block', 'Writer blocked.')} className={`${BTN_GHOST} h-9 text-[#FDA4AF]`}>
                    <X className="h-4 w-4" aria-hidden="true" /> Block writer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nothing has been reported. 🌿</Empty>
        )}
      </Panel>
      <Panel icon={Users} title="Latest Posts" right={<a href={`${SITE}/ummah`} target="_blank" rel="noreferrer" className={`${BTN_GHOST} h-9`}>Open Ummah <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>}>
        {posts.length ? (
          <ul className="divide-y divide-white/6">
            {posts.slice(0, 15).map((p) => (
              <li key={p.id} className="flex items-start gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-white" dir="auto">
                    {p.title}
                  </p>
                  <p className="text-[13px] text-[#9AA8C7]">
                    {p.author.name} · {p.kind} · {p.answers} answers · {ago(p.at)}
                  </p>
                </div>
                <a href={`${SITE}/ummah?t=discussions&post=${p.id}`} target="_blank" rel="noreferrer" aria-label={`Open ${p.title}`} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-white hover:border-white/40">
                  <Eye className="h-4 w-4" aria-hidden="true" />
                </a>
                <button type="button" disabled={busy === p.id} onClick={() => void act('posts', p.id, 'hide', 'Hidden.')} aria-label={`Hide ${p.title}`} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-white hover:border-white/40">
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No posts yet.</Empty>
        )}
      </Panel>
      {msg && (
        <p role="status" className={`text-[14px] xl:col-span-2 ${msg.ok ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
