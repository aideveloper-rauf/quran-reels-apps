import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ExportValidationResult,
  RenderJobStatusResponse,
  RendererCapabilities,
} from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';

interface EditorExportModalProps {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  projectId: string;
  templateId: string | null;
  initialAspectRatio: '9:16' | '1:1' | '16:9';
  initialResolution: '720p' | '1080p';
  initialFps: 24 | 30 | 60;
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
}: EditorExportModalProps) {
  const [capabilities, setCapabilities] = useState<RendererCapabilities | null>(null);
  const [aspectRatio, setAspectRatio] = useState(initialAspectRatio);
  const [resolution, setResolution] = useState(initialResolution);
  const [fps, setFps] = useState(initialFps);

  const [validation, setValidation] = useState<ExportValidationResult | null>(null);
  const [validating, setValidating] = useState(false);

  const [renderJob, setRenderJob] = useState<RenderJobStatusResponse | null>(null);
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

  // Poll render job progress
  useEffect(() => {
    if (!open || !renderJob) return;
    if (renderJob.status === 'completed' || renderJob.status === 'failed') return;

    const timer = window.setTimeout(async () => {
      try {
        const res = await api.getRenderJob(accessToken, renderJob.id);
        setRenderJob(res.renderJob);
      } catch {
        // Retry next tick
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [accessToken, open, renderJob]);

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Render and Export Configuration"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#D4AF6A]/45 bg-[#07111F] p-5 text-[#F5F1E8] shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#D4AF6A]/20 pb-3">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-[#D4AF6A]" />
            <div>
              <h2 className="text-sm font-bold">Render &amp; Export Final Video</h2>
              <p className="text-[11px] text-[#AAB5C3]">
                MP4 (H.264 / AAC) • Verified against renderer capabilities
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

        {/* Output Settings */}
        <div className="mb-4 grid grid-cols-3 gap-2.5 text-xs">
          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Aspect Ratio</label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as '9:16' | '1:1' | '16:9')}
              className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-2 text-xs text-[#F5F1E8]"
            >
              {ratios.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Resolution</label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as '720p' | '1080p')}
              className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-2 text-xs text-[#F5F1E8]"
            >
              {resolutions.map((resOpt) => (
                <option key={resOpt} value={resOpt}>
                  {resOpt}
                </option>
              ))}
            </select>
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
                {validation.state}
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
              <span className="font-semibold capitalize">
                Render Status: <span className="text-[#D4AF6A]">{renderJob.status}</span>
              </span>
              <span className="font-mono">{renderJob.progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#07111F]">
              <div
                className="h-full bg-[#0D806A] transition-all"
                style={{ width: `${renderJob.progressPct}%` }}
              />
            </div>
            {renderJob.errorMessage && (
              <p className="mt-2 text-[11px] text-rose-300">{renderJob.errorMessage}</p>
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
