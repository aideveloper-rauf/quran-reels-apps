/**
 * Shared parts of the Studio screens on a phone: the screen frame, the step line, the project
 * loader and small helpers. Every screen saves through the same API calls as the computer Studio,
 * so a project started on a phone opens on a computer exactly as it was left, and the other way.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, Loader2, Monitor } from 'lucide-react';
import type {
  ProjectDesignConfig,
  ProjectSetupSettings,
  SyncCanonicalAyah,
  TemplateItem,
  WordTimingEntry,
} from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';
import { DEFAULT_DESIGN_LAYERS } from '../studio-design/DesignLayersOptionsPanel.tsx';
import { Header, Screen } from '../app/ui.tsx';

export const DEFAULT_DESIGN: ProjectDesignConfig = {
  themeColor: 'gold',
  quranTextStyle: 'uthmani-standard',
  translationStyle: 'clean-modern',
  highlightEffect: 'glow',
  animation: 'smooth-fade',
  backgroundAudioEnabled: false,
  autoWordHighlight: true,
  showAyahNumber: true,
  useArabicCalligraphy: false,
  cinematicEffects: true,
  layers: DEFAULT_DESIGN_LAYERS,
};

/** One Studio screen: our logo, the title and the app's bottom bar with the Studio tab lit. */
export function StudioScreen({ title, sub, back = '/app/studio', right, children }: { title: string; sub?: ReactNode; back?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <Screen tab="studio" header={<Header logo title={title} sub={sub} back={back} right={right} />}>
      {children}
    </Screen>
  );
}

const STEPS = [
  ['new', 'Setup'],
  ['quran', 'Quran'],
  ['audio', 'Audio'],
  ['sync', 'Sync'],
  ['design', 'Design'],
] as const;
export type StepKey = (typeof STEPS)[number][0];

/** The five steps of a new video. Steps already reached can be opened again. */
export function Stepper({ at, projectId }: { at: StepKey; projectId: string | null }) {
  const idx = STEPS.findIndex(([k]) => k === at);
  return (
    <ol aria-label="Steps" className="relative mb-4 mt-1 grid grid-cols-5">
      <span aria-hidden="true" className="absolute inset-x-[10%] top-[18px] h-px bg-white/25" />
      {STEPS.map(([k, label], i) => {
        const done = i < idx;
        const on = i === idx;
        const dot = (
          <span className={`relative z-[1] flex h-9 w-9 items-center justify-center rounded-full border-2 text-[15px] font-bold ${on ? 'border-[#86EFAC] bg-[var(--ap-on1)] text-white shadow-[0_0_14px_var(--ap-glow)]' : done ? 'border-[color:var(--ap-on)] bg-[var(--ap-on2)] text-white' : 'border-white/35 bg-[var(--ap-bg)] text-white/80'}`}>
            {done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
          </span>
        );
        return (
          <li key={k} aria-current={on ? 'step' : undefined} className="flex flex-col items-center gap-1 text-[13px] text-[#D5E2DE]">
            {done && projectId ? (
              <Link to={`/app/studio/${k}?projectId=${encodeURIComponent(projectId)}`} className="flex flex-col items-center gap-1">
                {dot}
                {label}
              </Link>
            ) : (
              <>
                {dot}
                <span className={on ? 'font-semibold text-white' : ''}>{label}</span>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** A grey line under a step: the same tool in full, for a computer or a tablet. */
export function FullTool({ to, children }: { to: string; children: ReactNode }) {
  const join = to.includes('?') ? '&' : '?';
  return (
    <Link to={`${to}${join}full=1`} className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-full px-3 py-2 text-[14px] text-[#C3D4CE] underline-offset-4 active:underline">
      <Monitor className="h-4 w-4" aria-hidden="true" /> {children}
    </Link>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-[14.5px] leading-snug text-amber-100">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> <span>{children}</span>
    </p>
  );
}

export const Loading = ({ label = 'Loading…' }: { label?: string }) => (
  <p className="flex items-center justify-center gap-2 py-12 text-[15px] text-[#C3D4CE]">
    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> {label}
  </p>
);

/** A labelled choice list in a card (resolution, frame rate…). */
export function SelectLine<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <label className="flex min-h-[52px] items-center gap-3 border-b border-white/8 py-1.5 last:border-0">
      <span className="min-w-0 flex-1 text-[16px] text-white">{label}</span>
      <select
        value={String(value)}
        onChange={(e) => {
          const hit = options.find(([v]) => String(v) === e.target.value);
          if (hit) onChange(hit[0]);
        }}
        className="h-11 w-[58%] rounded-xl border border-white/15 bg-black/25 px-3 text-[15.5px] text-white outline-none focus:border-[color:var(--ap-on)] [&>option]:bg-[#06201B]"
      >
        {options.map(([v, text]) => (
          <option key={String(v)} value={String(v)}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export const errText = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

export function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function bytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(0, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function useProjectId(): string | null {
  const [sp] = useSearchParams();
  return sp.get('projectId');
}

export interface ProjectState {
  id: string;
  title: string;
  editionId: string;
  translationId: string | null;
  recitationId: string | null;
  templateId: string | null;
  backgroundMediaId: string | null;
  targetDurationSec: number;
  status: string;
  settings: ProjectSetupSettings;
  verses: Array<{ surahNumber: number; ayahNumber: number }>;
}

/** Everything a design, editor or export screen needs about one project. */
export function useStudioProject(accessToken: string, projectId: string | null) {
  const [project, setProject] = useState<ProjectState | null>(null);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [ayahs, setAyahs] = useState<SyncCanonicalAyah[]>([]);
  const [timings, setTimings] = useState<WordTimingEntry[]>([]);
  const [durationMs, setDurationMs] = useState(0);
  const [reciterName, setReciterName] = useState<string | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!projectId) return;
    try {
      const [p, latest, tpl] = await Promise.all([
        api.getProject(accessToken, projectId),
        api.getLatestProjectAlignment(accessToken, projectId),
        api.getTemplates(),
      ]);
      setProject(p.project);
      setTemplates(tpl.templates);
      setAyahs(latest.ayahs);
      setTimings(latest.alignment?.words ?? []);
      setDurationMs(latest.project.recitationDurationMs);
      setReciterName(latest.project.reciterName);
      if (latest.project.recitationId) {
        api
          .getRecitationStreamUrl(accessToken, latest.project.recitationId)
          .then((r) => setStreamUrl(r.streamUrl))
          .catch(() => setStreamUrl(null));
      }
      setLoaded(true);
    } catch (err) {
      setError(errText(err, 'This project could not be opened.'));
    }
  }, [accessToken, projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { project, setProject, templates, ayahs, timings, durationMs, reciterName, streamUrl, error, loaded, reload: load };
}

/** Where an unfinished project goes on: the first step it still needs. */
export function nextStepUrl(p: { id: string; quranReference?: string | null; hasAudio?: boolean; hasApprovedSync?: boolean; hasDesign?: boolean; isRendered?: boolean }): string {
  const id = encodeURIComponent(p.id);
  if (!p.quranReference) return `/app/studio/quran?projectId=${id}`;
  if (!p.hasAudio) return `/app/studio/audio?projectId=${id}`;
  if (!p.hasApprovedSync) return `/app/studio/sync?projectId=${id}`;
  if (!p.hasDesign) return `/app/studio/design?projectId=${id}`;
  return `/app/studio/editor?projectId=${id}`;
}

const CAT_NAMES: Record<string, string> = { sea_sky: 'Sea & Sky', dark_luxury: 'Night & Moon', minimal_arabic: 'Minimal' };
/** 'cinematic_nature' → 'Cinematic Nature'. */
export const catName = (c: string) => CAT_NAMES[c] ?? c.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

export const STATUS_LABEL: Record<string, [string, string]> = {
  draft: ['Draft', 'text-[#FDE68A]'],
  uploading: ['Uploading', 'text-[#FDE68A]'],
  aligning: ['Syncing', 'text-[#FDE68A]'],
  verification_pending: ['Checking', 'text-[#FDE68A]'],
  ready_to_render: ['Ready', 'text-[#86EFAC]'],
  rendering: ['Rendering', 'text-[#7DD3FC]'],
  completed: ['Completed', 'text-[#86EFAC]'],
  failed: ['Failed', 'text-[#FCA5A5]'],
  expired: ['Expired', 'text-[#C3D4CE]'],
};
