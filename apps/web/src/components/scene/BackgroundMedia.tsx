/** A background that is either a looping silent video (our .mp4 backgrounds) or a picture. */
import type { CSSProperties } from 'react';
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
    return <video key={src} src={src} poster={poster} autoPlay loop muted playsInline preload="auto" aria-hidden="true" className={className} style={style} />;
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
