/**
 * Everything that moves below the texts: background clips with their transitions, a moving effect,
 * the dark edges, and videos laid over the picture. It reads the same timing as the video maker.
 */
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { clipSpans, clipStates, elementBoxAt, filterCss, moveAt, renderSceneShade, stagePanes, unitPx, type ClipState, type Scene } from '@quran-reels/scene';
import { api } from '../../services/api.ts';
import { BACKGROUND_VIDEOS, videoPoster } from '../studio-design/backgroundVideos.ts';

/* ── Addresses of uploaded files ── */

const known = new Map<string, { url: string; until: number }>();
/** Remembers a file that was just uploaded or read, so it shows without asking the server. */
export const rememberMedia = (id: string, url: string) => known.set(id, { url, until: Date.now() + 5 * 3600_000 });
export async function mediaUrl(token: string, id: string): Promise<string> {
  const k = known.get(id);
  if (k && k.until > Date.now()) return k.url;
  const { streamUrl, expiresAt } = await api.getMediaStreamUrl(token, id);
  known.set(id, { url: streamUrl, until: new Date(expiresAt).getTime() - 10 * 60_000 });
  return streamUrl;
}
/** Addresses for these media ids, filled in as they arrive. */
export function useMediaUrls(token: string, ids: string[]): Record<string, string> {
  const key = [...new Set(ids)].sort().join(' ');
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    for (const id of key ? key.split(' ') : [])
      mediaUrl(token, id)
        .then((url) => alive && setUrls((u) => (u[id] === url ? u : { ...u, [id]: url })))
        .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [token, key]);
  return urls;
}
/** Every uploaded file a design uses. */
export function designMediaIds(d: { elements?: Array<{ mediaId?: string }>; clips?: { items: Array<{ mediaId?: string }> } | null; audio?: { tracks?: Array<{ mediaId?: string }> } } | null | undefined): string[] {
  return [...(d?.elements ?? []), ...(d?.clips?.items ?? []), ...(d?.audio?.tracks ?? [])].flatMap((x) => (x.mediaId ? [x.mediaId] : []));
}
/** Our own moving backgrounds have a small version for the editor. */
const small = (url: string) => BACKGROUND_VIDEOS.find((v) => v.videoUrl === url)?.previewUrl ?? url;
export const clipSrc = (c: { url?: string; mediaId?: string }, urls: Record<string, string>): string | undefined => (c.mediaId ? urls[c.mediaId] : c.url && small(c.url));

/* ── A silent video that follows the editor's clock ── */

/**
 * An iPhone in Low Power Mode starts a video only from a tap. Every tap in the editor therefore
 * starts the silent videos that could not start alone, and makes the others ready for Play.
 */
const ready = new WeakSet<HTMLVideoElement>();
export function wakeVideos(root: ParentNode) {
  for (const v of root.querySelectorAll('video')) {
    if (!v.muted || v.controls || !v.paused) continue;
    if (v.autoplay) void v.play().catch(() => undefined);
    else if (!ready.has(v))
      void v
        .play()
        .then(() => {
          ready.add(v);
          if (v.dataset.on !== '1') v.pause();
        })
        .catch(() => undefined);
  }
}

const SyncVideo = memo(function SyncVideo({ src, poster, at, playing, speed = 1, className, style }: { src: string; /** Shown while the video loads, instead of black. */ poster?: string; at: number; playing: boolean; speed?: number; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  /** The phone did not let it play: it is then moved picture by picture with the clock. */
  const refused = useRef(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.playbackRate = speed;
    refused.current = false;
    if (playing)
      void v.play().catch((e: Error) => {
        refused.current = e.name === 'NotAllowedError';
      });
    else v.pause();
  }, [playing, speed, src]);
  useEffect(() => {
    const v = ref.current;
    if (!v || v.readyState < 1) return;
    const len = v.duration;
    const want = Number.isFinite(len) && len > 0 ? (at / 1000) % len : at / 1000;
    let off = Math.abs(v.currentTime - want);
    if (Number.isFinite(len)) off = Math.min(off, Math.abs(len - off));
    // While playing it only has to stay close; while still, the exact picture counts.
    if (off > (playing && !(refused.current && v.paused) ? 0.45 : 0.04) && !v.seeking) v.currentTime = want;
  }, [at, playing]);
  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      data-on={playing ? '1' : '0'}
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      className={className}
      style={style}
      onLoadedMetadata={(e) => {
        const v = e.currentTarget;
        v.currentTime = v.duration > 0 ? (at / 1000) % v.duration : 0;
        if (playing) void v.play().catch(() => undefined);
      }}
    />
  );
});

const FILL = 'absolute inset-0 h-full w-full object-cover';

function Clip({ s, src, playing }: { s: ClipState; src: string | undefined; playing: boolean }) {
  const m = moveAt(s.clip.move, s.localMs / Math.max(1, s.lengthMs));
  const style = { transform: m.scale !== 1 || m.x ? `scale(${m.scale.toFixed(4)}) translateX(${(m.x * 100).toFixed(3)}%)` : undefined };
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ opacity: s.opacity, transform: s.shift ? `translateX(${(s.shift * 100).toFixed(2)}%)` : undefined }}>
      {!src ? null : s.clip.kind === 'video' ? <SyncVideo src={src} poster={videoPoster(s.clip.url) ?? undefined} at={(s.clip.trimMs ?? 0) + s.localMs * (s.clip.speed ?? 1)} speed={s.clip.speed ?? 1} playing={playing && s.opacity > 0} className={FILL} style={style} /> : <img src={src} alt="" draggable={false} className={FILL} style={style} />}
    </div>
  );
}

export function StageMedia({ scene, urls, timeMs, playing, width, height, children }: { scene: Scene; urls: Record<string, string>; timeMs: number; playing: boolean; width: number; height: number; /** The one background, used when there are no clips. */ children?: ReactNode }) {
  const u = unitPx(width, height);
  const stage = scene.stage;
  const filter = filterCss(scene.filter, scene.backgroundBlur * u);
  const panes = useMemo(() => (stage ? stagePanes(stage.layout, width > height) : []), [stage, width, height]);
  const shade = useMemo(() => (scene.videoOverlays.length ? renderSceneShade(scene, { width, height }) : ''), [scene, width, height]);
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ isolation: 'isolate' }}>
      {stage ? (
        <div className="absolute inset-0" style={{ filter }}>
          {panes.map((p, i) => {
            const states = clipStates(stage, i, timeMs, scene.durationMs);
            const spans = clipSpans(stage, i, scene.durationMs);
            // The next clip is already loaded, out of sight, so that the change does not flash.
            const next = spans.find((x) => x.startMs > timeMs && x.startMs - timeMs < 2500 && !states.some((s) => s.clip === x.clip));
            const all: ClipState[] = [...(next ? [{ clip: next.clip, opacity: 0, shift: 0, localMs: 0, lengthMs: next.endMs - next.startMs }] : []), ...states];
            return (
              <div key={i} className="absolute overflow-hidden" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, height: `${p.h * 100}%`, background: !spans.length ? '#091624' : stage.transition === 'white' ? '#fff' : '#000' }}>
                {all.map((s) => (
                  <Clip key={s.clip.id} s={s} src={clipSrc(s.clip, urls)} playing={playing} />
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        children
      )}
      {scene.fx && <video key={scene.fx.id} src={scene.fx.url} autoPlay loop muted playsInline aria-hidden="true" className={FILL} style={{ mixBlendMode: 'screen', opacity: scene.fx.strength }} />}
      {shade && <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: shade }} />}
      {scene.videoOverlays.map((e) => {
        const b = elementBoxAt(e, timeMs, scene.durationMs);
        const src = e.media && clipSrc(e.media, urls);
        if (!b || !src || !e.media) return null;
        const w = b.width * u;
        return (
          <div key={e.id} className="absolute overflow-hidden" style={{ left: `${b.x}%`, top: `${b.y}%`, width: w, height: b.height * u, opacity: b.opacity, transform: `translate(-50%,-50%) rotate(${b.rotation}deg)${e.flipX ? ' scaleX(-1)' : ''}`, borderRadius: e.media.shape === 'circle' ? '50%' : e.media.shape === 'rounded' ? w * 0.06 : 0 }}>
            <SyncVideo src={src} at={e.media.trimMs + timeMs - (e.startMs ?? 0)} playing={playing} className={FILL} />
          </div>
        );
      })}
    </div>
  );
}
