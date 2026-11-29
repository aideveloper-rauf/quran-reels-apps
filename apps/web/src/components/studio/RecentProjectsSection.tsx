import { useState } from 'react';
import {
  ArrowRight,
  Clock,
  FolderOpen,
  MoreVertical,
  Play,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { ProjectStatus, ProjectSummary } from '@quran-reels/shared-types';

interface RecentProjectsSectionProps {
  projects: ProjectSummary[];
  loading: boolean;
  page: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  onViewAll: () => void;
  onContinueEditing: (projectId: string) => void;
  onVerifyProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
}

const STATUS_STYLE: Record<ProjectStatus, { label: string; cls: string }> = {
  ready_to_render: {
    label: 'Ready to Export',
    cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  completed: {
    label: 'Completed',
    cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  draft: {
    label: 'Draft',
    cls: 'border-slate-600 bg-slate-800/80 text-slate-300',
  },
  uploading: {
    label: 'Uploading',
    cls: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  aligning: {
    label: 'Aligning',
    cls: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  verification_pending: {
    label: 'Needs Review',
    cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  rendering: {
    label: 'Processing',
    cls: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  failed: {
    label: 'Failed',
    cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  expired: {
    label: 'Expired',
    cls: 'border-slate-700 bg-slate-900 text-slate-400',
  },
};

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

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `Updated ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Updated ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Updated ${days}d ago`;
}

export function RecentProjectsSection({
  projects,
  loading,
  page,
  total,
  limit,
  onPageChange,
  onViewAll,
  onContinueEditing,
  onVerifyProject,
  onDeleteProject,
}: RecentProjectsSectionProps) {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <section aria-labelledby="recent-projects-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-projects-heading" className="flex items-center gap-2 text-lg font-bold text-[#F5F1E8]">
          <Clock className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
          Recent Projects
        </h2>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#D4AF6A] hover:underline"
        >
          View All Projects
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {loading ? (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-[#D4AF6A]/15 bg-[#101C2C]"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AF6A]/30 bg-[#101C2C]/60 p-8 text-center">
          <FolderOpen className="h-8 w-8 text-[#D4AF6A]" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-[#F5F1E8]">No projects yet</p>
          <p className="mt-1 text-xs text-[#AAB5C3]">
            Use one of the quick creation cards above to start your first verified Quran Reel.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {projects.map((p) => {
              const badge = STATUS_STYLE[p.status] ?? STATUS_STYLE.draft;
              const thumbSrc =
                (p.templateId && THUMB_BY_TEMPLATE[p.templateId]) || '/images/hero-mosque.jpg';

              return (
                <article
                  key={p.id}
                  className="relative flex gap-3 rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3 transition hover:border-[#D4AF6A]/60"
                >
                  {/* Thumbnail */}
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#07111F]">
                    <img
                      src={thumbSrc}
                      alt={p.title}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = '/images/phone-sunrise.jpg';
                      }}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-[#F5F1E8]">
                      <Play className="h-2.5 w-2.5 fill-current text-[#D4AF6A]" aria-hidden="true" />
                      {formatDuration(p.targetDurationSec)}
                    </span>
                  </div>

                  {/* Metadata */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-1">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#F5F1E8]">{p.title}</h3>
                        <p className="truncate text-[11px] text-[#AAB5C3]">
                          {p.quranReference ?? 'No verses selected yet'}
                        </p>
                      </div>

                      {/* Context Menu */}
                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`Project actions for ${p.title}`}
                          aria-expanded={menuOpenId === p.id}
                          onClick={() => setMenuOpenId((prev) => (prev === p.id ? null : p.id))}
                          className="rounded-md p-1 text-[#AAB5C3] hover:bg-[#07111F] hover:text-[#F5F1E8]"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {menuOpenId === p.id && (
                          <div className="absolute right-0 top-full z-20 mt-1 w-40 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F] p-1 text-xs shadow-2xl">
                            <button
                              type="button"
                              onClick={() => {
                                setMenuOpenId(null);
                                onContinueEditing(p.id);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#F5F1E8] hover:bg-[#101C2C]"
                            >
                              Continue Editing
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuOpenId(null);
                                onVerifyProject(p.id);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#6ee7b7] hover:bg-[#101C2C]"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Verify &amp; Render
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuOpenId(null);
                                onDeleteProject(p.id);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-rose-300 hover:bg-[#101C2C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => onContinueEditing(p.id)}
                        className="text-[11px] font-semibold text-[#D4AF6A] hover:underline"
                      >
                        Continue &rarr;
                      </button>
                    </div>

                    <p className="text-[10px] text-[#AAB5C3]">{formatRelativeTime(p.updatedAt)}</p>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 pt-1 text-xs text-[#AAB5C3]">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="rounded-lg border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="rounded-lg border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
