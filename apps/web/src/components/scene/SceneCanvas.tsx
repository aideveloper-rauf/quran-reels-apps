import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ArrowDownToLine, ArrowUpToLine, Copy, RotateCw, Trash2 } from 'lucide-react';
import { renderSceneFrame, type Scene } from '@quran-reels/scene';

/**
 * Interactive canvas for the shared scene engine.
 *
 * The visual output is produced by `renderSceneFrame` from @quran-reels/scene, the very same
 * function the MP4 render worker uses, so what you see here is what gets rendered. This component
 * only adds editing affordances on top: select, move, resize, rotate, snap guides and shortcuts.
 */

export interface LayerTransformPatch {
  x?: number;
  y?: number;
  /** Multiplier relative to the value at the start of the gesture. */
  scaleFactor?: number;
  rotation?: number;
  widthPct?: number;
  /** Side-handle stretch of elements, relative to the value at the start of the gesture. */
  stretchXFactor?: number;
  stretchYFactor?: number;
}

export type LayerAction = 'delete' | 'duplicate' | 'forward' | 'backward';
export type GesturePhase = 'start' | 'move' | 'end';

interface SceneCanvasProps {
  scene: Scene;
  timeMs: number;
  width: number;
  height: number;
  /** Background media rendered underneath the scene overlay (image / video / gradient). */
  background?: ReactNode;
  interactive?: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onTransform: (id: string, patch: LayerTransformPatch, phase: GesturePhase) => void;
  onAction?: (action: LayerAction, id: string) => void;
  showSafeZone?: boolean;
  /** Assets dragged from the library panel and dropped onto the canvas. */
  onDropAsset?: (payload: { kind: 'element'; key: string; label: string }, at: { x: number; y: number }) => void;
  /** The canvas stands in a screen turned a quarter clockwise (phone Studio held upright). */
  rotated?: boolean;
  /** Bigger handles, and two fingers resize and turn the selected layer. */
  touch?: boolean;
}

interface LayerGeom {
  x: number;
  y: number;
  rotation: number;
  /** Text layers can change wrap width with the side handles. */
  hasWidth: boolean;
  /** Elements and custom text can be duplicated / deleted / re-ordered. */
  removable: boolean;
  widthPct: number;
  /** Elements can be stretched non-uniformly with the side handles. */
  stretchable: boolean;
  sx: number;
  sy: number;
}

const TEXT_GEOM = { stretchable: false, sx: 1, sy: 1 };
export function layerGeom(scene: Scene, id: string): LayerGeom | null {
  if (id === 'arabic') return { x: scene.arabic.x, y: scene.arabic.y, rotation: scene.arabic.style.rotation, hasWidth: true, removable: false, widthPct: scene.arabic.style.widthPct, ...TEXT_GEOM };
  if (id === 'translation') return { x: scene.translation.x, y: scene.translation.y, rotation: scene.translation.style.rotation, hasWidth: true, removable: false, widthPct: scene.translation.style.widthPct, ...TEXT_GEOM };
  if (id === 'captions') return scene.captions ? { x: scene.captions.x, y: scene.captions.y, rotation: scene.captions.style.rotation, hasWidth: true, removable: false, widthPct: scene.captions.style.widthPct, ...TEXT_GEOM } : null;
  if (id === 'ayahBadge') return { x: scene.ayahBadge.x, y: scene.ayahBadge.y, rotation: 0, hasWidth: false, removable: false, widthPct: 0, ...TEXT_GEOM };
  if (id.startsWith('el:')) {
    const e = scene.elements.find((el) => el.id === id.slice(3));
    return e ? { x: e.x, y: e.y, rotation: e.rotation, hasWidth: false, removable: true, widthPct: 0, stretchable: true, sx: e.stretchX, sy: e.stretchY } : null;
  }
  if (id.startsWith('clip:')) {
    const c = scene.customTexts.find((ct) => ct.id === id.slice(5));
    return c ? { x: c.x, y: c.y, rotation: c.style.rotation, hasWidth: true, removable: true, widthPct: c.style.widthPct, ...TEXT_GEOM } : null;
  }
  return null;
}

/** Projects a client point onto the layer's rotated local axis; returns |distance| from centre. */
function axisDistance(px: number, py: number, cx: number, cy: number, rotationDeg: number, axis: 'x' | 'y'): number {
  const r = (rotationDeg * Math.PI) / 180;
  const dx = px - cx;
  const dy = py - cy;
  return Math.abs(axis === 'x' ? dx * Math.cos(r) + dy * Math.sin(r) : -dx * Math.sin(r) + dy * Math.cos(r));
}

const SNAP_PCT = 1.2;
type Gesture =
  | { kind: 'move'; id: string; startX: number; startY: number; x0: number; y0: number }
  | { kind: 'scale'; id: string; cx: number; cy: number; d0: number }
  | { kind: 'rotate'; id: string; cx: number; cy: number }
  | { kind: 'width'; id: string; cx: number }
  | { kind: 'pinch'; id: string; d0: number; a0: number; rot0: number; turned: boolean }
  | { kind: 'stretch'; id: string; axis: 'x' | 'y'; cx: number; cy: number; rot: number; d0: number };

export function SceneCanvas({
  scene,
  timeMs,
  width,
  height,
  background,
  interactive = true,
  selectedId,
  onSelect,
  onTransform,
  onAction,
  showSafeZone = false,
  onDropAsset,
  rotated = false,
  touch = false,
}: SceneCanvasProps) {
  // All positions below are in the canvas's own directions, also when the screen is turned.
  const at = (e: { clientX: number; clientY: number }) => (rotated ? { x: e.clientY, y: -e.clientX } : { x: e.clientX, y: e.clientY });
  const rootBox = useCallback(() => {
    const r = rootRef.current!.getBoundingClientRect();
    return rotated ? { left: r.top, top: -r.right, width: r.height, height: r.width } : { left: r.left, top: r.top, width: r.width, height: r.height };
  }, [rotated]);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [dropHover, setDropHover] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [guides, setGuides] = useState<{ v: boolean; h: boolean }>({ v: false, h: false });

  const html = useMemo(
    () => (width > 0 && height > 0 ? renderSceneFrame(scene, timeMs, { width, height }) : ''),
    [scene, timeMs, width, height],
  );
  const geom = selectedId ? layerGeom(scene, selectedId) : null;

  // Measure the untransformed size of the selected layer after every render.
  useLayoutEffect(() => {
    if (!selectedId || !sceneRef.current) {
      setBox(null);
      return;
    }
    const el = sceneRef.current.querySelector<HTMLElement>(`[data-layer="${CSS.escape(selectedId)}"]`);
    if (!el) {
      setBox(null);
      return;
    }
    const next = { w: el.offsetWidth, h: el.offsetHeight };
    setBox((prev) => (prev && prev.w === next.w && prev.h === next.h ? prev : next));
  }, [html, selectedId]);

  const toClientCenter = useCallback(
    (g: LayerGeom) => {
      const r = rootBox();
      return { cx: r.left + (g.x / 100) * r.width, cy: r.top + (g.y / 100) * r.height, rect: r };
    },
    [rootBox],
  );

  function beginGesture(e: ReactPointerEvent, g: Gesture) {
    e.preventDefault();
    e.stopPropagation();
    gestureRef.current = g;
    rootRef.current?.setPointerCapture(e.pointerId);
    onTransform(g.id, {}, 'start');
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!interactive || e.button !== 0) return;
    if (touch) {
      fingers.current.set(e.pointerId, at(e));
      // A second finger: resize and turn what is selected.
      if (fingers.current.size === 2 && selectedId) {
        const g0 = layerGeom(scene, selectedId);
        if (!g0) return;
        if (gestureRef.current) onTransform(gestureRef.current.id, {}, 'end');
        const [a, b] = [...fingers.current.values()];
        beginGesture(e, { kind: 'pinch', id: selectedId, d0: Math.hypot(b.x - a.x, b.y - a.y), a0: Math.atan2(b.y - a.y, b.x - a.x), rot0: g0.rotation, turned: false });
        return;
      }
      if (fingers.current.size > 2) return;
    }
    rootRef.current?.focus({ preventScroll: true });
    // Topmost UNLOCKED layer under the pointer (locked layers are click-through, like Canva/Figma).
    const hit = document
      .elementsFromPoint(e.clientX, e.clientY)
      .map((el) => (el as HTMLElement).closest<HTMLElement>('[data-layer]'))
      .find((el): el is HTMLElement => Boolean(el && sceneRef.current?.contains(el) && !el.dataset.locked));
    const id = hit?.dataset.layer ?? null;
    if (!id) {
      onSelect(null);
      return;
    }
    onSelect(id);
    const g = layerGeom(scene, id);
    if (!g) return;
    beginGesture(e, { kind: 'move', id, startX: at(e).x, startY: at(e).y, x0: g.x, y0: g.y });
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const p = at(e);
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, p);
    const g = gestureRef.current;
    if (!g || !rootRef.current) return;
    const rect = rootBox();
    if (g.kind === 'pinch') {
      if (fingers.current.size < 2) return;
      const [a, b] = [...fingers.current.values()];
      const factor = Math.max(0.1, Math.min(10, Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, g.d0)));
      let turn = ((Math.atan2(b.y - a.y, b.x - a.x) - g.a0) * 180) / Math.PI;
      turn = ((turn + 540) % 360) - 180;
      // Resizing must not tilt the text by accident: it turns only after a clear twist.
      if (Math.abs(turn) > 12) g.turned = true;
      onTransform(g.id, { scaleFactor: Number(factor.toFixed(3)), ...(g.turned && g.id !== 'ayahBadge' ? { rotation: Math.round(((g.rot0 + turn + 540) % 360) - 180) } : {}) }, 'move');
      return;
    }
    if (g.kind === 'move') {
      let x = g.x0 + ((p.x - g.startX) / rect.width) * 100;
      let y = g.y0 + ((p.y - g.startY) / rect.height) * 100;
      const snapV = !e.altKey && Math.abs(x - 50) < SNAP_PCT;
      const snapH = !e.altKey && Math.abs(y - 50) < SNAP_PCT;
      if (snapV) x = 50;
      if (snapH) y = 50;
      setGuides({ v: snapV, h: snapH });
      onTransform(g.id, { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) }, 'move');
    } else if (g.kind === 'scale') {
      const d = Math.hypot(p.x - g.cx, p.y - g.cy);
      const factor = Math.max(0.1, Math.min(10, d / Math.max(1, g.d0)));
      onTransform(g.id, { scaleFactor: Number(factor.toFixed(3)) }, 'move');
    } else if (g.kind === 'rotate') {
      let deg = (Math.atan2(p.y - g.cy, p.x - g.cx) * 180) / Math.PI + 90;
      if (deg > 180) deg -= 360;
      const snapTo = Math.round(deg / 45) * 45;
      if (!e.altKey && Math.abs(deg - snapTo) < 4) deg = snapTo;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      onTransform(g.id, { rotation: Math.round(deg) }, 'move');
    } else if (g.kind === 'stretch') {
      const d = axisDistance(p.x, p.y, g.cx, g.cy, g.rot, g.axis);
      const factor = Math.max(0.05, Math.min(20, d / Math.max(1, g.d0)));
      onTransform(g.id, g.axis === 'x' ? { stretchXFactor: Number(factor.toFixed(3)) } : { stretchYFactor: Number(factor.toFixed(3)) }, 'move');
    } else if (g.kind === 'width') {
      const wPx = Math.abs(p.x - g.cx) * 2;
      const pct = Math.max(10, Math.min(100, (wPx / rect.width) * 100));
      onTransform(g.id, { widthPct: Number(pct.toFixed(1)) }, 'move');
    }
  }

  function endGesture(e: ReactPointerEvent<HTMLDivElement>) {
    fingers.current.delete(e.pointerId);
    const g = gestureRef.current;
    if (!g) return;
    gestureRef.current = null;
    setGuides({ v: false, h: false });
    rootRef.current?.releasePointerCapture?.(e.pointerId);
    onTransform(g.id, {}, 'end');
  }

  // Keyboard: arrows nudge, Delete removes, Ctrl/Cmd+D duplicates, Esc deselects.
  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!selectedId || !geom) return;
    const step = e.shiftKey ? 2 : 0.5;
    const nudge: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (nudge[e.key]) {
      e.preventDefault();
      const [dx, dy] = nudge[e.key];
      onTransform(selectedId, {}, 'start');
      onTransform(selectedId, { x: geom.x + dx, y: geom.y + dy }, 'move');
      onTransform(selectedId, {}, 'end');
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && geom.removable) {
      e.preventDefault();
      e.stopPropagation();
      onAction?.('delete', selectedId);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && geom.removable) {
      e.preventDefault();
      onAction?.('duplicate', selectedId);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onSelect(null);
    }
  }

  useEffect(() => {
    if (selectedId && !layerGeom(scene, selectedId)) onSelect(null);
  }, [scene, selectedId, onSelect]);

  const handleSize = touch ? 20 : 10;
  const showBox = interactive && geom && box;
  // Keep the floating toolbar inside the canvas: below the layer, or above it near the bottom edge.
  const toolbarAbove = geom ? geom.y > 72 : false;

  return (
    <div
      ref={rootRef}
      tabIndex={interactive ? 0 : -1}
      role={interactive ? 'application' : undefined}
      aria-label="Video canvas. Click a layer to select it; drag to move, use the handles to resize."
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onKeyDown={handleKeyDown}
      onDragOver={(e) => {
        if (!onDropAsset || !e.dataTransfer.types.includes('application/x-qr-element')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDropHover(true);
      }}
      onDragLeave={() => setDropHover(false)}
      onDrop={(e) => {
        setDropHover(false);
        const raw = e.dataTransfer.getData('application/x-qr-element');
        if (!raw || !onDropAsset || !rootRef.current) return;
        e.preventDefault();
        try {
          const data = JSON.parse(raw) as { key: string; label: string };
          const r = rootRef.current.getBoundingClientRect();
          onDropAsset(
            { kind: 'element', key: String(data.key), label: String(data.label) },
            { x: Number((((e.clientX - r.left) / r.width) * 100).toFixed(2)), y: Number((((e.clientY - r.top) / r.height) * 100).toFixed(2)) },
          );
        } catch {
          // ignore malformed drag payloads
        }
      }}
      className="qr-editable relative isolate select-none outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]/60"
      style={{ width, height, touchAction: 'none' }}
    >
      {interactive && (
        <style>{`.qr-editable [data-layer]{pointer-events:auto;cursor:move}.qr-editable [data-layer][data-locked]{pointer-events:none;cursor:default}`}</style>
      )}
      {/* Clipped stage: background + scene (exactly the rendered frame) */}
      <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
        <div className="absolute inset-0">{background}</div>
        <div ref={sceneRef} className="absolute inset-0" dangerouslySetInnerHTML={{ __html: html }} />
        {dropHover && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-50 border-2 border-dashed border-[#34D399] bg-[#34D399]/10" />}
        {showSafeZone && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute border border-dashed border-sky-300/50"
            style={{ left: '6%', right: '6%', top: '10%', bottom: '14%' }}
          />
        )}
        {guides.v && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-fuchsia-400" />}
        {guides.h && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-fuchsia-400" />}
      </div>

      {/* Selection UI is NOT clipped, so handles and the toolbar stay reachable at the edges */}
      {showBox && selectedId && (
        <div
          className="pointer-events-none absolute z-[60]"
          style={{
            left: `${geom.x}%`,
            top: `${geom.y}%`,
            // On a phone the handles stay around a small element instead of covering it.
            width: Math.max(touch ? 58 : 0, box.w * geom.sx),
            height: Math.max(touch && geom.stretchable ? 58 : 0, box.h * geom.sy),
            transform: `translate(-50%, -50%) rotate(${geom.rotation}deg)`,
          }}
        >
          <div className="absolute inset-0 rounded-sm border border-[#D4AF6A] shadow-[0_0_0_1px_rgba(7,17,31,0.6)]" />
          {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
            <span
              key={corner}
              role="presentation"
              title="Resize"
              onPointerDown={(e) => {
                const { cx, cy } = toClientCenter(geom);
                beginGesture(e, { kind: 'scale', id: selectedId, cx, cy, d0: Math.hypot(at(e).x - cx, at(e).y - cy) });
              }}
              className="pointer-events-auto absolute rounded-full border-2 border-[#07111F] bg-[#F7E3A3]"
              style={{
                width: handleSize,
                height: handleSize,
                left: corner.endsWith('w') ? -handleSize / 2 : undefined,
                right: corner.endsWith('e') ? -handleSize / 2 : undefined,
                top: corner.startsWith('n') ? -handleSize / 2 : undefined,
                bottom: corner.startsWith('s') ? -handleSize / 2 : undefined,
                cursor: corner === 'nw' || corner === 'se' ? 'nwse-resize' : 'nesw-resize',
              }}
            />
          ))}
          {/* Side handles: text = wrap width; shapes/elements = stretch width / height */}
          {(geom.hasWidth || geom.stretchable) &&
            (['w', 'e'] as const).map((side) => (
              <span
                key={side}
                role="presentation"
                title={geom.stretchable ? 'Stretch width' : 'Text box width'}
                onPointerDown={(e) => {
                  const { cx, cy } = toClientCenter(geom);
                  if (geom.stretchable) {
                    beginGesture(e, { kind: 'stretch', id: selectedId, axis: 'x', cx, cy, rot: geom.rotation, d0: axisDistance(at(e).x, at(e).y, cx, cy, geom.rotation, 'x') });
                  } else {
                    beginGesture(e, { kind: 'width', id: selectedId, cx });
                  }
                }}
                className="pointer-events-auto absolute top-1/2 -translate-y-1/2 rounded-full border-2 border-[#07111F] bg-[#F7E3A3]"
                style={{ width: touch ? 12 : 7, height: touch ? 26 : 18, [side === 'w' ? 'left' : 'right']: touch ? -6 : -3.5, cursor: 'ew-resize' }}
              />
            ))}
          {geom.stretchable &&
            (['n', 's'] as const).map((side) => (
              <span
                key={side}
                role="presentation"
                title="Stretch height"
                onPointerDown={(e) => {
                  const { cx, cy } = toClientCenter(geom);
                  beginGesture(e, { kind: 'stretch', id: selectedId, axis: 'y', cx, cy, rot: geom.rotation, d0: axisDistance(at(e).x, at(e).y, cx, cy, geom.rotation, 'y') });
                }}
                className="pointer-events-auto absolute left-1/2 -translate-x-1/2 rounded-full border-2 border-[#07111F] bg-[#F7E3A3]"
                style={{ width: touch ? 26 : 18, height: touch ? 12 : 7, [side === 'n' ? 'top' : 'bottom']: touch ? -6 : -3.5, cursor: 'ns-resize' }}
              />
            ))}
          {selectedId !== 'ayahBadge' && (
            <>
              <span className="absolute left-1/2 h-4 w-px -translate-x-1/2 bg-[#D4AF6A]" style={{ top: -18 }} />
              <span
                role="presentation"
                title="Rotate (Shift = 15° steps)"
                onPointerDown={(e) => {
                  const { cx, cy } = toClientCenter(geom);
                  beginGesture(e, { kind: 'rotate', id: selectedId, cx, cy });
                }}
                className={`pointer-events-auto absolute left-1/2 flex ${touch ? 'h-7 w-7' : 'h-5 w-5'} -translate-x-1/2 cursor-grab items-center justify-center rounded-full border-2 border-[#07111F] bg-[#F7E3A3] text-[#07111F]`}
                style={{ top: touch ? -42 : -30 }}
              >
                <RotateCw className="h-3 w-3" />
              </span>
            </>
          )}
          {geom.removable && onAction && (
            <div
              className="pointer-events-auto absolute left-1/2 flex gap-0.5 rounded-lg border border-[#D4AF6A]/40 bg-[#07111F]/95 p-0.5 shadow-lg"
              style={{
                [toolbarAbove ? 'top' : 'bottom']: -40,
                transform: `translateX(-50%) rotate(${-geom.rotation}deg)`,
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {(
                [
                  ['duplicate', Copy, 'Duplicate (Ctrl+D)'],
                  ['forward', ArrowUpToLine, 'Bring forward'],
                  ['backward', ArrowDownToLine, 'Send backward'],
                  ['delete', Trash2, 'Delete (Del)'],
                ] as const
              ).map(([action, Icon, label]) => (
                <button
                  key={action}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => onAction(action, selectedId)}
                  className={`rounded-md p-1.5 ${action === 'delete' ? 'text-rose-300 hover:bg-rose-500/20' : 'text-[#D5DCE6] hover:bg-[#101C2C]'}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
