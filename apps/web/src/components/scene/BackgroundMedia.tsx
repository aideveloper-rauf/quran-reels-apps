/**
 * A looping silent video. Until it really plays only its picture is shown: an iPhone that refuses to
 * start it (Low Power Mode) would otherwise draw a big play button over it.
 */
function LoopVideo({ src, poster, className, style }: { src: string; poster?: string; className?: string; style?: CSSProperties }) {
  const [on, setOn] = useState(false);
  return (
    <>
      {poster && !on && <img src={poster} alt="" aria-hidden="true" className={className} style={style} />}
      <video src={src} poster={poster} autoPlay loop muted playsInline preload="auto" aria-hidden="true" onPlaying={() => setOn(true)} className={className} style={poster && !on ? { ...style, position: 'absolute', opacity: 0, pointerEvents: 'none' } : style} />
    </>
  );
}

/** A background that is either a looping silent video (our .mp4 backgrounds) or a picture. */
import { useState, type CSSProperties } from 'react';
import { isVideoUrl } from '../studio-design/templateDefaults.ts';

export function BackgroundMedia({
  src,
  poster,
  fallback,
  alt = '',
  className = 'h-full w-full object-cover',
  style,
}: {
  src: string;
  poster?: string;
  /** Picture to show when a picture fails to load. */
  fallback?: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}) {
  if (isVideoUrl(src)) {
    return <LoopVideo key={src} src={src} poster={poster} className={className} style={style} />;
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      onError={
        fallback
          ? (e) => {
              if (!e.currentTarget.src.endsWith(fallback)) e.currentTarget.src = fallback;
            }
          : undefined
      }
    />
  );
}
