import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { EditorClip, EditorTrack, WordTimingEntry } from '@quran-reels/shared-types';

interface EditorTimelinePanelProps {
  tracks: EditorTrack[];
  clips: EditorClip[];
  timings: WordTimingEntry[];
  totalDurationMs: number;
  currentTimeMs: number;
  selectedTrackId: string | null;
  selectedClipId: string | null;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoomChange: (z: number) => void;
  onSeek: (ms: number) => void;
  onSelectTrack: (trackId: string) => void;
  onSelectClip: (clip: EditorClip) => void;
  onToggleTrackProp: (trackId: string, prop: 'isVisible' | 'isLocked' | 'isMuted') => void;
  onSplitSelectedClip: () => void;
  onDeleteSelectedClip: () => void;
  onDuplicateSelectedClip: () => void;
  onUpdateClipBounds?: (clipId: string, startMs: number, endMs: number) => void;
  onUpdateWordTiming?: (wordId: number, startMs: number, endMs: number) => void;
  onAddClipToTrack?: (trackId: string) => void;
  onAddTextOverlay?: () => void;
  onQuickAddTrackAction?: (kind: 'image' | 'overlay' | 'effect' | 'transition') => void;
}

function formatTimecode(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  const frac = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}

const TRACK_HEADER_W = 184;
const MAX_ZOOM = 8;

const TRACK_COLORS: Record<string, string> = {
  arabic_text: 'border-[#0D806A] bg-[#0D806A]/35 text-[#F5F1E8]',
  translation_text: 'border-indigo-400/60 bg-indigo-950/60 text-indigo-100',
  ayah_numbers: 'border-[#D4AF6A]/60 bg-[#D4AF6A]/20 text-[#F5F1E8]',
  decorative_elements: 'border-amber-500/50 bg-amber-950/40 text-amber-100',
  background_video: 'border-sky-400/60 bg-sky-950/50 text-sky-100',
  background_image: 'border-teal-400/60 bg-teal-950/50 text-teal-100',
  recitation_audio: 'border-emerald-400/60 bg-emerald-950/50 text-emerald-100',
  word_highlight_sync: 'border-[#D4AF6A] bg-[#D4AF6A]/25 text-[#FFD98E]',
};

export function EditorTimelinePanel({
  tracks,
  clips,
  timings,
  totalDurationMs,
  currentTimeMs,
  selectedTrackId,
  selectedClipId,
  zoom,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onZoomChange,
  onSeek,
  onSelectTrack,
  onSelectClip,
  onToggleTrackProp,
  onSplitSelectedClip,
  onDeleteSelectedClip,
  onDuplicateSelectedClip,
  onUpdateClipBounds,
  onUpdateWordTiming,
  onAddClipToTrack,
  onAddTextOverlay,
  onQuickAddTrackAction,
}: EditorTimelinePanelProps) {
  const [snapEnabled, setSnapEnabled] = useState(true);
  const dragStateRef = useRef<{
    clip: EditorClip;
    mode: 'move' | 'trim-left' | 'trim-right';
    startX: number;
    laneWidth: number;
  } | null>(null);
  const wordDragStateRef = useRef<{
    word: WordTimingEntry;
    mode: 'move' | 'trim-left' | 'trim-right';
    startX: number;
    laneWidth: number;
  } | null>(null);
  const scrubRef = useRef<{ left: number; width: number } | null>(null);
  const safeDuration = Math.max(1000, totalDurationMs);

  const callbacksRef = useRef({
    onUpdateClipBounds,
    onUpdateWordTiming,
    onSeek,
    snapEnabled,
    currentTimeMs,
    safeDuration,
  });
  callbacksRef.current = {
    onUpdateClipBounds,
    onUpdateWordTiming,
    onSeek,
    snapEnabled,
    currentTimeMs,
    safeDuration,
  };

  useEffect(() => {
    function snapVal(rawMs: number): number {
      const { snapEnabled: snap, currentTimeMs: cur } = callbacksRef.current;
      if (!snap) return Math.round(rawMs);
      if (Math.abs(rawMs - cur) < 200) return cur;
      return Math.round(rawMs / 50) * 50;
    }

    function onWindowPointerMove(e: PointerEvent) {
      const {
        onUpdateClipBounds: updateClip,
        onUpdateWordTiming: updateWord,
        onSeek: seek,
        safeDuration: durTotal,
      } = callbacksRef.current;

      if (scrubRef.current) {
        const ratio = Math.max(0, Math.min(1, (e.clientX - scrubRef.current.left) / Math.max(100, scrubRef.current.width)));
        seek(Math.round(ratio * durTotal));
        return;
      }

      const d = dragStateRef.current;
      if (d && updateClip) {
        const deltaMs = ((e.clientX - d.startX) / Math.max(100, d.laneWidth)) * durTotal;
        const dur = d.clip.endMs - d.clip.startMs;
        if (d.mode === 'move') {
          const nextStart = Math.max(0, Math.min(durTotal - dur, snapVal(d.clip.startMs + deltaMs)));
          updateClip(d.clip.id, nextStart, nextStart + dur);
        } else if (d.mode === 'trim-left') {
          const nextStart = Math.max(0, Math.min(d.clip.endMs - 200, snapVal(d.clip.startMs + deltaMs)));
          updateClip(d.clip.id, nextStart, d.clip.endMs);
        } else if (d.mode === 'trim-right') {
          const nextEnd = Math.min(durTotal, Math.max(d.clip.startMs + 200, snapVal(d.clip.endMs + deltaMs)));
          updateClip(d.clip.id, d.clip.startMs, nextEnd);
        }
        return;
      }

      const wd = wordDragStateRef.current;
      if (wd && updateWord) {
        const deltaMs = ((e.clientX - wd.startX) / Math.max(100, wd.laneWidth)) * durTotal;
        const dur = Math.max(100, wd.word.endMs - wd.word.startMs);
        if (wd.mode === 'move') {
          const nextStart = Math.max(0, Math.min(durTotal - dur, snapVal(wd.word.startMs + deltaMs)));
          updateWord(wd.word.wordId, nextStart, nextStart + dur);
        } else if (wd.mode === 'trim-left') {
          const nextStart = Math.max(0, Math.min(wd.word.endMs - 100, snapVal(wd.word.startMs + deltaMs)));
          updateWord(wd.word.wordId, nextStart, wd.word.endMs);
        } else if (wd.mode === 'trim-right') {
          const nextEnd = Math.min(durTotal, Math.max(wd.word.startMs + 100, snapVal(wd.word.endMs + deltaMs)));
          updateWord(wd.word.wordId, wd.word.startMs, nextEnd);
        }
      }
    }

    function onWindowPointerUp() {
      dragStateRef.current = null;
      wordDragStateRef.current = null;
      scrubRef.current = null;
    }

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
    };
  }, []);
  const playheadPct = Math.min(100, Math.max(0, (currentTimeMs / safeDuration) * 100));
  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;
  const selectedClipTrack = selectedClip
    ? tracks.find((t) => t.id === selectedClip.trackId) ?? null
    : null;
  const isProtectedClip =
    !selectedClip ||
    Boolean(selectedClipTrack?.isLocked) ||
    selectedClipTrack?.trackType === 'arabic_text' ||
    selectedClipTrack?.trackType === 'word_highlight_sync';

  // More ruler labels as you zoom in (one every ~1/8 of the visible width).
  const rulerTicks = Math.max(8, Math.round(8 * zoom));

  // Keep the playhead in view while playing/seeking (like Premiere/CapCut page-scroll follow).
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || dragStateRef.current || wordDragStateRef.current || scrubRef.current) return;
    const laneWidth = el.scrollWidth - TRACK_HEADER_W;
    const x = TRACK_HEADER_W + (playheadPct / 100) * laneWidth;
    const viewLeft = el.scrollLeft + TRACK_HEADER_W;
    const viewRight = el.scrollLeft + el.clientWidth;
    if (x < viewLeft + 8 || x > viewRight - 24) {
      el.scrollLeft = Math.max(0, x - TRACK_HEADER_W - (el.clientWidth - TRACK_HEADER_W) * 0.15);
    }
  }, [playheadPct, zoom]);

  // Ctrl/Cmd + wheel zooms the timeline around the pointer; plain wheel scrolls tracks.
  const zoomRef = useRef({ zoom, onZoomChange });
  zoomRef.current = { zoom, onZoomChange };
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return; // plain wheel / shift+wheel: native scrolling
      e.preventDefault();
      const { zoom: z, onZoomChange: setZ } = zoomRef.current;
      const next = Math.min(MAX_ZOOM, Math.max(1, Math.round((z + (e.deltaY < 0 ? 0.5 : -0.5)) * 2) / 2));
      if (next === z) return;
      const rect = el.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const laneBefore = el.scrollWidth - TRACK_HEADER_W;
      const ratio = (el.scrollLeft + pointerX - TRACK_HEADER_W) / Math.max(1, laneBefore);
      setZ(next);
      requestAnimationFrame(() => {
        const laneAfter = el.scrollWidth - TRACK_HEADER_W;
        el.scrollLeft = Math.max(0, ratio * laneAfter + TRACK_HEADER_W - pointerX);
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <section
      aria-label="Multi-Track Timeline"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 lg:h-full lg:min-h-0 lg:p-2"
    >
      {/* Timeline Toolbar (fixed; never scrolls with the tracks) */}
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#D4AF6A]/20 pb-2 lg:flex-nowrap">
        <div className="flex flex-wrap items-center gap-1.5 lg:min-w-0 lg:flex-nowrap lg:overflow-x-auto [scrollbar-width:none] lg:[&>button]:shrink-0 lg:[&>button]:whitespace-nowrap">
          <button
            type="button"
            aria-label="Undo"
            disabled={!canUndo}
            onClick={onUndo}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2 py-1 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-40"
          >
            <Undo2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={!canRedo}
            onClick={onRedo}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2 py-1 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-40"
          >
            <Redo2 className="h-3 w-3" />
          </button>

          <span className="mx-1 h-4 w-px bg-[#D4AF6A]/20" />

          <button
            type="button"
            disabled={isProtectedClip}
            onClick={onSplitSelectedClip}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/20 bg-[#07111F] px-2.5 py-1 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-40"
          >
            <Scissors className="h-3 w-3 text-[#D4AF6A]" />
            Split
          </button>
          <button
            type="button"
            disabled={isProtectedClip}
            onClick={onDeleteSelectedClip}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/20 bg-[#07111F] px-2.5 py-1 text-[11px] text-[#F5F1E8] hover:border-rose-400 disabled:opacity-40"
          >
            <Trash2 className="h-3 w-3 text-rose-300" />
            Delete
          </button>
          <button
            type="button"
            disabled={isProtectedClip}
            onClick={onDuplicateSelectedClip}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/20 bg-[#07111F] px-2.5 py-1 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-40"
          >
            <Copy className="h-3 w-3 text-[#D4AF6A]" />
            Duplicate
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((s) => !s)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
              snapEnabled
                ? 'border-[#0D806A] bg-[#0D806A]/20 text-[#F5F1E8]'
                : 'border-[#D4AF6A]/20 bg-[#07111F] text-[#AAB5C3]'
            }`}
            title="Toggle magnetic playhead snap"
          >
            <Magnet className="h-3 w-3 text-[#D4AF6A]" />
            Snap
          </button>

          {selectedTrackId && onAddClipToTrack && !tracks.find((t) => t.id === selectedTrackId)?.isLocked && (
            <button
              type="button"
              onClick={() => onAddClipToTrack(selectedTrackId)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/35 bg-[#07111F] px-2.5 py-1 text-[11px] text-[#D4AF6A] hover:border-[#D4AF6A]"
            >
              <Plus className="h-3 w-3" />
              Add Clip
            </button>
          )}
          {onAddTextOverlay && (
            <button
              type="button"
              onClick={onAddTextOverlay}
              className="inline-flex items-center gap-1 rounded-lg border border-[#0D806A]/50 bg-[#0D806A]/20 px-2.5 py-1 text-[11px] font-semibold text-[#6ee7b7] hover:bg-[#0D806A]/35"
            >
              <Plus className="h-3 w-3" />
              Add Text
            </button>
          )}
          {onQuickAddTrackAction && (
            <>
              {(
                [
                  ['image', 'Add Image'],
                  ['overlay', 'Add Overlay'],
                  ['effect', 'Add Effect'],
                  ['transition', 'Add Transition'],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onQuickAddTrackAction(kind)}
                  className="inline-flex lg:hidden 2xl:inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#07111F] px-2 py-1 text-[10px] font-medium text-[#AAB5C3] hover:border-[#D4AF6A]/50 hover:text-[#F5F1E8]"
                >
                  <Plus className="h-2.5 w-2.5 text-[#D4AF6A]" />
                  {label}
                </button>
              ))}
            </>
          )}

          <span className="ml-2 shrink-0 rounded-full bg-[#D4AF6A] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#07111F]">
            {formatTimecode(currentTimeMs)}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2" title="Ctrl + mouse wheel over the tracks also zooms">
          <button
            type="button"
            aria-label="Zoom out timeline"
            onClick={() => onZoomChange(Math.max(1, zoom - 0.5))}
            className="rounded p-1 text-[#AAB5C3] hover:text-[#F5F1E8]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            aria-label="Timeline zoom"
            min={1}
            max={MAX_ZOOM}
            step={0.5}
            value={zoom}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            className="h-1 w-20 accent-[#0D806A]"
          />
          <button
            type="button"
            aria-label="Zoom in timeline"
            onClick={() => onZoomChange(Math.min(MAX_ZOOM, zoom + 0.5))}
            className="rounded p-1 text-[#AAB5C3] hover:text-[#F5F1E8]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Track grid: scrolls on both axes inside the docked panel; ruler and track headers stay pinned */}
      <div ref={scrollRef} className="relative overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div className="min-w-[760px]" style={{ width: `${zoom * 100}%` }}>
          {/* Time Ruler (sticky top) */}
          <div className="sticky top-0 z-40 mb-1 flex bg-[#101C2C] pt-0.5">
            <div
              className="sticky left-0 z-10 flex shrink-0 items-end bg-[#101C2C] pr-2 pb-1 text-[10px] font-medium text-[#AAB5C3]"
              style={{ width: TRACK_HEADER_W }}
            >
              Tracks ({tracks.length})
            </div>
            <div
              role="slider"
              aria-label="Timeline playhead ruler"
              aria-valuemin={0}
              aria-valuemax={safeDuration}
              aria-valuenow={currentTimeMs}
              tabIndex={0}
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                scrubRef.current = { left: rect.left, width: rect.width };
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                onSeek(Math.round(ratio * safeDuration));
              }}
              className="relative flex flex-1 cursor-ew-resize select-none items-center justify-between border-b border-[#D4AF6A]/25 pb-1 font-mono text-[10px] text-[#AAB5C3]"
            >
              <div
                aria-hidden="true"
                style={{ left: `${playheadPct}%` }}
                className="pointer-events-none absolute -bottom-1 z-30 -translate-x-1/2"
              >
                <div className="h-3 w-3 rotate-45 rounded-xs border border-[#07111F] bg-[#D4AF6A] shadow" />
              </div>
              {Array.from({ length: rulerTicks + 1 }).map((_, idx) => {
                const ms = Math.round((idx / rulerTicks) * safeDuration);
                const s = Math.floor(ms / 1000);
                const fine = safeDuration / rulerTicks < 1000; // sub-second spacing: show tenths
                return (
                  <span key={idx}>
                    {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
                    {fine ? `.${Math.floor((ms % 1000) / 100)}` : ''}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Track Rows */}
          <div className="relative space-y-1">
            {tracks.map((track) => {
              const trackClips = clips.filter((c) => c.trackId === track.id);
              const isSelected = track.id === selectedTrackId;

              return (
                <div key={track.id} className="flex items-center">
                  {/* Track Header (sticky left: stays put while scrolling through time) */}
                  <div
                    onClick={() => onSelectTrack(track.id)}
                    style={{ width: TRACK_HEADER_W }}
                    className={`sticky left-0 z-30 flex h-8 shrink-0 cursor-pointer items-center justify-between gap-1 rounded-l-lg border px-2 text-[11px] shadow-[4px_0_6px_-4px_rgba(0,0,0,0.6)] ${
                      isSelected
                        ? 'border-[#D4AF6A]/60 bg-[#07111F] text-[#F5F1E8]'
                        : 'border-[#D4AF6A]/15 bg-[#0a1524] text-[#AAB5C3]'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Toggle visibility for ${track.label}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTrackProp(track.id, 'isVisible');
                        }}
                        className="p-0.5 hover:text-[#F5F1E8]"
                      >
                        {track.isVisible ? (
                          <Eye className="h-3 w-3 text-[#0D806A]" />
                        ) : (
                          <EyeOff className="h-3 w-3 opacity-50" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Toggle lock for ${track.label}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTrackProp(track.id, 'isLocked');
                        }}
                        className="p-0.5 hover:text-[#F5F1E8]"
                      >
                        {track.isLocked ? (
                          <Lock className="h-3 w-3 text-[#D4AF6A]" />
                        ) : (
                          <Unlock className="h-3 w-3 opacity-50" />
                        )}
                      </button>
                      {track.trackType === 'recitation_audio' && (
                        <button
                          type="button"
                          aria-label={`Toggle mute for ${track.label}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleTrackProp(track.id, 'isMuted');
                          }}
                          className="p-0.5 hover:text-[#F5F1E8]"
                        >
                          {track.isMuted ? (
                            <VolumeX className="h-3 w-3 text-rose-400" />
                          ) : (
                            <Volume2 className="h-3 w-3 text-[#0D806A]" />
                          )}
                        </button>
                      )}
                    </div>
                    <span className="truncate font-medium">{track.label}</span>
                  </div>

                  {/* Track Lane */}
                  <div
                    onPointerDown={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      scrubRef.current = { left: rect.left, width: rect.width };
                      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      onSeek(Math.round(ratio * safeDuration));
                    }}
                    className="relative h-8 flex-1 cursor-pointer overflow-hidden rounded-r-lg border border-l-0 border-[#D4AF6A]/15 bg-[#07111F]/60"
                  >
                    {/* Word highlight sync sub-blocks */}
                    {track.trackType === 'word_highlight_sync' &&
                      timings.map((w) => {
                        const left = (w.startMs / safeDuration) * 100;
                        const width = Math.max(0.8, ((w.endMs - w.startMs) / safeDuration) * 100);
                        const active = currentTimeMs >= w.startMs && currentTimeMs <= w.endMs;
                        const canEditWord = Boolean(onUpdateWordTiming) && !track.isLocked;
                        return (
                          <div
                            key={w.wordId}
                            role="button"
                            tabIndex={0}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              onSelectTrack(track.id);
                              onSeek(w.startMs);
                              if (!canEditWord) return;
                              const lane = e.currentTarget.parentElement;
                              if (!lane) return;
                              wordDragStateRef.current = {
                                word: w,
                                mode: 'move',
                                startX: e.clientX,
                                laneWidth: lane.getBoundingClientRect().width,
                              };
                            }}
                            style={{ left: `${left}%`, width: `${width}%` }}
                            className={`group absolute top-0.5 bottom-0.5 flex items-center justify-between truncate rounded border px-1 font-arabic text-[10px] select-none ${
                              active
                                ? 'border-[#D4AF6A] bg-[#D4AF6A] font-bold text-[#07111F]'
                                : 'border-[#D4AF6A]/45 bg-[#D4AF6A]/20 text-[#F5F1E8]'
                            } ${canEditWord ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                          >
                            {canEditWord && (
                              <span
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  const lane = e.currentTarget.parentElement?.parentElement;
                                  if (!lane) return;
                                  wordDragStateRef.current = {
                                    word: w,
                                    mode: 'trim-left',
                                    startX: e.clientX,
                                    laneWidth: lane.getBoundingClientRect().width,
                                  };
                                }}
                                className="h-4 w-1.5 shrink-0 cursor-ew-resize rounded bg-white/50 opacity-0 group-hover:opacity-100"
                              />
                            )}
                            <span className="truncate">{w.tokenCanonical}</span>
                            {canEditWord && (
                              <span
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  const lane = e.currentTarget.parentElement?.parentElement;
                                  if (!lane) return;
                                  wordDragStateRef.current = {
                                    word: w,
                                    mode: 'trim-right',
                                    startX: e.clientX,
                                    laneWidth: lane.getBoundingClientRect().width,
                                  };
                                }}
                                className="h-4 w-1.5 shrink-0 cursor-ew-resize rounded bg-white/50 opacity-0 group-hover:opacity-100"
                              />
                            )}
                          </div>
                        );
                      })}

                    {track.trackType !== 'word_highlight_sync' &&
                      trackClips.map((clip) => {
                        const left = (clip.startMs / safeDuration) * 100;
                        const width = Math.max(2, ((clip.endMs - clip.startMs) / safeDuration) * 100);
                        const active = clip.id === selectedClipId;
                        const colorClass = TRACK_COLORS[track.trackType] ?? TRACK_COLORS.arabic_text;
                        const canDrag =
                          Boolean(onUpdateClipBounds) &&
                          !track.isLocked &&
                          track.trackType !== 'arabic_text';
                        return (
                          <div
                            key={clip.id}
                            role="button"
                            tabIndex={0}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              onSelectTrack(track.id);
                              onSelectClip(clip);
                              if (!canDrag) return;
                              const lane = e.currentTarget.parentElement;
                              if (!lane) return;
                              dragStateRef.current = {
                                clip,
                                mode: 'move',
                                startX: e.clientX,
                                laneWidth: lane.getBoundingClientRect().width,
                              };
                            }}
                            style={{ left: `${left}%`, width: `${width}%` }}
                            className={`group absolute top-0.5 bottom-0.5 flex items-center justify-between truncate rounded border px-2 text-left text-[10px] font-medium select-none ${colorClass} ${
                              active ? 'ring-1 ring-[#F5F1E8]' : 'opacity-90 hover:opacity-100'
                            } ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                          >
                            {canDrag && (
                              <span
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  const lane = e.currentTarget.parentElement?.parentElement;
                                  if (!lane) return;
                                  dragStateRef.current = {
                                    clip,
                                    mode: 'trim-left',
                                    startX: e.clientX,
                                    laneWidth: lane.getBoundingClientRect().width,
                                  };
                                }}
                                className="mr-1 h-4 w-2 shrink-0 cursor-ew-resize rounded bg-white/50 opacity-0 group-hover:opacity-100"
                              />
                            )}
                            <span className="truncate">{clip.label}</span>
                            {canDrag && (
                              <span
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  const lane = e.currentTarget.parentElement?.parentElement;
                                  if (!lane) return;
                                  dragStateRef.current = {
                                    clip,
                                    mode: 'trim-right',
                                    startX: e.clientX,
                                    laneWidth: lane.getBoundingClientRect().width,
                                  };
                                }}
                                className="ml-1 h-4 w-2 shrink-0 cursor-ew-resize rounded bg-white/50 opacity-0 group-hover:opacity-100"
                              />
                            )}
                          </div>
                        );
                      })}

                    {/* Playhead Line */}
                    <div
                      aria-hidden="true"
                      style={{ left: `${playheadPct}%` }}
                      className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-[#D4AF6A]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
