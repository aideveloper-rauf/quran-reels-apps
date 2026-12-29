/**
 * Gold filigree in the corners of a framed card. The picture is drawn for the TOP RIGHT corner, so the others are mirrored
 * from it, by side of the screen and not by reading direction. The card needs `relative overflow-hidden` and its own border.
 */
import corner from '../../assets/dua-corner.webp';

const TOP = ['right-0 top-0', 'left-0 top-0 -scale-x-100'];
const BOTTOM = ['bottom-0 right-0 -scale-y-100', 'bottom-0 left-0 -scale-100'];

export function OrnateCorners({ bottom = false, className = 'w-12' }: { bottom?: boolean; className?: string }) {
  return (
    <>
      {[...TOP, ...(bottom ? BOTTOM : [])].map((at) => (
        <img key={at} src={corner} alt="" aria-hidden="true" className={`pointer-events-none absolute ${at} ${className}`} />
      ))}
    </>
  );
}
