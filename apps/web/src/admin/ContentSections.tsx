/**
 * Content Management, one screen per section, inside the admin panel: the real items of each section,
 * and for Duas, Talks, Nasheeds and News a way to add items (and to hide items from the automatic feeds).
 * Added items are stored in site_content and appear on the website within about two minutes.
 */
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { BookOpenText, Eye, EyeOff, ExternalLink, FolderOpen, Hand, HandHeart, Mic, Music, Newspaper, Pencil, Plus, Search, Sparkles, Trash2, Trophy, Waves, X, type LucideIcon } from 'lucide-react';
import { BOOKS } from '../components/hadith/hadith.ts';
import { MODULES as KIDS_MODULES } from '../components/kids/kids.ts';
import { LESSONS as QIRAAT_LESSONS } from '../components/qiraat/qiraat.ts';
import { QUIZZES } from '../components/quiz/quiz.ts';
import { MANZIL, TOTAL_AYAHS, ayahCount, rangesText } from '../components/manzil/manzil.ts';
import { CUSTOM_ID_BASE, HISN_ID_BASE, QURANIC_ID_BASE, loadDuaLibrary, type LibraryDua } from '../components/duas/library.ts';
import { SITE, adminSend, ago, num, useAdmin } from './data.ts';
import { BTN_GHOST, BTN_VIOLET, Empty, INPUT, Loading, Panel } from './ui.tsx';

/* ------------------------------------------------------------------ shared ------------------------------------------------------------------ */

type Kind = 'dua' | 'talk' | 'nasheed' | 'news' | 'hide';
interface Item { id: number; kind: Kind; title: string; data: Record<string, unknown>; isPublished: boolean; createdAt: string; updatedAt: string }

const DUA_CATS: [string, string][] = [
  ['daily', 'Daily Life'], ['worship', 'Worship & Ibadah'], ['family', 'Family & Home'], ['health', 'Health & Healing'], ['protection', 'Protection & Safety'],
  ['travel', 'Travel'], ['forgiveness', 'Forgiveness & Repentance'], ['rizq', 'Sustenance (Rizq)'], ['guidance', 'Knowledge & Guidance'], ['others', 'Others'],
];
const catName = (k: string) => DUA_CATS.find(([c]) => c === k)?.[1] ?? k;
const AREA = 'min-h-[96px] w-full rounded-xl border border-white/15 bg-[#0B1330] px-3 py-2 text-[14.5px] text-white placeholder:text-[#7F8BA8] focus:border-[#A78BFA] focus:outline-none';

function useItems(kind: Kind) {
  return useAdmin<{ items: Item[] }>(`/site-content?kind=${kind}`);
}

function SearchInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="relative block w-full sm:w-72">
      <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} className={`${INPUT} w-full ps-9`} />
    </label>
  );
}

function Field({ label, hint, children, wide }: { label: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-[13.5px] font-semibold text-[#C9D3EA]">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12.5px] text-[#9AA8C7]">{hint}</span>}
    </label>
  );
}

/** Note that a section comes from verified sources and is not edited here. */
function Fixed({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-[#38BDF8]/30 bg-[#0C4A6E]/20 px-4 py-2.5 text-[13.5px] leading-relaxed text-[#BAE6FD]">{children}</p>;
}

function OpenSite({ path, label = 'Open on the website' }: { path: string; label?: string }) {
  return (
    <a href={`${SITE}${path}`} target="_blank" rel="noreferrer" className={`${BTN_GHOST} h-9`}>
      {label} <ExternalLink className="h-4 w-4" aria-hidden="true" />
    </a>
  );
}

/** Shows the first `step` rows with a "Show more" button. */
function More<T>({ rows, step = 40, render }: { rows: T[]; step?: number; render: (r: T) => ReactNode }) {
  const [n, setN] = useState(step);
  useEffect(() => setN(step), [rows, step]);
  return (
    <>
      {rows.slice(0, n).map(render)}
      {rows.length > n && (
        <li className="pt-3 text-center">
          <button type="button" onClick={() => setN(n + step * 2)} className={BTN_GHOST}>
            Show more ({num(rows.length - n)} left)
          </button>
        </li>
      )}
    </>
  );
}

/** Add/edit dialog. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/70 p-3 sm:p-6" onClick={onClose}>
      <div className="mt-4 w-full max-w-2xl rounded-2xl border border-[#33407A] bg-[#0B1330] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-[18px] font-semibold text-white">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-[#C9D3EA] hover:border-white/40">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** "Add Content" chose this section: open its add form once. */
function useStartAdding(on: boolean | undefined, open: (v: 'new') => void, done?: () => void) {
  useEffect(() => {
    if (!on) return;
    open('new');
    done?.();
  }, [on, open, done]);
}

/** The four kinds of content an admin can add, for the "Add Content" chooser. */
export const ADDABLE: { tab: 'duas' | 'talks' | 'nasheeds' | 'news'; label: string; text: string; icon: LucideIcon }[] = [
  { tab: 'duas', label: 'Dua', text: 'Arabic text, meaning and source; shown in the Dua Library under its category.', icon: HandHeart },
  { tab: 'talks', label: 'Talk', text: 'A YouTube lecture or reminder; shown first on the Talks page.', icon: Mic },
  { tab: 'nasheeds', label: 'Nasheed', text: 'A YouTube nasheed; shown first on the Nasheeds page.', icon: Music },
  { tab: 'news', label: 'News Article', text: 'A link to an article with its headline; shown first on the News page.', icon: Newspaper },
];

function useSend(done: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      done();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

/** "Your added items" list with publish switch, edit and delete. */
function AddedList({ items, describe, onEdit, reload, empty }: { items: Item[]; describe: (i: Item) => ReactNode; onEdit: (i: Item) => void; reload: () => void; empty: string }) {
  const { run, error } = useSend(reload);
  if (!items.length) return <Empty>{empty}</Empty>;
  return (
    <>
      {error && <p className="mb-2 text-[13.5px] text-[#FDA4AF]">{error}</p>}
      <ul className="divide-y divide-white/6">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1 basis-[240px]">
              <p className="truncate font-semibold text-white">{i.title}</p>
              <p className="truncate text-[13px] text-[#9AA8C7]">
                {describe(i)} · added {ago(i.createdAt)}
              </p>
            </div>
            <span className={`inline-flex h-6 items-center rounded-md px-2.5 text-[12.5px] font-semibold text-white ${i.isPublished ? 'bg-[#15803D]' : 'bg-white/15'}`}>{i.isPublished ? 'On the site' : 'Hidden'}</span>
            <button type="button" onClick={() => void run(() => adminSend(`/site-content/${i.id}`, 'PATCH', { isPublished: !i.isPublished }))} className={`${BTN_GHOST} h-9`} aria-label={i.isPublished ? `Hide ${i.title}` : `Show ${i.title}`}>
              {i.isPublished ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              {i.isPublished ? 'Hide' : 'Show'}
            </button>
            <button type="button" onClick={() => onEdit(i)} className={`${BTN_GHOST} h-9`} aria-label={`Edit ${i.title}`}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
            </button>
            <button
              type="button"
              onClick={() => window.confirm(`Delete "${i.title}"? This cannot be undone.`) && void run(() => adminSend(`/site-content/${i.id}`, 'DELETE'))}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#FB7185]/40 text-[#FDA4AF] hover:bg-[#FB7185]/15"
              aria-label={`Delete ${i.title}`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ------------------------------------------------------------------ duas ------------------------------------------------------------------- */

const EMPTY_DUA = { title: '', titleAr: '', arabic: '', transliteration: '', translation: '', source: '', category: 'daily' };

function DuaForm({ item, onDone }: { item: Item | null; onDone: () => void }) {
  const [f, setF] = useState(() => (item ? { ...EMPTY_DUA, title: item.title, ...(item.data as Partial<typeof EMPTY_DUA>) } : EMPTY_DUA));
  const { busy, error, run } = useSend(onDone);
  const set = (k: keyof typeof EMPTY_DUA) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  function submit(e: FormEvent) {
    e.preventDefault();
    const { title, ...data } = f;
    void run(() => (item ? adminSend(`/site-content/${item.id}`, 'PATCH', { title, data }) : adminSend('/site-content', 'POST', { kind: 'dua', title, data })));
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="Title (English)"><input required maxLength={300} value={f.title} onChange={set('title')} className={`${INPUT} w-full`} placeholder="Dua before sleeping" /></Field>
      <Field label="Title (Arabic)"><input maxLength={200} dir="rtl" value={f.titleAr} onChange={set('titleAr')} className={`${INPUT} w-full`} placeholder="دعاء قبل النوم" /></Field>
      <Field label="Arabic text" wide><textarea required maxLength={4000} dir="rtl" lang="ar" value={f.arabic} onChange={set('arabic')} className={`${AREA} font-quran text-[20px] leading-loose`} /></Field>
      <Field label="Transliteration" wide><textarea maxLength={4000} value={f.transliteration} onChange={set('transliteration')} className={AREA} /></Field>
      <Field label="Meaning (English)" wide><textarea required maxLength={4000} value={f.translation} onChange={set('translation')} className={AREA} /></Field>
      <Field label="Source" hint="For example: Sahih al-Bukhari 6320, or Quran 2:201."><input required maxLength={200} value={f.source} onChange={set('source')} className={`${INPUT} w-full`} /></Field>
      <Field label="Category">
        <select value={f.category} onChange={set('category')} className={`${INPUT} w-full`}>
          {DUA_CATS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </Field>
      <p className="text-[12.5px] text-[#FDE68A] sm:col-span-2">Please check the Arabic text and the source carefully: it is shown to everyone as written.</p>
      {error && <p className="text-[13.5px] text-[#FDA4AF] sm:col-span-2">{error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className={BTN_VIOLET}>{busy ? 'Saving…' : item ? 'Save changes' : 'Add dua'}</button>
        <button type="button" onClick={onDone} className={BTN_GHOST}>Cancel</button>
      </div>
    </form>
  );
}

export function DuasSection({ adhkar, startAdding, onAdding }: { adhkar?: boolean; startAdding?: boolean; onAdding?: () => void }) {
  const [lib, setLib] = useState<LibraryDua[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const added = useItems('dua');
  const [edit, setEdit] = useState<Item | null | 'new'>(null);
  useEffect(() => {
    loadDuaLibrary().then(setLib).catch(() => setFailed(true));
  }, []);
  useStartAdding(startAdding && !adhkar, setEdit, onAdding);
  const builtIn = useMemo(() => (lib ?? []).filter((d) => d.id < CUSTOM_ID_BASE && (adhkar ? d.id >= HISN_ID_BASE && d.id < QURANIC_ID_BASE : true)), [lib, adhkar]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return builtIn.filter((d) => (cat === 'all' || d.cats.includes(cat)) && (!s || `${d.title} ${d.titleAr} ${d.arabic} ${d.translation ?? ''} ${d.source ?? ''}`.toLowerCase().includes(s)));
  }, [builtIn, q, cat]);
  const close = () => {
    setEdit(null);
    added.reload();
  };
  return (
    <>
      {!adhkar && (
        <Panel icon={Plus} title="Duas Added by You" note="shown in the Dua Library under their category" right={<button type="button" onClick={() => setEdit('new')} className={`${BTN_VIOLET} h-9`}><Plus className="h-4 w-4" aria-hidden="true" /> Add dua</button>}>
          {added.data ? (
            <AddedList items={added.data.items} describe={(i) => `${catName(String(i.data.category))} · ${String(i.data.source ?? '')}`} onEdit={setEdit} reload={added.reload} empty="No duas added yet. Press “Add dua” to add one." />
          ) : (
            <Loading error={added.error} onRetry={added.reload} />
          )}
        </Panel>
      )}
      <Fixed>
        {adhkar
          ? 'The adhkar are the complete Hisn al-Muslim (Fortress of the Muslim), with its Arabic text, transliteration, English meaning and recordings. They come from the published book and are not edited here.'
          : 'Built-in duas: the Quranic duas (verified Quran text, Saheeh International meaning) and Hisn al-Muslim. They come from verified sources and are not edited here; add your own above.'}
      </Fixed>
      <Panel icon={adhkar ? Hand : HandHeart} title={adhkar ? 'Hisn al-Muslim Adhkar' : 'Built-in Duas'} note={lib ? `${num(rows.length)} of ${num(builtIn.length)}` : undefined} right={<OpenSite path={adhkar ? '/daily-adhkar' : '/duas'} />}>
        <div className="mb-3 flex flex-wrap gap-2">
          <SearchInput value={q} onChange={setQ} label={adhkar ? 'Search adhkar' : 'Search duas'} />
          {!adhkar && (
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className={`${INPUT} w-full sm:w-56`}>
              <option value="all">All categories</option>
              <option value="quranic">Quranic duas</option>
              {DUA_CATS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          )}
        </div>
        {failed ? (
          <Empty>The duas could not be loaded.</Empty>
        ) : !lib ? (
          <Loading />
        ) : rows.length ? (
          <ul className="divide-y divide-white/6">
            <More
              rows={rows}
              render={(d) => (
                <li key={d.id} className="py-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold text-white">{d.title}{d.part ? ` (${d.part[0]}/${d.part[1]})` : ''}</p>
                    <span className="text-[12.5px] text-[#9AA8C7]">{d.source} · {catName(d.category)}</span>
                  </div>
                  <p dir="rtl" lang="ar" className="line-clamp-2 font-quran text-[19px] leading-loose text-[#F5E7C1]">{d.arabic}</p>
                  {d.translation && <p className="line-clamp-2 text-[13.5px] text-[#C9D3EA]">{d.translation}</p>}
                </li>
              )}
            />
          </ul>
        ) : (
          <Empty>Nothing matches.</Empty>
        )}
      </Panel>
      {edit && (
        <Dialog title={edit === 'new' ? 'Add a dua' : 'Edit dua'} onClose={() => setEdit(null)}>
          <DuaForm item={edit === 'new' ? null : edit} onDone={close} />
        </Dialog>
      )}
    </>
  );
}

/* ----------------------------------------------------------- talks and nasheeds ----------------------------------------------------------- */

interface Media { id: string; ch: string; title: string; date: string; views: number; lang: string; text?: string }
interface MediaData { data: { channels: { key: string; name: string }[]; items: Media[] } }
const EMPTY_VIDEO = { title: '', link: '', speaker: '', lang: 'en', text: '' };

function VideoForm({ kind, item, onDone }: { kind: 'talk' | 'nasheed'; item: Item | null; onDone: () => void }) {
  const [f, setF] = useState(() =>
    item ? { title: item.title, link: `https://www.youtube.com/watch?v=${String(item.data.videoId)}`, speaker: String(item.data.speaker ?? ''), lang: String(item.data.lang ?? 'en'), text: String(item.data.text ?? '') } : EMPTY_VIDEO,
  );
  const { busy, error, run } = useSend(onDone);
  const set = (k: keyof typeof EMPTY_VIDEO) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const id = /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/.exec(f.link)?.[1] ?? (/^[\w-]{11}$/.test(f.link.trim()) ? f.link.trim() : null);
  function submit(e: FormEvent) {
    e.preventDefault();
    const data = { videoId: f.link, speaker: f.speaker, lang: f.lang, text: f.text, cats: [] };
    void run(() => (item ? adminSend(`/site-content/${item.id}`, 'PATCH', { title: f.title, data }) : adminSend('/site-content', 'POST', { kind, title: f.title, data })));
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="YouTube link" wide hint="The video plays on the site from YouTube.">
        <input required value={f.link} onChange={set('link')} className={`${INPUT} w-full`} placeholder="https://www.youtube.com/watch?v=…" />
      </Field>
      {id && <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" className="aspect-video w-full rounded-xl object-cover sm:col-span-2 sm:w-64" />}
      <Field label="Title" wide><input required maxLength={300} value={f.title} onChange={set('title')} className={`${INPUT} w-full`} /></Field>
      <Field label={kind === 'talk' ? 'Speaker' : 'Artist'}><input required maxLength={120} value={f.speaker} onChange={set('speaker')} className={`${INPUT} w-full`} /></Field>
      <Field label="Language">
        <select value={f.lang} onChange={set('lang')} className={`${INPUT} w-full`}>
          <option value="en">English</option>
          <option value="ar">Arabic</option>
        </select>
      </Field>
      <Field label="Short description (optional)" wide><textarea maxLength={600} value={f.text} onChange={set('text')} className={AREA} /></Field>
      {error && <p className="text-[13.5px] text-[#FDA4AF] sm:col-span-2">{error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={busy || !id} className={BTN_VIOLET}>{busy ? 'Saving…' : item ? 'Save changes' : kind === 'talk' ? 'Add talk' : 'Add nasheed'}</button>
        <button type="button" onClick={onDone} className={BTN_GHOST}>Cancel</button>
      </div>
    </form>
  );
}

function useFeed<T>(path: string, tick: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/v1/content/${path}?t=${tick}`, { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => alive && setData(d))
      .catch(() => alive && setError('The list could not be loaded.'));
    return () => {
      alive = false;
    };
  }, [path, tick]);
  return { data, error };
}

/** Hidden items from the automatic feed, with "Show again". */
function HiddenList({ items, reload, label }: { items: Item[]; reload: () => void; label: string }) {
  const { run } = useSend(reload);
  if (!items.length) return null;
  return (
    <Panel icon={EyeOff} title={`Hidden ${label}`} note="left out of the website">
      <ul className="divide-y divide-white/6">
        {items.map((h) => (
          <li key={h.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 truncate text-white">{h.title}</span>
            <span className="text-[12.5px] text-[#9AA8C7]">{ago(h.createdAt)}</span>
            <button type="button" onClick={() => void run(() => adminSend(`/site-content/${h.id}`, 'DELETE'))} className={`${BTN_GHOST} h-9`}>
              <Eye className="h-4 w-4" aria-hidden="true" /> Show again
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function MediaSection({ kind, startAdding, onAdding }: { kind: 'talks' | 'nasheeds'; startAdding?: boolean; onAdding?: () => void }) {
  const one = kind === 'talks' ? 'talk' : 'nasheed';
  const [tick, setTick] = useState(0);
  const feed = useFeed<MediaData>(kind, tick);
  const added = useItems(one);
  const hides = useItems('hide');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Item | null | 'new'>(null);
  const { run, error } = useSend(() => {
    hides.reload();
    window.setTimeout(() => setTick((t) => t + 1), 1500);
  });
  useStartAdding(startAdding, setEdit, onAdding);
  const hidden = (hides.data?.items ?? []).filter((h) => h.data.target === kind);
  const addedIds = new Set((added.data?.items ?? []).map((a) => String(a.data.videoId)));
  const chName = useMemo(() => new Map((feed.data?.data.channels ?? []).map((c) => [c.key, c.name])), [feed.data]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (feed.data?.data.items ?? []).filter((i) => !addedIds.has(i.id) && (!s || `${i.title} ${chName.get(i.ch) ?? ''}`.toLowerCase().includes(s)));
  }, [feed.data, q, chName, addedIds]);
  const close = () => {
    setEdit(null);
    added.reload();
    window.setTimeout(() => setTick((t) => t + 1), 1500);
  };
  const Icon = kind === 'talks' ? Mic : Music;
  return (
    <>
      <Panel icon={Plus} title={kind === 'talks' ? 'Talks Added by You' : 'Nasheeds Added by You'} note="shown first on the website" right={<button type="button" onClick={() => setEdit('new')} className={`${BTN_VIOLET} h-9`}><Plus className="h-4 w-4" aria-hidden="true" /> {kind === 'talks' ? 'Add talk' : 'Add nasheed'}</button>}>
        {added.data ? (
          <AddedList items={added.data.items} describe={(i) => `${String(i.data.speaker ?? '')} · ${i.data.lang === 'ar' ? 'Arabic' : 'English'}`} onEdit={setEdit} reload={added.reload} empty={`Nothing added yet. Press “${kind === 'talks' ? 'Add talk' : 'Add nasheed'}” and paste a YouTube link.`} />
        ) : (
          <Loading error={added.error} onRetry={added.reload} />
        )}
      </Panel>
      <Fixed>
        {kind === 'talks' ? 'Talks' : 'Nasheeds'} are collected automatically every hour from the channels the site follows. Use “Hide” to take a video off the website.
      </Fixed>
      <Panel icon={Icon} title={kind === 'talks' ? 'Talks on the Website' : 'Nasheeds on the Website'} note={feed.data ? `${num(rows.length)} videos` : undefined} right={<OpenSite path={`/${kind}`} />}>
        <div className="mb-3"><SearchInput value={q} onChange={setQ} label="Search by title or channel" /></div>
        {error && <p className="mb-2 text-[13.5px] text-[#FDA4AF]">{error}</p>}
        {feed.error ? (
          <Empty>{feed.error}</Empty>
        ) : !feed.data ? (
          <Loading />
        ) : rows.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            <More
              rows={rows}
              step={30}
              render={(i) => (
                <li key={i.id} className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
                  <a href={`https://www.youtube.com/watch?v=${i.id}`} target="_blank" rel="noreferrer" className="shrink-0" aria-label={`Watch ${i.title} on YouTube`}>
                    <img src={`/api/v1/media/v/${i.id}.jpg`} alt="" loading="lazy" className="aspect-video w-32 rounded-lg object-cover" />
                  </a>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-white">{i.title}</p>
                    <p className="truncate text-[12.5px] text-[#9AA8C7]">{chName.get(i.ch) ?? i.ch} · {i.date}</p>
                    <button
                      type="button"
                      onClick={() => void run(() => adminSend('/site-content', 'POST', { kind: 'hide', title: i.title.slice(0, 300), data: { target: kind, ref: i.id } }))}
                      className="mt-auto inline-flex w-fit items-center gap-1.5 pt-1 text-[13px] font-semibold text-[#FDA4AF] hover:text-white"
                    >
                      <EyeOff className="h-4 w-4" aria-hidden="true" /> Hide
                    </button>
                  </div>
                </li>
              )}
            />
          </ul>
        ) : (
          <Empty>Nothing matches.</Empty>
        )}
      </Panel>
      <HiddenList items={hidden} reload={() => { hides.reload(); window.setTimeout(() => setTick((t) => t + 1), 1500); }} label={kind === 'talks' ? 'Talks' : 'Nasheeds'} />
      {edit && (
        <Dialog title={edit === 'new' ? (kind === 'talks' ? 'Add a talk' : 'Add a nasheed') : 'Edit'} onClose={() => setEdit(null)}>
          <VideoForm kind={one} item={edit === 'new' ? null : edit} onDone={close} />
        </Dialog>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ news ------------------------------------------------------------------- */

interface NewsData { data: { sources: { key: string; name: string }[]; items: { url: string; src: string; title: string; text: string; at: string; cat: string }[] } }
const NEWS_CATS: [string, string][] = [['ummah', 'Ummah'], ['quran', 'Quran'], ['hajj', 'Hajj & Umrah'], ['relief', 'Relief'], ['science', 'Science & Halal'], ['opinion', 'Opinion'], ['education', 'Education']];
const EMPTY_NEWS = { title: '', url: '', src: '', text: '', cat: 'ummah', lang: 'en' };

function NewsForm({ item, onDone }: { item: Item | null; onDone: () => void }) {
  const [f, setF] = useState(() => (item ? { ...EMPTY_NEWS, title: item.title, ...(item.data as Partial<typeof EMPTY_NEWS>) } : EMPTY_NEWS));
  const { busy, error, run } = useSend(onDone);
  const set = (k: keyof typeof EMPTY_NEWS) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  function submit(e: FormEvent) {
    e.preventDefault();
    const { title, ...rest } = f;
    const data = { ...rest, region: 'global' };
    void run(() => (item ? adminSend(`/site-content/${item.id}`, 'PATCH', { title, data }) : adminSend('/site-content', 'POST', { kind: 'news', title, data })));
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="Link to the article" wide hint="Readers open the article on the publisher's site."><input required type="url" value={f.url} onChange={set('url')} className={`${INPUT} w-full`} placeholder="https://…" /></Field>
      <Field label="Headline" wide><input required maxLength={300} value={f.title} onChange={set('title')} className={`${INPUT} w-full`} /></Field>
      <Field label="Publisher"><input required maxLength={120} value={f.src} onChange={set('src')} className={`${INPUT} w-full`} placeholder="Al Jazeera" /></Field>
      <Field label="Subject">
        <select value={f.cat} onChange={set('cat')} className={`${INPUT} w-full`}>
          {NEWS_CATS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </Field>
      <Field label="Language">
        <select value={f.lang} onChange={set('lang')} className={`${INPUT} w-full`}>
          <option value="en">English</option>
          <option value="ar">Arabic</option>
        </select>
      </Field>
      <Field label="Summary (optional)" wide><textarea maxLength={800} value={f.text} onChange={set('text')} className={AREA} /></Field>
      {error && <p className="text-[13.5px] text-[#FDA4AF] sm:col-span-2">{error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className={BTN_VIOLET}>{busy ? 'Saving…' : item ? 'Save changes' : 'Add article'}</button>
        <button type="button" onClick={onDone} className={BTN_GHOST}>Cancel</button>
      </div>
    </form>
  );
}

export function NewsSection({ startAdding, onAdding }: { startAdding?: boolean; onAdding?: () => void }) {
  const [tick, setTick] = useState(0);
  const feed = useFeed<NewsData>('news', tick);
  const added = useItems('news');
  const hides = useItems('hide');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Item | null | 'new'>(null);
  useStartAdding(startAdding, setEdit, onAdding);
  const later = () => window.setTimeout(() => setTick((t) => t + 1), 1500);
  const { run, error } = useSend(() => {
    hides.reload();
    later();
  });
  const src = useMemo(() => new Map((feed.data?.data.sources ?? []).map((s) => [s.key, s.name])), [feed.data]);
  const addedUrls = new Set((added.data?.items ?? []).map((a) => String(a.data.url)));
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (feed.data?.data.items ?? []).filter((i) => !addedUrls.has(i.url) && (!s || `${i.title} ${src.get(i.src) ?? ''}`.toLowerCase().includes(s)));
  }, [feed.data, q, src, addedUrls]);
  return (
    <>
      <Panel icon={Plus} title="Articles Added by You" note="shown first on the News page" right={<button type="button" onClick={() => setEdit('new')} className={`${BTN_VIOLET} h-9`}><Plus className="h-4 w-4" aria-hidden="true" /> Add article</button>}>
        {added.data ? (
          <AddedList items={added.data.items} describe={(i) => `${String(i.data.src ?? '')} · ${NEWS_CATS.find(([k]) => k === i.data.cat)?.[1] ?? ''}`} onEdit={setEdit} reload={() => { added.reload(); later(); }} empty="Nothing added yet. Press “Add article” and paste the link." />
        ) : (
          <Loading error={added.error} onRetry={added.reload} />
        )}
      </Panel>
      <Fixed>News is collected automatically every hour from the publishers the site follows. Use “Hide” to take an article off the website.</Fixed>
      <Panel icon={Newspaper} title="News on the Website" note={feed.data ? `${num(rows.length)} articles` : undefined} right={<OpenSite path="/news" />}>
        <div className="mb-3"><SearchInput value={q} onChange={setQ} label="Search by headline or publisher" /></div>
        {error && <p className="mb-2 text-[13.5px] text-[#FDA4AF]">{error}</p>}
        {feed.error ? (
          <Empty>{feed.error}</Empty>
        ) : !feed.data ? (
          <Loading />
        ) : rows.length ? (
          <ul className="divide-y divide-white/6">
            <More
              rows={rows}
              render={(i) => (
                <li key={i.url} className="flex items-start gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <a href={i.url} target="_blank" rel="noreferrer" className="line-clamp-2 font-semibold text-white hover:underline">{i.title}</a>
                    <p className="truncate text-[12.5px] text-[#9AA8C7]">{src.get(i.src) ?? i.src} · {i.at ? ago(i.at) : ''}</p>
                  </div>
                  <button type="button" onClick={() => void run(() => adminSend('/site-content', 'POST', { kind: 'hide', title: i.title.slice(0, 300), data: { target: 'news', ref: i.url } }))} className={`${BTN_GHOST} h-9 shrink-0`}>
                    <EyeOff className="h-4 w-4" aria-hidden="true" /> Hide
                  </button>
                </li>
              )}
            />
          </ul>
        ) : (
          <Empty>Nothing matches.</Empty>
        )}
      </Panel>
      <HiddenList items={(hides.data?.items ?? []).filter((h) => h.data.target === 'news')} reload={() => { hides.reload(); later(); }} label="Articles" />
      {edit && (
        <Dialog title={edit === 'new' ? 'Add a news article' : 'Edit article'} onClose={() => setEdit(null)}>
          <NewsForm item={edit === 'new' ? null : edit} onDone={() => { setEdit(null); added.reload(); later(); }} />
        </Dialog>
      )}
    </>
  );
}

/* --------------------------------------------------------- built-in sections (read-only) --------------------------------------------------- */

function ListPanel({ icon, title, note, path, rows }: { icon: LucideIcon; title: string; note: string; path: string; rows: [string, string, string?][] }) {
  return (
    <Panel icon={icon} title={title} note={note} right={<OpenSite path={path} />}>
      <ul className="divide-y divide-white/6">
        {rows.map(([a, b, c], k) => (
          <li key={k} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
            <span className="font-semibold text-white">{a}</span>
            <span className="text-[13px] text-[#9AA8C7]">{b}</span>
            {c && <span className="w-full text-[13.5px] text-[#C9D3EA]">{c}</span>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function HadithSection() {
  return (
    <>
      <Fixed>Hadith come from the published collections through the hadith service the site uses, with each book’s own numbering and grading. They are not edited here.</Fixed>
      <ListPanel icon={BookOpenText} title="Hadith Collections" note={`${BOOKS.length} collections`} path="/hadith" rows={BOOKS.map((b) => [b.name[0], `${num(b.count)} hadith`, `${b.by[0]} (d. ${b.died[0]} AH)`])} />
    </>
  );
}

export function ManzilSection() {
  return (
    <>
      <Fixed>The Manzil is a fixed selection of Quran passages, shown from the verified Quran text with its recitation. It is not edited here.</Fixed>
      <ListPanel
        icon={FolderOpen}
        title="Manzil Passages"
        note={`${MANZIL.length} surahs · ${TOTAL_AYAHS} ayahs`}
        path="/manzil"
        rows={MANZIL.map((m) => [`Surah ${m.surah}`, `${ayahCount(m)} ayahs`, `Ayahs ${rangesText(m, String, ', ')}`])}
      />
    </>
  );
}

export function QiraatSection() {
  return (
    <>
      <Fixed>The Qira’at lessons are written into the site with their recitations. To change a lesson, ask for it to be updated in the site’s code.</Fixed>
      <ListPanel icon={Waves} title="Qira’at Lessons" note={`${QIRAAT_LESSONS.length} lessons`} path="/qiraat" rows={QIRAAT_LESSONS.map((l, k) => [`${k + 1}. ${l.title[0]}`, l.narrator ?? ''])} />
    </>
  );
}

export function KidsSection() {
  return (
    <>
      <Fixed>The Kids lessons are written into the site. To change a lesson, ask for it to be updated in the site’s code.</Fixed>
      <ListPanel icon={Sparkles} title="Kids Courses" note={`${num(KIDS_MODULES.reduce((n, m) => n + m.count, 0))} lessons`} path="/kids" rows={KIDS_MODULES.map((m) => [m.name[0], `${m.count} lessons`])} />
    </>
  );
}

export function CompetitionsSection() {
  return (
    <>
      <Fixed>Quiz questions are made from the verified Quran text and the site’s data each time a quiz starts, so there is no question list to edit.</Fixed>
      <ListPanel icon={Trophy} title="Quizzes" note={`${QUIZZES.length} quizzes`} path="/competitions" rows={QUIZZES.map((z) => [z.label[0], z.level, z.text[0]])} />
    </>
  );
}
