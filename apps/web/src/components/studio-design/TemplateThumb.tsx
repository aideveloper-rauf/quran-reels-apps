/**
 * A template's card picture. For a video template it carries a "Video" badge and plays the small
 * preview while the pointer is over the card (the video loads only then).
 */
import { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import type { TemplateItem } from '@quran-reels/shared-types';
import { templatePreviewVideo, templateThumb } from './templateDefaults.ts';

type TemplateLike = Pick<TemplateItem, 'id' | 'category' | 'aspectRatio' | 'spec'>;

export function TemplateThumb({ template, className = 'h-full w-full object-cover', badge = true, badgeAt = 'bottom-2 right-2' }: { template: TemplateLike; className?: string; badge?: boolean; badgeAt?: string }) {
  const video = templatePreviewVideo(template);
  const [hover, setHover] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  // Listen on the picture's box: shading and buttons drawn over the picture would hide the pointer from it.
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box || !video) return;
    const on = () => setHover(true);
    const off = () => setHover(false);
    box.addEventListener('pointerenter', on);
    box.addEventListener('pointerleave', off);
    return () => {
      box.removeEventListener('pointerenter', on);
      box.removeEventListener('pointerleave', off);
    };
  }, [video]);
  return (
    <span ref={ref} className="absolute inset-0 block">
      <img src={templateThumb(template)} alt="" loading="lazy" className={className} />
      {video && hover && <video src={video} autoPlay loop muted playsInline aria-hidden="true" className={`absolute inset-0 ${className}`} />}
      {video && badge && (
        <span className={`pointer-events-none absolute ${badgeAt} z-[1] inline-flex items-center gap-1 rounded-full bg-[#0D806A]/90 px-2 py-0.5 text-[10px] font-bold text-white shadow`}>
          <Film className="h-3 w-3" aria-hidden="true" /> Video
        </span>
      )}
    </span>
  );
}

export const hasVideo = (t: TemplateLike) => Boolean(templatePreviewVideo(t));
