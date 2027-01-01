import type { DesignElementItem, ProjectDesignConfig } from '@quran-reels/shared-types';
import { getLibraryElement, type Scene } from '@quran-reels/scene';
import type { LayerTransformPatch } from './SceneCanvas.tsx';

/**
 * Pure layer operations shared by the Design step and the Video Editor, so both behave the same:
 * one stacking order (layout.layerOrder) for every layer, lock / hide / delete / duplicate, and
 * canvas transforms (move, resize, stretch, rotate, text width).
 */

export type LayerKind = 'arabic' | 'translation' | 'ayahBadge' | 'element' | 'clip';

export interface LayerRow {
  id: string;
  kind: LayerKind;
  label: string;
  visible: boolean;
  locked: boolean;
  /** Elements and custom text can be deleted / duplicated; the Quran layers cannot. */
  removable: boolean;
}

export interface ClipLayerSource {
  id: string;
  label: string;
  hidden?: boolean;
  locked?: boolean;
}

type Layout = NonNullable<ProjectDesignConfig['layout']>;

const BUILTIN_LABELS: Record<string, string> = {
  arabic: 'Arabic Quran Text',
  translation: 'Translation',
  ayahBadge: 'Ayah Number',
};

function elementLabel(el: DesignElementItem): string {
  if (el.type === 'library') return el.label || getLibraryElement(el.assetKey)?.label || 'Element';
  return el.label || el.type;
}

/** Full stacking order bottom → top, including hidden elements (same rule as the scene engine). */
export function fullLayerOrder(design: ProjectDesignConfig, clipIds: string[] = []): string[] {
  const elements = [...(design.elements ?? [])]
    .map((e, idx) => ({ id: e.id, z: e.z ?? idx }))
    .sort((a, b) => a.z - b.z);
  const defaults = [...elements.map((e) => `el:${e.id}`), 'ayahBadge', 'translation', 'arabic', ...(design.captions ? ['captions'] : []), ...clipIds.map((c) => `clip:${c}`)];
  const known = new Set(defaults);
  const stored = (design.layout?.layerOrder ?? []).filter((id) => known.has(id));
  const storedSet = new Set(stored);
  return [...new Set([...stored, ...defaults.filter((id) => !storedSet.has(id))])];
}

/** Layer rows for the Layers panel, TOP first (like Photoshop / Canva / CapCut). */
export function listLayers(
  design: ProjectDesignConfig,
  clips: ClipLayerSource[],
  isBuiltinVisible: (id: 'arabic' | 'translation' | 'ayahBadge') => boolean,
): LayerRow[] {
  const locked = new Set(design.layout?.lockedLayers ?? []);
  const byElement = new Map((design.elements ?? []).map((e) => [`el:${e.id}`, e]));
  const byClip = new Map(clips.map((c) => [`clip:${c.id}`, c]));
  return fullLayerOrder(design, clips.map((c) => c.id))
    .map((id): LayerRow | null => {
      if (id === 'arabic' || id === 'translation' || id === 'ayahBadge') {
        return { id, kind: id, label: BUILTIN_LABELS[id], visible: isBuiltinVisible(id), locked: locked.has(id), removable: false };
      }
      const el = byElement.get(id);
      if (el) return { id, kind: 'element', label: elementLabel(el), visible: el.enabled !== false, locked: Boolean(el.locked), removable: true };
      const c = byClip.get(id);
      if (c) return { id, kind: 'clip', label: c.label || 'Text', visible: !c.hidden, locked: Boolean(c.locked), removable: true };
      return null;
    })
    .filter((r): r is LayerRow => r !== null)
    .reverse();
}

function withLayout(design: ProjectDesignConfig, patch: Partial<Layout>): Partial<ProjectDesignConfig> {
  return { layout: { ...(design.layout ?? ({} as Layout)), ...patch } as Layout };
}

/**
 * Moves a layer in the stack. `to` is 'forward' | 'backward' | 'front' | 'back', or a target index
 * in the TOP-FIRST list shown by the Layers panel (drag and drop).
 */
export function moveLayer(
  design: ProjectDesignConfig,
  clipIds: string[],
  id: string,
  to: 'forward' | 'backward' | 'front' | 'back' | number,
): Partial<ProjectDesignConfig> {
  const order = fullLayerOrder(design, clipIds); // bottom → top
  const from = order.indexOf(id);
  if (from === -1) return {};
  order.splice(from, 1);
  let dest: number;
  if (to === 'forward') dest = Math.min(order.length, from + 1);
  else if (to === 'backward') dest = Math.max(0, from - 1);
  else if (to === 'front') dest = order.length;
  else if (to === 'back') dest = 0;
  else dest = Math.max(0, Math.min(order.length, order.length - to)); // top-first index → bottom-first
  order.splice(dest, 0, id);
  return withLayout(design, { layerOrder: order });
}

export function setLayerLocked(design: ProjectDesignConfig, id: string, locked: boolean): Partial<ProjectDesignConfig> {
  if (id.startsWith('el:')) {
    const elId = id.slice(3);
    return { elements: (design.elements ?? []).map((e) => (e.id === elId ? { ...e, locked } : e)) };
  }
  const set = new Set(design.layout?.lockedLayers ?? []);
  if (locked) set.add(id);
  else set.delete(id);
  return withLayout(design, { lockedLayers: [...set] });
}

export function setElementVisible(design: ProjectDesignConfig, id: string, visible: boolean): Partial<ProjectDesignConfig> {
  const elId = id.slice(3);
  return { elements: (design.elements ?? []).map((e) => (e.id === elId ? { ...e, enabled: visible } : e)) };
}

export function deleteElement(design: ProjectDesignConfig, id: string): Partial<ProjectDesignConfig> {
  const elId = id.slice(3);
  return {
    elements: (design.elements ?? []).filter((e) => e.id !== elId),
    ...(design.layout?.layerOrder ? withLayout(design, { layerOrder: design.layout.layerOrder.filter((x) => x !== id) }) : {}),
  };
}

export function duplicateElement(design: ProjectDesignConfig, id: string): { patch: Partial<ProjectDesignConfig>; newId: string | null } {
  const elId = id.slice(3);
  const src = (design.elements ?? []).find((e) => e.id === elId);
  if (!src) return { patch: {}, newId: null };
  const copy: DesignElementItem = {
    ...src,
    id: `el-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    xPct: Math.min(110, src.xPct + 4),
    yPct: Math.min(110, src.yPct + 4),
    locked: false,
  };
  const order = fullLayerOrder(design);
  const at = order.indexOf(id);
  order.splice(at === -1 ? order.length : at + 1, 0, `el:${copy.id}`);
  return {
    patch: { elements: [...(design.elements ?? []), copy], ...withLayout(design, { layerOrder: order }) },
    newId: `el:${copy.id}`,
  };
}

/** Values captured when a canvas gesture starts; resize / stretch are relative to them. */
export interface GestureStart {
  fontSize?: number;
  scale?: number;
  stretchX?: number;
  stretchY?: number;
  /** Size of the translation when it stands in one card with the Quran text. */
  otherSize?: number;
}

export function gestureStartFor(scene: Scene, id: string): GestureStart {
  if (id === 'arabic') return { fontSize: scene.arabic.style.fontSize, otherSize: scene.translation.style.fontSize };
  if (id === 'captions') return { fontSize: scene.captions?.style.fontSize };
  if (id === 'translation') return { fontSize: scene.translation.style.fontSize };
  if (id === 'ayahBadge') return { scale: scene.ayahBadge.scale };
  if (id.startsWith('el:')) {
    const e = scene.elements.find((el) => el.id === id.slice(3));
    return { scale: e?.scale ?? 1, stretchX: e?.stretchX ?? 1, stretchY: e?.stretchY ?? 1 };
  }
  if (id.startsWith('clip:')) return { fontSize: scene.customTexts.find((c) => c.id === id.slice(5))?.style.fontSize ?? 16 };
  return {};
}

const pos = (v: number) => Math.max(-20, Math.min(120, v));
const rel = (base: number | undefined, factor: number | undefined, min: number, max: number) =>
  Math.max(min, Math.min(max, Number(((base ?? 1) * (factor ?? 1)).toFixed(3))));

/** Applies a canvas gesture to the design (Quran layers, badge and elements; not custom-text clips). */
export function applyDesignTransform(
  design: ProjectDesignConfig,
  id: string,
  patch: LayerTransformPatch,
  start: GestureStart,
): Partial<ProjectDesignConfig> {
  const layout = { ...(design.layout ?? ({} as Layout)) } as Record<string, unknown>;
  const typo = { ...(design.typography ?? {}) } as Record<string, unknown>;
  if (id === 'arabic' || id === 'translation' || id === 'ayahBadge') {
    if (patch.x !== undefined) layout[`${id}X`] = pos(patch.x);
    if (patch.y !== undefined) layout[`${id}Y`] = pos(patch.y);
    if (patch.scaleFactor !== undefined) {
      if (id === 'arabic') typo.arabicFontSize = Math.round(rel(start.fontSize ?? 28, patch.scaleFactor, 8, 160) * 2) / 2;
      if (id === 'translation') typo.translationFontSize = Math.round(rel(start.fontSize ?? 13, patch.scaleFactor, 6, 90) * 2) / 2;
      if (id === 'ayahBadge') layout.ayahBadgeScale = Number(rel(start.scale, patch.scaleFactor, 0.2, 6).toFixed(2));
    }
    if (id !== 'ayahBadge') {
      if (patch.rotation !== undefined) typo[`${id}Rotation`] = patch.rotation;
      if (patch.widthPct !== undefined) typo[`${id}WidthPct`] = patch.widthPct;
    }
    return {
      layout: layout as unknown as Layout,
      typography: typo as unknown as ProjectDesignConfig['typography'],
    };
  }
  if (id === 'captions') {
    if (!design.captions) return {};
    const style = { ...design.captions.style };
    if (patch.scaleFactor !== undefined) style.fontSize = Math.round(rel(start.fontSize ?? 17, patch.scaleFactor, 6, 90) * 2) / 2;
    if (patch.rotation !== undefined) style.rotation = patch.rotation;
    if (patch.widthPct !== undefined) style.widthPct = patch.widthPct;
    if (patch.x !== undefined) layout.captionsX = pos(patch.x);
    if (patch.y !== undefined) layout.captionsY = pos(patch.y);
    return { layout: layout as unknown as Layout, captions: { ...design.captions, style } };
  }
  if (id.startsWith('el:')) {
    const elId = id.slice(3);
    return {
      elements: (design.elements ?? []).map((el) =>
        el.id !== elId
          ? el
          : {
              ...el,
              ...(patch.x !== undefined ? { xPct: pos(patch.x) } : {}),
              ...(patch.y !== undefined ? { yPct: pos(patch.y) } : {}),
              ...(patch.scaleFactor !== undefined ? { scale: Number(rel(start.scale, patch.scaleFactor, 0.05, 12).toFixed(2)) } : {}),
              ...(patch.stretchXFactor !== undefined ? { stretchX: Number(rel(start.stretchX, patch.stretchXFactor, 0.1, 10).toFixed(3)) } : {}),
              ...(patch.stretchYFactor !== undefined ? { stretchY: Number(rel(start.stretchY, patch.stretchYFactor, 0.1, 10).toFixed(3)) } : {}),
              ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
            },
      ),
    };
  }
  return {};
}
