import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Folder,
  FolderOpen,
  Hourglass,
  LayoutGrid,
  List,
  Mic,
  MoreVertical,
  Pencil,
  Play,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Trash2,
} from 'lucide-react';
import type { ProjectStatus, ProjectSummary } from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';

interface MyProjectsViewProps {
  accessToken: string | null;
}

type TabFilter = 'all' | 'drafts' | 'in_progress' | 'completed' | 'rendered' | 'favorites';
type SortKey = 'updated_desc' | 'created_desc' | 'title_asc' | 'duration_desc';
type DateRangeFilter = 'all' | 'today' | '7d' | '30d';

const THUMB_BY_TEMPLATE: Record<string, string> = {
  'mosque-sunset-v1': '/images/hero-mosque.jpg',
  'peaceful-night-v1': '/images/tpl-night-moon.jpg',
  'nature-waterfall-v1': '/images/tpl-waterfall.jpg',
  'makkah-madinah-v1': '/images/tpl-kaaba.jpg',
  'floral-serenity-v1': '/images/tpl-blossom.jpg',
  'starry-sky-v1': '/images/tpl-desert.jpg',
  'dark-luxury-v1': '/images/tpl-desert.jpg',
  'cinematic-nature-v1': '/images/tpl-waterfall.jpg',
};

const PIPELINE_STEPS = [
  { key: 'setup', label: 'Setup', route: '/app/studio/new' },
  { key: 'quran', label: 'Quran', route: '/app/studio/quran' },
  { key: 'audio', label: 'Audio', route: '/app/studio/audio' },
  { key: 'sync', label: 'Sync', route: '/app/studio/sync' },
  { key: 'design', label: 'Design', route: '/app/studio/design' },
  { key: 'editor', label: 'Editor', route: '/app/studio/editor' },
] as const;

function isInProgressStatus(status: ProjectStatus): boolean {
  return (
    status === 'uploading' ||
    status === 'aligning' ||
    status === 'verification_pending' ||
    status === 'ready_to_render' ||
    status === 'rendering'
  );
}

function getDisplayStatus(p: ProjectSummary): { label: string; cls: string } {
  if (p.isRendered || p.status === 'completed') {
    if (p.isRendered && p.status === 'completed') {
      return {
        label: 'Completed',
        cls: 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300',
      };
    }
    if (p.isRendered) {
      return {
        label: 'Rendered',
        cls: 'border-violet-400/50 bg-violet-500/20 text-violet-200',
      };
    }
    return {
      label: 'Completed',
      cls: 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300',
    };
  }
  if (isInProgressStatus(p.status)) {
    return {
      label: 'In Progress',
      cls: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
    };
  }
  if (p.status === 'failed') {
    return {
      label: 'Failed',
      cls: 'border-rose-500/50 bg-rose-500/20 text-rose-300',
    };
  }
  return {
    label: 'Draft',
    cls: 'border-slate-500/50 bg-slate-700/40 text-slate-200',
  };
}

function getPipelineState(p: ProjectSummary): {
  completedCount: number;
  activeIndex: number;
} {
  if (p.status === 'completed' || p.isRendered) {
    return { completedCount: 6, activeIndex: 5 };
  }
  const hasQuran = Boolean(p.quranReference);
  const hasAudio = Boolean(p.hasAudio);
  const hasSync = Boolean(p.hasApprovedSync);
  const hasDesign = Boolean(p.hasDesign);

  if (!hasQuran) return { completedCount: 1, activeIndex: 1 };
  if (!hasAudio) return { completedCount: 2, activeIndex: 2 };
  if (!hasSync) return { completedCount: 3, activeIndex: 3 };
  if (!hasDesign) return { completedCount: 4, activeIndex: 4 };
  return { completedCount: 5, activeIndex: 5 };
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently updated';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MyProjectsView({ accessToken }: MyProjectsViewProps) {
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<SortKey>('updated_desc');

  const [searchQuery, setSearchQuery] = useState('');
  const [surahFilter, setSurahFilter] = useState<string>('all');
  const [reciterFilter, setReciterFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');

  const [page, setPage] = useState(1);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.listProjects(accessToken, 1, 100);
      setProjects(res.projects);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, searchQuery, surahFilter, reciterFilter, statusFilter, dateRange, sortBy, viewMode]);

  const stats = useMemo(() => {
    let drafts = 0;
    let inProgress = 0;
    let completed = 0;
    let rendered = 0;
    let favorites = 0;

    for (const p of projects) {
      if (p.status === 'draft') drafts += 1;
      if (isInProgressStatus(p.status)) inProgress += 1;
      if (p.status === 'completed') completed += 1;
      if (p.isRendered || p.status === 'completed') rendered += 1;
      if (p.isFavorite) favorites += 1;
    }

    return {
      all: projects.length,
      drafts,
      inProgress,
      completed,
      rendered,
      favorites,
    };
  }, [projects]);

  const surahOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      if (p.surahNumber && p.quranReference) {
        const namePart = p.quranReference.split(' (')[0];
        map.set(String(p.surahNumber), `${p.surahNumber}. ${namePart}`);
      }
    }
    return Array.from(map.entries()).sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [projects]);

  const reciterOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      if (p.reciterName) set.add(p.reciterName);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();

    const list = projects.filter((p) => {
      if (activeTab === 'drafts' && p.status !== 'draft') return false;
      if (activeTab === 'in_progress' && !isInProgressStatus(p.status)) return false;
      if (activeTab === 'completed' && p.status !== 'completed') return false;
      if (activeTab === 'rendered' && !p.isRendered && p.status !== 'completed') return false;
      if (activeTab === 'favorites' && !p.isFavorite) return false;

      if (statusFilter === 'draft' && p.status !== 'draft') return false;
      if (statusFilter === 'in_progress' && !isInProgressStatus(p.status)) return false;
      if (statusFilter === 'completed' && p.status !== 'completed') return false;
      if (statusFilter === 'rendered' && !p.isRendered && p.status !== 'completed') return false;
      if (statusFilter === 'failed' && p.status !== 'failed') return false;

      if (surahFilter !== 'all' && String(p.surahNumber ?? '') !== surahFilter) return false;
      if (reciterFilter !== 'all' && (p.reciterName ?? '') !== reciterFilter) return false;

      if (dateRange !== 'all') {
        const updated = new Date(p.updatedAt).getTime();
        if (!Number.isNaN(updated)) {
          const diffDays = (now - updated) / (1000 * 60 * 60 * 24);
          if (dateRange === 'today' && diffDays > 1) return false;
          if (dateRange === '7d' && diffDays > 7) return false;
          if (dateRange === '30d' && diffDays > 30) return false;
        }
      }

      if (q) {
        const hay = `${p.title} ${p.quranReference ?? ''} ${p.reciterName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'title_asc') return a.title.localeCompare(b.title);
      if (sortBy === 'duration_desc') return b.targetDurationSec - a.targetDurationSec;
      if (sortBy === 'created_desc') {
        return (
          new Date(b.createdAt ?? b.updatedAt).getTime() -
          new Date(a.createdAt ?? a.updatedAt).getTime()
        );
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return list;
  }, [
    projects,
    activeTab,
    statusFilter,
    surahFilter,
    reciterFilter,
    dateRange,
    searchQuery,
    sortBy,
  ]);

  const pageSize = viewMode === 'grid' ? 6 : 10;
  const totalFiltered = filteredProjects.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedProjects = filteredProjects.slice((safePage - 1) * pageSize, safePage * pageSize);

  async function handleToggleFavorite(project: ProjectSummary) {
    if (!accessToken) return;
    const nextFav = !project.isFavorite;
    setProjects((prev) =>
      prev.map((item) => (item.id === project.id ? { ...item, isFavorite: nextFav } : item)),
    );
    try {
      await api.updateProject(accessToken, project.id, {
        settings: { isFavorite: nextFav },
      });
    } catch {
      setProjects((prev) =>
        prev.map((item) =>
          item.id === project.id ? { ...item, isFavorite: !nextFav } : item,
        ),
      );
      setError('Failed to update favorite status.');
    }
  }

  async function handleDuplicate(project: ProjectSummary) {
    if (!accessToken) return;
    setMenuOpenId(null);
    setBusyProjectId(project.id);
    setError(null);
    try {
      const duplicated = await api.duplicateProject(accessToken, project.id);
      setNotice(`Duplicated "${duplicated.title}".`);
      await loadProjects();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to duplicate project.');
    } finally {
      setBusyProjectId(null);
    }
  }

  async function handleDelete(project: ProjectSummary) {
    if (!accessToken) return;
    setMenuOpenId(null);
    setConfirmDeleteId(null);
    setBusyProjectId(project.id);
    setError(null);
    try {
      await api.deleteProject(accessToken, project.id);
      setNotice(`Deleted "${project.title}".`);
      setProjects((prev) => prev.filter((item) => item.id !== project.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete project.');
    } finally {
      setBusyProjectId(null);
    }
  }

  function openProjectAtCurrentStep(p: ProjectSummary) {
    const { activeIndex } = getPipelineState(p);
    const step = PIPELINE_STEPS[activeIndex] ?? PIPELINE_STEPS[0];
    navigate(`${step.route}?projectId=${encodeURIComponent(p.id)}`);
  }

  if (!accessToken) {
    return (
      <div className="rounded-2xl border border-amber-500/40 bg-amber-950/20 p-6 text-sm text-amber-200">
        Please sign in to view and manage your Quran video projects.
      </div>
    );
  }

  const startIdx = totalFiltered === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalFiltered, safePage * pageSize);

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 text-[#D4AF6A]">
            <Folder className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F1E8]">My Projects</h1>
            <p className="text-xs text-[#AAB5C3]">
              Manage all your Quran video projects, drafts and completed videos.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/app/studio/new')}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-gradient-to-r from-emerald-700/80 to-emerald-600/80 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(16,185,129,0.22)] transition hover:border-emerald-300 hover:from-emerald-600 hover:to-emerald-500"
        >
          <Plus className="h-4 w-4" />
          Create New Video
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          {
            key: 'all' as TabFilter,
            label: 'All Projects',
            value: stats.all,
            icon: Folder,
            iconCls: 'text-[#D4AF6A]',
            glowCls: 'border-[#D4AF6A]/35 hover:border-[#D4AF6A]/70',
          },
          {
            key: 'drafts' as TabFilter,
            label: 'Drafts',
            value: stats.drafts,
            icon: Pencil,
            iconCls: 'text-emerald-400',
            glowCls: 'border-emerald-500/25 hover:border-emerald-400/60',
          },
          {
            key: 'in_progress' as TabFilter,
            label: 'In Progress',
            value: stats.inProgress,
            icon: Hourglass,
            iconCls: 'text-amber-400',
            glowCls: 'border-amber-500/25 hover:border-amber-400/60',
          },
          {
            key: 'completed' as TabFilter,
            label: 'Completed',
            value: stats.completed,
            icon: CheckCircle2,
            iconCls: 'text-emerald-400',
            glowCls: 'border-emerald-500/25 hover:border-emerald-400/60',
          },
          {
            key: 'rendered' as TabFilter,
            label: 'Rendered',
            value: stats.rendered,
            icon: PlayCircle,
            iconCls: 'text-violet-400',
            glowCls: 'border-violet-500/25 hover:border-violet-400/60',
          },
          {
            key: 'favorites' as TabFilter,
            label: 'Favorites',
            value: stats.favorites,
            icon: Star,
            iconCls: 'text-[#D4AF6A]',
            glowCls: 'border-[#D4AF6A]/25 hover:border-[#D4AF6A]/60',
          },
        ].map((card) => {
          const Icon = card.icon;
          const isActive = activeTab === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveTab(card.key)}
              className={`flex items-center gap-3 rounded-2xl border bg-[#0C192A]/90 px-4 py-3 text-left transition ${
                isActive
                  ? 'border-emerald-400/70 bg-emerald-950/25 shadow-[0_0_18px_rgba(16,185,129,0.14)]'
                  : card.glowCls
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#07111F] border border-white/5">
                <Icon className={`h-5 w-5 ${card.iconCls}`} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-[#AAB5C3]">{card.label}</p>
                <p className="text-xl font-bold leading-tight text-[#F5F1E8]">{card.value}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tabs + View Toggle + Sort Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all' as TabFilter, label: `All Projects (${stats.all})` },
            { key: 'drafts' as TabFilter, label: `Drafts (${stats.drafts})` },
            { key: 'in_progress' as TabFilter, label: `In Progress (${stats.inProgress})` },
            { key: 'completed' as TabFilter, label: `Completed (${stats.completed})` },
            { key: 'favorites' as TabFilter, label: `Favorites (${stats.favorites})` },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.22)]'
                    : 'border-slate-700/80 bg-[#0C192A] text-[#AAB5C3] hover:border-slate-600 hover:text-[#F5F1E8]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-700/80 bg-[#0C192A] p-0.5">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'grid'
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'list'
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-1.5 text-xs">
            <span className="text-[#AAB5C3]">Sort by:</span>
            <select
              aria-label="Sort projects"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="bg-transparent font-medium text-[#F5F1E8] outline-none"
            >
              <option value="updated_desc" className="bg-[#0B1726]">
                Last Updated
              </option>
              <option value="created_desc" className="bg-[#0B1726]">
                Newest Created
              </option>
              <option value="title_asc" className="bg-[#0B1726]">
                Title (A–Z)
              </option>
              <option value="duration_desc" className="bg-[#0B1726]">
                Duration
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Search & Filter Controls Bar */}
      <div className="grid gap-2.5 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#AAB5C3]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your projects..."
            className="w-full rounded-xl border border-slate-700/80 bg-[#0C192A] py-2 pl-9 pr-3 text-xs text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-emerald-400/60 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-2 text-xs md:col-span-2">
          <span className="text-[#AAB5C3]">Surah:</span>
          <select
            aria-label="Filter by Surah"
            value={surahFilter}
            onChange={(e) => setSurahFilter(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[#F5F1E8] outline-none"
          >
            <option value="all" className="bg-[#0B1726]">
              All Surahs
            </option>
            {surahOptions.map(([num, label]) => (
              <option key={num} value={num} className="bg-[#0B1726]">
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-2 text-xs md:col-span-2">
          <span className="text-[#AAB5C3]">Reciter:</span>
          <select
            aria-label="Filter by Reciter"
            value={reciterFilter}
            onChange={(e) => setReciterFilter(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[#F5F1E8] outline-none"
          >
            <option value="all" className="bg-[#0B1726]">
              All Reciters
            </option>
            {reciterOptions.map((rec) => (
              <option key={rec} value={rec} className="bg-[#0B1726]">
                {rec}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-2 text-xs md:col-span-2">
          <span className="text-[#AAB5C3]">Status:</span>
          <select
            aria-label="Filter by Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[#F5F1E8] outline-none"
          >
            <option value="all" className="bg-[#0B1726]">
              All Status
            </option>
            <option value="draft" className="bg-[#0B1726]">
              Draft
            </option>
            <option value="in_progress" className="bg-[#0B1726]">
              In Progress
            </option>
            <option value="completed" className="bg-[#0B1726]">
              Completed
            </option>
            <option value="rendered" className="bg-[#0B1726]">
              Rendered
            </option>
            <option value="failed" className="bg-[#0B1726]">
              Failed
            </option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-2 text-xs md:col-span-2">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#AAB5C3]" />
          <select
            aria-label="Filter by Date Range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
            className="min-w-0 flex-1 bg-transparent text-[#F5F1E8] outline-none"
          >
            <option value="all" className="bg-[#0B1726]">
              Date Range
            </option>
            <option value="today" className="bg-[#0B1726]">
              Last 24 Hours
            </option>
            <option value="7d" className="bg-[#0B1726]">
              Last 7 Days
            </option>
            <option value="30d" className="bg-[#0B1726]">
              Last 30 Days
            </option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Projects Grid / List */}
      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="h-40 animate-pulse rounded-2xl border border-slate-800 bg-[#0C192A]/80"
            />
          ))}
        </div>
      ) : pagedProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AF6A]/30 bg-[#0C192A]/60 px-6 py-14 text-center">
          <FolderOpen className="h-10 w-10 text-[#D4AF6A]" />
          <h3 className="mt-3 text-base font-semibold text-[#F5F1E8]">
            {projects.length === 0 ? 'No projects created yet' : 'No matching projects found'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[#AAB5C3]">
            {projects.length === 0
              ? 'Start your first verified Quran Reel with synchronized Arabic recitation and custom visual templates.'
              : 'Try clearing your search or switching filter tabs to see your other projects.'}
          </p>
          {projects.length === 0 ? (
            <button
              type="button"
              onClick={() => navigate('/app/studio/new')}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              Create New Video
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setSearchQuery('');
                setSurahFilter('all');
                setReciterFilter('all');
                setStatusFilter('all');
                setDateRange('all');
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-[#F5F1E8] hover:bg-slate-700"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className={viewMode === 'grid' ? 'grid gap-4 lg:grid-cols-2' : 'space-y-3'}>
          {pagedProjects.map((p) => {
            const badge = getDisplayStatus(p);
            const pipeline = getPipelineState(p);
            const thumbSrc =
              (p.templateId && THUMB_BY_TEMPLATE[p.templateId]) || '/images/hero-mosque.jpg';
            const isBusy = busyProjectId === p.id;

            return (
              <article
                key={p.id}
                className={`group relative rounded-2xl border border-slate-700/70 bg-gradient-to-br from-[#0D1C2E] to-[#081321] p-3.5 transition hover:border-[#D4AF6A]/60 hover:shadow-[0_0_24px_rgba(212,175,106,0.08)] ${
                  isBusy ? 'opacity-60' : ''
                }`}
              >
                <div className="flex flex-col gap-3.5 sm:flex-row">
                  {/* Thumbnail */}
                  <button
                    type="button"
                    onClick={() => openProjectAtCurrentStep(p)}
                    className={`relative shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#060F1C] ${
                      viewMode === 'grid' ? 'h-32 w-full sm:w-44' : 'h-24 w-full sm:w-36'
                    }`}
                  >
                    <img
                      src={thumbSrc}
                      alt={p.title}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = '/images/phone-sunrise.jpg';
                      }}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/80 px-2 py-0.5 text-[11px] font-semibold text-[#F5F1E8]">
                      <Play className="h-2.5 w-2.5 fill-current text-[#D4AF6A]" />
                      {formatDuration(p.targetDurationSec)}
                    </span>
                  </button>

                  {/* Card Body */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    {/* Top Row: Title + Status + Favorite + Menu */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => openProjectAtCurrentStep(p)}
                          className="block max-w-full truncate text-left text-base font-bold text-[#F5F1E8] transition hover:text-[#D4AF6A]"
                        >
                          {p.title}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#AAB5C3]">
                          <span className="inline-flex items-center gap-1 truncate">
                            <BookOpen className="h-3 w-3 shrink-0 text-[#D4AF6A]" />
                            {p.quranReference ?? 'No verses selected yet'}
                          </span>
                          <span className="inline-flex items-center gap-1 truncate">
                            <Mic className="h-3 w-3 shrink-0 text-emerald-400" />
                            {p.reciterName ?? 'No reciter selected'}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>

                        <button
                          type="button"
                          aria-label={p.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                          onClick={() => void handleToggleFavorite(p)}
                          className={`rounded-lg p-1 transition ${
                            p.isFavorite
                              ? 'text-[#D4AF6A] hover:bg-[#D4AF6A]/10'
                              : 'text-slate-500 hover:bg-slate-800 hover:text-[#D4AF6A]'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${p.isFavorite ? 'fill-current' : ''}`} />
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            aria-label={`Project actions for ${p.title}`}
                            aria-expanded={menuOpenId === p.id}
                            onClick={() => setMenuOpenId((prev) => (prev === p.id ? null : p.id))}
                            className="rounded-lg p-1 text-[#AAB5C3] hover:bg-slate-800 hover:text-[#F5F1E8]"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          {menuOpenId === p.id && (
                            <div className="absolute right-0 top-full z-30 mt-1 w-48 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F] p-1.5 text-xs shadow-2xl">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  openProjectAtCurrentStep(p);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#F5F1E8] hover:bg-[#101C2C]"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-[#D4AF6A]" />
                                Continue Editing
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  navigate(`/app/studio/editor?projectId=${encodeURIComponent(p.id)}`);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#F5F1E8] hover:bg-[#101C2C]"
                              >
                                <PlayCircle className="h-3.5 w-3.5 text-sky-400" />
                                Open in Video Editor
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  navigate(`/app/studio?section=exports`);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-emerald-300 hover:bg-[#101C2C]"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Verify &amp; Export
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDuplicate(p)}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#F5F1E8] hover:bg-[#101C2C]"
                              >
                                <Copy className="h-3.5 w-3.5 text-[#AAB5C3]" />
                                Duplicate Project
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  void handleToggleFavorite(p);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#D4AF6A] hover:bg-[#101C2C]"
                              >
                                <Star className="h-3.5 w-3.5" />
                                {p.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}
                              </button>
                              <div className="my-1 border-t border-slate-800" />
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  setConfirmDeleteId(p.id);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-rose-300 hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete Project
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 6-Step Pipeline Progress */}
                    <div className="pt-1">
                      <div className="flex items-center">
                        {PIPELINE_STEPS.map((step, idx) => {
                          const isCompleted = idx < pipeline.completedCount;
                          const isCurrent =
                            idx === pipeline.activeIndex &&
                            pipeline.completedCount < PIPELINE_STEPS.length;
                          const lineCompleted = idx < pipeline.completedCount - 1 || (idx === pipeline.completedCount - 1 && isCurrent);

                          return (
                            <div
                              key={step.key}
                              className={`flex items-center ${
                                idx < PIPELINE_STEPS.length - 1 ? 'flex-1' : ''
                              }`}
                            >
                              <button
                                type="button"
                                title={`Open ${step.label}`}
                                onClick={() =>
                                  navigate(`${step.route}?projectId=${encodeURIComponent(p.id)}`)
                                }
                                className="group/step flex flex-col items-center gap-1 focus:outline-none"
                              >
                                <span
                                  className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold transition ${
                                    isCurrent
                                      ? 'border-amber-400 bg-amber-400/20 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                                      : isCompleted
                                        ? 'border-emerald-400 bg-emerald-500 text-[#07111F]'
                                        : 'border-slate-600 bg-[#0A1525] text-slate-400 group-hover/step:border-slate-400'
                                  }`}
                                >
                                  {isCurrent ? (
                                    <span className="h-2 w-2 rounded-full bg-amber-300" />
                                  ) : isCompleted ? (
                                    <Check className="h-3 w-3 stroke-[3]" />
                                  ) : (
                                    <span className="h-1.5 w-1.5 rounded-full bg-slate-600" />
                                  )}
                                </span>
                                <span
                                  className={`text-[10px] font-medium ${
                                    isCurrent
                                      ? 'text-amber-300'
                                      : isCompleted
                                        ? 'text-slate-200'
                                        : 'text-slate-500'
                                  }`}
                                >
                                  {step.label}
                                </span>
                              </button>

                              {idx < PIPELINE_STEPS.length - 1 && (
                                <div
                                  className={`mx-1 -mt-4 h-0.5 flex-1 rounded-full ${
                                    lineCompleted ? 'bg-emerald-500/80' : 'bg-slate-700/80'
                                  }`}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Footer Timestamp + Inline Delete Confirm */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[#8FA0B5]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3 w-3 text-[#7E8EA1]" />
                        {formatTimestamp(p.updatedAt)}
                      </span>

                      {confirmDeleteId === p.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-rose-300">Delete permanently?</span>
                          <button
                            type="button"
                            onClick={() => void handleDelete(p)}
                            className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-500"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openProjectAtCurrentStep(p)}
                          className="font-semibold text-[#D4AF6A] opacity-90 transition hover:underline group-hover:opacity-100"
                        >
                          Continue &rarr;
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Footer Pagination */}
      {totalFiltered > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3 text-xs text-[#AAB5C3]">
          <p>
            Showing {startIdx} &ndash; {endIdx} of {totalFiltered} projects
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-[#0C192A] text-[#AAB5C3] transition hover:border-slate-500 hover:text-white disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                className={`flex h-8 min-w-[32px] items-center justify-center rounded-lg border px-2 text-xs font-semibold transition ${
                  num === safePage
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700/80 bg-[#0C192A] text-[#AAB5C3] hover:border-slate-500 hover:text-white'
                }`}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-[#0C192A] text-[#AAB5C3] transition hover:border-slate-500 hover:text-white disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
