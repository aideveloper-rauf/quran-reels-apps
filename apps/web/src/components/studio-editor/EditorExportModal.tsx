import { useEffect, useState } from 'react';
import { outputSize, type Scene } from '@quran-reels/scene';
import { SceneCanvas } from '../scene/SceneCanvas.tsx';
import {
  AlertTriangle,
  CheckCircle2,
  Captions,
  Download,
  Film,
  Loader2,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ExportValidationResult,
  RenderJobStatusResponse,
  RendererCapabilities,
} from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';
import { friendlyRenderError } from '../../services/renderMessages.ts';

interface EditorExportModalProps {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  projectId: string;
  templateId: string | null;
  initialAspectRatio: '9:16' | '1:1' | '16:9';
  initialResolution: OutputResolution;
  initialFps: 24 | 30 | 60;
  previewBgUrl?: string | null;
  previewIsVideo?: boolean;
  durationMs?: number;
  watermarkText?: string;
  /** Live scene from the editor: the preview shows the real composed frame. */
  scene?: Scene | null;
}

type ExportTab = 'settings' | 'quality' | 'branding' | 'subtitles' | 'advanced';
type OutputFormat = 'mp4' | 'webm' | 'mov' | 'gif';
type PlatformPreset = 'tiktok' | 'instagram' | 'youtube_shorts' | 'facebook' | 'custom';
type QualityBitrate = 'standard' | 'high' | 'ultra';

export type OutputResolution = '720p' | '1080p' | '1440p' | '2160p';

const RESOLUTION_LABEL: Record<OutputResolution, string> = {
  '720p': 'HD',
  '1080p': 'Full HD',
  '1440p': '2K QHD',
  '2160p': '4K Ultra HD',
};

const RENDER_STATUS_LABEL: Record<string, string> = {
  queued: 'Waiting to start',
  processing: 'Creating your video',
  verifying: 'Final check',
  completed: 'Ready',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

const VALIDATION_LABEL: Record<string, string> = {
  READY: 'Ready to export',
  REVIEW_REQUIRED: 'Please review',
};

/** A plain-language message for the render's current step (no server details). */
function renderStepMessage(job: RenderJobStatusResponse, elapsedSec: number): string {
  if (job.status === 'queued') {
    if (job.queuePosition && job.queuePosition > 0) {
      return job.queuePosition === 1
        ? 'One video is ahead of yours. Yours starts as soon as it finishes.'
        : `${job.queuePosition} videos are ahead of yours. Yours starts as soon as they finish.`;
    }
    if (elapsedSec < 30) return 'Getting ready to create your video…';
    return 'Your video is taking longer than usual to start. You can close this window: it will appear in My Exports when it is ready.';
  }
  if (job.status === 'verifying') return 'Checking the finished video…';
  if (job.progressPct < 20) return 'Preparing the background and recitation…';
  if (job.progressPct < 70) return 'Drawing the verses and highlights…';
  if (job.progressPct < 95) return 'Encoding the video…';
  return 'Saving your video…';
}

function getExactPixelLabel(ratio: '9:16' | '1:1' | '16:9', res: OutputResolution): string {
  const { width, height } = outputSize(ratio, res);
  return `${width} × ${height}`;
}

export function EditorExportModal({
  open,
  onClose,
  accessToken,
  projectId,
  templateId,
  initialAspectRatio,
  initialResolution,
  initialFps,
  previewBgUrl,
  previewIsVideo = false,
  durationMs = 21000,
  watermarkText: initialWatermark = '',

  scene,
}: EditorExportModalProps) {
  const [activeTab, setActiveTab] = useState<ExportTab>('settings');
  const [capabilities, setCapabilities] = useState<RendererCapabilities | null>(null);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('mp4');
  const [platformPreset, setPlatformPreset] = useState<PlatformPreset>('tiktok');
  const [aspectRatio, setAspectRatio] = useState(initialAspectRatio);
  const [resolution, setResolution] = useState(initialResolution);
  const [fps, setFps] = useState(initialFps);

  // Quality & Audio
  const [bitrateTier, setBitrateTier] = useState<QualityBitrate>('high');
  const [audioBitrate, setAudioBitrate] = useState<'192' | '256' | '320'>('320');
  const [sampleRate, setSampleRate] = useState<'44100' | '48000'>('48000');
  const [audioChannels, setAudioChannels] = useState<'stereo' | 'mono'>('stereo');

  // Export Options & Branding / Subtitles
  const [optimizeSocial, setOptimizeSocial] = useState(true);
  const [gpuAccel, setGpuAccel] = useState(true);
  const [fastRender, setFastRender] = useState(true);
  const [preserveTextQuality, setPreserveTextQuality] = useState(true);
  const [burnSubtitles, setBurnSubtitles] = useState(true);
  const [includeTranslationCaptions, setIncludeTranslationCaptions] = useState(true);
  const [watermark, setWatermark] = useState(initialWatermark);

  const [validation, setValidation] = useState<ExportValidationResult | null>(null);
  const [validating, setValidating] = useState(false);

  const [renderJob, setRenderJob] = useState<RenderJobStatusResponse | null>(null);
  // Elapsed time of the active render, for the status messages below.
  const [renderStartedAt, setRenderStartedAt] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  useEffect(() => {
    const active = renderJob && (renderJob.status === 'queued' || renderJob.status === 'processing' || renderJob.status === 'verifying');
    if (!active) return;
    setRenderStartedAt((t) => t ?? Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [renderJob]);
  const elapsedSec = renderStartedAt ? Math.max(0, Math.round((nowTick - renderStartedAt) / 1000)) : 0;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRenderJob(null);

    async function load() {
      setValidating(true);
      setError(null);
      try {
        const [capRes, valRes] = await Promise.all([
          api.getRendererCapabilities(),
          api.validateExport(accessToken, projectId, { aspectRatio, resolution, fps }),
        ]);
        if (cancelled) return;
        setCapabilities(capRes.capabilities);
        setValidation(valRes);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Failed to validate export readiness.');
        }
      } finally {
        if (!cancelled) setValidating(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [accessToken, aspectRatio, fps, open, projectId, resolution]);

  // Poll render job progress. A failed check (e.g. the server restarting) schedules another
  // one, so the dialog never freezes on "rendering" after the video is ready.
  const [pollRetry, setPollRetry] = useState(0);
  useEffect(() => {
    if (!open || !renderJob) return;
    if (renderJob.status === 'completed' || renderJob.status === 'failed') return;

    const timer = window.setTimeout(async () => {
      try {
        const res = await api.getRenderJob(accessToken, renderJob.id);
        setRenderJob(res.renderJob);
      } catch {
        setPollRetry((n) => n + 1);
      }
    }, pollRetry > 0 ? 3000 : 1500);

    return () => window.clearTimeout(timer);
  }, [accessToken, open, renderJob, pollRetry]);

  if (!open) return null;

  async function handleStartRender() {
    if (!templateId) {
      setError('A template must be selected before rendering.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.updateProject(accessToken, projectId, {
        settings: { aspectRatio, resolution, fps },
      });
      await api.verifyProject(accessToken, projectId);
      const res = await api.submitRender(accessToken, projectId, templateId);
      const detail = await api.getRenderJob(accessToken, res.jobId);
      setRenderJob(detail.renderJob);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to submit render job.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownload() {
    if (!renderJob?.exportId) return;
    try {
      const dl = await api.getExportDownload(accessToken, renderJob.exportId);
      const res = await fetch(dl.downloadUrl);
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `quran-reel-${projectId.slice(0, 8)}.mp4`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else {
        const a = document.createElement('a');
        a.href = dl.downloadUrl;
        a.download = `quran-reel-${projectId.slice(0, 8)}.mp4`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to generate MP4 download.');
    }
  }

  async function handleCancel() {
    if (!renderJob) return;
    try {
      await api.cancelRenderJob(accessToken, renderJob.id);
      const detail = await api.getRenderJob(accessToken, renderJob.id);
      setRenderJob(detail.renderJob);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to cancel render job.');
    }
  }

  async function handleRetry() {
    if (!renderJob) return;
    try {
      await api.retryRenderJob(accessToken, renderJob.id);
      const detail = await api.getRenderJob(accessToken, renderJob.id);
      setRenderJob(detail.renderJob);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to retry render job.');
    }
  }

  const ratios = capabilities?.aspectRatios ?? ['9:16', '1:1', '16:9'];
  const resolutions = capabilities?.resolutions ?? ['720p', '1080p'];
  const frameRates = capabilities?.frameRates ?? [24, 30, 60];
  const durationSec = Math.max(1, Math.round(durationMs / 1000));
  const previewSize = aspectRatio === '16:9' ? { width: 240, height: 135 } : aspectRatio === '1:1' ? { width: 176, height: 176 } : { width: 124, height: 220 };
  const bitrateMbps = bitrateTier === 'ultra' ? 12 : bitrateTier === 'high' ? 8 : 5;
  const estSizeMb = Math.max(2, Math.round(((bitrateMbps * durationSec) / 8) * 1.15));
  const pixelDims = getExactPixelLabel(aspectRatio, resolution);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Render and Export Configuration"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#D4AF6A]/45 bg-[#07111F] p-5 text-[#F5F1E8] shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-[#D4AF6A]/20 pb-3">
          <div className="flex items-center gap-2.5">
            <Film className="h-5 w-5 text-[#D4AF6A]" />
            <div>
              <h2 className="text-sm font-bold">Render &amp; Export Final Video</h2>
              <p className="text-[11px] text-[#AAB5C3]">
                {outputFormat.toUpperCase()} • Optimized for Social Media • Quran Integrity Verified
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close export modal"
            onClick={onClose}
            className="rounded-lg p-1 text-[#AAB5C3] hover:text-[#F5F1E8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Export Center Tabs */}
        <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[#D4AF6A]/15 pb-2.5">
          {(
            [
              ['settings', 'Export Settings', Settings],
              ['quality', 'Quality & Encoding', Sliders],
              ['branding', 'Branding & Watermark', Sparkles],
              ['subtitles', 'Subtitles & Captions', Captions],
              ['advanced', 'Advanced', ShieldCheck],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition ${
                activeTab === id
                  ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                  : 'border-[#D4AF6A]/20 bg-[#101C2C] text-[#AAB5C3] hover:text-[#F5F1E8]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 text-[#D4AF6A]" />
              {label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Configuration Column */}
          <div className="space-y-3 lg:col-span-8">
            {activeTab === 'settings' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {/* Output Formats */}
                  <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3">
                    <p className="mb-2 text-[11px] font-semibold text-[#F5F1E8]">Output Format</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          ['mp4', 'MP4', 'H.264'],
                          ['webm', 'WebM', 'VP9'],
                          ['mov', 'MOV', 'ProRes'],
                          ['gif', 'GIF', 'Short'],
                        ] as const
                      ).map(([fmt, title, sub]) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setOutputFormat(fmt)}
                          className={`rounded-lg border p-2 text-center transition ${
                            outputFormat === fmt
                              ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                              : 'border-white/10 bg-[#07111F] text-[#AAB5C3]'
                          }`}
                        >
                          <div className="text-[11px] font-bold">{title}</div>
                          <div className="text-[9px] opacity-75">{sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Platform Presets */}
                  <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3">
                    <p className="mb-2 text-[11px] font-semibold text-[#F5F1E8]">Platform Presets</p>
                    <div className="grid grid-cols-5 gap-1">
                      {(
                        [
                          ['tiktok', 'TikTok'],
                          ['instagram', 'IG'],
                          ['youtube_shorts', 'Shorts'],
                          ['facebook', 'FB'],
                          ['custom', 'Custom'],
                        ] as const
                      ).map(([pid, label]) => (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => {
                            setPlatformPreset(pid);
                            if (pid !== 'custom') {
                              setAspectRatio('9:16');
                              setResolution('1080p');
                              setFps(30);
                            }
                          }}
                          className={`rounded-lg border py-2 text-[10px] font-semibold transition ${
                            platformPreset === pid
                              ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                              : 'border-white/10 bg-[#07111F] text-[#AAB5C3]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Aspect Ratio, Resolution (with exact pixels), FPS, Duration */}
                <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">Aspect Ratio</label>
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as '9:16' | '1:1' | '16:9')}
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-2 text-xs text-[#F5F1E8]"
                    >
                      {ratios.map((r) => (
                        <option key={r} value={r}>
                          {r === '9:16' ? '9:16 (Portrait)' : r === '1:1' ? '1:1 (Square)' : '16:9 (Landscape)'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">Resolution</label>
                    <select
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value as OutputResolution)}
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-2 text-xs text-[#F5F1E8]"
                    >
                      {resolutions.map((resOpt) => (
                        <option key={resOpt} value={resOpt}>
                          {RESOLUTION_LABEL[resOpt]} · {resOpt} ({getExactPixelLabel(aspectRatio, resOpt)})
                        </option>
                      ))}
                    </select>
                    {(resolution === '1440p' || resolution === '2160p') && (
                      <p className="mt-1 text-[10px] text-amber-200/90">
                        2K/4K renders take longer and need the “Export 4K” permission on your account.
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">Frame Rate</label>
                    <select
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-2 text-xs text-[#F5F1E8]"
                    >
                      {frameRates.map((f) => (
                        <option key={f} value={f}>
                          {f} FPS
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">Duration</label>
                    <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] px-2.5 py-2 font-mono text-xs text-[#D4AF6A]">
                      00:{String(durationSec).padStart(2, '0')}
                    </div>
                  </div>
                </div>
              </>
            )}

            {(activeTab === 'settings' || activeTab === 'quality') && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3">
                  <p className="mb-2 text-[11px] font-semibold text-[#F5F1E8]">Video Quality (Bitrate)</p>
                  <div className="space-y-1.5 text-[11px]">
                    {(
                      [
                        ['standard', 'Standard (~5 Mbps)'],
                        ['high', 'High (~8 Mbps)'],
                        ['ultra', 'Ultra (~12 Mbps)'],
                      ] as const
                    ).map(([tier, lbl]) => (
                      <label key={tier} className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name="bitrateTier"
                          checked={bitrateTier === tier}
                          onChange={() => setBitrateTier(tier)}
                          className="accent-[#0D806A]"
                        />
                        <span className="text-[#F5F1E8]">{lbl}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3">
                  <p className="mb-2 text-[11px] font-semibold text-[#F5F1E8]">Audio Settings</p>
                  <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                    <select
                      value={audioBitrate}
                      onChange={(e) => setAudioBitrate(e.target.value as '192' | '256' | '320')}
                      className="rounded-lg border border-white/15 bg-[#07111F] px-2 py-1 text-[#F5F1E8]"
                    >
                      <option value="192">192 kbps</option>
                      <option value="256">256 kbps</option>
                      <option value="320">320 kbps</option>
                    </select>
                    <select
                      value={sampleRate}
                      onChange={(e) => setSampleRate(e.target.value as '44100' | '48000')}
                      className="rounded-lg border border-white/15 bg-[#07111F] px-2 py-1 text-[#F5F1E8]"
                    >
                      <option value="44100">44.1 kHz</option>
                      <option value="48000">48 kHz</option>
                    </select>
                    <select
                      value={audioChannels}
                      onChange={(e) => setAudioChannels(e.target.value as 'stereo' | 'mono')}
                      className="col-span-2 rounded-lg border border-white/15 bg-[#07111F] px-2 py-1 text-[#F5F1E8]"
                    >
                      <option value="stereo">AAC Stereo</option>
                      <option value="mono">AAC Mono</option>
                    </select>
                  </div>
                </div>

                <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3">
                  <p className="mb-2 text-[11px] font-semibold text-[#F5F1E8]">Export Options</p>
                  <div className="space-y-1.5 text-[10px]">
                    {[
                      ['Optimize for Social', optimizeSocial, setOptimizeSocial],
                      ['Hardware GPU Accel', gpuAccel, setGpuAccel],
                      ['Fast Render', fastRender, setFastRender],
                      ['Preserve Text Quality', preserveTextQuality, setPreserveTextQuality],
                    ].map(([lbl, checked, setter]) => (
                      <label key={String(lbl)} className="flex cursor-pointer items-center justify-between">
                        <span className="text-[#AAB5C3]">{String(lbl)}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(checked)}
                          onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                          className="accent-[#0D806A]"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'branding' && (
              <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3.5 text-xs">
                <p className="mb-2 font-semibold text-[#F5F1E8]">Channel Branding &amp; Watermark</p>
                <input
                  type="text"
                  value={watermark}
                  onChange={(e) => setWatermark(e.target.value)}
                  placeholder="@YourQuranChannel"
                  className="w-full rounded-xl border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
                />
              </div>
            )}

            {activeTab === 'subtitles' && (
              <div className="space-y-2 rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3.5 text-xs">
                <label className="flex items-center justify-between">
                  <span>Burn Canonical Arabic Karaoke Subtitles</span>
                  <input
                    type="checkbox"
                    checked={burnSubtitles}
                    onChange={(e) => setBurnSubtitles(e.target.checked)}
                    className="accent-[#0D806A]"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Include Translation Captions</span>
                  <input
                    type="checkbox"
                    checked={includeTranslationCaptions}
                    onChange={(e) => setIncludeTranslationCaptions(e.target.checked)}
                    className="accent-[#0D806A]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'advanced' && (
              <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3.5 text-xs text-[#AAB5C3]">
                Deterministic H.264/AAC pipeline with bundled Amiri Uthmani font shaping and strict canonical Quran text verification.
              </div>
            )}
          </div>

          {/* Right Column: Video Preview & Export Summary */}
          <div className="space-y-3 lg:col-span-4">
            <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3">
              <p className="mb-2 text-[11px] font-semibold text-[#D4AF6A]">Video Preview</p>
              <div className="relative mx-auto flex items-center justify-center overflow-hidden rounded-xl border border-[#D4AF6A]/35 bg-[#07111F]" style={{ width: previewSize.width, height: previewSize.height }}>
                {scene && (
                  <div className="absolute inset-0 z-10">
                    <SceneCanvas
                      scene={scene}
                      timeMs={Math.min(scene.durationMs - 1, (scene.ayahStartMs.get(scene.ayahOrder[0] ?? -1) ?? 0) + 900)}
                      width={previewSize.width}
                      height={previewSize.height}
                      interactive={false}
                      selectedId={null}
                      onSelect={() => undefined}
                      onTransform={() => undefined}
                    />
                  </div>
                )}
                {previewBgUrl ? (
                  previewIsVideo ? (
                    <video
                      src={previewBgUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="h-full w-full object-cover opacity-85"
                    />
                  ) : (
                    <img src={previewBgUrl} alt="Export preview" className="h-full w-full object-cover opacity-85" />
                  )
                ) : (
                  <Film className="h-8 w-8 text-[#D4AF6A]/50" />
                )}
                <span className="absolute bottom-1.5 right-1.5 z-20 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-[#F5F1E8]">
                  {String(Math.floor(durationSec / 60)).padStart(2, '0')}:{String(durationSec % 60).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3 text-[11px]">
              <p className="mb-2 font-semibold text-[#F5F1E8]">Export Summary</p>
              <div className="space-y-1 text-[#AAB5C3]">
                <div className="flex justify-between">
                  <span>Format</span>
                  <strong className="text-[#F5F1E8]">{outputFormat.toUpperCase()}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Aspect Ratio</span>
                  <strong className="text-[#F5F1E8]">{aspectRatio}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Resolution</span>
                  <strong className="text-[#F5F1E8]">{pixelDims}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Frame Rate</span>
                  <strong className="text-[#F5F1E8]">{fps} FPS</strong>
                </div>
                <div className="flex justify-between">
                  <span>Est. File Size</span>
                  <strong className="text-[#D4AF6A]">~{estSizeMb} MB</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mandatory Pre-Export Validation */}
        <div className="mb-4 rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <ShieldCheck className="h-4 w-4 text-[#D4AF6A]" />
              Pre-Export Integrity Validation
            </span>
            {validating && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4AF6A]" />}
            {validation && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  validation.state === 'READY'
                    ? 'bg-[#0D806A]/25 text-[#7ee8d2]'
                    : validation.state === 'REVIEW_REQUIRED'
                      ? 'bg-amber-950/50 text-amber-300'
                      : 'bg-rose-950/50 text-rose-300'
                }`}
              >
                {VALIDATION_LABEL[validation.state] ?? 'Not ready yet'}
              </span>
            )}
          </div>

          {validation && (
            <>
              <p className="mb-2 text-[11px] text-[#AAB5C3]">{validation.summaryMessage}</p>
              <ul className="space-y-1">
                {validation.checks.map((c) => (
                  <li key={c.code} className="flex items-start gap-2 text-[11px]">
                    {c.passed ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D806A]" />
                    ) : validation.state === 'REVIEW_REQUIRED' ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    )}
                    <div>
                      <span className="font-medium text-[#F5F1E8]">{c.label}: </span>
                      <span className="text-[#AAB5C3]">{c.detail}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Active Render Job Progress */}
        {renderJob && (
          <div className="mb-4 rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 text-xs">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-semibold">
                <span className="text-[#D4AF6A]">{RENDER_STATUS_LABEL[renderJob.status] ?? 'Working'}</span>
              </span>
              <span className="font-mono">{renderJob.progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#07111F]">
              <div
                className="h-full bg-[#0D806A] transition-all"
                style={{ width: `${renderJob.progressPct}%` }}
              />
            </div>
            {renderJob.errorMessage && renderJob.status === 'failed' && (
              <p className="mt-2 text-[11px] text-rose-300">{friendlyRenderError(renderJob.errorMessage)}</p>
            )}
            {(renderJob.status === 'queued' || renderJob.status === 'processing' || renderJob.status === 'verifying') && (
              <p className="mt-2 text-[11px] text-[#AAB5C3]">
                <span className="font-mono text-[#8FA0B5]">
                  {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, '0')}
                </span>{' '}
                &middot; {renderStepMessage(renderJob, elapsedSec)}
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {renderJob && (renderJob.status === 'queued' || renderJob.status === 'processing') && (
            <button
              type="button"
              onClick={() => void handleCancel()}
              className="rounded-xl border border-rose-400/40 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-950/40"
            >
              Cancel Render
            </button>
          )}
          {renderJob && renderJob.status === 'failed' && (
            <button
              type="button"
              onClick={() => void handleRetry()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/45 px-3.5 py-2 text-xs font-semibold text-[#D4AF6A]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Render
            </button>
          )}
          {renderJob?.status === 'completed' && renderJob.exportId ? (
            <>
              <button
                type="button"
                onClick={() => void handleStartRender()}
                disabled={submitting || validation?.state !== 'READY'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/45 bg-[#101C2C] px-4 py-2 text-xs font-semibold text-[#D4AF6A] hover:border-[#D4AF6A] disabled:opacity-40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {submitting ? 'Starting...' : 'Render New Version'}
              </button>
              <button
                type="button"
                onClick={() => void handleDownload()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D806A] px-5 py-2 text-xs font-bold text-[#F5F1E8] hover:bg-[#0f967d]"
              >
                <Download className="h-3.5 w-3.5" />
                Download MP4
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={
                submitting ||
                validating ||
                validation?.state !== 'READY' ||
                renderJob?.status === 'queued' ||
                renderJob?.status === 'processing'
              }
              onClick={() => void handleStartRender()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-5 py-2 text-xs font-bold text-[#07111F] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Film className="h-3.5 w-3.5" />}
              {submitting ? 'Submitting...' : 'Start MP4 Render'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
