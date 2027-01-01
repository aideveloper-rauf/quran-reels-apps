/** The phone Studio's start: new video, my videos, finished videos and templates, all on its side too. */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clapperboard, Copy, Download, FolderOpen, LayoutTemplate, Loader2, MoreVertical, Plus, RefreshCw, Share2, Star, Trash2, X } from 'lucide-react';
import type { ProjectSummary, RenderHistoryItem, TemplateItem } from '@quran-reels/shared-types';
import { api } from '../../../services/api.ts';
import { friendlyRenderError } from '../../../services/renderMessages.ts';
import { PREFERRED_RECITER_KEY, readReelPrefill } from '../../studio-discover/reelPrefill.ts';
import { templateDesign, templateThumb } from '../../studio-design/templateDefaults.ts';
import { bytes, catName, clock, DEFAULT_DESIGN, errText, STATUS_LABEL } from '../kit.tsx';
import { Tabs } from './controls.tsx';
import { AyahPicker, BTN, MAIN_BTN, ON_BTN, ReciterPicker, SearchButton, useSurahList, type Range, type ReciterPick } from './Pickers.tsx';
import { loadVideoFile, saveVideo, shareVideo, type VideoFile } from './saveVideo.ts';
import { setReciter, versesOf } from './useEditor.ts';
import { keepProjects, lastProjects, lastTemplates, quickTemplates } from '../studioCache.ts';

type Section = 'home' | 'exports' | 'templates';
const ICO = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:bg-white/10';
const editorUrl = (id: string) => `/app/studio/editor?projectId=${encodeURIComponent(id)}`;

export function PhoneHome({ accessToken, section }: { accessToken: string; section: Section }) {
  const navigate = useNavigate();
  const items: Array<[Section | 'new', string, typeof Plus, string]> = [
    ['new', 'New video', Plus, '/app/studio/new'],
    ['home', 'My videos', FolderOpen, '/app/studio'],
    ['exports', 'Finished', Download, '/app/studio?section=exports'],
    ['templates', 'Templates', LayoutTemplate, '/app/studio?section=templates'],
  ];
  return (
    <div className="flex h-full min-h-0">
      <nav aria-label="Studio" className="flex w-[138px] shrink-0 flex-col gap-1 overflow-y-auto border-e border-white/10 p-2">
        <button type="button" onClick={() => navigate('/')} className="mb-1 flex h-11 items-center gap-2 rounded-xl px-2 text-[14px] font-semibold active:bg-white/10">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" /> Studio
        </button>
        {items.map(([k, label, Icon, to]) => (
          <button key={k} type="button" aria-current={k === section ? 'page' : undefined} onClick={() => navigate(to, { replace: k !== 'new' })} className={`flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-start text-[13.5px] font-semibold ${k === 'new' ? 'bg-[#F2C94C] text-[#1A1405]' : k === section ? 'bg-white/12' : 'text-white/80 active:bg-white/10'}`}>
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>
      <main className="min-w-0 flex-1">{section === 'exports' ? <Exports token={accessToken} /> : section === 'templates' ? <Templates /> : <Projects token={accessToken} />}</main>
    </div>
  );
}

const Wait = () => (
  <p className="flex items-center justify-center gap-2 py-12 text-[14px] text-white/80">
    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading…
  </p>
);
const Alert = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="mb-2 rounded-lg bg-amber-500/15 px-3 py-2 text-[13.5px] text-amber-100">{children}</p> : null);

function Projects({ token }: { token: string }) {
  const navigate = useNavigate();
  const [items, setItems] = useState<ProjectSummary[] | null>(lastProjects);
  const [templates, setTemplates] = useState<TemplateItem[]>(() => lastTemplates() ?? []);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'open' | 'done' | 'fav'>('all');
  const [menu, setMenu] = useState<ProjectSummary | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    // No token yet: the session is still being restored and last time's list is shown.
    async () => {
      if (!token) return;
      await api
        .listProjects(token, 1, 100)
        .then((p) => {
          setItems(p.projects);
          keepProjects(p.projects);
        })
        .catch((err) => setError(errText(err, 'Your videos could not be loaded.')));
    },
    [token],
  );
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    // The pictures of the list; the list itself does not wait for them.
    quickTemplates()
      .then((t) => setTemplates(t.templates))
      .catch(() => undefined);
  }, []);
  const done = (p: ProjectSummary) => p.status === 'completed' || p.isRendered === true;
  const n = q.toLowerCase();
  const shown = (items ?? []).filter((p) => (tab === 'all' || (tab === 'open' ? !done(p) : tab === 'done' ? done(p) : p.isFavorite)) && (!n || p.title.toLowerCase().includes(n) || (p.quranReference ?? '').toLowerCase().includes(n)));
  const close = () => {
    setMenu(null);
    setSure(false);
  };
  async function run(what: 'fav' | 'copy' | 'delete') {
    if (!menu || !token) return;
    setBusy(true);
    setError(null);
    try {
      if (what === 'fav') await api.updateProject(token, menu.id, { settings: { isFavorite: !menu.isFavorite } });
      if (what === 'copy') await api.duplicateProject(token, menu.id);
      if (what === 'delete') await api.deleteProject(token, menu.id);
      await load();
    } catch (err) {
      setError(errText(err, 'That did not work. Please try again.'));
    } finally {
      setBusy(false);
      close();
    }
  }
  return (
    <div className="flex h-full min-h-0 flex-col px-3 pt-2">
      <div className="flex shrink-0 items-start gap-2">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            ['all', 'All'],
            ['open', 'In work'],
            ['done', 'Finished'],
            ['fav', 'Favourites'],
          ]}
        />
        <SearchButton value={q} label="Search my videos" onChange={setQ} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
        <Alert>{error}</Alert>
        {items === null ? (
          !error && <Wait />
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <Clapperboard className="h-10 w-10 text-[#F2C94C]" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-[15px] text-white/85">{items.length === 0 ? 'Choose ayahs and a reciter. The video is made for you, and you can change everything.' : 'No video matches.'}</p>
            {items.length === 0 && (
              <button type="button" onClick={() => navigate('/app/studio/new')} className={`${MAIN_BTN} h-12 px-7 text-[15.5px]`}>
                <Plus className="h-5 w-5" aria-hidden="true" /> New video
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {shown.map((p) => {
              const [label, color] = STATUS_LABEL[p.status] ?? [p.status, 'text-white/70'];
              return (
                <div key={p.id} className="relative overflow-hidden rounded-xl bg-white/[0.06]">
                  <button type="button" onClick={() => navigate(editorUrl(p.id))} className="block w-full text-start active:brightness-125">
                    <img src={templateThumb(templates.find((t) => t.id === p.templateId) ?? null)} alt="" loading="lazy" className="h-[88px] w-full object-cover" />
                    <span className="block px-2.5 pb-2 pt-1.5">
                      <span className="block truncate pe-7 text-[14px] font-semibold">{p.title}</span>
                      <span className="block truncate text-[12px] text-white/70">
                        <span className={color}>{label}</span>
                        {p.reciterName ? ` · ${p.reciterName}` : p.quranReference ? ` · ${p.quranReference}` : ''}
                      </span>
                    </span>
                  </button>
                  <button type="button" aria-label={`More for ${p.title}`} onClick={() => setMenu(p)} className="absolute bottom-1 right-0 flex h-11 w-9 items-center justify-center">
                    <MoreVertical className="h-5 w-5" aria-hidden="true" />
                  </button>
                  {p.isFavorite && <Star className="absolute left-2 top-2 h-4 w-4 fill-[#F2C94C] text-[#F2C94C]" aria-label="Favourite" />}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {menu && (
        <div role="dialog" aria-modal="true" aria-label={menu.title} className="absolute inset-0 z-40 flex items-center justify-center bg-black/65" onClick={close}>
          <div onClick={(e) => e.stopPropagation()} className="w-[340px] rounded-2xl border border-white/10 bg-[#0B1F1A] p-3">
            <div className="mb-1 flex items-center">
              <p className="min-w-0 flex-1 truncate ps-1 text-[16px] font-bold">{menu.title}</p>
              <button type="button" aria-label="Close" onClick={close} className={ICO}>
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {sure ? (
              <>
                <p className="mb-3 px-1 text-[14px] leading-snug text-white/85">Delete this video? This cannot be undone. Videos you already downloaded stay on your phone.</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setSure(false)} className={`${BTN} h-11 text-[14px] font-semibold`}>
                    Keep
                  </button>
                  <button type="button" disabled={busy} onClick={() => void run('delete')} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#B91C1C] text-[14px] font-semibold disabled:opacity-60">
                    {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Delete
                  </button>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button type="button" disabled={busy} onClick={() => void run('fav')} className={`${BTN} h-16 flex-col text-[12.5px]`}>
                  <Star className={`h-5 w-5 ${menu.isFavorite ? 'fill-[#F2C94C] text-[#F2C94C]' : ''}`} aria-hidden="true" /> {menu.isFavorite ? 'Unmark' : 'Favourite'}
                </button>
                <button type="button" disabled={busy} onClick={() => void run('copy')} className={`${BTN} h-16 flex-col text-[12.5px]`}>
                  <Copy className="h-5 w-5" aria-hidden="true" /> Make a copy
                </button>
                <button type="button" disabled={busy} onClick={() => setSure(true)} className={`${BTN} h-16 flex-col text-[12.5px] !text-[#FCA5A5]`}>
                  <Trash2 className="h-5 w-5" aria-hidden="true" /> Delete
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Exports({ token }: { token: string }) {
  const [items, setItems] = useState<RenderHistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // The file is loaded with the first tap; the phone's share menu then opens with the second.
  const [ready, setReady] = useState<{ id: string; v: VideoFile; use: 'save' | 'share' } | null>(null);
  const load = useCallback(() => api.listRenderHistory(token).then((r) => setItems(r.renders)).catch((err) => setError(errText(err, 'Your finished videos could not be loaded.'))), [token]);
  useEffect(() => {
    void load();
  }, [load]);
  const working = items?.some((r) => !['completed', 'failed', 'expired'].includes(r.status));
  useEffect(() => {
    if (!working) return;
    const t = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(t);
  }, [working, load]);
  const act = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    setNote(null);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errText(err, 'That did not work. Please try again.'));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="h-full overflow-y-auto overscroll-contain px-3 py-2">
      <Alert>{error}</Alert>
      {note && <p className="mb-2 text-[13.5px] text-white/85">{note}</p>}
      {items === null ? (
        !error && <Wait />
      ) : items.length === 0 ? (
        <p className="py-12 text-center text-[15px] text-white/80">Your finished videos appear here.</p>
      ) : (
        <>
          <p className="mb-2 text-[12.5px] text-white/70">Files are kept for a limited time. Download the ones you want to keep.</p>
          <div className="grid grid-cols-2 gap-2">
            {items.map((r) => {
              const id = r.status === 'completed' ? r.exportId : null;
              return (
                <div key={r.jobId} className="rounded-xl bg-white/[0.06] px-3 py-2.5">
                  <p className="truncate text-[14px] font-semibold">{r.projectTitle}</p>
                  <p className="truncate text-[12px] tabular-nums text-white/70">
                    {[r.durationMs ? clock(r.durationMs) : null, r.resolution, r.aspectRatio, r.sizeBytes ? bytes(r.sizeBytes) : null].filter(Boolean).join(' · ')}
                  </p>
                  {id ? (
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['save', 'Download', 'Save now', Download],
                          ['share', 'Share', 'Share now', Share2],
                        ] as const
                      ).map(([use, label, now, Icon]) => {
                        const on = ready?.id === id && ready.use === use;
                        return (
                          <button
                            key={use}
                            type="button"
                            disabled={busy !== null}
                            onClick={() =>
                              void act(`${id}${use}`, async () => {
                                const v = ready?.id === id ? ready.v : null;
                                if (v) setNote(await (use === 'save' ? saveVideo(v) : shareVideo(v)));
                                else setReady({ id, use, v: await loadVideoFile(token, id, r.projectTitle) });
                              })
                            }
                            className={`${on ? ON_BTN : BTN} h-10 text-[13px] font-semibold`}
                          >
                            {busy === `${id}${use}` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />} {on ? now : label}
                          </button>
                        );
                      })}
                    </div>
                  ) : r.status === 'failed' ? (
                    <>
                      <p className="mt-1 text-[12.5px] leading-snug text-[#FCA5A5]">{friendlyRenderError(r.errorMessage ?? '')}</p>
                      <button type="button" disabled={busy === r.jobId} onClick={() => void act(r.jobId, () => api.retryRenderJob(token, r.jobId).then(load))} className={`${BTN} mt-1.5 h-10 w-full text-[13px] font-semibold`}>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
                      </button>
                    </>
                  ) : (
                    <p className="mt-2 text-[13px] text-[#F2C94C]">{r.status === 'expired' ? 'Removed after its time. Export it again from the video.' : `In work, ${r.progressPct}%`}</p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function Templates() {
  const navigate = useNavigate();
  const [items, setItems] = useState<TemplateItem[] | null>(null);
  const [ratio, setRatio] = useState('9:16');
  const [cat, setCat] = useState('All');
  useEffect(() => {
    api
      .getTemplates()
      .then((r) => setItems(r.templates))
      .catch(() => setItems([]));
  }, []);
  const inRatio = (items ?? []).filter((t) => t.aspectRatio === ratio);
  return (
    <div className="flex h-full min-h-0 flex-col px-3 pt-2">
      <Tabs value={ratio} onChange={(r) => (setRatio(r), setCat('All'))} items={[['9:16', 'Reels 9:16'], ['1:1', 'Square 1:1'], ['16:9', 'YouTube 16:9']]} />
      <Tabs value={cat} onChange={setCat} items={['All', ...new Set(inRatio.map((t) => t.category))].map((c) => [c, catName(c)] as const)} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
        {items === null ? (
          <Wait />
        ) : (
          <div className="grid grid-cols-5 gap-2">
            {inRatio
              .filter((t) => cat === 'All' || t.category === cat)
              .map((t) => (
                <button key={t.id} type="button" onClick={() => navigate(`/app/studio/new?template=${encodeURIComponent(t.id)}&ratio=${encodeURIComponent(t.aspectRatio)}`)} className="relative h-[120px] overflow-hidden rounded-xl border border-white/10 active:brightness-125">
                  <img src={templateThumb(t)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/90 to-transparent px-2 pb-1.5 pt-6 text-start text-[12px] font-semibold">{t.name}</span>
                </button>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** New video: ayahs, then reciter. Everything else gets a good start and is changed in the editor. */
export function PhoneNew({ accessToken }: { accessToken: string }) {
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const prefill = useMemo(() => readReelPrefill(sp), [sp]);
  const surahs = useSurahList();
  const [range, setRange] = useState<Range>(prefill ?? { surah: 1, from: 1, to: 7 });
  const [step, setStep] = useState<'ayahs' | 'reciter'>(prefill ? 'reciter' : 'ayahs');
  const r0 = sp.get('ratio');
  const [ratio, setRatio] = useState<'9:16' | '1:1' | '16:9'>(r0 === '1:1' || r0 === '16:9' ? r0 : '9:16');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const surah = surahs.find((s) => s.surahNumber === range.surah);
  const ref = `${surah?.nameTransliteration ?? `Surah ${range.surah}`} ${range.from === range.to ? range.from : `${range.from}–${range.to}`}`;

  async function create(p: ReciterPick) {
    setBusy('id' in p ? p.id : p.recitationId);
    setError(null);
    try {
      let id = made;
      if (!id) {
        const [{ editions }, { translations }, { templates }] = await Promise.all([api.getEditions(), api.getTranslations(), api.getTemplates()]);
        if (!editions[0]) throw new Error('No Quran edition is available.');
        const fits = templates.filter((t) => t.aspectRatio === ratio);
        const wanted = templates.find((t) => t.id === sp.get('template'));
        const template = wanted && wanted.aspectRatio === ratio ? wanted : (fits.find((t) => typeof t.spec?.videoUrl === 'string') ?? fits[0] ?? templates[0]);
        const res = await api.createProject(accessToken, {
          title: ref,
          editionId: editions[0].id,
          translationId: translations.find((t) => t.languageCode === 'en')?.id ?? translations[0]?.id ?? null,
          templateId: template?.id ?? null,
          settings: { creationMethod: 'quran', aspectRatio: ratio, resolution: '1080p', fps: 30, design: { ...DEFAULT_DESIGN, ...(template ? templateDesign(template) : {}) } },
          verses: versesOf(range),
        });
        id = res.id;
        // Kept for a second try with another reciter: no heap of empty videos.
        setMade(id);
      } else await api.updateProject(accessToken, id, { title: ref, verses: versesOf(range), settings: { aspectRatio: ratio } });
      await setReciter(accessToken, id, range, p);
      navigate(editorUrl(id), { replace: true });
    } catch (err) {
      setError(errText(err, err instanceof Error ? err.message : 'The video could not be started.'));
      setBusy(null);
    }
  }
  // A reciter chosen on the site before coming here is offered first.
  const preferred = typeof window === 'undefined' ? null : window.sessionStorage.getItem(PREFERRED_RECITER_KEY);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-12 shrink-0 items-center gap-2 px-1.5">
        <button type="button" aria-label="Back" onClick={() => (step === 'reciter' ? setStep('ayahs') : navigate('/app/studio'))} disabled={busy !== null} className={ICO}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="min-w-0 truncate text-[16px] font-bold">{step === 'ayahs' ? 'Which ayahs?' : `Who recites ${ref}?`}</h1>
        <span className="flex-1" />
        {step === 'ayahs' ? (
          <>
            <div role="radiogroup" aria-label="Shape of the video" className="flex gap-1">
              {(['9:16', '1:1', '16:9'] as const).map((r) => (
                <button key={r} type="button" role="radio" aria-checked={r === ratio} onClick={() => setRatio(r)} className={`${r === ratio ? ON_BTN : BTN} h-9 px-2.5 text-[13px] font-semibold tabular-nums`}>
                  {r}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setStep('reciter')} className={`${MAIN_BTN} ms-1 h-10 px-5 text-[14.5px]`}>
              Reciter <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        ) : (
          busy && (
            <span role="status" className="flex items-center gap-2 pe-3 text-[13.5px] text-[#F2C94C]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Making your video…
            </span>
          )
        )}
      </header>
      <div className="min-h-0 flex-1 px-3 pb-2">
        {error && <Alert>{error}</Alert>}
        {step === 'ayahs' ? <AyahPicker value={range} onChange={setRange} /> : <ReciterPicker token={accessToken} range={range} current={preferred} busy={busy} onPick={(p) => void create(p)} />}
      </div>
    </div>
  );
}
