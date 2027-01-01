/** Export: one button saves, checks every Quran word and makes the video. */
import { useEffect, useState } from 'react';
import { Check, Download, Loader2, RefreshCw, Share2, X, XCircle } from 'lucide-react';
import type { RenderJobStatusResponse, VerificationCheckResult } from '@quran-reels/shared-types';
import { api } from '../../../services/api.ts';
import { friendlyRenderError } from '../../../services/renderMessages.ts';
import { clock, errText } from '../kit.tsx';
import { Chips } from './controls.tsx';
import { BTN, MAIN_BTN } from './Pickers.tsx';
import { loadVideoFile, saveVideo, shareVideo } from './saveVideo.ts';
import type { Editor } from './useEditor.ts';

type Res = '720p' | '1080p' | '1440p' | '2160p';
const RES: Record<string, string> = { '720p': '720p · fastest', '1080p': '1080p · best for phones', '1440p': '2K', '2160p': '4K · slow' };
const finished = (s: string) => s === 'completed' || s === 'failed' || s === 'expired';

export function ExportSheet({ ed, onClose, onFix }: { ed: Editor; onClose: () => void; onFix: (tool: 'sync' | 'reciter') => void }) {
  const s = ed.project!.settings;
  const [res, setRes] = useState<Res>(s.resolution);
  const [caps, setCaps] = useState<string[]>(['720p', '1080p']);
  const [job, setJob] = useState<RenderJobStatusResponse | null>(null);
  const [retry, setRetry] = useState(0);
  const [step, setStep] = useState<string | null>(null);
  const [failed, setFailed] = useState<VerificationCheckResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [video, setVideo] = useState<{ url: string; file: File | null } | null>(null);
  const title = ed.project!.title;

  useEffect(() => {
    api
      .getRendererCapabilities()
      .then((r) => setCaps(r.capabilities.resolutions))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!job || finished(job.status)) return;
    const timer = window.setTimeout(() => {
      api
        .getRenderJob(ed.token, job.id)
        .then((r) => setJob(r.renderJob))
        // A failed question (the server restarting) is asked again.
        .catch(() => setRetry((n) => n + 1));
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [job, retry, ed.token]);
  const exportId = job?.status === 'completed' ? job.exportId : null;
  useEffect(() => {
    if (!exportId) return;
    let alive = true;
    loadVideoFile(ed.token, exportId, title)
      .then((v) => alive && setVideo(v))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [exportId, ed.token, title]);

  async function start() {
    setError(null);
    setFailed([]);
    try {
      if (!ed.snap?.templateId) throw new Error('No video template is available on the server.');
      setStep('Saving your video…');
      if (!(await ed.save())) throw new Error('Your last changes could not be saved. Please check your connection and try again.');
      if (res !== s.resolution) await ed.setSettings({ resolution: res });
      setStep('Checking every Quran word…');
      const { report } = await api.verifyProject(ed.token, ed.projectId);
      if (!report.passed) {
        setFailed(report.checks.filter((c) => !c.passed));
        return;
      }
      setStep('Starting…');
      const { jobId } = await api.submitRender(ed.token, ed.projectId, ed.snap.templateId);
      setJob((await api.getRenderJob(ed.token, jobId)).renderJob);
    } catch (err) {
      setError(errText(err, err instanceof Error && err.message ? err.message : 'The video could not be started.'));
    } finally {
      setStep(null);
    }
  }
  const act = (fn: () => Promise<void>) => void fn().catch((err) => setError(errText(err, 'That did not work. Please try again.')));
  const working = job && !finished(job.status);

  return (
    <div role="dialog" aria-modal="true" aria-label="Export" className="absolute inset-0 z-40 flex justify-end bg-black/60" onClick={working || step ? undefined : onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex h-full w-[min(420px,62%)] flex-col border-s border-white/10 bg-[#0B1F1A] px-5 pb-3">
        <div className="flex h-12 shrink-0 items-center">
          <h2 className="flex-1 text-[17px] font-bold">Export</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-me-2 flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {error && <p role="alert" className="mb-2 rounded-lg bg-amber-500/15 px-3 py-2 text-[13.5px] text-amber-100">{error}</p>}
          {!job && (
            <>
              <p className="mb-2.5 text-[13.5px] text-white/80">
                {clock(ed.durationMs)} · {s.aspectRatio} · MP4 · {s.fps} pictures per second
              </p>
              <Chips label="Quality" value={res} items={caps.map((r) => [r as Res, RES[r] ?? r] as const)} onChange={setRes} />
              {failed.length > 0 && (
                <div className="my-2 rounded-xl bg-[#7F1D1D]/35 px-3 py-2">
                  <p className="text-[14px] font-semibold">This needs your attention first</p>
                  {failed.map((c) => (
                    <p key={c.code} className="mt-1 flex items-start gap-2 text-[13px] leading-snug text-white/85">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" aria-hidden="true" /> {c.label}: {c.detail}
                    </p>
                  ))}
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => onFix('sync')} className={`${BTN} h-10 flex-1 text-[13px]`}>
                      Open Sync
                    </button>
                    <button type="button" onClick={() => onFix('reciter')} className={`${BTN} h-10 flex-1 text-[13px]`}>
                      Choose reciter
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          {job && (
            <div role="status">
              {exportId ? (
                <p className="mb-2 flex items-center gap-2 text-[16px] font-semibold">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#22C55E]">
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                  </span>
                  Your video is ready
                </p>
              ) : job.status === 'failed' ? (
                <p className="mb-2 rounded-lg bg-[#7F1D1D]/35 px-3 py-2 text-[13.5px]">{friendlyRenderError(job.errorMessage ?? '')}</p>
              ) : (
                <>
                  <p className="text-[15px] font-semibold">{job.status === 'queued' ? 'Waiting for its turn…' : 'Making your video…'}</p>
                  <p className="my-1 text-[34px] font-bold tabular-nums text-[#F2C94C]">{job.progressPct}%</p>
                  <div className="h-2 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full rounded-full bg-[#F2C94C] transition-[width]" style={{ width: `${job.progressPct}%` }} />
                  </div>
                  <p className="mt-2 text-[13px] leading-snug text-white/75">
                    {job.status === 'queued' && job.renderEngineOnline === false
                      ? 'The video maker is resting just now. Yours starts when it is back.'
                      : job.status === 'queued' && job.queuePosition
                        ? `${job.queuePosition} before yours.`
                        : 'You can close this: the video is finished anyway and appears under Exports.'}
                  </p>
                </>
              )}
            </div>
          )}
          {note && <p className="mt-2 text-[13.5px] text-white/85">{note}</p>}
        </div>
        <div className="shrink-0 space-y-2 pt-2">
          {!job && (
            <button type="button" disabled={step !== null} onClick={() => void start()} className={`${MAIN_BTN} h-12 w-full text-[16px] disabled:opacity-80`}>
              {step && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />} {step ?? 'Make the video'}
            </button>
          )}
          {exportId && (
            <>
              <button type="button" disabled={!video} onClick={() => video && act(async () => setNote(await shareVideo(video, title)))} className={`${MAIN_BTN} h-12 w-full text-[16px]`}>
                {video ? <Share2 className="h-5 w-5" aria-hidden="true" /> : <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />} Share
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => act(() => saveVideo(ed.token, exportId, title))} className={`${BTN} h-11 text-[14px] font-semibold`}>
                  <Download className="h-4 w-4" aria-hidden="true" /> Download
                </button>
                <button type="button" onClick={() => (setJob(null), setVideo(null), setNote(null), onClose())} className={`${BTN} h-11 text-[14px] font-semibold`}>
                  Keep editing
                </button>
              </div>
            </>
          )}
          {job?.status === 'failed' && (
            <button type="button" onClick={() => setJob(null)} className={`${MAIN_BTN} h-11 w-full text-[15px]`}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          )}
          {working && (
            <button
              type="button"
              onClick={() =>
                act(async () => {
                  await api.cancelRenderJob(ed.token, job.id);
                  setJob(null);
                })
              }
              className={`${BTN} h-11 w-full text-[14px]`}
            >
              Cancel this export
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
