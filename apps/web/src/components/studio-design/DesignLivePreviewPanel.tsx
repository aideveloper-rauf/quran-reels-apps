import { useEffect, useMemo, useRef, useState } from 'react';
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
        >
          {/* Phone Dynamic Island / Speaker Notch (9:16 only) */}
          {aspectRatio === '9:16' && (
            <div
              aria-hidden="true"
              className="relative z-20 mt-2.5 flex h-4 w-20 items-center justify-center rounded-full bg-[#050a12] shadow-inner ring-1 ring-white/10"
            >
              <span className="h-1.5 w-8 rounded-full bg-[#1a2433]" />
            </div>
          )}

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
                  filter: layout.backgroundBlur ? `blur(${layout.backgroundBlur}px)` : undefined,
                }}
              />
            ) : (
              <img
                src={design.presetBackgroundUrl || defaultTemplateImage}
                alt={template?.name ?? 'Template background'}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: layout.backgroundBlur ? `blur(${layout.backgroundBlur}px)` : undefined,
                }}
              />
            )
          )}

          {/* Overlay / Vignette */}
          {isLayerVisible('vignette') && (
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle, rgba(7,17,31,${Math.max(0.15, layout.vignetteIntensity / 140)}) 20%, rgba(7,17,31,${Math.min(0.92, layout.vignetteIntensity / 100 + 0.25)}) 100%)`,
              }}
            />
          )}

          {/* Frame Border (22 styles) */}
          {layout.frameBorder !== 'none' && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-3 top-3 bottom-12 ${getFrameBorderClass(
                layout.frameBorder,
              )}`}
            />
          )}

          {/* Subtle Light Particles Overlay */}
          {design.particlesEnabled && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 opacity-45"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 20% 25%, rgba(212,175,106,0.45) 1px, transparent 1px), radial-gradient(circle at 75% 40%, rgba(255,255,255,0.4) 1px, transparent 1px), radial-gradient(circle at 40% 75%, rgba(212,175,106,0.35) 1.5px, transparent 1.5px), radial-gradient(circle at 85% 80%, rgba(255,255,255,0.35) 1px, transparent 1px)',
                backgroundSize: '120px 120px',
              }}
            />
          )}

          {/* Branding Logo & Watermark */}
          {(design.branding?.watermarkText || design.branding?.logoUrl) && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute z-20 flex items-center gap-1.5 rounded-md bg-black/45 px-2 py-1 text-[10px] font-semibold tracking-wide text-[#F5F1E8]/90 backdrop-blur-xs ${
                design.branding.watermarkPosition === 'top-left'
                  ? 'left-4 top-10'
                  : design.branding.watermarkPosition === 'top-right'
                    ? 'right-4 top-10'
                    : design.branding.watermarkPosition === 'bottom-left'
                      ? 'bottom-14 left-4'
                      : design.branding.watermarkPosition === 'bottom-right'
                        ? 'bottom-14 right-4'
                        : 'bottom-14 left-1/2 -translate-x-1/2'
              }`}
            >
              {design.branding.logoUrl && (
                <img
                  src={design.branding.logoUrl}
                  alt="Brand logo"
                  className="h-4 w-4 rounded-full object-cover"
                />
              )}
              {design.branding.watermarkText && <span>{design.branding.watermarkText}</span>}
            </div>
          )}

          {/* Reels Safe-Zone Guides */}
          {layout.safeZoneGuides && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-12 bottom-20 z-20 rounded-xl border border-dashed border-emerald-400/50"
            />
          )}

          {/* Interactive Draggable Canvas Layer */}
          <div
            ref={stageRef}
            onPointerMove={handleStagePointerMove}
            onPointerUp={() => {
              dragTargetRef.current = null;
            }}
            onPointerLeave={() => {
              dragTargetRef.current = null;
            }}
            className="relative z-10 h-full w-full select-none"
          >
            {/* Custom Islamic / Video Elements */}
            {(design.elements ?? [])
              .filter((el) => el.enabled)
              .map((el) => (
                <div
                  key={el.id}
                  onPointerDown={(e) => {
                    if (!onChangeDesign) return;
                    e.stopPropagation();
                    dragTargetRef.current = `el:${el.id}`;
                  }}
                  style={{
                    left: `${el.xPct}%`,
                    top: `${el.yPct}%`,
                    transform: `translate(-50%, -50%) scale(${el.scale})`,
                    opacity: el.opacity,
                    color: el.color,
                  }}
                  className={`absolute z-20 ${onChangeDesign ? 'cursor-grab active:cursor-grabbing' : ''}`}
                >
                  {el.type === 'bismillah_banner' && (
                    <span dir="rtl" className="font-arabic text-base drop-shadow">
                      بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                    </span>
                  )}
                  {el.type === 'surah_header' && (
                    <span className="rounded-full border border-current/40 bg-[#07111F]/70 px-3 py-0.5 text-[10px] font-semibold">
                      {activeAyah?.surahNameTransliteration ?? 'Surah'} • {activeAyah?.surahNumber ?? 1}
                    </span>
                  )}
                  {el.type === 'gold_divider' && (
                    <div className="h-px w-28 bg-gradient-to-r from-transparent via-current to-transparent" />
                  )}
                  {el.type === 'progress_bar' && (
                    <div className="h-1 w-36 overflow-hidden rounded-full bg-white/20">
                      <div
                        className="h-full bg-current"
                        style={{ width: `${Math.min(100, Math.round((currentTimeMs / Math.max(1, audioDurationMs, durationMs)) * 100))}%` }}
                      />
                    </div>
                  )}
                  {el.type === 'reciter_badge' && (
                    <span className="rounded-md bg-black/50 px-2 py-0.5 text-[9px] tracking-wide">
                      Verified Quran Recitation
                    </span>
                  )}
                  {el.type === 'crescent_stars' && <span className="text-lg">☪ ✦</span>}
                  {el.type === 'waveform_viz' && (
                    <div className="flex items-end gap-0.5">
                      {[10, 18, 12, 22, 14, 20, 9].map((h, idx) => (
                        <span
                          key={idx}
                          className="w-1 rounded-full bg-current"
                          style={{ height: `${h}px` }}
                        />
                      ))}
                    </div>
                  )}
                  {el.type === 'arch_frame' && (
                    <div className="h-44 w-32 rounded-t-full border border-current/40" />
                  )}
                </div>
              ))}

            {/* Draggable Ayah Number Badge */}
            {design.showAyahNumber && isLayerVisible('ayah_number') && activeAyah && (
              <div
                onPointerDown={(e) => {
                  if (!onChangeDesign) return;
                  e.stopPropagation();
                  dragTargetRef.current = 'ayahBadge';
                }}
                style={{
                  left: `${layout.ayahBadgeX}%`,
                  top: `${layout.ayahBadgeY}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute z-10 ${onChangeDesign ? 'cursor-grab active:cursor-grabbing' : ''}`}
              >
                <span
                  className="flex h-8 w-8 rotate-45 items-center justify-center rounded-md border text-xs font-bold shadow"
                  style={{
                    borderColor: typo.highlightColor || accentHex,
                    color: typo.highlightColor || accentHex,
                    backgroundColor: 'rgba(7,17,31,0.8)',
                  }}
                >
                  <span className="-rotate-45">{activeAyah.ayahNumber}</span>
                </span>
              </div>
            )}

            {/* Draggable Canonical Arabic Text */}
            <div
              onPointerDown={(e) => {
                if (!onChangeDesign) return;
                e.stopPropagation();
                dragTargetRef.current = 'arabic';
              }}
              style={{
                left: `${layout.arabicX}%`,
                top: `${layout.arabicY}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute z-10 w-[90%] px-3 text-center ${onChangeDesign ? 'cursor-grab active:cursor-grabbing' : ''}`}
            >
              {isLayerVisible('arabic') && activeAyah ? (
                <div
                  dir="rtl"
                  style={{
                    fontFamily: `'${typo.arabicFontFamily}', serif`,
                    fontSize: `${isFullscreenModal ? Math.round(typo.arabicFontSize * 1.15) : typo.arabicFontSize}px`,
                    lineHeight: typo.arabicLineHeight,
                    color: typo.arabicColor,
                    textShadow: typo.arabicShadow ? '0 2px 10px rgba(0,0,0,0.85)' : 'none',
                  }}
                  className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 ${
                    design.quranTextStyle === 'uthmani-bold' ? 'font-bold' : ''
                  }`}
                >
                  {activeAyah.words.map((w) => {
                    const hlHex = typo.highlightColor || accentHex;
                    const isWordActive =
                      design.autoWordHighlight &&
                      isLayerVisible('highlight') &&
                      activeTiming?.wordId === w.wordId;

                    const highlightStyle: React.CSSProperties = isWordActive
                      ? design.highlightEffect === 'fill'
                        ? { backgroundColor: hlHex, color: '#07111F' }
                        : design.highlightEffect === 'underline'
                          ? { borderBottom: `2px solid ${hlHex}`, color: hlHex }
                          : design.highlightEffect === 'box'
                            ? { border: `1px solid ${hlHex}`, backgroundColor: 'rgba(7,17,31,0.65)', color: hlHex }
                            : design.highlightEffect === 'fade'
                              ? { opacity: 1, color: hlHex }
                              : { color: hlHex, textShadow: `0 0 14px ${hlHex}` }
                      : {};

                    return (
                      <span
                        key={w.wordId}
                        className="rounded px-1 py-0.5 transition-all duration-150"
                        style={highlightStyle}
                      >
                        {w.tokenCanonical}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#AAB5C3]">No canonical verses loaded</p>
              )}
            </div>

            {/* Draggable Translation Text */}
            {showTranslation && isLayerVisible('translation') && activeAyah?.translationText && (
              <div
                onPointerDown={(e) => {
                  if (!onChangeDesign) return;
                  e.stopPropagation();
                  dragTargetRef.current = 'translation';
                }}
                style={{
                  left: `${layout.translationX}%`,
                  top: `${layout.translationY}%`,
                  transform: 'translate(-50%, -50%)',
                  fontSize: `${typo.translationFontSize}px`,
                  color: typo.translationColor,
                }}
                className={`absolute z-10 w-[88%] px-3 text-center leading-snug drop-shadow ${
                  onChangeDesign ? 'cursor-grab active:cursor-grabbing' : ''
                } ${design.translationStyle === 'italic-serif' ? 'italic font-serif' : ''}`}
              >
                {activeAyah.translationText}
              </div>
            )}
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
