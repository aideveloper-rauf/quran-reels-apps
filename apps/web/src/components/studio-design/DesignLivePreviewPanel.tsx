import { useEffect, useMemo, useRef, useState } from 'react';
import { buildScene, filterCss, ISTIADHA_TEXT, unitPx } from '@quran-reels/scene';
import { designMediaIds, StageMedia, useMediaUrls } from '../scene/StageMedia.tsx';
import { SceneCanvas, type GesturePhase, type LayerAction, type LayerTransformPatch } from '../scene/SceneCanvas.tsx';
import { applyDesignTransform, gestureStartFor, type GestureStart } from '../scene/designLayers.ts';
import type { Scene } from '@quran-reels/scene';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type {
  ProjectDesignConfig,
  SyncCanonicalAyah,
  TemplateItem,
  WordTimingEntry,
} from '@quran-reels/shared-types';
import { templateBackground, templateImage } from './templateDefaults.ts';
import { videoPoster } from './backgroundVideos.ts';
import { BackgroundMedia } from '../scene/BackgroundMedia.tsx';
import { getFrameBorderClass } from './frameBorders.ts';

interface DesignLivePreviewPanelProps {
  accessToken: string;
  aspectRatio: '9:16' | '1:1' | '16:9';
  template: TemplateItem | null;
  backgroundMediaUrl: string | null;
  backgroundMimeType: string | null;
  design: ProjectDesignConfig;
  showTranslation: boolean;
  ayahs: SyncCanonicalAyah[];
  timings: WordTimingEntry[];
  /** Phrases the reciter says again (the highlight goes back with the voice). */
  repeats?: Array<{ wordId: number; startMs: number; endMs: number }>;
  streamUrl: string | null;
  durationMs: number;
  onOpenFullscreen: () => void;
  onChangeDesign?: (patch: Partial<ProjectDesignConfig>) => void;
  isFullscreenModal?: boolean;
  /** Controlled selection (lets the page show the Properties inspector for it). */
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Delete / duplicate / restack from the canvas toolbar and keyboard. */
  onLayerAction?: (action: LayerAction, id: string) => void;
  /** Called with every new scene so the page inspector edits exactly what is shown. */
  onScene?: (scene: Scene) => void;
  /** Called once when a canvas gesture starts (for undo history). */
  onGestureStart?: () => void;
  /** Show the Isti'adha before Ayah 1 (project setting). */
  istiadhaIntro?: boolean;
  /** Exact size of the device frame (the phone Studio sets its own). */
  frameClassName?: string;
}

const THEME_ACCENTS: Record<ProjectDesignConfig['themeColor'], string> = {
  gold: '#D4AF6A',
  emerald: '#0D806A',
  teal: '#14B8A6',
  sapphire: '#3B82F6',
  ruby: '#E11D48',
  amethyst: '#8B5CF6',
};

/**
 * Word timings for the preview. Before Auto Sync has run, the canonical words are spread evenly
 * over the duration so the real Quran text is visible and stylable.
 */
export function previewWords(ayahs: SyncCanonicalAyah[], timings: WordTimingEntry[], durationMs: number) {
  if (timings.length > 0) {
    return timings.map((w) => ({ wordId: w.wordId, ayahNumber: w.ayahNumber, token: w.tokenCanonical, startMs: w.startMs, endMs: w.endMs }));
  }
  const all = ayahs.flatMap((a) => a.words.map((w) => ({ wordId: w.wordId, ayahNumber: a.ayahNumber, token: w.tokenCanonical })));
  const step = all.length ? Math.max(1, durationMs) / all.length : 0;
  return all.map((w, i) => ({ ...w, startMs: Math.round(i * step), endMs: Math.round((i + 1) * step) }));
}

function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function DesignLivePreviewPanel({
  accessToken,
  aspectRatio,
  template,
  backgroundMediaUrl,
  backgroundMimeType,
  design,
  showTranslation,
  ayahs,
  timings,
  repeats,
  streamUrl,
  durationMs,
  onOpenFullscreen,
  onChangeDesign,
  isFullscreenModal,
  selectedId,
  onSelect,
  onLayerAction,
  onScene,
  onGestureStart,
  istiadhaIntro = false,
  frameClassName,
}: DesignLivePreviewPanelProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragTargetRef = useRef<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [audioDurationMs, setAudioDurationMs] = useState(durationMs);

  const layout = design.layout ?? {
    arabicX: 50,
    arabicY: 46,
    translationX: 50,
    translationY: 70,
    ayahBadgeX: 50,
    ayahBadgeY: 20,
    safeZoneGuides: false,
    vignetteIntensity: 45,
    backgroundBlur: 0,
    kenBurnsZoom: true,
    frameBorder: 'none' as const,
  };
  const typo = design.typography ?? {
    arabicFontFamily: 'Amiri' as const,
    arabicFontSize: 24,
    arabicLineHeight: 1.85,
    arabicLetterSpacing: 0,
    arabicColor: '#F5F1E8',
    arabicStrokeWidth: 0,
    arabicShadow: true,
    translationFontSize: 13,
    translationColor: '#D5DCE6',
    highlightColor: '',
  };

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragTargetRef.current || !stageRef.current || !onChangeDesign) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xPct = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(92, Math.max(8, ((e.clientY - rect.top) / rect.height) * 100));
    const target = dragTargetRef.current;

    if (target === 'arabic') {
      onChangeDesign({ layout: { ...layout, arabicX: xPct, arabicY: yPct } });
    } else if (target === 'translation') {
      onChangeDesign({ layout: { ...layout, translationX: xPct, translationY: yPct } });
    } else if (target === 'ayahBadge') {
      onChangeDesign({ layout: { ...layout, ayahBadgeX: xPct, ayahBadgeY: yPct } });
    } else if (target.startsWith('el:')) {
      const elId = target.slice(3);
      onChangeDesign({
        elements: (design.elements ?? []).map((el) =>
          el.id === elId ? { ...el, xPct, yPct } : el,
        ),
      });
    }
  }

  useEffect(() => {
    setAudioDurationMs(durationMs);
  }, [durationMs]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  const layerMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const l of design.layers ?? []) {
      map.set(l.id, l.visible);
    }
    return map;
  }, [design.layers]);

  const isLayerVisible = (id: string) => layerMap.get(id) ?? true;

  // Determine active Ayah & active Word from STU-005 timings
  const activeTiming = useMemo(
    () => timings.find((t) => currentTimeMs >= t.startMs && currentTimeMs <= t.endMs) ?? null,
    [currentTimeMs, timings],
  );

  const activeAyah = useMemo(() => {
    if (activeTiming) {
      const found = ayahs.find(
        (a) =>
          a.surahNumber === activeTiming.surahNumber &&
          a.ayahNumber === activeTiming.ayahNumber,
      );
      if (found) return found;
    }
    return ayahs[0] ?? null;
  }, [activeTiming, ayahs]);

  const accentHex = THEME_ACCENTS[design.themeColor] ?? '#D4AF6A';

  // Same scene engine as the Editor and the MP4 renderer => the preview is the export.
  const mediaUrls = useMediaUrls(accessToken, designMediaIds(design));
  const scene = useMemo(() => {
    const translations: Record<number, string> = {};
    for (const a of ayahs) if (a.translationText) translations[a.ayahNumber] = a.translationText;
    const visualDesign = isLayerVisible('vignette')
      ? design
      : { ...design, layout: { ...(design.layout ?? layout), vignetteIntensity: 0 } };
    return buildScene({
      mediaUrls,
      intro: istiadhaIntro ? { text: ISTIADHA_TEXT } : null,
      design: visualDesign as unknown as Record<string, unknown>,
      words: previewWords(ayahs, timings, Math.max(1000, audioDurationMs || durationMs)),
      repeats,
      translations,
      visibility: {
        arabic: isLayerVisible('arabic'),
        translation: showTranslation && isLayerVisible('translation'),
        ayahBadge: isLayerVisible('ayah_number'),
        elements: true,
      },
      durationMs: Math.max(1000, audioDurationMs || durationMs),
      meta: { surahName: ayahs[0]?.surahNameTransliteration ?? '', surahNumber: ayahs[0]?.surahNumber ?? 0 },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design, ayahs, timings, repeats, showTranslation, layerMap, audioDurationMs, durationMs, istiadhaIntro, mediaUrls]);

  const screenRef = useRef<HTMLDivElement | null>(null);
  const [screen, setScreen] = useState({ w: 288, h: 512 });
  useEffect(() => {
    const el = screenRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setScreen({ w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const bgFilter = filterCss(scene.filter, scene.backgroundBlur * unitPx(screen.w, screen.h));

  useEffect(() => {
    onScene?.(scene);
  }, [scene, onScene]);

  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const selectedLayer = selectedId !== undefined ? selectedId : localSelected;
  const setSelectedLayer = (id: string | null) => {
    setLocalSelected(id);
    onSelect?.(id);
  };
  const gestureStart = useRef<GestureStart | null>(null);

  function handleTransform(id: string, patch: LayerTransformPatch, phase: GesturePhase) {
    if (!onChangeDesign) return;
    if (phase === 'start') {
      gestureStart.current = gestureStartFor(scene, id);
      onGestureStart?.();
      return;
    }
    if (phase === 'end') return;
    onChangeDesign(applyDesignTransform(design, id, patch, gestureStart.current ?? {}));
  }
  const specBg =
    typeof template?.spec?.backgroundColor === 'string'
      ? template.spec.backgroundColor
      : '#07111F';
  const defaultTemplateImage = templateImage(template);

  const frameAspectClass = frameClassName ?? (isFullscreenModal
    ? aspectRatio === '9:16'
      ? 'h-[80vh] max-h-[820px] aspect-[9/16]'
      : aspectRatio === '1:1'
        ? 'h-[76vh] max-h-[720px] aspect-square'
        : 'w-[86vw] max-w-[960px] aspect-video'
    : aspectRatio === '9:16'
      ? 'w-full max-w-[268px] sm:max-w-[300px] xl:max-w-[340px] aspect-[9/16]'
      : aspectRatio === '1:1'
        ? 'w-full max-w-[340px] aspect-square'
        : 'w-full max-w-[440px] aspect-video');

  // Plays with the recitation when there is one, otherwise on a wall clock (visual preview).
  const clockRef = useRef<number | null>(null);
  // The browser reports the time of a recording only about four times a second, which made the
  // highlight late: while it plays, the time is read for every picture.
  useEffect(() => {
    if (!playing || !streamUrl) return;
    let raf = requestAnimationFrame(function tick() {
      if (audioRef.current) setCurrentTimeMs(Math.round(audioRef.current.currentTime * 1000));
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing, streamUrl]);
  useEffect(() => () => {
    if (clockRef.current !== null) cancelAnimationFrame(clockRef.current);
  }, []);
  function togglePlay() {
    const el = audioRef.current;
    if (playing) {
      el?.pause();
      if (clockRef.current !== null) cancelAnimationFrame(clockRef.current);
      clockRef.current = null;
      setPlaying(false);
      return;
    }
    const total = Math.max(1000, audioDurationMs || durationMs);
    if (el && streamUrl) {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      return;
    }
    const startT = currentTimeMs >= total - 50 ? 0 : currentTimeMs;
    const startNow = performance.now();
    setPlaying(true);
    const tick = () => {
      const t = startT + (performance.now() - startNow);
      if (t >= total) {
        setCurrentTimeMs(total);
        setPlaying(false);
        clockRef.current = null;
        return;
      }
      setCurrentTimeMs(Math.round(t));
      clockRef.current = requestAnimationFrame(tick);
    };
    clockRef.current = requestAnimationFrame(tick);
  }

  return (
    <section
      aria-label="Live Video Preview"
      className={`flex flex-col items-center justify-center rounded-2xl border border-[#D4AF6A]/30 bg-[#0b1626] p-3 ${
        isFullscreenModal || frameClassName ? '' : 'h-full min-h-[520px]'
      }`}
    >
      {streamUrl && (
        <audio
          ref={audioRef}
          src={streamUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setAudioDurationMs(Math.round(d * 1000));
          }}
          onTimeUpdate={(e) => setCurrentTimeMs(Math.round(e.currentTarget.currentTime * 1000))}
          onEnded={() => setPlaying(false)}
        />
      )}

      {/* Realistic Mobile / Device Environment Bezel */}
      <div
        className={`relative flex flex-col overflow-hidden bg-[#040a14] shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-colors ${
          aspectRatio === '9:16'
            ? 'rounded-[38px] border-[4px] border-[#2f3b4d] p-2 ring-2 ring-[#D4AF6A]/65'
            : 'rounded-[22px] border-[3px] border-[#2f3b4d] p-1.5 ring-1 ring-[#D4AF6A]/50'
        } ${frameAspectClass}`}
      >
        {/* Inner Screen */}
        <div
          className={`relative flex h-full w-full flex-col items-center justify-between overflow-hidden ${
            aspectRatio === '9:16' ? 'rounded-[30px]' : 'rounded-[16px]'
          }`}
          style={{ backgroundColor: specBg }}
          ref={screenRef}
        >
          <StageMedia scene={scene} urls={mediaUrls} timeMs={currentTimeMs} playing={playing} width={screen.w} height={screen.h}>
          {/* Background Media Layer */}
          {isLayerVisible('background') && backgroundMediaUrl && (
            backgroundMimeType?.startsWith('video/') ? (
              <video
                src={backgroundMediaUrl}
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <img
                src={backgroundMediaUrl}
                alt="Custom background"
                onError={(e) => {
                  e.currentTarget.src = defaultTemplateImage;
                }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )
          )}

          {/* Template / Preset Visual Backdrop when no custom media */}
          {isLayerVisible('background') && !backgroundMediaUrl && (
            design.presetBackgroundUrl?.includes('gradient(') ? (
              <div
                className="absolute inset-0"
                style={{
                  background: design.presetBackgroundUrl,
                  filter: bgFilter,
                }}
              />
            ) : (
              <BackgroundMedia
                src={design.presetBackgroundUrl || templateBackground(template)}
                poster={videoPoster(design.presetBackgroundUrl) ?? defaultTemplateImage}
                fallback={defaultTemplateImage}
                alt={template?.name ?? 'Template background'}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: bgFilter,
                }}
              />
            )
          )}

          </StageMedia>

          {/* Scene overlay: vignette, frame, particles, branding, elements, badge, Arabic & translation */}
          <div className="absolute inset-0 z-10">
            <SceneCanvas
              scene={scene}
              timeMs={currentTimeMs}
              width={screen.w}
              height={screen.h}
              interactive={Boolean(onChangeDesign)}
              selectedId={selectedLayer}
              onSelect={setSelectedLayer}
              onTransform={handleTransform}
              onAction={onLayerAction}
              showSafeZone={Boolean(layout.safeZoneGuides)}
            />
          </div>

        </div>
      </div>
      {/* Bottom Mini Player Bar */}
      <div className="mt-3 flex w-full max-w-[340px] items-center justify-between gap-2 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={playing ? 'Pause preview' : 'Play preview'}
            onClick={togglePlay}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F1E8] text-[#07111F] disabled:opacity-40"
          >
            {playing ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
          </button>
          <span className="font-mono text-[10px] text-[#F5F1E8]">
            {formatClock(currentTimeMs)} / {formatClock(audioDurationMs)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={muted ? 'Unmute' : 'Mute'}
            onClick={() => setMuted((m) => !m)}
            className="rounded p-1 text-[#AAB5C3] hover:text-[#F5F1E8]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            aria-label="Fullscreen preview"
            onClick={onOpenFullscreen}
            className="rounded p-1 text-[#AAB5C3] hover:text-[#F5F1E8]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
