/**
 * Studio on a phone, part 3: preview and quality check (105), Quran integrity check (106),
 * render and export (107), sharing (111), export history (108), project management (112)
 * and the Studio helper (109).
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  FolderOpen,
  Loader2,
  Mic,
  Palette,
  Pencil,
  Play,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import type { ExportValidationResult, ProjectSummary, RenderHistoryItem, RenderJobStatusResponse, StudioSummaryStats, TemplateItem, VerificationCheckResult } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { friendlyRenderError } from '../../services/renderMessages.ts';
import { templateThumb } from '../studio-design/templateDefaults.ts';
import { CARD, GOLD, GOLD_CARD, FIELD, ON, Bar, Empty, Heading, Hero, Line, Pills, Row, Sheet } from '../app/ui.tsx';
import shieldQuran from '../../assets/app/shield-quran.webp';
import { catName, ErrorNote, Loading, SelectLine, StudioScreen, bytes, clock, errText, nextStepUrl, useProjectId } from './kit.tsx';
import { Preview, useDesign } from './StudioPhoneDesign.tsx';
import { TemplatePlayer } from '../scene/TemplatePlayer.tsx';
import { TemplateThumb } from '../studio-design/TemplateThumb.tsx';
import { ProjectRow } from './StudioPhoneFlow.tsx';

type Props = { accessToken: string };

/** Downloads a finished video, or hands it to the phone's share menu (Instagram, WhatsApp…). */
async function getVideoFile(accessToken: string, exportId: string, title: string): Promise<{ url: string; file: File | null }> {
  const base = title.replace(/[^\w\- ]+/g, '').trim() || 'quran-video';
  // A link that saves the file; the page fetch (for the share menu) works only where R2 allows it.
  const { downloadUrl } = await api.getExportDownload(accessToken, exportId, base);
  try {
    const res = await fetch(downloadUrl);
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    return { url: downloadUrl, file: new File([blob], `${base}.mp4`, { type: 'video/mp4' }) };
  } catch {
    return { url: downloadUrl, file: null };
  }
}

export async function saveVideo(accessToken: string, exportId: string, title: string) {
  // The link itself makes the browser save the file: no need to load the video into the page.
  const base = title.replace(/[^\w\- ]+/g, '').trim() || 'quran-video';
  const { downloadUrl } = await api.getExportDownload(accessToken, exportId, base);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Returns a message for the screen, or null when the share menu opened. */
export async function shareVideo(accessToken: string, exportId: string, title: string, text: string): Promise<string | null> {
  const { url, file } = await getVideoFile(accessToken, exportId, title);
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, text });
      return null;
    }
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return null;
    }
    await navigator.clipboard.writeText(url);
    return 'Private link copied. It works for a limited time.';
  } catch (err) {
    return err instanceof DOMException && err.name === 'AbortError' ? null : 'The share menu could not be opened.';
  }
}

function Checks({ items }: { items: VerificationCheckResult[] }) {
  return (
    <ul className="divide-y divide-white/8">
      {items.map((c) => (
        <li key={c.code} className="flex items-start gap-3 py-2.5">
          {c.passed ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#86EFAC]" aria-hidden="true" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FCA5A5]" aria-hidden="true" />}
          <span className="min-w-0 flex-1">
            <span className="block text-[15.5px] font-semibold text-white">{c.label}</span>
            <span className="block text-[13.5px] leading-snug text-[#C3D4CE]">{c.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ───────────── 105 · 106 · 107 · Preview, integrity check, render ───────────── */

type Step = 'preview' | 'verify' | 'render';
const RES: Record<string, string> = { '720p': '720p', '1080p': '1080p', '1440p': '1440p (2K)', '2160p': '2160p (4K)' };

export function PhoneStudioExport({ accessToken }: Props) {
  const navigate = useNavigate();
  const projectId = useProjectId();
  const d = useDesign(accessToken, projectId);
  const [step, setStep] = useState<Step>('preview');
  const [validation, setValidation] = useState<ExportValidationResult | null>(null);
  const [report, setReport] = useState<{ passed: boolean; checks: VerificationCheckResult[]; summary: string } | null>(null);
  const [resolution, setResolution] = useState<'720p' | '1080p' | '1440p' | '2160p'>('1080p');
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [caps, setCaps] = useState<{ resolutions: string[]; frameRates: number[] }>({ resolutions: ['720p', '1080p'], frameRates: [24, 30, 60] });
  const [job, setJob] = useState<RenderJobStatusResponse | null>(null);
  const [pollRetry, setPollRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) navigate('/app/studio/new', { replace: true });
  }, [navigate, projectId]);
  useEffect(() => {
    api
      .getRendererCapabilities()
      .then((r) => setCaps({ resolutions: r.capabilities.resolutions, frameRates: r.capabilities.frameRates }))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    const s = d.project?.settings;
    if (!s) return;
    setResolution(s.resolution);
    setFps(s.fps);
  }, [d.project]);

  const ratio = d.project?.settings.aspectRatio ?? '9:16';
  // 105: the quality checks for the chosen output.
  useEffect(() => {
    if (!projectId || !d.ready) return;
    let alive = true;
    setValidation(null);
    api
      .validateExport(accessToken, projectId, { aspectRatio: ratio, resolution, fps })
      .then((v) => alive && setValidation(v))
      .catch((err) => alive && setError(errText(err, 'The video could not be checked.')));
    return () => {
      alive = false;
    };
  }, [accessToken, projectId, d.ready, ratio, resolution, fps]);

  // 107: follow the render until it is done.
  useEffect(() => {
    if (!job || job.status === 'completed' || job.status === 'failed' || job.status === 'expired') return;
    const timer = window.setTimeout(() => {
      api
        .getRenderJob(accessToken, job.id)
        .then((r) => setJob(r.renderJob))
        // A failed check (e.g. the server restarting) schedules another one instead of stopping.
        .catch(() => setPollRetry((n) => n + 1));
    }, pollRetry > 0 ? 3000 : 2000);
    return () => window.clearTimeout(timer);
  }, [accessToken, job, pollRetry]);

  async function verify() {
    if (!projectId) return;
    setBusy(true);
    setError(null);
    try {
      await d.save();
      const r = await api.verifyProject(accessToken, projectId);
      setReport({ passed: r.report.passed, checks: r.report.checks, summary: r.report.summaryMessage });
    } catch (err) {
      setError(errText(err, 'The check could not run.'));
    } finally {
      setBusy(false);
    }
  }

  async function render() {
    if (!projectId) return;
    const templateId = d.templateId ?? d.templates[0]?.id ?? null;
    if (!templateId) {
      setError('Videos cannot be made yet: no video templates are set up on the server.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.updateProject(accessToken, projectId, { settings: { aspectRatio: ratio, resolution, fps } });
      const v = await api.verifyProject(accessToken, projectId);
      if (!v.report.passed) {
        setReport({ passed: false, checks: v.report.checks, summary: v.report.summaryMessage });
        setStep('verify');
        return;
      }
      const res = await api.submitRender(accessToken, projectId, templateId);
      const detail = await api.getRenderJob(accessToken, res.jobId);
      setJob(detail.renderJob);
    } catch (err) {
      setError(errText(err, 'The render could not start.'));
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!job) return;
    try {
      await api.cancelRenderJob(accessToken, job.id);
      const r = await api.getRenderJob(accessToken, job.id);
      setJob(r.renderJob);
    } catch (err) {
      setError(errText(err, 'The render could not be stopped.'));
    }
  }

  const title = d.project?.title ?? 'Quran video';
  const ref = d.ayahs.length ? `${d.ayahs[0].surahNameTransliteration} ${d.ayahs[0].ayahNumber}${d.ayahs.length > 1 ? `–${d.ayahs[d.ayahs.length - 1].ayahNumber}` : ''}` : '';
  const titles: Record<Step, [string, string]> = {
    preview: ['Video Preview & Quality', 'Watch your video and check its quality'],
    verify: ['Quran Integrity Check', 'Make sure every word is exactly right'],
    render: ['Render & Export Video', 'Choose the output and make the file'],
  };

  return (
    <StudioScreen title={titles[step][0]} sub={titles[step][1]} back={projectId ? `/app/studio/editor?projectId=${projectId}` : '/app/studio'}>
      <Pills
        label="Export steps"
        value={step}
        onChange={setStep}
        items={[
          ['preview', '1 Preview'],
          ['verify', '2 Check'],
          ['render', '3 Export'],
        ]}
      />
      <ErrorNote>{error ?? d.error}</ErrorNote>
      {!d.ready ? (
        !d.error && <Loading />
      ) : step === 'preview' ? (
        <>
          <Preview d={d} accessToken={accessToken} />
          <section className={`${GOLD_CARD} px-4 py-1`} aria-label="Quality checks">
            <h2 className="flex items-center gap-2 border-b border-white/10 py-2.5 text-[17px] font-bold text-white">
              <ShieldCheck className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> Quality Check
              {validation && (
                <span className={`ms-auto text-[13px] ${validation.state === 'READY' ? 'text-[#86EFAC]' : validation.state === 'BLOCKED' ? 'text-[#FCA5A5]' : 'text-[#FDE68A]'}`}>
                  {validation.state === 'READY' ? 'Ready' : validation.state === 'BLOCKED' ? 'Not ready' : 'Please review'}
                </span>
              )}
            </h2>
            {validation ? <Checks items={validation.checks} /> : <Loading label="Checking…" />}
          </section>
          <div className="mt-3 space-y-2.5">
            <button type="button" disabled={validation?.state === 'BLOCKED'} onClick={() => setStep('verify')} className={GOLD}>
              Looks Good – Continue <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <Link to={`/app/studio/editor?projectId=${projectId}`} className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#B8923F]/70 text-[16px] font-semibold text-white">
              <Pencil className="h-5 w-5" aria-hidden="true" /> Back to Edit
            </Link>
          </div>
        </>
      ) : step === 'verify' ? (
        <>
          <Hero src={shieldQuran} className="h-[132px]" />
          {!report ? (
            <>
              <p className="mb-3 text-center text-[15px] leading-relaxed text-[#D5E2DE]">The server compares your video with the verified Quran text: every word, the ayah order, the translation and the word timings.</p>
              <button type="button" disabled={busy} onClick={() => void verify()} className={GOLD}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-5 w-5" aria-hidden="true" />} Run the Check
              </button>
            </>
          ) : (
            <>
              <section className={`${GOLD_CARD} px-4 py-1`} aria-label="Check results">
                <Checks items={report.checks} />
              </section>
              <div className={`mt-3 flex items-center gap-3 rounded-2xl border px-4 py-3 ${report.passed ? 'border-[#86EFAC]/60 bg-[#14532D]/40' : 'border-[#FCA5A5]/50 bg-[#7F1D1D]/30'}`} role="status">
                {report.passed ? <ShieldCheck className="h-9 w-9 shrink-0 text-[#86EFAC]" aria-hidden="true" /> : <AlertTriangle className="h-9 w-9 shrink-0 text-[#FCA5A5]" aria-hidden="true" />}
                <div>
                  <p className="text-[17px] font-bold text-white">{report.passed ? 'Check Passed' : 'Check Not Passed'}</p>
                  <p className="text-[14px] text-[#D5E2DE]">{report.passed ? 'Your video is ready to export.' : report.summary}</p>
                </div>
              </div>
              <div className="mt-3">
                {report.passed ? (
                  <button type="button" onClick={() => setStep('render')} className={GOLD}>
                    Continue to Export <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                ) : (
                  <Link to={`/app/studio/sync?projectId=${projectId}`} className={GOLD}>
                    Fix in Word Sync <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className={`${CARD} mb-3 flex items-center gap-3 overflow-hidden`}>
            <img src={templateThumb(d.templates.find((t) => t.id === d.templateId) ?? null)} alt="" className="h-[92px] w-[92px] shrink-0 object-cover" />
            <div className="min-w-0 flex-1 py-2 text-[14px] text-[#D5E2DE]">
              <p className="truncate text-[16px] font-semibold text-white">{title}</p>
              <p className="truncate">{ref}</p>
              <p className="tabular-nums">
                {clock(d.durationMs)} · {ratio} · MP4
              </p>
            </div>
          </div>
          <section className={`${GOLD_CARD} mb-3 px-4 py-1`} aria-label="Export settings">
            <SelectLine label="Resolution" value={resolution} onChange={setResolution} options={caps.resolutions.map((r) => [r as typeof resolution, RES[r] ?? r])} />
            <SelectLine label="Frame Rate" value={fps} onChange={setFps} options={caps.frameRates.map((f) => [f as typeof fps, `${f} FPS`])} />
            <Line label="Format">
              <span className="text-[15px] text-white">MP4 (H.264 + AAC)</span>
            </Line>
          </section>

          {!job ? (
            <button type="button" disabled={busy} onClick={() => void render()} className={GOLD}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Clapperboard className="h-5 w-5" aria-hidden="true" />} Start Export
            </button>
          ) : (
            <section className={`${GOLD_CARD} px-4 py-3`} aria-label="Export progress">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[17px] font-bold text-white">Export Progress</h2>
                <span className="text-[15px] tabular-nums text-white">{job.progressPct}%</span>
              </div>
              <Bar share={job.progressPct / 100} label="Export progress" />
              <ul className="mt-3 space-y-1.5 text-[14.5px]">
                {(
                  [
                    ['Waiting for the render engine', job.status !== 'queued'],
                    ['Rendering the video', job.status === 'verifying' || job.status === 'completed'],
                    ['Checking the finished file', job.status === 'completed'],
                  ] as const
                ).map(([label, ok]) => (
                  <li key={label} className="flex items-center gap-2 text-[#E3ECE9]">
                    {ok ? <CheckCircle2 className="h-4 w-4 text-[#86EFAC]" aria-hidden="true" /> : <span className="h-4 w-4 rounded-full border-2 border-white/40" aria-hidden="true" />} {label}
                  </li>
                ))}
              </ul>
              {job.status === 'queued' && typeof job.queuePosition === 'number' && job.queuePosition > 0 && <p className="mt-2 text-[14px] text-[#D5E2DE]">{job.queuePosition} video(s) ahead of yours.</p>}
              {job.status === 'queued' && job.renderEngineOnline === false && <p className="mt-2 text-[14px] text-[#FDE68A]">The render engine is offline just now. Your video will start when it is back.</p>}
              {job.status === 'failed' && <ErrorNote>{friendlyRenderError(job.errorMessage ?? 'The render failed.')}</ErrorNote>}
              {job.status === 'completed' && job.exportId ? (
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={() => void saveVideo(accessToken, job.exportId!, title)} className={`flex h-12 items-center justify-center gap-2 rounded-full border text-[15.5px] font-semibold text-white ${ON}`}>
                    <Download className="h-5 w-5" aria-hidden="true" /> Download
                  </button>
                  <button type="button" onClick={() => void shareVideo(accessToken, job.exportId!, title, `${title} – ${ref} #Quran`).then(setNote)} className={`flex h-12 items-center justify-center gap-2 rounded-full border text-[15.5px] font-semibold text-white ${ON}`}>
                    <Share2 className="h-5 w-5" aria-hidden="true" /> Share
                  </button>
                </div>
              ) : job.status === 'failed' ? (
                <button type="button" onClick={() => void api.retryRenderJob(accessToken, job.id).then(() => api.getRenderJob(accessToken, job.id)).then((r) => setJob(r.renderJob)).catch((err) => setError(errText(err, 'The render could not restart.')))} className={`mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border text-[15.5px] font-semibold text-white ${ON}`}>
                  <RefreshCw className="h-5 w-5" aria-hidden="true" /> Try Again
                </button>
              ) : (
                <button type="button" onClick={() => void cancel()} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-white/25 text-[15.5px] font-semibold text-white">
                  <X className="h-5 w-5" aria-hidden="true" /> Cancel Export
                </button>
              )}
              {note && <p className="mt-2 text-center text-[14px] text-[#D5E2DE]">{note}</p>}
            </section>
          )}
          {job?.status === 'completed' && (
            <p className="mt-3 text-center text-[14px] leading-relaxed text-[#C3D4CE]">
              Share opens your phone’s own menu, so you can post to Instagram, TikTok, WhatsApp, YouTube or any app you have. Your videos stay in <Link to="/app/studio?section=exports" className="text-[#FDE68A] underline">Exports</Link>.
            </p>
          )}
        </>
      )}
    </StudioScreen>
  );
}

/* ───────────── 108 · Export history and downloads ───────────── */

export function PhoneStudioExports({ accessToken }: Props) {
  const [items, setItems] = useState<RenderHistoryItem[] | null>(null);
  const [summary, setSummary] = useState<StudioSummaryStats | null>(null);
  const [tab, setTab] = useState<'all' | 'done' | 'working'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    Promise.all([api.listRenderHistory(accessToken), api.getStudioSummary(accessToken)])
      .then(([r, s]) => {
        setItems(r.renders);
        setSummary(s.summary);
      })
      .catch((err) => setError(errText(err, 'Your exports could not be loaded.')));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const shown = (items ?? []).filter((r) => (tab === 'done' ? r.status === 'completed' : tab === 'working' ? r.status !== 'completed' : true));
  const refOf = (r: RenderHistoryItem) => (r.surahName ? `${r.surahName} ${r.ayahStart ?? ''}${r.ayahEnd && r.ayahEnd !== r.ayahStart ? `–${r.ayahEnd}` : ''}` : '');

  async function act(r: RenderHistoryItem, what: 'save' | 'share' | 'retry') {
    setBusyId(r.jobId);
    setNote(null);
    try {
      if (what === 'retry') {
        await api.retryRenderJob(accessToken, r.jobId);
        await load();
      } else if (r.exportId) {
        if (what === 'save') await saveVideo(accessToken, r.exportId, r.projectTitle);
        else setNote(await shareVideo(accessToken, r.exportId, r.projectTitle, `${r.projectTitle} – ${refOf(r)} #Quran`));
      }
    } catch (err) {
      setNote(errText(err, 'That did not work. Please try again.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <StudioScreen title="Export History & Downloads" sub="Your finished videos">
      <Pills
        label="Exports"
        value={tab}
        onChange={setTab}
        items={[
          ['all', 'All'],
          ['done', 'Completed'],
          ['working', 'In progress'],
        ]}
      />
      <ErrorNote>{error}</ErrorNote>
      {note && <p className="mb-3 rounded-xl bg-white/5 px-3.5 py-2.5 text-center text-[14.5px] text-white">{note}</p>}
      {items === null ? (
        !error && <Loading />
      ) : shown.length === 0 ? (
        <Empty icon={Download}>No videos here yet. Finished videos appear here.</Empty>
      ) : (
        shown.map((r) => {
          const done = r.status === 'completed' && r.exportId;
          return (
            <div key={r.jobId} className={`${CARD} mb-2.5 px-3.5 py-3`}>
              <div className="flex items-start gap-3">
                <Clapperboard className="mt-0.5 h-7 w-7 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-semibold text-white">{r.projectTitle}</p>
                  <p className="truncate text-[13.5px] text-[#C3D4CE]">{refOf(r)}</p>
                  <p className="text-[13px] tabular-nums text-[#C3D4CE]">
                    {r.durationMs ? clock(r.durationMs) : '--:--'} · {r.resolution} · {r.aspectRatio} · MP4{r.sizeBytes ? ` · ${bytes(r.sizeBytes)}` : ''}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[12.5px] ${done ? 'border-[#86EFAC]/60 text-[#86EFAC]' : r.status === 'failed' ? 'border-[#FCA5A5]/60 text-[#FCA5A5]' : 'border-[#FDE68A]/60 text-[#FDE68A]'}`}>
                  {done ? 'Completed' : r.status === 'failed' ? 'Failed' : r.status === 'expired' ? 'Expired' : `${r.progressPct}%`}
                </span>
              </div>
              {r.status === 'failed' && r.errorMessage && <p className="mt-1.5 text-[13.5px] text-[#FCA5A5]">{friendlyRenderError(r.errorMessage)}</p>}
              {(done || r.status === 'failed') && (
                <div className="mt-2.5 grid grid-flow-col gap-2">
                  {done ? (
                    <>
                      <button type="button" disabled={busyId === r.jobId} onClick={() => void act(r, 'save')} className="flex h-11 items-center justify-center gap-2 rounded-full border border-[color:var(--ap-on)] text-[14.5px] font-semibold text-white disabled:opacity-50">
                        <Download className="h-4 w-4" aria-hidden="true" /> Download
                      </button>
                      <button type="button" disabled={busyId === r.jobId} onClick={() => void act(r, 'share')} className="flex h-11 items-center justify-center gap-2 rounded-full border border-[color:var(--ap-on)] text-[14.5px] font-semibold text-white disabled:opacity-50">
                        {busyId === r.jobId ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />} Share
                      </button>
                    </>
                  ) : (
                    <button type="button" disabled={busyId === r.jobId} onClick={() => void act(r, 'retry')} className="flex h-11 items-center justify-center gap-2 rounded-full border border-[color:var(--ap-on)] text-[14.5px] font-semibold text-white disabled:opacity-50">
                      <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try Again
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
      {summary && (
        <section className={`${GOLD_CARD} mt-3 px-4 py-3`} aria-label="Storage">
          <p className="flex items-center justify-between text-[16px] font-semibold text-white">
            Storage used <span className="tabular-nums">{bytes(summary.storageUsedBytes)}</span>
          </p>
          <p className="mt-1 text-[13.5px] text-[#C3D4CE]">Finished files are kept for a limited time. Download the ones you want to keep.</p>
        </section>
      )}
    </StudioScreen>
  );
}

/* ───────────── 112 · Project management ───────────── */

type PFilter = 'all' | 'drafts' | 'done' | 'fav';

export function PhoneStudioProjects({ accessToken }: Props) {
  const navigate = useNavigate();
  const [items, setItems] = useState<ProjectSummary[] | null>(null);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<PFilter>('all');
  const [menu, setMenu] = useState<ProjectSummary | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    Promise.all([api.listProjects(accessToken, 1, 100), api.getTemplates()])
      .then(([p, t]) => {
        setItems(p.projects);
        setTemplates(t.templates);
      })
      .catch((err) => setError(errText(err, 'Your projects could not be loaded.')));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const isDone = (p: ProjectSummary) => p.status === 'completed' || p.isRendered === true;
  const counts = useMemo(() => {
    const all = items ?? [];
    return { all: all.length, drafts: all.filter((p) => !isDone(p)).length, done: all.filter(isDone).length, fav: all.filter((p) => p.isFavorite).length };
  }, [items]);
  const shown = (items ?? []).filter((p) => {
    if (filter === 'drafts' && isDone(p)) return false;
    if (filter === 'done' && !isDone(p)) return false;
    if (filter === 'fav' && !p.isFavorite) return false;
    const n = q.trim().toLowerCase();
    return !n || p.title.toLowerCase().includes(n) || (p.quranReference ?? '').toLowerCase().includes(n);
  });

  async function run(what: 'fav' | 'copy' | 'delete') {
    if (!menu) return;
    setBusy(true);
    setError(null);
    try {
      if (what === 'fav') await api.updateProject(accessToken, menu.id, { settings: { isFavorite: !menu.isFavorite } });
      if (what === 'copy') await api.duplicateProject(accessToken, menu.id);
      if (what === 'delete') await api.deleteProject(accessToken, menu.id);
      setMenu(null);
      setConfirmDelete(false);
      await load();
    } catch (err) {
      setError(errText(err, 'That did not work. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <StudioScreen title="Project Management" sub="Open, copy and tidy your projects">
      <label className="relative mb-3 block">
        <span className="sr-only">Search projects</span>
        <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#C3D4CE]" aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects…" className={`${FIELD} ps-11`} />
      </label>
      <Pills
        label="Projects"
        value={filter}
        onChange={setFilter}
        items={[
          ['all', `All (${counts.all})`],
          ['drafts', `Drafts (${counts.drafts})`],
          ['done', `Completed (${counts.done})`],
          ['fav', `Favourites (${counts.fav})`],
        ]}
      />
      <ErrorNote>{error}</ErrorNote>
      {items === null ? (
        !error && <Loading />
      ) : shown.length === 0 ? (
        <Empty icon={FolderOpen}>{items.length === 0 ? 'No projects yet.' : 'No project matches.'}</Empty>
      ) : (
        shown.map((p) => <ProjectRow key={p.id} p={p} src={templateThumb(templates.find((t) => t.id === p.templateId) ?? null)} menu={() => setMenu(p)} />)
      )}
      <div className="mt-3">
        <Link to="/app/studio/new" className={GOLD}>
          New Project <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>

      {menu && (
        <Sheet
          title={menu.title}
          onClose={() => {
            setMenu(null);
            setConfirmDelete(false);
          }}
        >
          {!confirmDelete ? (
            <>
              <Row icon={Pencil} title="Open" sub="Go on where you stopped" onClick={() => navigate(nextStepUrl(menu))} />
              <Row icon={Star} title={menu.isFavorite ? 'Remove from Favourites' : 'Add to Favourites'} onClick={() => void run('fav')} right={busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} />
              <Row icon={Copy} title="Duplicate" sub="A copy to try another design" onClick={() => void run('copy')} right={busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} />
              <Row icon={Trash2} title="Delete" onClick={() => setConfirmDelete(true)} />
            </>
          ) : (
            <div className="pb-2">
              <p className="mb-3 text-[16px] leading-relaxed text-white">Delete “{menu.title}”? This cannot be undone. Videos you already downloaded stay on your phone.</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => setConfirmDelete(false)} className="h-12 rounded-full border border-white/25 text-[16px] font-semibold text-white">
                  Keep
                </button>
                <button type="button" disabled={busy} onClick={() => void run('delete')} className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#B91C1C] text-[16px] font-semibold text-white disabled:opacity-60">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Delete
                </button>
              </div>
            </div>
          )}
        </Sheet>
      )}
    </StudioScreen>
  );
}

/* ───────────── 109 · Studio helper ───────────── */

export function PhoneStudioHelper({ accessToken }: Props) {
  const [latest, setLatest] = useState<ProjectSummary | null>(null);
  useEffect(() => {
    api
      .listProjects(accessToken, 1, 1)
      .then((r) => setLatest(r.projects[0] ?? null))
      .catch(() => undefined);
  }, [accessToken]);
  const pid = latest ? encodeURIComponent(latest.id) : null;
  return (
    <StudioScreen title="Studio Helper" sub="Quick ways to make your video">
      <Heading>How can we help?</Heading>
      <Row icon={Clapperboard} title="Create a Quran video" sub="Choose a surah, ayahs and a reciter" to="/app/studio/new" />
      {latest && <Row icon={BookOpen} title="Continue my last video" sub={latest.title} to={nextStepUrl(latest)} />}
      <Row icon={Mic} title="Find a reciter" sub="Listen to reciters before you choose" to="/reciters" />
      <Row icon={Palette} title="Suggest a design" sub={latest ? `For “${latest.title}”` : 'Start a project first'} to={pid ? `/app/studio/design?projectId=${pid}&tab=templates` : '/app/studio/new'} />
      <Row icon={ShieldCheck} title="Check my video" sub={latest ? `Quality and Quran check for “${latest.title}”` : 'Start a project first'} to={pid ? `/app/studio/export?projectId=${pid}` : '/app/studio/new'} />
      <Row icon={Wand2} title="Templates" sub="Ready-made looks for Reels, Square and Landscape" to="/app/studio?section=templates" />
      <p className="mt-3 flex items-start gap-2 text-[14px] leading-relaxed text-[#C3D4CE]">
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#86EFAC]" aria-hidden="true" />
        Design suggestions come from the Studio’s built-in rules for each surah. The Quran text and recitations always come from verified sources.
      </p>
    </StudioScreen>
  );
}

/* ───────────── Template browser (dashboard tile) ───────────── */

export function PhoneStudioTemplates() {
  const [items, setItems] = useState<TemplateItem[] | null>(null);
  const [cat, setCat] = useState('All');
  const [watching, setWatching] = useState<TemplateItem | null>(null);
  const linkFor = (t: TemplateItem) => `/app/studio/new?method=template&template=${encodeURIComponent(t.id)}&ratio=${encodeURIComponent(t.aspectRatio)}`;
  useEffect(() => {
    api
      .getTemplates()
      .then((r) => setItems(r.templates))
      .catch(() => setItems([]));
  }, []);
  const cats = ['All', ...new Set((items ?? []).map((t) => t.category))];
  const shown = (items ?? []).filter((t) => cat === 'All' || t.category === cat);
  return (
    <StudioScreen title="Quran Video Templates" sub="Pick a look, then choose your ayahs">
      {(items?.length ?? 0) > 0 && <Pills label="Template kind" value={cat} onChange={setCat} items={cats.map((c) => [c, catName(c)] as [string, string])} />}
      {items === null ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty icon={Wand2}>No video templates are set up yet. You can still make a video and design it yourself.</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {shown.map((t) => (
            <div key={t.id} className="relative h-[180px] overflow-hidden rounded-2xl border-2 border-[#B8923F]/60">
            <Link to={linkFor(t)} className="absolute inset-0 active:brightness-125" aria-label={`Use ${t.name}`}>
              <TemplateThumb template={t} badgeAt="top-2 left-2" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-2.5 pb-2 pt-8">
                <span className="block truncate text-[15px] font-semibold text-white">{t.name}</span>
                <span className="text-[12.5px] tabular-nums text-[#D5E2DE]">
                  {catName(t.category)} · {t.aspectRatio}
                </span>
              </span>
            </Link>
            <button type="button" onClick={() => setWatching(t)} aria-label={`Play preview of ${t.name}`} className="absolute end-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/40 active:bg-black/80">
              <Play className="ms-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            </button>
            </div>
          ))}
        </div>
      )}
      {watching && (
        <Sheet title={watching.name} onClose={() => setWatching(null)}>
          <TemplatePlayer template={watching} className="mx-auto max-w-[250px]" />
          <Link to={linkFor(watching)} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#E4C77F] to-[#B8923F] text-[16px] font-bold text-[#08140F]">
            <Wand2 className="h-5 w-5" aria-hidden="true" /> Use This Template
          </Link>
        </Sheet>
      )}
    </StudioScreen>
  );
}
