import { useEffect, useState } from 'react';
import type {
  AlignmentJobDetail,
  ProjectSummary,
  QuranEdition,
  Recitation,
  WordTimingEntry,
} from '@quran-reels/shared-types';
import { api, ApiError } from '../services/api.ts';

interface AlignmentStudioProps {
  accessToken: string | null;
}

export function AlignmentStudio({ accessToken }: AlignmentStudioProps) {
  const [editions, setEditions] = useState<QuranEdition[]>([]);
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number>(112);
  const [selectedRecitationId, setSelectedRecitationId] = useState<string>('');
  const [projectTitle, setProjectTitle] = useState('Al-Ikhlas Reel PoC');
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [alignmentJob, setAlignmentJob] = useState<AlignmentJobDetail | null>(null);
  const [editedWords, setEditedWords] = useState<WordTimingEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api.getEditions().then((r) => setEditions(r.editions)).catch(() => undefined);
    void api
      .getRecitations()
      .then((r) => {
        setRecitations(r.recitations);
        const match = r.recitations.find((rec) => rec.surahNumber === 112) ?? r.recitations[0];
        if (match) setSelectedRecitationId(match.id);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void api
      .listProjects(accessToken)
      .then((r) => {
        setProjects(r.projects);
        if (r.projects[0] && !activeProjectId) {
          setActiveProjectId(r.projects[0].id);
        }
      })
      .catch(() => undefined);
  }, [accessToken, activeProjectId]);

  if (!accessToken) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-5 text-sm text-amber-200">
        Please sign in on the <strong>Sign In / Register</strong> tab to create projects, run
        word-level alignment, and review/approve word timings.
      </div>
    );
  }

  async function handleCreateProject() {
    if (!accessToken || !editions[0]) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const verses =
        selectedSurah === 1
          ? [1, 2, 3, 4, 5, 6, 7].map((a) => ({ surahNumber: 1, ayahNumber: a }))
          : [1, 2, 3, 4].map((a) => ({ surahNumber: 112, ayahNumber: a }));

      const created = await api.createProject(accessToken, {
        title: projectTitle.trim() || `Surah ${selectedSurah} Reel`,
        editionId: editions[0].id,
        recitationId: selectedRecitationId || null,
        verses,
      });
      setActiveProjectId(created.id);
      const list = await api.listProjects(accessToken);
      setProjects(list.projects);
      setMessage(`Project created (${created.id}). Ready for alignment.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create project.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRunAlignment() {
    if (!accessToken || !activeProjectId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.runAlignment(
        accessToken,
        activeProjectId,
        selectedRecitationId || undefined,
      );
      const detail = await api.getAlignmentJob(accessToken, res.jobId);
      setAlignmentJob(detail.alignment);
      setEditedWords(detail.alignment.words);
      setMessage(
        `Alignment job ${res.jobId} completed with status "${res.status}" (${res.wordCount} words).`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Alignment failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveCorrections(approve: boolean) {
    if (!accessToken || !alignmentJob) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.saveAlignmentCorrections(accessToken, alignmentJob.id, {
        approve,
        timings: editedWords.map((w) => ({
          wordId: w.wordId,
          startMs: w.startMs,
          endMs: w.endMs,
        })),
      });
      const updated = await api.getAlignmentJob(accessToken, alignmentJob.id);
      setAlignmentJob(updated.alignment);
      setEditedWords(updated.alignment.words);
      setMessage(`Alignment timings saved. Current status: ${res.status}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save corrections.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-4 text-sm text-emerald-200">
          {message}
        </div>
      )}

      <div className="grid gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 md:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
            1. Create Project (Canonical Verses + Recitation)
          </h3>
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="Project title"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={selectedSurah}
              onChange={(e) => {
                const s = Number(e.target.value);
                setSelectedSurah(s);
                const match = recitations.find((r) => r.surahNumber === s);
                if (match) setSelectedRecitationId(match.id);
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value={1}>Surah 1 (Al-Fatihah)</option>
              <option value={112}>Surah 112 (Al-Ikhlas)</option>
            </select>
            <select
              value={selectedRecitationId}
              onChange={(e) => setSelectedRecitationId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {recitations.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.reciterName ?? 'Recitation'} (S{r.surahNumber}:{r.ayahStart}-{r.ayahEnd})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={busy || editions.length === 0}
            onClick={() => void handleCreateProject()}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            Create Project
          </button>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
            2. Run Word-Level Alignment
          </h3>
          <select
            value={activeProjectId}
            onChange={(e) => setActiveProjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="">Select a project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.status})
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-400">
            Requires Python alignment worker running on port 5050 (
            <code>python workers/alignment-worker/server.py</code>).
          </p>
          <button
            type="button"
            disabled={busy || !activeProjectId}
            onClick={() => void handleRunAlignment()}
            className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-4 py-2 text-sm font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            Run Alignment Job
          </button>
        </div>
      </div>

      {alignmentJob && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-white">
                3. Word Timing Review &amp; Manual Correction
              </h3>
              <p className="text-xs text-slate-400">
                Model: {alignmentJob.modelVersion} · Status:{' '}
                <strong className="text-amber-300">{alignmentJob.status}</strong> · Canonical Arabic
                tokens are strictly read-only.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveCorrections(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveCorrections(true)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Approve Timings
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Ref</th>
                  <th className="py-2 pr-3">Canonical Token (Read-Only)</th>
                  <th className="py-2 pr-3">Start (ms)</th>
                  <th className="py-2 pr-3">End (ms)</th>
                  <th className="py-2">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {editedWords.map((w, idx) => (
                  <tr key={w.wordId}>
                    <td className="py-2 pr-3 text-slate-400">
                      {w.surahNumber}:{w.ayahNumber}#{w.wordPosition}
                    </td>
                    <td dir="rtl" className="py-2 pr-3 text-base font-serif text-white">
                      {w.tokenCanonical}
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={w.startMs}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setEditedWords((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, startMs: val } : item)),
                          );
                        }}
                        className="w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={1}
                        value={w.endMs}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setEditedWords((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, endMs: val } : item)),
                          );
                        }}
                        className="w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                      />
                    </td>
                    <td className="py-2 text-slate-300">
                      {(w.confidence * 100).toFixed(0)}%
                      {w.isManualOverride ? ' (edited)' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
