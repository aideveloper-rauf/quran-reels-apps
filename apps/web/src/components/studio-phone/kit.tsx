/** Small shared parts of the phone Studio. */
import type { ProjectDesignConfig, ProjectSetupSettings } from '@quran-reels/shared-types';
import { ApiError } from '../../services/api.ts';
import { DEFAULT_DESIGN_LAYERS } from '../studio-design/DesignLayersOptionsPanel.tsx';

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

const CAT_NAMES: Record<string, string> = { sea_sky: 'Sea & Sky', dark_luxury: 'Night & Moon', minimal_arabic: 'Minimal' };
/** 'cinematic_nature' → 'Cinematic Nature'. */
export const catName = (c: string) => CAT_NAMES[c] ?? c.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

export const STATUS_LABEL: Record<string, [string, string]> = {
  draft: ['Draft', 'text-[#FDE68A]'],
  uploading: ['Uploading', 'text-[#FDE68A]'],
  aligning: ['Syncing', 'text-[#FDE68A]'],
  verification_pending: ['Ready to edit', 'text-[#FDE68A]'],
  ready_to_render: ['Ready', 'text-[#86EFAC]'],
  rendering: ['Rendering', 'text-[#7DD3FC]'],
  completed: ['Completed', 'text-[#86EFAC]'],
  failed: ['Failed', 'text-[#FCA5A5]'],
  expired: ['Expired', 'text-[#C3D4CE]'],
};
