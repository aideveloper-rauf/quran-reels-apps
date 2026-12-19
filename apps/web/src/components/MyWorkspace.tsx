import { useEffect, useState } from 'react';
import type { ExportItem, MediaAssetItem, ProjectSummary } from '@quran-reels/shared-types';
import { api, ApiError } from '../services/api.ts';

interface MyWorkspaceProps {
  accessToken: string | null;
}

export function MyWorkspace({ accessToken }: MyWorkspaceProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [media, setMedia] = useState<MediaAssetItem[]>([]);
  const [exportsList, setExportsList] = useState<ExportItem[]>([]);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshAll() {
    if (!accessToken) return;
    setError(null);
    try {
      const [pRes, mRes, eRes] = await Promise.all([
        api.listProjects(accessToken),
        api.listMedia(accessToken),
        api.listExports(accessToken),
      ]);
      setProjects(pRes.projects);
      setMedia(mRes.media);
      setExportsList(eRes.exports);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load workspace.');
    }
  }

  useEffect(() => {
    void refreshAll();
  }, [accessToken]);

  if (!accessToken) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-5 text-sm text-amber-200">
        Please sign in to view your Projects, temporary Media assets, and Exports.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void refreshAll()}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          Refresh Workspace
        </button>
      </div>

      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
        <h3 className="text-base font-semibold text-white">My Projects ({projects.length})</h3>
        {projects.length === 0 ? (
          <p className="text-xs text-slate-400">No projects yet. Use Create Quran Reel to start.</p>
        ) : (
          <div className="space-y-2">
            {projects.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-white">{p.title}</p>
                  <p className="text-slate-400">
                    Status: {p.status} · Duration: {p.targetDurationSec}s
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void api.deleteProject(accessToken, p.id).then(() => refreshAll())
                  }
                  className="text-rose-400 hover:text-rose-300"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-white">
            My Temporary Media ({media.length})
          </h3>
          <label className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">
            Upload to R2
            <input
              type="file"
              className="hidden"
              accept="video/mp4,video/quicktime,image/jpeg,image/png,audio/mpeg,audio/wav,audio/mp4"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file || !accessToken) return;
                setError(null);
                setUploadPct(0);
                const assetType = file.type.startsWith('image/')
                  ? 'image'
                  : file.type.startsWith('audio/')
                    ? 'audio'
                    : 'video';
                void api
                  .requestMediaUploadIntent(accessToken, {
                    fileName: file.name,
                    mimeType: file.type,
                    sizeBytes: file.size,
                    assetType,
                  })
                  .then((intent) =>
                    api
                      .uploadFileDirectToR2(intent.presignedPutUrl, file, (p) => setUploadPct(p))
                      .then(() => api.completeMediaUpload(accessToken, intent.mediaId)),
                  )
                  .then(() => {
                    setUploadPct(null);
                    return refreshAll();
                  })
                  .catch((err) => {
                    setUploadPct(null);
                    setError(err instanceof Error ? err.message : 'R2 upload failed.');
                  });
              }}
            />
          </label>
        </div>
        {uploadPct !== null && (
          <p className="text-xs text-emerald-300">Uploading directly to Cloudflare R2: {uploadPct}%</p>
        )}
        {media.length === 0 ? (
          <p className="text-xs text-slate-400">No uploaded media assets.</p>
        ) : (
          <div className="space-y-2">
            {media.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-white">
                    {m.assetType.toUpperCase()} ({m.mimeType}) · {m.status}
                  </p>
                  <p className="text-slate-400">Expires: {new Date(m.expiresAt).toLocaleString()}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void api.deleteMedia(accessToken, m.id).then(() => refreshAll())}
                  className="text-rose-400 hover:text-rose-300"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
        <h3 className="text-base font-semibold text-white">My Exports ({exportsList.length})</h3>
        {exportsList.length === 0 ? (
          <p className="text-xs text-slate-400">No completed exports yet.</p>
        ) : (
          <div className="space-y-2">
            {exportsList.map((exp) => (
              <div
                key={exp.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-white">{exp.projectTitle}</p>
                  <p className="text-slate-400">
                    Verified: {exp.verificationPassed ? 'Yes' : 'No'} · Expires:{' '}
                    {new Date(exp.expiresAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void api.getExportDownload(accessToken, exp.id, 'quran-reel').then((res) => {
                      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
                    })
                  }
                  className="rounded bg-emerald-600 px-3 py-1 font-medium text-white hover:bg-emerald-500"
                >
                  Download
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
