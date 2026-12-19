import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  ListChecks,
  Loader2,
  Mic,
  MonitorPlay,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  Star,
  Timer,
  XCircle,
} from 'lucide-react';
import type { RenderHistoryItem } from '@quran-reels/shared-types';
import { outputSize } from '@quran-reels/scene';
import { api, ApiError } from '../../../services/api.ts';
import { getTemplatePreviewImage } from '../../studio-design/templateVisuals.ts';
import { friendlyRenderError } from '../../../services/renderMessages.ts';
import { Chip, DetailRow, FilterSelect, LibraryHeader, Pager, ViewToggle, formatBytes, formatDuration } from './LibraryUi.tsx';

type StatusTab = 'all' | 'processing' | 'completed' | 'failed' | 'favorites';
type TimeRange = 'all' | '7d' | '30d' | 'month';

const PROCESSING = new Set(['queued', 'processing', 'verifying']);
const PAGE_SIZES = [6, 10, 20];

function quranRef(r: RenderHistoryItem): string {
  if (!r.surahNumber) return '—';
  const range = r.ayahStart && r.ayahEnd ? (r.ayahStart === r.ayahEnd ? `${r.ayahStart}` : `${r.ayahStart} – ${r.ayahEnd}`) : '';
  return `${r.surahName ?? `Surah ${r.surahNumber}`} (${r.surahNumber}${range ? `:${range}` : ''})`;
}

function dims(r: RenderHistoryItem): string {
  const s = outputSize(r.aspectRatio, r.resolution);
  return `${s.width} × ${s.height}`;
}

function StatusPill({ r }: { r: RenderHistoryItem }) {
  if (r.status === 'completed') return <Chip tone="green"><CheckCircle2 className="h-3 w-3" /> Completed</Chip>;
  if (r.status === 'failed') return <Chip tone="red"><XCircle className="h-3 w-3" /> Failed</Chip>;
  if (r.status === 'expired') return <Chip>Expired</Chip>;
  return (
    <div className="w-28">
      <Chip tone="blue"><Loader2 className="h-3 w-3 animate-spin" /> {r.status === 'queued' ? 'Queued' : r.status === 'verifying' ? 'Verifying' : 'Processing'}</Chip>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-[#34D399] transition-all" style={{ width: `${Math.max(3, r.progressPct)}%` }} />
      </div>
      <span className="text-[10px] text-[#AAB5C3]">{r.progressPct}%</span>
    </div>
  );
}

export function MyExportsView({ accessToken }: { accessToken: string }) {
  const navigate = useNavigate();
  const [renders, setRenders] = useState<RenderHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<StatusTab>('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [surahFilter, setSurahFilter] = useState('all');
  const [reciterFilter, setReciterFilter] = useState('all');
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [view, setView] = useState<'grid' | 'list'>('list');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const reload = useCallback(async () => {
    try {
      const r = await api.listRenderHistory(accessToken);
      setRenders(r.renders);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your exports.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Live progress while anything is rendering.
  const anyProcessing = renders.some((r) => PROCESSING.has(r.status));
  useEffect(() => {
    if (!anyProcessing) return;
    const id = window.setInterval(() => void reload(), 4000);
    return () => window.clearInterval(id);
  }, [anyProcessing, reload]);

  const now = Date.now();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const stats = {
    total: renders.length,
    completed: renders.filter((r) => r.status === 'completed').length,
    processing: renders.filter((r) => PROCESSING.has(r.status)).length,
    failed: renders.filter((r) => r.status === 'failed').length,
    size: renders.reduce((s, r) => s + (r.sizeBytes ?? 0), 0),
    month: renders.filter((r) => Date.parse(r.createdAt) >= monthStart).length,
    favorites: renders.filter((r) => r.isFavorite).length,
  };

  const projectsOpts = useMemo(() => [...new Map(renders.map((r) => [r.projectId, r.projectTitle])).entries()], [renders]);
  const surahOpts = useMemo(() => [...new Map(renders.filter((r) => r.surahNumber).map((r) => [String(r.surahNumber), r.surahName ?? `Surah ${r.surahNumber}`])).entries()], [renders]);
  const reciterOpts = useMemo(() => [...new Set(renders.map((r) => r.reciterName).filter((x): x is string => Boolean(x)))], [renders]);

  const filtered = useMemo(
    () =>
      renders.filter((r) => {
        if (tab === 'processing' && !PROCESSING.has(r.status)) return false;
        if (tab === 'completed' && r.status !== 'completed') return false;
        if (tab === 'failed' && r.status !== 'failed') return false;
        if (tab === 'favorites' && !r.isFavorite) return false;
        if (projectFilter !== 'all' && r.projectId !== projectFilter) return false;
        if (surahFilter !== 'all' && String(r.surahNumber) !== surahFilter) return false;
        if (reciterFilter !== 'all' && r.reciterName !== reciterFilter) return false;
        const t = Date.parse(r.createdAt);
        if (timeRange === '7d' && now - t > 7 * 864e5) return false;
        if (timeRange === '30d' && now - t > 30 * 864e5) return false;
        if (timeRange === 'month' && t < monthStart) return false;
        return true;
      }),
    [renders, tab, projectFilter, surahFilter, reciterFilter, timeRange, now, monthStart],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const selected = renders.find((r) => r.jobId === selectedId) ?? pageItems[0] ?? null;

  // Signed URL of the selected export for the inline player.
  useEffect(() => {
    setVideoUrl(null);
    if (!selected?.exportId || selected.status !== 'completed') return;
    let alive = true;
    api
      .getExportDownload(accessToken, selected.exportId)
      .then((r) => alive && setVideoUrl(r.downloadUrl))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [selected?.exportId, selected?.status, accessToken]);

  function flash(msg: string) {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  }

  async function download(r: RenderHistoryItem) {
    if (!r.exportId) return;
    try {
      const { downloadUrl } = await api.getExportDownload(accessToken, r.exportId, r.projectTitle.replace(/[^\w\- ]+/g, '').trim() || 'quran-reel');
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `${r.projectTitle.replace(/[^\w\- ]+/g, '').trim() || 'quran-reel'}.mp4`;
      a.rel = 'noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Download link could not be created.');
    }
  }

  async function share(r: RenderHistoryItem) {
    if (!r.exportId) return;
    try {
      const { downloadUrl, fileExpiresAt } = await api.getExportDownload(accessToken, r.exportId);
      if (navigator.share) {
        await navigator.share({ title: r.projectTitle, text: `${r.projectTitle} – ${quranRef(r)}`, url: downloadUrl });
      } else {
        await navigator.clipboard.writeText(downloadUrl);
        flash(`Private link copied. It expires ${new Date(fileExpiresAt).toLocaleString()}.`);
      }
    } catch {
      // user cancelled the share sheet
    }
  }

  async function retry(r: RenderHistoryItem) {
    try {
      await api.retryRenderJob(accessToken, r.jobId);
      flash('Render restarted.');
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Retry failed.');
    }
  }

  async function cancel(r: RenderHistoryItem) {
    if (!window.confirm('Cancel this render?')) return;
    try {
      await api.cancelRenderJob(accessToken, r.jobId);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cancel failed.');
    }
  }

  async function toggleFavorite(r: RenderHistoryItem) {
    if (!r.exportId) return;
    const next = !r.isFavorite;
    setRenders((prev) => prev.map((x) => (x.jobId === r.jobId ? { ...x, isFavorite: next } : x)));
    try {
      await api.updateExport(accessToken, r.exportId, { isFavorite: next });
    } catch {
      setRenders((prev) => prev.map((x) => (x.jobId === r.jobId ? { ...x, isFavorite: !next } : x)));
    }
  }

  async function bulk(action: 'download' | 'favorite' | 'unfavorite') {
    setBulkOpen(false);
    const rows = renders.filter((r) => checked.has(r.jobId) && r.exportId && r.status === 'completed');
    if (rows.length === 0) {
      flash('Select completed exports first.');
      return;
    }
    for (const r of rows) {
      if (action === 'download') await download(r);
      else if (r.isFavorite !== (action === 'favorite')) await toggleFavorite(r);
    }
  }

  const statCards = [
    { label: 'Total Exports', value: stats.total, icon: Film, tone: 'text-[#D4AF6A]' },
    { label: 'Completed', value: stats.completed, icon: CheckCircle2, tone: 'text-[#34D399]' },
    { label: 'Processing', value: stats.processing, icon: RefreshCw, tone: 'text-sky-300' },
    { label: 'Failed', value: stats.failed, icon: XCircle, tone: 'text-rose-300' },
    { label: 'Total Size', value: formatBytes(stats.size), icon: Database, tone: 'text-[#D4AF6A]' },
    { label: 'This Month', value: stats.month, icon: Calendar, tone: 'text-[#D4AF6A]' },
  ];
  const tabs: Array<[StatusTab, string, number, typeof Film]> = [
    ['all', 'All Exports', stats.total, ListChecks],
    ['processing', 'Processing', stats.processing, RefreshCw],
    ['completed', 'Completed', stats.completed, CheckCircle2],
    ['failed', 'Failed', stats.failed, XCircle],
    ['favorites', 'Favorites', stats.favorites, Star],
  ];
  const allOnPageChecked = pageItems.length > 0 && pageItems.every((r) => checked.has(r.jobId));

  return (
    <div className="space-y-3.5">
      <LibraryHeader
        icon={Download}
        title="My Exports"
        subtitle="Manage, download and share your rendered Quran videos."
        actions={
          <>
            <div className="relative">
              <button type="button" onClick={() => setBulkOpen((o) => !o)} aria-expanded={bulkOpen} className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F] px-3 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]">
                Bulk Actions {checked.size > 0 ? `(${checked.size})` : ''} ▾
              </button>
              {bulkOpen && (
                <div className="absolute right-0 z-30 mt-1 w-48 overflow-hidden rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] shadow-xl">
                  {(
                    [
                      ['download', 'Download selected'],
                      ['favorite', 'Add to favorites'],
                      ['unfavorite', 'Remove from favorites'],
                    ] as const
                  ).map(([a, l]) => (
                    <button key={a} type="button" onClick={() => void bulk(a)} className="block w-full px-3 py-2 text-left text-xs text-[#F5F1E8] hover:bg-[#0D806A]/25">
                      {l}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" onClick={() => navigate('/app/studio/new')} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-4 py-2 text-xs font-bold text-[#07111F] hover:brightness-105">
              <Plus className="h-3.5 w-3.5" /> New Video Project
            </button>
          </>
        }
      />

      {error && <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-[#34D399]/40 bg-[#0D806A]/20 p-3 text-xs text-[#6ee7b7]">{notice}</div>}

      <div className="grid gap-3.5 xl:grid-cols-12">
        <div className="min-w-0 space-y-3 xl:col-span-9">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {statCards.map(({ label, value, icon: Icon, tone }) => (
              <div key={label} className="flex items-center gap-2.5 rounded-2xl border border-[#D4AF6A]/20 bg-[#101C2C] px-3 py-2.5">
                <Icon className={`h-7 w-7 shrink-0 ${tone}`} />
                <div className="min-w-0">
                  <p className="truncate text-[11px] text-[#AAB5C3]">{label}</p>
                  <p className="text-lg font-bold text-[#F5F1E8]">{value}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Export status">
            {tabs.map(([id, label, count, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => { setTab(id); setPage(1); }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${tab === id ? 'border-[#34D399] bg-[#0D806A] text-white' : 'border-[#D4AF6A]/20 bg-[#101C2C] text-[#D5DCE6] hover:border-[#D4AF6A]/55'}`}
              >
                <Icon className="h-3.5 w-3.5" /> {label} ({count})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect label="Project" value={projectFilter} onChange={(v) => { setProjectFilter(v); setPage(1); }} options={[['all', 'All Projects'], ...projectsOpts.map(([id, t]) => [id, t] as [string, string])]} />
            <FilterSelect label="Surah" value={surahFilter} onChange={(v) => { setSurahFilter(v); setPage(1); }} options={[['all', 'All Surahs'], ...surahOpts.map(([n, t]) => [n, t] as [string, string])]} />
            <FilterSelect label="Reciter" value={reciterFilter} onChange={(v) => { setReciterFilter(v); setPage(1); }} options={[['all', 'All Reciters'], ...reciterOpts.map((n) => [n, n] as [string, string])]} />
            <FilterSelect label="Time" value={timeRange} onChange={(v) => { setTimeRange(v); setPage(1); }} options={[['all', 'All Time'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month']]} />
            <span className="flex-1" />
            <ViewToggle value={view} onChange={setView} />
          </div>

          {loading ? (
            <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-[#101C2C]" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4AF6A]/25 p-10 text-center text-sm text-[#AAB5C3]">
              {renders.length === 0 ? (
                <>
                  No exports yet. Open a project, finish the Editor step and click <strong className="text-[#F5F1E8]">Render &amp; Export</strong>.
                </>
              ) : (
                'No exports match these filters.'
              )}
            </div>
          ) : view === 'list' ? (
            <div className="overflow-x-auto rounded-2xl border border-[#D4AF6A]/20 bg-[#101C2C]">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead className="border-b border-[#D4AF6A]/20 text-[11px] text-[#AAB5C3]">
                  <tr>
                    <th className="w-10 px-3 py-2.5">
                      <input type="checkbox" aria-label="Select all on this page" checked={allOnPageChecked} onChange={() => setChecked((prev) => { const n = new Set(prev); for (const r of pageItems) { if (allOnPageChecked) n.delete(r.jobId); else n.add(r.jobId); } return n; })} className="accent-[#0D806A]" />
                    </th>
                    <th className="px-2 py-2.5 font-semibold">Export / Project</th>
                    <th className="px-2 py-2.5 font-semibold">Quran Reference</th>
                    <th className="px-2 py-2.5 font-semibold">Reciter</th>
                    <th className="px-2 py-2.5 font-semibold">Duration</th>
                    <th className="px-2 py-2.5 font-semibold">Resolution</th>
                    <th className="px-2 py-2.5 font-semibold">Size</th>
                    <th className="px-2 py-2.5 font-semibold">Status</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((r) => (
                    <tr key={r.jobId} onClick={() => setSelectedId(r.jobId)} className={`cursor-pointer border-b border-white/5 last:border-0 ${selected?.jobId === r.jobId ? 'bg-[#0D806A]/15' : 'hover:bg-[#13233a]'}`}>
                      <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" aria-label={`Select ${r.projectTitle}`} checked={checked.has(r.jobId)} onChange={() => setChecked((prev) => { const n = new Set(prev); if (n.has(r.jobId)) n.delete(r.jobId); else n.add(r.jobId); return n; })} className="accent-[#0D806A]" />
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-2.5">
                          <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg">
                            <img src={getTemplatePreviewImage(r.templateId)} alt="" className="h-full w-full object-cover" />
                            <span className="absolute bottom-0.5 right-0.5 rounded bg-black/65 px-1 text-[9px] text-white">{formatDuration(r.durationMs)}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#F5F1E8]">{r.projectTitle}</p>
                            <p className="text-[10px] text-[#AAB5C3]">{new Date(r.createdAt).toLocaleString()}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2 text-[#D5DCE6]">{quranRef(r)}</td>
                      <td className="px-2 py-2 text-[#D5DCE6]">{r.reciterName ?? '—'}</td>
                      <td className="px-2 py-2 font-mono text-[#D5DCE6]">{formatDuration(r.durationMs)}</td>
                      <td className="px-2 py-2 text-[#D5DCE6]">{dims(r)}<br /><span className="text-[10px] text-[#AAB5C3]">({r.aspectRatio})</span></td>
                      <td className="px-2 py-2 text-[#D5DCE6]">{formatBytes(r.sizeBytes)}</td>
                      <td className="px-2 py-2"><StatusPill r={r} /></td>
                      <td className="px-2 py-2" onClick={(e) => e.stopPropagation()}>
                        <RowActions r={r} onDownload={download} onShare={share} onRetry={retry} onCancel={cancel} onOpen={() => navigate(`/app/studio/editor?projectId=${encodeURIComponent(r.projectId)}`)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pageItems.map((r) => (
                <div key={r.jobId} role="button" tabIndex={0} onClick={() => setSelectedId(r.jobId)} onKeyDown={(e) => e.key === 'Enter' && setSelectedId(r.jobId)} className={`overflow-hidden rounded-2xl border bg-[#101C2C] ${selected?.jobId === r.jobId ? 'border-[#34D399]' : 'border-[#D4AF6A]/20 hover:border-[#D4AF6A]/55'}`}>
                  <div className="relative aspect-video">
                    <img src={getTemplatePreviewImage(r.templateId)} alt="" className="h-full w-full object-cover" />
                    <span className="absolute bottom-1.5 right-1.5 rounded bg-black/65 px-1.5 text-[10px] text-white">{formatDuration(r.durationMs)}</span>
                  </div>
                  <div className="space-y-1.5 p-2.5">
                    <p className="truncate text-sm font-semibold text-[#F5F1E8]">{r.projectTitle}</p>
                    <p className="truncate text-[11px] text-[#AAB5C3]">{quranRef(r)} · {r.reciterName ?? '—'}</p>
                    <div className="flex items-center justify-between gap-2">
                      <StatusPill r={r} />
                      <span onClick={(e) => e.stopPropagation()}>
                        <RowActions r={r} onDownload={download} onShare={share} onRetry={retry} onCancel={cancel} onOpen={() => navigate(`/app/studio/editor?projectId=${encodeURIComponent(r.projectId)}`)} />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {filtered.length > 0 && (
            <Pager
              page={safePage}
              totalPages={totalPages}
              onPage={setPage}
              summary={`Showing ${(safePage - 1) * pageSize + 1} – ${Math.min(filtered.length, safePage * pageSize)} of ${filtered.length} exports`}
              right={
                <label className="flex items-center gap-1.5 text-xs text-[#AAB5C3]">
                  Items per page:
                  <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="rounded-lg border border-[#D4AF6A]/20 bg-[#07111F] px-1.5 py-1 text-[#F5F1E8]">
                    {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              }
            />
          )}
        </div>

        <aside className="xl:col-span-3">
          {selected && (
            <div className="space-y-3 rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3 xl:sticky xl:top-0">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-[#F5F1E8]"><MonitorPlay className="h-4 w-4 text-[#D4AF6A]" /> Export Preview</p>
                <StatusPill r={selected} />
              </div>
              <div className={`mx-auto overflow-hidden rounded-xl bg-black ring-1 ring-[#D4AF6A]/50 ${selected.aspectRatio === '16:9' ? 'aspect-video w-full' : selected.aspectRatio === '1:1' ? 'aspect-square w-full' : 'aspect-[9/16] w-[68%]'}`}>
                {videoUrl ? (
                  <video key={videoUrl} src={videoUrl} controls playsInline className="h-full w-full object-contain" />
                ) : (
                  <div className="relative h-full w-full">
                    <img src={getTemplatePreviewImage(selected.templateId)} alt="" className="h-full w-full object-cover opacity-70" />
                    <span className="absolute inset-0 flex items-center justify-center text-center text-[11px] font-semibold text-white">
                      {selected.status === 'completed' ? <Loader2 className="h-5 w-5 animate-spin" /> : selected.status === 'failed' ? 'Render failed' : `Rendering… ${selected.progressPct}%`}
                    </span>
                  </div>
                )}
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-[#D4AF6A]">Export Details</p>
                <DetailRow icon={FolderOpen} label="Project Name" value={selected.projectTitle} />
                <DetailRow icon={BookOpen} label="Surah & Ayahs" value={quranRef(selected)} />
                <DetailRow icon={Mic} label="Reciter" value={selected.reciterName ?? '—'} />
                <DetailRow icon={MonitorPlay} label="Resolution" value={`${dims(selected)} (${selected.aspectRatio})`} />
                <DetailRow icon={Timer} label="Duration" value={formatDuration(selected.durationMs)} />
                <DetailRow icon={HardDrive} label="File Size" value={formatBytes(selected.sizeBytes)} />
                <DetailRow icon={Film} label="Format / Codec" value="MP4 (H.264 / AAC)" />
                <DetailRow icon={Clock} label="Exported At" value={new Date(selected.updatedAt).toLocaleString()} />
                {selected.exportExpiresAt && <DetailRow icon={Calendar} label="Download until" value={new Date(selected.exportExpiresAt).toLocaleString()} />}
              </div>
              {selected.errorMessage && selected.status === 'failed' && <p className="rounded-lg bg-rose-500/10 p-2 text-[11px] text-rose-200">{friendlyRenderError(selected.errorMessage)}</p>}
              <div className="flex gap-2">
                {selected.status === 'completed' ? (
                  <>
                    <button type="button" onClick={() => void download(selected)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0D806A] to-[#0f9a80] px-3 py-2.5 text-sm font-bold text-white"><Download className="h-4 w-4" /> Download</button>
                    <button type="button" onClick={() => void share(selected)} className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/35 px-3 py-2.5 text-sm font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"><Share2 className="h-4 w-4" /> Share</button>
                    <button type="button" aria-label={selected.isFavorite ? 'Remove from favorites' : 'Add to favorites'} onClick={() => void toggleFavorite(selected)} className="rounded-xl border border-[#D4AF6A]/35 px-3 hover:border-[#D4AF6A]"><Star className={`h-4 w-4 ${selected.isFavorite ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-[#AAB5C3]'}`} /></button>
                  </>
                ) : selected.status === 'failed' ? (
                  <button type="button" onClick={() => void retry(selected)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D806A] px-3 py-2.5 text-sm font-bold text-white"><RotateCcw className="h-4 w-4" /> Retry render</button>
                ) : (
                  <button type="button" onClick={() => navigate(`/app/studio/editor?projectId=${encodeURIComponent(selected.projectId)}`)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D4AF6A]/35 px-3 py-2.5 text-sm font-semibold text-[#F5F1E8]"><FolderOpen className="h-4 w-4" /> Open project</button>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function RowActions({
  r,
  onDownload,
  onShare,
  onRetry,
  onCancel,
  onOpen,
}: {
  r: RenderHistoryItem;
  onDownload: (r: RenderHistoryItem) => void;
  onShare: (r: RenderHistoryItem) => void;
  onRetry: (r: RenderHistoryItem) => void;
  onCancel: (r: RenderHistoryItem) => void;
  onOpen: () => void;
}) {
  const btn = 'rounded-lg p-1.5 text-[#D5DCE6] hover:bg-[#0D806A]/25 hover:text-white';
  return (
    <div className="flex items-center justify-end gap-0.5">
      {r.status === 'completed' && (
        <>
          <button type="button" title="Download" aria-label={`Download ${r.projectTitle}`} onClick={() => onDownload(r)} className={btn}><Download className="h-4 w-4" /></button>
          <button type="button" title="Share" aria-label={`Share ${r.projectTitle}`} onClick={() => onShare(r)} className={btn}><Share2 className="h-4 w-4" /></button>
        </>
      )}
      {r.status === 'failed' && <button type="button" title="Retry" aria-label={`Retry ${r.projectTitle}`} onClick={() => onRetry(r)} className={btn}><RotateCcw className="h-4 w-4" /></button>}
      {PROCESSING.has(r.status) && <button type="button" title="Cancel" aria-label={`Cancel ${r.projectTitle}`} onClick={() => onCancel(r)} className={btn}><XCircle className="h-4 w-4" /></button>}
      <button type="button" title="Open project" aria-label={`Open ${r.projectTitle}`} onClick={onOpen} className={btn}><FolderOpen className="h-4 w-4" /></button>
    </div>
  );
}
