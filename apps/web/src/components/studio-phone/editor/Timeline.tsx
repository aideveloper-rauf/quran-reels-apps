/**
 * The timeline: the white line stays in the middle and the video moves under it. Drag to go through
 * the video, two fingers to zoom, drag the yellow ends of a text, element or word to change its time.
 */
import { Plus } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import type { WordTimingEntry } from '@quran-reels/shared-types';
import { clock } from '../kit.tsx';
import { useLocal } from './stage.tsx';
import { useTime, type Player } from './player.ts';
import type { Editor } from './useEditor.ts';

export interface Bar {
  id: string;
  label: string;
  kind: 'text' | 'element' | 'caption' | 'sound';
  startMs: number;
  endMs: number;
}
/** One picture or video of the background. */
export interface ClipBar {
  id: string;
  label: string;
  thumb: string | null;
  startMs: number;
  endMs: number;
  /** The last one ends with the video. */
  last: boolean;
}
const COLOUR: Record<Bar['kind'], string> = { text: 'bg-[#8F4A9E]', element: 'bg-[#3D6BB0]', caption: 'bg-[#A16207]', sound: 'bg-[#B4236E]' };

const MIN_BAR = 300;
const MIN_WORD = 40;

/** Moves one edge of a word; its neighbour gives way, and no word gets lost. */
export function moveWordEdge(words: WordTimingEntry[], index: number, edge: 'start' | 'end', ms: number, durationMs: number): WordTimingEntry[] {
  const next = words.map((w) => w);
  const w = { ...next[index] };
  const prev = next[index - 1];
  const after = next[index + 1];
  if (edge === 'start') {
    const lo = prev ? prev.startMs + MIN_WORD : 0;
    w.startMs = Math.round(Math.max(lo, Math.min(w.endMs - MIN_WORD, ms)));
    if (prev && prev.endMs > w.startMs) next[index - 1] = { ...prev, endMs: w.startMs, isManualOverride: true };
  } else {
    const hi = after ? after.endMs - MIN_WORD : durationMs;
    w.endMs = Math.round(Math.min(hi, Math.max(w.startMs + MIN_WORD, ms)));
    if (after && after.startMs < w.endMs) next[index + 1] = { ...after, startMs: w.endMs, isManualOverride: true };
  }
  w.isManualOverride = true;
  next[index] = w;
  return next;
}

/** The loudness of the recitation, drawn once. Shows a plain bar where the file cannot be read. */
function usePeaks(src: string | null): number[] | null {
  const [peaks, setPeaks] = useState<number[] | null>(null);
  useEffect(() => {
    setPeaks(null);
    if (!src) return;
    let alive = true;
    (async () => {
      const buf = await (await fetch(src)).arrayBuffer();
      const Ctx = window.OfflineAudioContext;
      const audio = await new Ctx(1, 1, 22050).decodeAudioData(buf);
      const data = audio.getChannelData(0);
      const step = Math.floor(audio.sampleRate / 20);
      const out: number[] = [];
      for (let i = 0; i < data.length; i += step) {
        let max = 0;
        for (let k = i; k < Math.min(data.length, i + step); k += 8) max = Math.max(max, Math.abs(data[k]));
        out.push(max);
      }
      const top = Math.max(0.01, ...out);
      if (alive) setPeaks(out.map((v) => v / top));
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [src]);
  return peaks;
}

interface Props {
  ed: Editor;
  player: Player;
  bars: Bar[];
  clips: ClipBar[];
  onClipLength: (id: string, ms: number) => void;
  onAddClip: () => void;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onBar: (id: string, startMs: number, endMs: number) => void;
  /** Word editing: shows every word with its ends. */
  wordMode: boolean;
  word: number | null;
  onWord: (i: number) => void;
}

type Drag =
  | { kind: 'scrub'; x: number; y: number; t0: number; top0: number; moved: boolean; item: string | null; lastX: number; lastAt: number; v: number }
  | { kind: 'zoom'; d0: number; pps0: number }
  | { kind: 'bar'; id: string; edge: 'start' | 'end' | 'move'; x: number; s0: number; e0: number }
  | { kind: 'clip'; id: string; x: number; ms0: number }
  | { kind: 'word'; i: number; edge: 'start' | 'end'; x: number; ms0: number };

export function Timeline({ ed, player, bars, clips, onClipLength, onAddClip, selected, onSelect, onBar, wordMode, word, onWord }: Props) {
  const local = useLocal();
  const root = useRef<HTMLDivElement | null>(null);
  const [pps, setPps] = useState(38);
  const [width, setWidth] = useState(600);
  const [top, setTop] = useState(0);
  const drag = useRef<Drag | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const fling = useRef(0);
  const peaks = usePeaks(ed.streamUrl);
  const total = ed.durationMs;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Words are only readable when they are wide enough.
  useEffect(() => {
    if (wordMode) setPps((p) => Math.max(p, 90));
  }, [wordMode]);
  useEffect(() => () => cancelAnimationFrame(fling.current), []);

  const lanes = useMemo(() => {
    const ends: number[] = [];
    const kinds: Bar['kind'][] = [];
    return bars.map((b) => {
      // Each kind has its own lines, so that sounds and texts do not mix.
      let lane = ends.findIndex((e, i) => e <= b.startMs && kinds[i] === b.kind);
      if (lane < 0) lane = ends.length;
      ends[lane] = b.endMs;
      kinds[lane] = b.kind;
      return lane;
    });
  }, [bars]);
  const laneCount = bars.length ? Math.max(...lanes) + 1 : 0;
  // What is chosen is always in sight.
  const chosen = bars.findIndex((b) => b.id === selected);
  const lane = chosen < 0 ? -1 : lanes[chosen];
  useEffect(() => {
    if (lane >= 0) setTop((t) => Math.max(lane * 24 - 14, Math.min(t, lane * 24)));
  }, [lane, selected]);

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    cancelAnimationFrame(fling.current);
    const p = local.point(e);
    fingers.current.set(e.pointerId, p);
    root.current?.setPointerCapture(e.pointerId);
    if (fingers.current.size === 2) {
      const [a, b] = [...fingers.current.values()];
      drag.current = { kind: 'zoom', d0: Math.abs(b.x - a.x) + 1, pps0: pps };
      return;
    }
    if (fingers.current.size > 2) return;
    const target = e.target as HTMLElement;
    const edge = target.closest<HTMLElement>('[data-edge]')?.dataset.edge as 'start' | 'end' | undefined;
    const item = target.closest<HTMLElement>('[data-item]')?.dataset.item ?? null;
    if (edge && item) {
      player.pause();
      const clip = clips.find((x) => x.id === item);
      if (clip) drag.current = { kind: 'clip', id: item, x: p.x, ms0: clip.endMs - clip.startMs };
      else if (/^w\d/.test(item)) {
        const i = Number(item.slice(1));
        drag.current = { kind: 'word', i, edge, x: p.x, ms0: edge === 'start' ? ed.words[i].startMs : ed.words[i].endMs };
      } else {
        const b = bars.find((x) => x.id === item);
        if (b) drag.current = { kind: 'bar', id: item, edge, x: p.x, s0: b.startMs, e0: b.endMs };
      }
      return;
    }
    const bar = item === selected ? bars.find((x) => x.id === item) : undefined;
    if (bar && !(bar.startMs <= 0 && bar.endMs >= total - 1)) {
      player.pause();
      drag.current = { kind: 'bar', id: bar.id, edge: 'move', x: p.x, s0: bar.startMs, e0: bar.endMs };
      return;
    }
    drag.current = { kind: 'scrub', x: p.x, y: p.y, t0: player.time(), top0: top, moved: false, item, lastX: p.x, lastAt: e.timeStamp, v: 0 };
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const p = local.point(e);
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, p);
    const d = drag.current;
    if (!d) return;
    const ms = (px: number) => (px / pps) * 1000;
    if (d.kind === 'zoom') {
      if (fingers.current.size < 2) return;
      const [a, b] = [...fingers.current.values()];
      setPps(Math.max(8, Math.min(320, d.pps0 * ((Math.abs(b.x - a.x) + 1) / d.d0))));
    } else if (d.kind === 'scrub') {
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 6) return;
      if (!d.moved) player.pause();
      d.moved = true;
      const dt = Math.max(1, e.timeStamp - d.lastAt);
      d.v = 0.7 * ((p.x - d.lastX) / dt) + 0.3 * d.v;
      d.lastX = p.x;
      d.lastAt = e.timeStamp;
      player.seek(d.t0 - ms(p.x - d.x));
      setTop(Math.max(0, Math.min(Math.max(0, (laneCount - 1) * 24), d.top0 - (p.y - d.y))));
    } else if (d.kind === 'clip') onClipLength(d.id, d.ms0 + ms(p.x - d.x));
    else if (d.kind === 'bar') {
      const dx = ms(p.x - d.x);
      if (d.edge === 'start') onBar(d.id, Math.max(0, Math.min(d.e0 - MIN_BAR, d.s0 + dx)), d.e0);
      else if (d.edge === 'end') onBar(d.id, d.s0, Math.min(total, Math.max(d.s0 + MIN_BAR, d.e0 + dx)));
      else {
        const s = Math.max(0, Math.min(total - (d.e0 - d.s0), d.s0 + dx));
        onBar(d.id, s, s + d.e0 - d.s0);
      }
    } else if (ed.words[d.i]) ed.setWords(moveWordEdge(ed.words, d.i, d.edge, d.ms0 + ms(p.x - d.x), total));
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    fingers.current.delete(e.pointerId);
    const d = drag.current;
    drag.current = null;
    if (!d || e.type === 'pointercancel') return;
    if (d.kind === 'scrub' && !d.moved) {
      if (d.item === '+') onAddClip();
      else if (d.item && /^w\d/.test(d.item)) {
        const i = Number(d.item.slice(1));
        onWord(i);
        player.seek(ed.words[i].startMs);
      } else if (d.item && /^a\d/.test(d.item)) {
        player.seek(Number(d.item.slice(1)) + 1);
      } else onSelect(d.item);
    } else if (d.kind === 'scrub' && Math.abs(d.v) > 0.25 && e.timeStamp - d.lastAt < 60) {
      // Keeps rolling a little, like every list on a phone.
      let v = d.v;
      let last = performance.now();
      const roll = (now: number) => {
        player.seek(player.time() - ((v * (now - last)) / pps) * 1000);
        v *= Math.pow(0.996, now - last);
        last = now;
        if (Math.abs(v) > 0.02 && player.time() > 0 && player.time() < total) fling.current = requestAnimationFrame(roll);
      };
      fling.current = requestAnimationFrame(roll);
    }
  };

  return (
    <div
      ref={root}
      role="slider"
      tabIndex={0}
      aria-label="Timeline"
      aria-valuemin={0}
      aria-valuemax={Math.round(total / 1000)}
      aria-valuenow={Math.round(player.time() / 1000)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') player.seek(player.time() - 500);
        if (e.key === 'ArrowRight') player.seek(player.time() + 500);
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className="relative h-full w-full overflow-hidden bg-[#0A1613] outline-none"
      style={{ touchAction: 'none' }}
    >
      <Moving player={player} pps={pps} width={width}>
        <Content ed={ed} bars={bars} clips={clips} lanes={lanes} pps={pps} top={top} selected={selected} wordMode={wordMode} word={word} peaks={peaks} />
      </Moving>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_6px_rgba(0,0,0,0.9)]" />
    </div>
  );
}

function Moving({ player, pps, width, children }: { player: Player; pps: number; width: number; children: React.ReactNode }) {
  const t = useTime(player);
  return (
    <div className="absolute inset-y-0 left-0" style={{ transform: `translate3d(${width / 2 - (t / 1000) * pps}px,0,0)`, willChange: 'transform' }}>
      {children}
    </div>
  );
}

const Ends = ({ wide }: { wide?: boolean }) => (
  <>
    <span data-edge="start" className={`absolute inset-y-0 left-0 flex ${wide ? '-ml-5 w-7' : '-ml-4 w-6'} items-center justify-end`}>
      <span className="pointer-events-none h-full w-2 rounded-s-md bg-[#F2C94C]" />
    </span>
    <span data-edge="end" className={`absolute inset-y-0 right-0 flex ${wide ? '-mr-5 w-7' : '-mr-4 w-6'} items-center justify-start`}>
      <span className="pointer-events-none h-full w-2 rounded-e-md bg-[#F2C94C]" />
    </span>
  </>
);

const Content = memo(function Content({ ed, bars, clips, lanes, pps, top, selected, wordMode, word, peaks }: { ed: Editor; bars: Bar[]; clips: ClipBar[]; lanes: number[]; pps: number; top: number; selected: string | null; wordMode: boolean; word: number | null; peaks: number[] | null }) {
  const x = (ms: number) => (ms / 1000) * pps;
  const total = ed.durationMs;
  const step = [1, 2, 5, 10, 15, 30, 60].find((s) => s * pps >= 56) ?? 60;
  const order = ed.scene?.ayahOrder ?? [];
  const starts = order.map((a, i) => (i === 0 ? 0 : (ed.scene!.ayahStartMs.get(a) ?? 0)));
  const wave = useMemo(() => {
    if (!peaks?.length) return '';
    const n = peaks.length;
    return `M0 50 ${peaks.map((v, i) => `L${i} ${(50 - v * 46).toFixed(1)}`).join(' ')} L${n} 50 ${[...peaks].reverse().map((v, i) => `L${n - 1 - i} ${(50 + v * 46).toFixed(1)}`).join(' ')}Z`;
  }, [peaks]);
  return (
    <div className="relative h-full" style={{ width: x(total) }}>
      {/* Seconds */}
      <div className="h-4 border-b border-white/10">
        {Array.from({ length: Math.floor(total / 1000 / step) + 1 }, (_, i) => (
          <span key={i} className="absolute top-0 text-[10px] tabular-nums leading-4 text-white/60" style={{ left: x(i * step * 1000) + 3 }}>
            {clock(i * step * 1000)}
          </span>
        ))}
      </div>
      {/* The pictures and videos behind the texts */}
      <div className="absolute inset-x-0 top-[18px] h-7">
        {clips.map((k) => {
          const on = k.id === selected;
          return (
            <div key={k.id} data-item={k.id} className={`absolute inset-y-0 rounded-md border border-[#0A1613] bg-[#33413D] ${on ? 'z-10 ring-2 ring-[#F2C94C]' : ''}`} style={{ left: x(k.startMs), width: Math.max(6, x(k.endMs - k.startMs)), backgroundImage: k.thumb ? `url("${k.thumb}")` : undefined, backgroundSize: 'auto 100%', backgroundRepeat: 'repeat-x' }}>
              <span className="pointer-events-none sticky left-1 inline-block max-w-full truncate rounded bg-black/55 px-1 text-[10px] leading-4">{k.label}</span>
              {on && !k.last && (
                <span data-edge="end" className="absolute inset-y-0 right-0 -mr-4 flex w-6 items-center justify-start">
                  <span className="pointer-events-none h-full w-2 rounded-e-md bg-[#F2C94C]" />
                </span>
              )}
            </div>
          );
        })}
        <span data-item="+" role="button" aria-label="Add a clip" className="absolute inset-y-0 flex w-9 items-center justify-center rounded-md bg-white text-[#0A1613]" style={{ left: x(total) + 6 }}>
          <Plus className="pointer-events-none h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
        </span>
      </div>
      {/* Ayahs, or every word while the sync is corrected */}
      <div className="absolute inset-x-0 top-[48px] h-6" dir="ltr">
        {wordMode && ed.words.length
          ? ed.words.map((w, i) => (
              <div key={`${w.wordId}-${i}`} data-item={`w${i}`} className={`absolute inset-y-0 flex items-center justify-center rounded-md border ${i === word ? 'z-10 border-[#F2C94C] bg-[#8A6D1F]' : i % 2 ? 'border-[#0A1613] bg-[#14614D]' : 'border-[#0A1613] bg-[#1A7A61]'}`} style={{ left: x(w.startMs), width: Math.max(3, x(w.endMs - w.startMs)) }}>
                <span dir="rtl" lang="ar" className="pointer-events-none truncate px-0.5 text-[13px]" style={{ fontFamily: "'Amiri'" }}>
                  {w.tokenCanonical}
                </span>
                {i === word && <Ends wide />}
              </div>
            ))
          : order.map((a, i) => {
              const end = starts[i + 1] ?? total;
              const text = ed.ayahs.find((v) => v.ayahNumber === a)?.textCanonical ?? '';
              return (
                <div key={a} data-item={`a${Math.round(starts[i])}`} className={`absolute inset-y-0 flex items-center gap-1.5 overflow-hidden rounded-md border border-[#0A1613] px-1.5 ${i % 2 ? 'bg-[#14614D]' : 'bg-[#1A7A61]'}`} style={{ left: x(starts[i]), width: x(end - starts[i]) }}>
                  <span className="pointer-events-none shrink-0 rounded bg-black/35 px-1 text-[10.5px] font-bold tabular-nums">{a}</span>
                  <span dir="rtl" lang="ar" className="pointer-events-none min-w-0 flex-1 truncate text-[13px]" style={{ fontFamily: "'Amiri'" }}>
                    {text}
                  </span>
                </div>
              );
            })}
      </div>
      {/* Texts and elements */}
      <div className="absolute inset-x-0 bottom-[22px] top-[75px]" style={{ clipPath: 'inset(0 -2000px)' }}>
        {bars.map((b, i) => {
          const on = b.id === selected;
          return (
            <div key={b.id} data-item={b.id} className={`absolute flex h-[22px] items-center rounded-md px-2 ${COLOUR[b.kind]} ${on ? 'z-10 ring-2 ring-[#F2C94C]' : ''}`} style={{ left: x(b.startMs), width: Math.max(8, x(b.endMs - b.startMs)), top: lanes[i] * 24 - top }}>
              <span className="pointer-events-none sticky left-2 truncate text-[11.5px] font-medium">{b.label}</span>
              {on && <Ends />}
            </div>
          );
        })}
      </div>
      {/* The recitation */}
      <div className="absolute inset-x-0 bottom-0 h-5 overflow-hidden rounded-md bg-[#123A55]">
        {wave && (
          <svg viewBox={`0 0 ${peaks!.length} 100`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full text-[#6CC5F2]" aria-hidden="true">
            <path d={wave} fill="currentColor" />
          </svg>
        )}
        <span className="relative ms-1 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-white">{ed.reciterName ?? ''}</span>
      </div>
    </div>
  );
});
