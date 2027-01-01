/** The video itself: touch a text to choose it, move it with one finger, resize and turn with two. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { filterCss, unitPx } from '@quran-reels/scene';
import { applyDesignTransform, gestureStartFor, type GestureStart } from '../../scene/designLayers.ts';
import { BackgroundMedia } from '../../scene/BackgroundMedia.tsx';
import { SceneCanvas, type GesturePhase, type LayerTransformPatch } from '../../scene/SceneCanvas.tsx';
import { StageMedia, useMediaUrls, wakeVideos } from '../../scene/StageMedia.tsx';
import { videoPoster } from '../../studio-design/backgroundVideos.ts';
import { templateBackground, templateImage } from '../../studio-design/templateDefaults.ts';
import { layoutOf } from './design.ts';
import { useTime, type Player } from './player.ts';
import { useRotated } from './stage.tsx';
import type { Editor } from './useEditor.ts';

interface Props {
  ed: Editor;
  player: Player;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  /** Only to look at: no handles. */
  plain?: boolean;
  /** Something laid exactly over the video (drawing). */
  over?: (size: { width: number; height: number }) => ReactNode;
}
export function VideoStage({ ed, player, selected = null, onSelect = () => undefined, plain = false, over }: Props) {
  const t = useTime(player);
  const rotated = useRotated();
  const root = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [isVideo, setIsVideo] = useState<boolean | null>(null);
  const start = useRef<GestureStart>({});
  const gesture = useRef(0);
  const scene = ed.scene!;
  const snap = ed.snap!;
  useEffect(() => {
    const el = root.current!;
    const set = () => setRoom({ w: el.offsetWidth, h: el.offsetHeight });
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    // Before the button's own work, so that Play finds the videos ready.
    const tap = () => root.current && wakeVideos(root.current);
    document.addEventListener('click', tap, true);
    return () => document.removeEventListener('click', tap, true);
  }, []);
  const mediaId = snap.backgroundMediaId;
  const own = useMediaUrls(ed.token, mediaId ? [mediaId] : []);
  const { mediaKind } = ed;
  useEffect(() => {
    setIsVideo(null);
    if (!mediaId) return;
    let alive = true;
    void mediaKind(mediaId).then((k) => alive && setIsVideo(k === 'video'));
    return () => {
      alive = false;
    };
  }, [mediaId, mediaKind]);

  const [a, b] = ed.project!.settings.aspectRatio.split(':').map(Number);
  const pad = plain ? 0 : 8;
  const scale = Math.max(0, Math.min((room.w - pad) / a, (room.h - pad) / b));
  const w = Math.floor(a * scale);
  const h = Math.floor(b * scale);

  const transform = (id: string, patch: LayerTransformPatch, phase: GesturePhase) => {
    if (phase === 'start') {
      player.pause();
      start.current = gestureStartFor(scene, id);
      gesture.current += 1;
      return;
    }
    if (phase !== 'move') return;
    const key = `move${gesture.current}`;
    if (!id.startsWith('clip:')) {
      // Arabic and translation in one card are resized together.
      const both = id === 'arabic' && scene.textBlock === 'card' && patch.scaleFactor !== undefined;
      ed.design((d) => {
        const p = applyDesignTransform(d, id, patch, start.current);
        return both && start.current.otherSize ? { ...p, typography: { ...p.typography!, translationFontSize: Math.max(6, Math.round(start.current.otherSize * patch.scaleFactor! * 2) / 2) } } : p;
      }, key);
      return;
    }
    ed.change(
      (s) => ({
        clips: s.clips.map((c) =>
          `clip:${c.id}` !== id
            ? c
            : {
                ...c,
                properties: {
                  ...c.properties,
                  ...(patch.x !== undefined ? { xPct: patch.x } : {}),
                  ...(patch.y !== undefined ? { yPct: patch.y } : {}),
                  ...(patch.scaleFactor !== undefined ? { fontSize: Math.max(6, Math.min(120, Math.round((start.current.fontSize ?? 16) * patch.scaleFactor))) } : {}),
                  ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
                  ...(patch.widthPct !== undefined ? { widthPct: patch.widthPct } : {}),
                },
              },
        ),
      }),
      key,
    );
  };

  const template = ed.templates.find((x) => x.id === snap.templateId) ?? null;
  const preset = snap.design.presetBackgroundUrl;
  const filter = filterCss(scene.filter, scene.backgroundBlur * unitPx(w || 1, h || 1));
  const url = mediaId ? own[mediaId] : undefined;
  const one = useMemo(() => {
    const cls = 'absolute inset-0 h-full w-full object-cover';
    if (mediaId) return url && isVideo !== null ? isVideo ? <video src={url} autoPlay loop muted playsInline className={cls} style={{ filter }} /> : <img src={url} alt="" className={cls} style={{ filter }} /> : null;
    if (preset?.includes('gradient(')) return <div className={cls} style={{ background: preset, filter }} />;
    return <BackgroundMedia src={preset || templateBackground(template)} poster={videoPoster(preset) ?? templateImage(template)} fallback={templateImage(template)} className={cls} style={{ filter }} />;
  }, [mediaId, url, isVideo, preset, template, filter]);

  return (
    <div ref={root} className="absolute inset-0 flex items-center justify-center">
      {w > 0 && (
        <div className="relative" style={{ width: w, height: h }}>
          <SceneCanvas
            scene={scene}
            timeMs={t}
            width={w}
            height={h}
            background={
              <StageMedia scene={scene} urls={ed.mediaUrls} timeMs={t} playing={player.playing} width={w} height={h}>
                {one}
              </StageMedia>
            }
            interactive={!plain && !over}
            selectedId={plain || over || (selected && /^(snd|bg|cue):/.test(selected)) ? null : selected}
            onSelect={onSelect}
            onTransform={transform}
            showSafeZone={!plain && layoutOf(snap.design).safeZoneGuides}
            rotated={rotated}
            touch
          />
          {over?.({ width: w, height: h })}
        </div>
      )}
    </div>
  );
}
