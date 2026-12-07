import { useEffect, useMemo, useRef, useState } from 'react';
import { buildScene, filterCss, unitPx } from '@quran-reels/scene';
import { SceneCanvas, type GesturePhase, type LayerTransformPatch } from '../scene/SceneCanvas.tsx';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type {
  ProjectDesignConfig,
  SyncCanonicalAyah,
  TemplateItem,
  WordTimingEntry,
} from '@quran-reels/shared-types';
import { getTemplatePreviewImage } from './templateVisuals.ts';
import { getFrameBorderClass } from './frameBorders.ts';

interface DesignLivePreviewPanelProps {
  aspectRatio: '9:16' | '1:1' | '16:9';
  template: TemplateItem | null;
  backgroundMediaUrl: string | null;
  backgroundMimeType: string | null;
  design: ProjectDesignConfig;
  showTranslation: boolean;
  ayahs: SyncCanonicalAyah[];
  timings: WordTimingEntry[];
  streamUrl: string | null;
  durationMs: number;
  onOpenFullscreen: () => void;
  onChangeDesign?: (patch: Partial<ProjectDesignConfig>) => void;
  isFullscreenModal?: boolean;
}

const THEME_ACCENTS: Record<ProjectDesignConfig['themeColor'], string> = {
  gold: '#D4AF6A',
  emerald: '#0D806A',
  teal: '#14B8A6',
  sapphire: '#3B82F6',
  ruby: '#E11D48',
  amethyst: '#8B5CF6',
};

function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function DesignLivePreviewPanel({
  aspectRatio,
  template,
  backgroundMediaUrl,
  backgroundMimeType,
  design,
  showTranslation,
  ayahs,
  timings,
  streamUrl,
  durationMs,
  onOpenFullscreen,
  onChangeDesign,
  isFullscreenModal,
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
    frameBorder: 'gold-thin' as const,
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
  const scene = useMemo(() => {
    const translations: Record<number, string> = {};
    for (const a of ayahs) if (a.translationText) translations[a.ayahNumber] = a.translationText;
    const visualDesign = isLayerVisible('vignette')
      ? design
      : { ...design, layout: { ...(design.layout ?? layout), vignetteIntensity: 0 } };
    return buildScene({
      design: visualDesign as unknown as Record<string, unknown>,
      words: timings.map((w) => ({ wordId: w.wordId, ayahNumber: w.ayahNumber, token: w.tokenCanonical, startMs: w.startMs, endMs: w.endMs })),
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
  }, [design, ayahs, timings, showTranslation, layerMap, audioDurationMs, durationMs]);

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

  const [selectedLayer, setSelectedLayer] = useState<string | null>(null);
  const gestureStart = useRef<{ fontSize?: number; scale?: number } | null>(null);

  function handleTransform(id: string, patch: LayerTransformPatch, phase: GesturePhase) {
    if (!onChangeDesign) return;
    if (phase === 'start') {
      gestureStart.current =
        id === 'arabic'
          ? { fontSize: scene.arabic.style.fontSize }
          : id === 'translation'
            ? { fontSize: scene.translation.style.fontSize }
            : id === 'ayahBadge'
              ? { scale: scene.ayahBadge.scale }
              : { scale: scene.elements.find((e) => `el:${e.id}` === id)?.scale ?? 1 };
      return;
    }
    if (phase === 'end') return;
    const start = gestureStart.current ?? {};
    const pos = (v: number) => Math.max(-20, Math.min(120, v));
    const fac = patch.scaleFactor ?? 1;
    const curLayout = (design.layout ?? layout) as NonNullable<ProjectDesignConfig['layout']>;
    const curTypo = (design.typography ?? typo) as NonNullable<ProjectDesignConfig['typography']>;
    if (id === 'arabic' || id === 'translation' || id === 'ayahBadge') {
      const key = id === 'ayahBadge' ? 'ayahBadge' : id;
      const nextLayout = { ...curLayout } as Record<string, unknown>;
      if (patch.x !== undefined) nextLayout[`${key}X`] = pos(patch.x);
      if (patch.y !== undefined) nextLayout[`${key}Y`] = pos(patch.y);
      const nextTypo = { ...curTypo } as Record<string, unknown>;
      if (patch.scaleFactor !== undefined) {
        if (id === 'arabic') nextTypo.arabicFontSize = Math.max(8, Math.min(160, Math.round((start.fontSize ?? 28) * fac * 2) / 2));
        if (id === 'translation') nextTypo.translationFontSize = Math.max(6, Math.min(90, Math.round((start.fontSize ?? 13) * fac * 2) / 2));
        if (id === 'ayahBadge') nextLayout.ayahBadgeScale = Math.max(0.2, Math.min(6, Number(((start.scale ?? 1) * fac).toFixed(2))));
      }
      if (patch.rotation !== undefined && id !== 'ayahBadge') nextTypo[`${id}Rotation`] = patch.rotation;
      if (patch.widthPct !== undefined && id !== 'ayahBadge') nextTypo[`${id}WidthPct`] = patch.widthPct;
      onChangeDesign({
        layout: nextLayout as ProjectDesignConfig['layout'],
        typography: nextTypo as ProjectDesignConfig['typography'],
      });
    } else if (id.startsWith('el:')) {
      const elId = id.slice(3);
      onChangeDesign({
        elements: (design.elements ?? []).map((el) =>
          el.id !== elId
            ? el
            : {
                ...el,
                ...(patch.x !== undefined ? { xPct: pos(patch.x) } : {}),
                ...(patch.y !== undefined ? { yPct: pos(patch.y) } : {}),
                ...(patch.scaleFactor !== undefined ? { scale: Math.max(0.05, Math.min(12, Number(((start.scale ?? 1) * fac).toFixed(2)))) } : {}),
                ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
              },
        ),
      });
    }
  }
  const specBg =
    typeof template?.spec?.backgroundColor === 'string'
      ? template.spec.backgroundColor
      : '#07111F';
  const defaultTemplateImage = getTemplatePreviewImage(template?.id, template?.category);

  const frameAspectClass = isFullscreenModal
    ? aspectRatio === '9:16'
      ? 'h-[80vh] max-h-[820px] aspect-[9/16]'
      : aspectRatio === '1:1'
        ? 'h-[76vh] max-h-[720px] aspect-square'
        : 'w-[86vw] max-w-[960px] aspect-video'
    : aspectRatio === '9:16'
      ? 'w-[268px] sm:w-[288px] aspect-[9/16]'
      : aspectRatio === '1:1'
        ? 'w-[300px] sm:w-[340px] aspect-square'
        : 'w-full max-w-[440px] aspect-video';

  function togglePlay() {
    const el = audioRef.current;
    if (!el || !streamUrl) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }

  return (
    <section
      aria-label="Live Video Preview"
      className={`flex flex-col items-center justify-center rounded-2xl border border-[#D4AF6A]/30 bg-[#0b1626] p-3 ${
        isFullscreenModal ? '' : 'lg:h-[560px]'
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
              <img
                src={design.presetBackgroundUrl || defaultTemplateImage}
                alt={template?.name ?? 'Template background'}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: bgFilter,
                }}
              />
            )
          )}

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
              showSafeZone={Boolean(layout.safeZoneGuides)}
            />
          </div>

          {/* Bottom Mini Player Bar */}
          <div className="absolute inset-x-0 bottom-0 z-20 flex w-full items-center justify-between gap-2 bg-[#07111F]/85 px-3 py-2 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={playing ? 'Pause preview' : 'Play preview'}
                disabled={!streamUrl}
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
        </div>
      </div>
    </section>
  );
}
