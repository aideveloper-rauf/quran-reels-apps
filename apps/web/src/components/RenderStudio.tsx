import { useEffect, useState } from 'react';
import type {
  ProjectSummary,
  RenderJobStatusResponse,
  TemplateItem,
  VerificationReport,
} from '@quran-reels/shared-types';
import { api, ApiError } from '../services/api.ts';

interface RenderStudioProps {
  accessToken: string | null;
}

export function RenderStudio({ accessToken }: RenderStudioProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('dark-luxury-v1');
  const [report, setReport] = useState<VerificationReport | null>(null);
  const [renderJob, setRenderJob] = useState<RenderJobStatusResponse | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api
      .getTemplates()
      .then((r) => {
        setTemplates(r.templates);
        if (r.templates[0]) setSelectedTemplateId(r.templates[0].id);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void api
      .listProjects(accessToken)
      .then((r) => {
        setProjects(r.projects);
        if (r.projects[0] && !selectedProjectId) setSelectedProjectId(r.projects[0].id);
      })
      .catch(() => undefined);
  }, [accessToken, selectedProjectId]);

  if (!accessToken) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-5 text-sm text-amber-200">
        Please sign in on the <strong>Sign In / Register</strong> tab to run the verification gate
        and queue video renders.
      </div>
    );
  }

  async function handleVerify() {
    if (!accessToken || !selectedProjectId) return;
    setBusy(true);
    setError(null);
    setDownloadUrl(null);
    try {
      const res = await api.verifyProject(accessToken, selectedProjectId);
      setReport(res.report);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRender() {
    if (!accessToken || !selectedProjectId) return;
    setBusy(true);
    setError(null);
    setDownloadUrl(null);
    try {
      const res = await api.submitRender(accessToken, selectedProjectId, selectedTemplateId);
      const jobRes = await api.getRenderJob(accessToken, res.jobId);
      setRenderJob(jobRes.renderJob);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not queue render.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshJob() {
    if (!accessToken || !renderJob) return;
    try {
      const jobRes = await api.getRenderJob(accessToken, renderJob.id);
      setRenderJob(jobRes.renderJob);
      if (jobRes.renderJob.exportId && jobRes.renderJob.status === 'completed') {
        const dl = await api.getExportDownload(accessToken, jobRes.renderJob.exportId);
        setDownloadUrl(dl.downloadUrl);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to refresh render job.');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 md:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
            1. Select Project &amp; Template (9:16)
          </h3>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="">Select a project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.status})
              </option>
            ))}
          </select>
          <select
            value={selectedTemplateId}
            onChange={(e) => setSelectedTemplateId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.aspectRatio})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
            2. Deterministic Verification &amp; Render Gate
          </h3>
          <p className="text-xs text-slate-400">
            A render cannot be queued or exported until all 7 canonical Quran &amp; timing checks pass.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !selectedProjectId}
              onClick={() => void handleVerify()}
              className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-4 py-2 text-sm font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              Run Verification Gate
            </button>
            <button
              type="button"
              disabled={busy || !selectedProjectId || !report?.passed}
              onClick={() => void handleRender()}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              Queue FFmpeg Render
            </button>
          </div>
        </div>
      </div>

      {report && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">Verification Report</h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                report.passed
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/15 text-rose-300'
              }`}
            >
              {report.passed ? 'PASSED' : 'BLOCKED'}
            </span>
          </div>
          <p className="text-xs text-slate-300">{report.summaryMessage}</p>
          <ul className="space-y-2 pt-2">
            {report.checks.map((c) => (
              <li
                key={c.code}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-slate-200">{c.label}</p>
                  <p className="text-slate-400">{c.detail}</p>
                </div>
                <span className={c.passed ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                  {c.passed ? 'PASS' : 'FAIL'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {renderJob && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-white">Render Job</h3>
              <p className="text-xs text-slate-400">
                ID: {renderJob.id} · Status: <strong>{renderJob.status}</strong> ({renderJob.progressPct}%)
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleRefreshJob()}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              Refresh Status
            </button>
          </div>
          {renderJob.errorMessage && (
            <p className="text-xs text-rose-300">{renderJob.errorMessage}</p>
          )}
          {downloadUrl && (
            <a
              href={downloadUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Download Verified MP4 (Temporary 24h)
            </a>
          )}
        </div>
      )}
    </div>
  );
}
