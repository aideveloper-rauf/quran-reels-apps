/** Export: one full screen that makes the video, shows how far it is, and then hands it on. */
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Check, Download, Loader2, RefreshCw, Share2, X, XCircle } from 'lucide-react';
import type { RenderJobStatusResponse, VerificationCheckResult } from '@quran-reels/shared-types';
import { api } from '../../../services/api.ts';
import { friendlyRenderError } from '../../../services/renderMessages.ts';
import { BrandTile, type Brand } from '../../brandIcons.tsx';
import { clock, errText } from '../kit.tsx';
import { BTN, MAIN_BTN, ON_BTN } from './Pickers.tsx';
import type { Player } from './player.ts';
import { loadVideoFile, saveVideo, shareVideo, type VideoFile } from './saveVideo.ts';
import type { Editor } from './useEditor.ts';
import { VideoStage } from './VideoStage.tsx';

type Res = '720p' | '1080p' | '1440p' | '2160p';
const RES: Record<string, [string, string]> = { '720p': ['720p', 'Fastest'], '1080p': ['1080p', 'Best for phones'], '1440p': ['2K', 'Sharper'], '2160p': ['4K', 'Slow, large file'] };
const finished = (s: string) => s === 'completed' || s === 'failed' || s === 'expired';

/** A line around the preview that fills as the video is made. */
function Ring({ pct, children }: { pct: number | null; children: ReactNode }) {
  const id = useId();
  return (
    <div className="relative h-full w-full p-[9px]">
      <div className="relative h-full w-full overflow-hidden rounded-[18px] bg-black">{children}</div>
      {pct !== null && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#F2C94C" />
              <stop offset="0.5" stopColor="#FB7185" />
              <stop offset="1" stopColor="#D946EF" />
            </linearGradient>
          </defs>
          <rect x="3" y="3" style={{ width: 'calc(100% - 6px)', height: 'calc(100% - 6px)' }} rx="23" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="4" />
          <rect x="3" y="3" style={{ width: 'calc(100% - 6px)', height: 'calc(100% - 6px)', transition: 'stroke-dashoffset 900ms linear' }} rx="23" fill="none" stroke={`url(#${id})`} strokeWidth="4.5" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" strokeDashoffset={100 - pct} />
        </svg>
      )}
    </div>
  );
}

/** The finished video plays by itself; until it does, the picture of the editor stays. */
function Finished({ video, on, setOn }: { video: VideoFile; on: boolean; setOn: (v: boolean) => void }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!video.file) return setSrc(video.url);
    const u = URL.createObjectURL(video.file);
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [video]);
  return src ? <video src={src} autoPlay muted loop controls playsInline onPlaying={() => setOn(true)} onError={() => setOn(false)} className={`absolute inset-0 h-full w-full bg-black object-contain ${on ? '' : 'pointer-events-none opacity-0'}`} /> : null;
}

const APPS: Array<[string, Brand | null]> = [['Instagram', 'instagram'], ['WhatsApp', 'whatsapp'], ['TikTok', 'tiktok'], ['Facebook', 'facebook'], ['YouTube', 'youtube'], ['More', null]];

export function ExportSheet({ ed, player, onClose, onFix }: { ed: Editor; player: Player; onClose: () => void; onFix: (tool: 'sync' | 'reciter') => void }) {
  const s = ed.project!.settings;
  const [res, setRes] = useState<Res>(s.resolution);
  const [caps, setCaps] = useState<string[]>(['720p', '1080p']);
  const [job, setJob] = useState<RenderJobStatusResponse | null>(null);
  const [retry, setRetry] = useState(0);
  const [step, setStep] = useState<string | null>(null);
  const [failed, setFailed] = useState<VerificationCheckResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [video, setVideo] = useState<VideoFile | null>(null);
  const [loaded, setLoaded] = useState(0);
  /** The finished video is playing in place of the preview. */
  const [shown, setShown] = useState(false);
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
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [job, retry, ed.token]);
  const exportId = job?.status === 'completed' ? job.exportId : null;
  useEffect(() => {
    if (!exportId) return;
    let alive = true;
    setLoaded(0);
    loadVideoFile(ed.token, exportId, title, (p) => alive && setLoaded(p))
      .then((v) => alive && setVideo(v))
      .catch((err) => alive && setError(errText(err, 'The finished video could not be loaded. You find it under Finished.')));
    return () => {
      alive = false;
    };
  }, [exportId, ed.token, title]);
  // The phone's screen stays on while the video is made.
  const working = Boolean(job && !finished(job.status));
  useEffect(() => {
    if (!working) return;
    let lock: { release: () => Promise<void> } | null = null;
    let off = false;
    (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
      ?.request('screen')
      .then((l) => (off ? void l.release() : (lock = l)))
      .catch(() => undefined);
    return () => {
      off = true;
      void lock?.release().catch(() => undefined);
    };
  }, [working]);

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
  const again = () => {
    setJob(null);
    setVideo(null);
    setShown(false);
    setNote(null);
    setError(null);
  };

  const pct = exportId ? (video ? 100 : 95 + loaded * 0.05) : working ? Math.min(95, job!.progressPct * 0.95) : null;
  const [a, b] = s.aspectRatio.split(':').map(Number);
  const head = (
    <>
      {error && <p role="alert" className="mb-2 rounded-lg bg-amber-500/15 px-3 py-2 text-[13.5px] text-amber-100">{error}</p>}
      {note && <p role="status" className="mb-2 rounded-lg bg-white/10 px-3 py-2 text-[13.5px]">{note}</p>}
    </>
  );
  return (
    <div role="dialog" aria-modal="true" aria-label="Export" className="absolute inset-0 z-40 bg-[#0B0F0E]">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute left-1 top-0 z-10 flex h-12 w-12 items-center justify-center rounded-full active:bg-white/10">
        <X className="h-6 w-6" aria-hidden="true" />
      </button>
      <div className="flex h-full items-center justify-center gap-8 px-14 py-3">
        <div className="h-full max-w-[46%] shrink-0" style={{ aspectRatio: `${a} / ${b}`, ...(a >= b ? { height: 'auto', width: a > b ? '46%' : undefined, maxHeight: '100%' } : {}) }}>
          <Ring pct={pct === null || video ? null : pct}>
            {!shown && <VideoStage ed={ed} player={player} plain />}
            {video && <Finished video={video} on={shown} setOn={setShown} />}
          </Ring>
        </div>

        <div className="flex max-h-full min-w-0 max-w-[420px] flex-1 flex-col justify-center overflow-y-auto overscroll-contain">
          {!job && (
            <>
              <h2 className="text-[22px] font-bold">Export your video</h2>
              <p className="mb-3 mt-0.5 text-[13.5px] text-white/75">
                {clock(ed.durationMs)} · {s.aspectRatio} · MP4 · {s.fps} pictures per second
              </p>
              {head}
              <div role="radiogroup" aria-label="Quality" className="mb-3 grid grid-cols-2 gap-2">
                {caps.map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={res === r} onClick={() => setRes(r as Res)} className={`${res === r ? ON_BTN : BTN} h-[52px] flex-col !gap-0`}>
                    <span className="text-[15px] font-bold">{RES[r]?.[0] ?? r}</span>
                    <span className="text-[11.5px] text-white/70">{RES[r]?.[1]}</span>
                  </button>
                ))}
              </div>
              {failed.length > 0 && (
                <div className="mb-3 rounded-xl bg-[#7F1D1D]/35 px-3 py-2">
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
              <button type="button" disabled={step !== null} onClick={() => void start()} className={`${MAIN_BTN} h-12 w-full shrink-0 text-[16px] disabled:opacity-80`}>
                {step && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />} {step ?? 'Make the video'}
              </button>
            </>
          )}

          {pct !== null && !video && (
            <div className="text-center">
              <p role="status" className="text-[15px] font-semibold text-white/85">
                {job!.status === 'queued' ? 'Waiting for its turn' : exportId ? 'Almost ready' : 'Making your video'}
              </p>
              <p className="my-1 text-[52px] font-bold leading-none tabular-nums">{pct.toFixed(1)}%</p>
              <p className="mx-auto mt-3 max-w-[300px] text-[13.5px] leading-snug text-white/70">
                {job!.status === 'queued' && job!.renderEngineOnline === false
                  ? 'The video maker is resting just now. Yours starts when it is back.'
                  : job!.status === 'queued' && job!.queuePosition
                    ? `${job!.queuePosition} before yours.`
                    : 'You can close this: the video is finished anyway, and you find it under Finished. Next you choose where to share it.'}
              </p>
              {head}
              {working && (
                <button
                  type="button"
                  onClick={() =>
                    act(async () => {
                      await api.cancelRenderJob(ed.token, job!.id);
                      setJob(null);
                    })
                  }
                  className="mt-3 h-11 px-4 text-[14px] text-white/75 underline underline-offset-4"
                >
                  Cancel this export
                </button>
              )}
            </div>
          )}

          {video && (
            <>
              <p role="status" className="mb-1 flex items-center gap-2 text-[14px] text-white/80">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#22C55E]">
                  <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden="true" />
                </span>
                Your video is ready
              </p>
              <h2 className="mb-3 text-[22px] font-bold">Choose where to share</h2>
              {head}
              <button type="button" onClick={() => act(async () => setNote(await saveVideo(video)))} className={`${MAIN_BTN} mb-3 h-12 w-full shrink-0 text-[16px]`}>
                <Download className="h-5 w-5" aria-hidden="true" /> Save to phone
              </button>
              <div className="grid shrink-0 grid-cols-6 gap-1.5">
                {APPS.map(([name, brand]) => (
                  <button key={name} type="button" onClick={() => act(async () => setNote(await shareVideo(video, name)))} className="flex min-w-0 flex-col items-center gap-1 text-[10.5px]">
                    {brand ? (
                      <BrandTile brand={brand} size={46} rounded="rounded-[14px]" />
                    ) : (
                      <span className="flex h-[46px] w-[46px] items-center justify-center rounded-[14px] bg-[#3A4A45]">
                        <Share2 className="h-6 w-6" aria-hidden="true" />
                      </span>
                    )}
                    {name}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[12px] leading-snug text-white/65">Your phone then shows its apps: choose the one you want.</p>
              <button type="button" onClick={() => (again(), onClose())} className="mt-1 h-10 shrink-0 text-[14px] text-white/80 underline underline-offset-4">
                Keep editing
              </button>
            </>
          )}

          {(job?.status === 'failed' || job?.status === 'expired') && (
            <>
              <h2 className="mb-2 text-[20px] font-bold">This did not work</h2>
              <p className="mb-3 rounded-lg bg-[#7F1D1D]/35 px-3 py-2 text-[13.5px]">{friendlyRenderError(job.errorMessage ?? '')}</p>
              <button type="button" onClick={again} className={`${MAIN_BTN} h-12 w-full text-[15px]`}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
