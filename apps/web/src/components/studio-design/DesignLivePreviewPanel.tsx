import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type {
  ProjectDesignConfig,
  SyncCanonicalAyah,
  TemplateItem,
  WordTimingEntry,
} from '@quran-reels/shared-types';
import { getTemplatePreviewImage } from './templateVisuals.ts';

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
}: DesignLivePreviewPanelProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [audioDurationMs, setAudioDurationMs] = useState(durationMs);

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

  const frameAspectClass =
    aspectRatio === '9:16'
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
      className="flex flex-col items-center justify-center rounded-2xl border border-[#D4AF6A]/30 bg-[#0b1626] p-3 lg:h-[560px]"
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
        className={`relative flex flex-col overflow-hidden bg-[#040a14] shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-all ${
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

          {/* Template Visual Image Backdrop when no custom media */}
          {isLayerVisible('background') && !backgroundMediaUrl && (
            <img
              src={defaultTemplateImage}
              alt={template?.name ?? 'Template background'}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {/* Overlay / Vignette */}
          {isLayerVisible('vignette') && (
            <div
              aria-hidden="true"
              className={`absolute inset-0 ${
                design.cinematicEffects
                  ? 'bg-gradient-to-b from-[#07111F]/65 via-[#07111F]/35 to-[#07111F]/85'
                  : 'bg-[#07111F]/50'
              }`}
            />
          )}

          {/* Subtle Islamic Arch Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 top-3 bottom-12 rounded-t-full border border-[#D4AF6A]/25"
          />

          {/* Top Ayah Number Badge */}
          <div className="relative z-10 flex w-full flex-col items-center pt-3">
            {design.showAyahNumber && isLayerVisible('ayah_number') && activeAyah && (
              <span
                className="flex h-8 w-8 rotate-45 items-center justify-center rounded-md border text-xs font-bold shadow"
                style={{
                  borderColor: accentHex,
                  color: accentHex,
                  backgroundColor: 'rgba(7,17,31,0.8)',
                }}
              >
                <span className="-rotate-45">{activeAyah.ayahNumber}</span>
              </span>
            )}
          </div>

          {/* Center Canonical Arabic + Translation */}
          <div className="relative z-10 flex w-full flex-col items-center px-4 text-center">
            {isLayerVisible('arabic') && activeAyah ? (
              <div
                dir="rtl"
                className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 font-arabic leading-relaxed text-[#F5F1E8] drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] ${
                  design.quranTextStyle === 'uthmani-bold'
                    ? 'text-xl font-bold sm:text-2xl'
                    : 'text-xl sm:text-2xl'
                }`}
              >
                {activeAyah.words.map((w) => {
                  const isWordActive =
                    design.autoWordHighlight &&
                    isLayerVisible('highlight') &&
                    activeTiming?.wordId === w.wordId;

                  const highlightStyle: React.CSSProperties = isWordActive
                    ? design.highlightEffect === 'fill'
                      ? { backgroundColor: accentHex, color: '#07111F' }
                      : design.highlightEffect === 'underline'
                        ? { borderBottom: `2px solid ${accentHex}`, color: accentHex }
                        : design.highlightEffect === 'box'
                          ? { border: `1px solid ${accentHex}`, backgroundColor: 'rgba(7,17,31,0.65)', color: accentHex }
                          : design.highlightEffect === 'fade'
                            ? { opacity: 1, color: accentHex }
                            : { color: accentHex, textShadow: `0 0 14px ${accentHex}` }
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

            {isLayerVisible('divider') && (
              <div
                aria-hidden="true"
                className="my-3 h-px w-24 opacity-70"
                style={{ backgroundColor: accentHex }}
              />
            )}

            {showTranslation &&
              isLayerVisible('translation') &&
              activeAyah?.translationText && (
                <p
                  className={`max-w-[92%] text-xs text-[#F5F1E8]/95 drop-shadow ${
                    design.translationStyle === 'italic-serif'
                      ? 'italic'
                      : design.translationStyle === 'minimal-subtle'
                        ? 'text-[11px] text-[#AAB5C3]'
                        : ''
                  }`}
                >
                  {activeAyah.translationText}
                </p>
              )}
          </div>

          {/* Bottom Mini Player Bar */}
          <div className="relative z-10 flex w-full items-center justify-between gap-2 bg-[#07111F]/85 px-3 py-2 backdrop-blur-sm">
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
