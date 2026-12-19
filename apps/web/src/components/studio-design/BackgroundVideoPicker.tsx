/**
 * Choosing a background: "Images | Videos" switch and the grid of our moving backgrounds.
 * A tile plays its small preview while the pointer is over it; the chosen video loops behind the text
 * in the preview and in the finished video.
 */
import { useState } from 'react';
import { Check, Film, Image as ImageIcon } from 'lucide-react';
import { BACKGROUND_VIDEOS, type BackgroundVideo } from './backgroundVideos.ts';

export type BackgroundKind = 'image' | 'video';

/** Stills of the video scenes, offered with the pictures. */
export const VIDEO_STILLS = BACKGROUND_VIDEOS.map((v) => ({ id: `${v.id}-still`, name: v.name, category: v.category, imageUrl: v.poster.replace('/s/', '/') }));

export function KindSwitch({ value, onChange, size = 'sm' }: { value: BackgroundKind; onChange: (k: BackgroundKind) => void; size?: 'sm' | 'lg' }) {
  const pad = size === 'lg' ? 'h-11 px-4 text-[15px]' : 'h-8 px-3 text-[12px]';
  return (
    <div role="radiogroup" aria-label="Background type" className="inline-flex rounded-xl border border-white/15 bg-[#07111F] p-0.5">
      {(
        [
          ['image', 'Images', ImageIcon],
          ['video', 'Videos', Film],
        ] as const
      ).map(([k, label, Icon]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          onClick={() => onChange(k)}
          className={`inline-flex items-center gap-1.5 rounded-lg font-semibold ${pad} ${value === k ? 'bg-[#0D806A] text-white' : 'text-[#AAB5C3] hover:text-white'}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" /> {label}
        </button>
      ))}
    </div>
  );
}

function Tile({ v, on, onPick, tall }: { v: BackgroundVideo; on: boolean; onPick: () => void; tall: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onPick}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      aria-pressed={on}
      title={`${v.name}: ${v.credit.author}, ${v.credit.license}, Wikimedia Commons`}
      className={`group relative overflow-hidden rounded-xl border text-left transition ${tall ? 'aspect-[9/14]' : 'aspect-video'} ${on ? 'border-[#D4AF6A] ring-2 ring-[#D4AF6A]/40' : 'border-white/15 hover:border-[#D4AF6A]/60'}`}
    >
      <img src={v.poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      {hover && <video src={v.previewUrl} autoPlay loop muted playsInline aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />}
      <span className="pointer-events-none absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white">
        <Film className="h-2.5 w-2.5" aria-hidden="true" /> Video
      </span>
      {on && <Check className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-[#0D806A] p-0.5 text-white" aria-hidden="true" />}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2">
        <span className="block truncate text-[11px] font-semibold text-[#F5F1E8]">{v.name}</span>
        <span className="block text-[9px] text-[#D4AF6A]">{v.category}</span>
      </span>
    </button>
  );
}

export function BackgroundVideoPicker({ selected, onPick, gridClass = 'grid grid-cols-2 gap-2.5 sm:grid-cols-4', tall = true }: { selected: string | null | undefined; onPick: (url: string) => void; gridClass?: string; tall?: boolean }) {
  const [cat, setCat] = useState<'All' | BackgroundVideo['category']>('All');
  const list = BACKGROUND_VIDEOS.filter((v) => cat === 'All' || v.category === cat);
  const chosen = BACKGROUND_VIDEOS.find((v) => v.videoUrl === selected);
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-1.5">
        {(['All', 'Sky', 'Sunset', 'Water', 'Nature'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${cat === c ? 'border border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]' : 'border border-white/10 bg-[#07111F] text-[#AAB5C3]'}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className={gridClass}>
        {list.map((v) => (
          <Tile key={v.id} v={v} tall={tall} on={selected === v.videoUrl} onPick={() => onPick(v.videoUrl)} />
        ))}
      </div>
      {chosen ? (
        <VideoCredit url={chosen.videoUrl} credit={chosen.credit} />
      ) : (
        <p className="text-[10.5px] text-[#8A97AA]">Moving backgrounds from Wikimedia Commons (public domain and CC BY).</p>
      )}
    </div>
  );
}

/** Who made a background video; CC BY videos must be credited when the reel is shared. */
export function VideoCredit({ url, credit }: { url: string | null | undefined; credit: unknown }) {
  const c = credit as { author?: string; license?: string; source?: string } | undefined;
  if (!url || !c?.author) return null;
  const by = /^CC BY/i.test(c.license ?? '');
  return (
    <p className="mt-1 px-1 text-[10.5px] leading-snug text-[#8A97AA]">
      Video:{' '}
      {c.source?.startsWith('https://commons.wikimedia.org/') ? (
        <a href={c.source} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-white">
          {c.author}
        </a>
      ) : (
        c.author
      )}
      , {c.license}, Wikimedia Commons{by ? '. Please keep this credit when you share the reel.' : '.'}
    </p>
  );
}
