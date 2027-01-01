/** Drawing on the video with a finger. */
import { useRef, useState } from 'react';
import type { DesignElementItem } from '@quran-reels/shared-types';
import { newId } from './media.ts';
import { useLocal } from './stage.tsx';

export type PenKind = 'pen' | 'marker' | 'highlighter' | 'neon';
/** Points in a space 100 wide (the width of the video). */
export interface Stroke {
  pts: Array<[number, number]>;
  c: string;
  w: number;
  k: PenKind;
}
export interface Pen {
  c: string;
  w: number;
  k: PenKind;
}

const n = (v: number) => Number(v.toFixed(2));
/** A smooth line through the points. */
function pathOf(pts: Array<[number, number]>, x0 = 0, y0 = 0, k = 1): string {
  const p = pts.map(([x, y]) => [n((x - x0) * k), n((y - y0) * k)]);
  if (p.length === 1) return `M${p[0][0]} ${p[0][1]}L${n(p[0][0] + 0.01)} ${p[0][1]}`;
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i += 1) d += `Q${p[i][0]} ${p[i][1]} ${n((p[i][0] + p[i + 1][0]) / 2)} ${n((p[i][1] + p[i + 1][1]) / 2)}`;
  const last = p[p.length - 1];
  return `${d}L${last[0]} ${last[1]}`;
}

/** The drawing as an element that can be moved and resized like any other. */
export function doodleElement(strokes: Stroke[], ratio: number): DesignElementItem | null {
  const all = strokes.flatMap((s) => s.pts.map(([x, y]) => [x, y, s.w / 2] as const));
  if (!all.length) return null;
  const x0 = Math.min(...all.map(([x, , r]) => x - r));
  const x1 = Math.max(...all.map(([x, , r]) => x + r));
  const y0 = Math.min(...all.map(([, y, r]) => y - r));
  const y1 = Math.max(...all.map(([, y, r]) => y + r));
  const w = Math.max(1, x1 - x0);
  const h = Math.max(1, y1 - y0);
  const k = 100 / w;
  const width = ratio >= 1 ? 288 * ratio : 288;
  return {
    id: newId('el'), type: 'doodle', label: 'Drawing', enabled: true, xPct: n((x0 + x1) / 2), yPct: n(((y0 + y1) / 2 / (100 / ratio)) * 100), scale: 1, opacity: 1, color: '#FFFFFF',
    aspect: Math.max(0.02, Math.min(50, h / w)), baseWidth: Math.max(1, Math.min(600, (w / 100) * width)),
    strokes: strokes.slice(0, 120).map((s) => ({ d: pathOf(s.pts, x0, y0, k), c: s.c, w: Math.max(0.1, Math.min(60, n(s.w * k))), k: s.k })),
  };
}

export function DoodleCanvas({ width, height, pen, strokes, onStroke }: { width: number; height: number; pen: Pen; strokes: Stroke[]; onStroke: (s: Stroke) => void }) {
  const local = useLocal();
  const ref = useRef<SVGSVGElement | null>(null);
  const [cur, setCur] = useState<Array<[number, number]>>([]);
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = local.box(ref.current!);
    const p = local.point(e);
    return [((p.x - b.left) / b.width) * 100, ((p.y - b.top) / b.width) * 100];
  };
  const h = (height / width) * 100;
  const shown = cur.length ? [...strokes, { ...pen, pts: cur }] : strokes;
  return (
    <svg
      data-doodle
      ref={ref}
      viewBox={`0 0 100 ${h}`}
      width={width}
      height={height}
      role="img"
      aria-label="Draw here"
      className="absolute inset-0 m-auto"
      style={{ touchAction: 'none', cursor: 'crosshair', boxShadow: '0 0 0 2px #F2C94C' }}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setCur([at(e)]);
      }}
      onPointerMove={(e) => {
        if (!cur.length || !e.isPrimary) return;
        const p = at(e);
        const last = cur[cur.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.7 && cur.length < 700) setCur([...cur, p]);
      }}
      onPointerUp={() => {
        if (cur.length) onStroke({ ...pen, pts: cur });
        setCur([]);
      }}
      onPointerCancel={() => setCur([])}
    >
      {shown.map((s, i) => {
        const d = pathOf(s.pts);
        const line = (c: string, w: number, o = 1) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeOpacity={o} strokeLinecap="round" strokeLinejoin="round" />;
        return (
          <g key={i}>
            {s.k === 'neon' ? (
              <>
                {line(s.c, s.w * 3.2, 0.25)}
                {line(s.c, s.w * 1.9, 0.55)}
                {line('#FFFFFF', s.w * 0.8)}
              </>
            ) : (
              line(s.c, s.w, s.k === 'highlighter' ? 0.42 : 1)
            )}
          </g>
        );
      })}
    </svg>
  );
}
