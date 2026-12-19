/**
 * What a template brings to a new video: its duration, canvas, frame rate, typography and
 * background. One source for the Template Library preview, the New Video setup and the Design
 * step, so "Use this template" opens the studio exactly as the template card shows it.
 */
import type { ProjectDesignConfig, ProjectSetupSettings, TemplateItem } from '@quran-reels/shared-types';
import { getTemplatePreviewImage } from './templateVisuals.ts';
import { LOOK_PRESETS } from '@quran-reels/scene';

type TemplateLike = Pick<TemplateItem, 'id' | 'category' | 'aspectRatio' | 'spec'>;

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Our own background videos (template and stock backgrounds): the only videos used as backgrounds by URL. */
const OWN_VIDEO = /^https:\/\/audio\.quranstudio\.org\/backgrounds\/[a-z0-9-]+\.mp4$/;
export const isVideoUrl = (u: string | null | undefined): boolean => Boolean(u && /\.mp4(\?|$)/i.test(u));

/** A video template's moving background (spec.videoUrl), else null. */
export function templateVideo(t: TemplateLike | null | undefined): string | null {
  const v = str(t?.spec?.videoUrl);
  return v && OWN_VIDEO.test(v) ? v : null;
}

/** A small version of the template's video for cards and quick previews. */
export function templatePreviewVideo(t: TemplateLike | null | undefined): string | null {
  const v = str(t?.spec?.previewVideoUrl);
  return v && OWN_VIDEO.test(v) ? v : templateVideo(t);
}

/** What the template shows behind the text: its video if it has one, else its picture. */
export function templateBackground(t: TemplateLike | null | undefined): string {
  return templateVideo(t) ?? templateImage(t);
}

/** The template's own picture (spec.thumbnailUrl), else the category image. */
export function templateImage(t: TemplateLike | null | undefined): string {
  const own = str(t?.spec?.thumbnailUrl);
  if (own && own.startsWith('/')) return own;
  return getTemplatePreviewImage(t?.id, t?.category);
}

/** A small picture for lists and cards (spec.previewUrl), else the full picture. */
export function templateThumb(t: TemplateLike | null | undefined): string {
  const small = str(t?.spec?.previewUrl);
  return small && small.startsWith('/') ? small : templateImage(t);
}

/** Target duration in seconds from spec.durationSec or spec.durationLabel ("0:30"). Default 30. */
export function templateDurationSec(t: TemplateLike | null | undefined): number {
  const explicit = num(t?.spec?.durationSec);
  if (explicit && explicit > 0) return Math.round(explicit);
  const label = str(t?.spec?.durationLabel);
  const m = label ? /^(\d+):(\d{2})$/.exec(label.trim()) : null;
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return 30;
}

export function formatTemplateDuration(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function resolutionFromSpec(spec: Record<string, unknown>): ProjectSetupSettings['resolution'] {
  const w = num(spec.width);
  const h = num(spec.height);
  const short = w && h ? Math.min(w, h) : 1080;
  if (short >= 2160) return '2160p';
  if (short >= 1440) return '1440p';
  if (short >= 1080) return '1080p';
  return '720p';
}

/** Canvas + output settings of the template. */
export function templateSetup(t: TemplateLike): Pick<ProjectSetupSettings, 'aspectRatio' | 'resolution' | 'fps'> {
  const spec = t.spec ?? {};
  const fps = num(spec.fps);
  return {
    aspectRatio: t.aspectRatio === '1:1' || t.aspectRatio === '16:9' ? t.aspectRatio : '9:16',
    resolution: resolutionFromSpec(spec),
    fps: fps === 24 || fps === 60 ? fps : 30,
  };
}

/** Design (typography + colours) of the template, in the scene's design units. */
export function templateDesign(
  t: TemplateLike,
): Pick<ProjectDesignConfig, 'typography'> & Partial<Pick<ProjectDesignConfig, 'lookPreset' | 'transition' | 'filter' | 'highlightEffect'>> {
  const spec = t.spec ?? {};
  // spec.look names one of the one-click looks: it brings its text style, colour grade, highlight and transition.
  const look = LOOK_PRESETS.find((l) => l.id === spec.look);
  // spec sizes are pixels on the 1080 px canvas; 68 px is the reference size shown as 30 units.
  const arabicPx = num(spec.arabicFontSize) ?? 68;
  const translationPx = num(spec.translationFontSize) ?? 32;
  return {
    ...(look && {
      lookPreset: look.id,
      transition: look.transition,
      filter: look.filter,
      highlightEffect: look.highlightEffect as ProjectDesignConfig['highlightEffect'],
    }),
    typography: {
      ...(look && { translationFontFamily: look.translationFont, arabicStylePreset: look.textStyle }),
      arabicFontFamily: str(spec.arabicFont) ?? look?.arabicFont ?? 'Amiri',
      arabicFontSize: Math.round((30 * arabicPx) / 68),
      arabicLineHeight: 1.85,
      arabicLetterSpacing: 0,
      arabicColor: str(spec.arabicColor) ?? '#F5F1E8',
      arabicStrokeWidth: 0,
      arabicShadow: true,
      translationFontSize: Math.round((12 * translationPx) / 32),
      translationColor: str(spec.translationColor) ?? '#D5DCE6',
      highlightColor: str(spec.highlightColor) ?? look?.highlightColor ?? '#D4AF6A',
    },
  };
}
