import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Minimize2, Pause, Play, X } from 'lucide-react';
import type { Scene } from '@quran-reels/scene';
import { SceneCanvas } from '../scene/SceneCanvas.tsx';

interface FullscreenPreviewProps {
  scene: Scene;
  timeMs: number;
  durationMs: number;
  aspectRatio: '9:16' | '1:1' | '16:9';
  background: ReactNode;
  playing: boolean;
  onTogglePlay: () => void;
  onSeek: (ms: number) => void;
  onClose: () => void;
}

function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * True full-screen playback of the composition (browser Fullscreen API), drawn by the same
 * scene engine as the canvas and the MP4 renderer. Esc / the button exits.
 */
export function FullscreenPreview({ scene, timeMs, durationMs, aspectRatio, background, playing, onTogglePlay, onSeek, onClose }: FullscreenPreviewProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });

  // Latest handlers / time without re-running the fullscreen effect every frame.
  const live = useRef({ onClose, onTogglePlay, onSeek, timeMs });
  live.current = { onClose, onTogglePlay, onSeek, timeMs };

  useEffect(() => {
    const el = rootRef.current;
    void el?.requestFullscreen?.().catch(() => undefined); // overlay still covers the window if denied
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    const onFs = () => {
      if (!document.fullscreenElement) live.current.onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      const l = live.current;
      if (e.key === 'Escape') l.onClose();
      else if (e.key === ' ') {
        e.preventDefault();
        l.onTogglePlay();
      } else if (e.key === 'ArrowLeft') l.onSeek(l.timeMs - 1000);
      else if (e.key === 'ArrowRight') l.onSeek(l.timeMs + 1000);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  const ratio = aspectRatio === '9:16' ? 9 / 16 : aspectRatio === '1:1' ? 1 : 16 / 9;
  const availH = vp.h - 90;
  const availW = vp.w - 40;
  let h = availH;
  let w = h * ratio;
  if (w > availW) {
    w = availW;
    h = w / ratio;
  }
  const size = { width: Math.round(w), height: Math.round(h) };

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label="Full screen preview" className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-3 bg-black">
      <div className="relative overflow-hidden rounded-lg" style={size}>
        <SceneCanvas scene={scene} timeMs={timeMs} width={size.width} height={size.height} interactive={false} selectedId={null} onSelect={() => undefined} onTransform={() => undefined} background={background} />
      </div>
      <div className="flex w-full max-w-[720px] items-center gap-3 px-4">
        <button type="button" onClick={onTogglePlay} aria-label={playing ? 'Pause' : 'Play'} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F1E8] text-[#07111F]">
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
        </button>
        <span className="font-mono text-xs text-[#F5F1E8]">
          {clock(timeMs)} / {clock(durationMs)}
        </span>
        <input type="range" aria-label="Seek" min={0} max={durationMs} value={Math.min(timeMs, durationMs)} onChange={(e) => onSeek(Number(e.target.value))} className="h-1.5 flex-1 accent-[#D4AF6A]" />
        <button type="button" onClick={onClose} aria-label="Exit full screen" title="Exit full screen (Esc)" className="rounded-lg p-2 text-[#F5F1E8] hover:bg-white/10">
          <Minimize2 className="h-4 w-4" />
        </button>
        <button type="button" onClick={onClose} aria-label="Close preview" className="rounded-lg p-2 text-[#F5F1E8] hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
