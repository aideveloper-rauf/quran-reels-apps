/** The layout and typography of a video with every value filled in, and how they are changed. */
import type { ProjectDesignConfig } from '@quran-reels/shared-types';
import type { Editor } from './useEditor.ts';

export type Layout = NonNullable<ProjectDesignConfig['layout']>;
export type Typo = NonNullable<ProjectDesignConfig['typography']>;
const LAYOUT: Layout = { arabicX: 50, arabicY: 46, translationX: 50, translationY: 70, ayahBadgeX: 50, ayahBadgeY: 20, safeZoneGuides: false, vignetteIntensity: 45, backgroundBlur: 0, kenBurnsZoom: false, frameBorder: 'none' };
const TYPO: Typo = { arabicFontFamily: 'Amiri', arabicFontSize: 28, arabicLineHeight: 1.85, arabicLetterSpacing: 0, arabicColor: '#F5F1E8', arabicStrokeWidth: 0, arabicShadow: true, translationFontSize: 13, translationColor: '#D5DCE6', highlightColor: '#D4AF6A' };
export const layoutOf = (d: ProjectDesignConfig): Layout => ({ ...LAYOUT, ...(d.layout ?? {}) });
export const typoOf = (d: ProjectDesignConfig): Typo => ({ ...TYPO, ...(d.typography ?? {}) });
export const setLayout = (ed: Editor, patch: Partial<Layout>, key = '') => ed.design((d) => ({ layout: { ...layoutOf(d), ...patch } }), key);
export const setTypo = (ed: Editor, patch: Partial<Typo>, key = '') => ed.design((d) => ({ typography: { ...typoOf(d), ...patch } }), key);
