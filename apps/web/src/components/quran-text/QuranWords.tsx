/** Words of the Quran in the reader's typeface: as text, or as the drawings of the Madinah Mushaf (mushafFont.ts). */
import { Fragment, memo, type CSSProperties, type ReactNode } from 'react';
import type { QuranAyah } from '@quran-reels/shared-types';
import { useAyahGlyphs, useWordGlyph, type Glyph } from './mushafFont.ts';

type Word = QuranAyah['words'][number];

/** The drawing is a picture of the word; the word itself stays in the page for screen readers and copying. */
function Drawn({ glyph, children }: { glyph: Glyph; children: ReactNode }) {
  return (
    <span className="q-glyph" data-g={glyph.g} style={{ fontFamily: `'${glyph.family}'` } as CSSProperties}>
      <span>{children}</span>
    </span>
  );
}

export const QWord = memo(function QWord({ w }: { w: Word }) {
  const { ref, glyph } = useWordGlyph(w.id);
  return glyph ? <Drawn glyph={glyph}>{w.tokenCanonical}</Drawn> : <span ref={ref} className="q-word">{w.tokenCanonical}</span>;
});

export function QWords({ words }: { words: Word[] }) {
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={w.id}>
          {i > 0 && ' '}
          <QWord w={w} />
        </Fragment>
      ))}
    </>
  );
}

/** A whole ayah that is only shown: `text` is our verified text of it, without the opening Bismillah. */
export function QAyah({ surah, ayah, text, always }: { surah: number; ayah: number; text: string; always?: boolean }) {
  const { ref, glyph } = useAyahGlyphs(surah, ayah, 'words', always);
  return glyph && text ? <Drawn glyph={glyph}>{text}</Drawn> : <span ref={ref}>{text}</span>;
}

/** An ayah's words with its number held to the last of them, so a line never opens with the number alone. */
export function WithEnd({ words, children }: { words: ReactNode[]; children: ReactNode }) {
  return (
    <>
      {words.slice(0, -1)}
      <span className="whitespace-nowrap">
        {words.slice(-1)}
        {children}
      </span>
    </>
  );
}

const arabic = (n: number) => n.toLocaleString('ar-EG', { useGrouping: false });

/** The ayah's number, straight after its last word (no space before it in the caller): it never stands alone on a line. */
export function AyahEnd({ surah, ayah, className = 'text-[#E9C46A]' }: { surah: number; ayah: number; className?: string }) {
  const { ref, glyph } = useAyahGlyphs(surah, ayah, 'end');
  return (
    <span className={`whitespace-nowrap ${className}`}>
      {'\u00A0'}
      {glyph ? (
        <Drawn glyph={glyph}>{arabic(ayah)}</Drawn>
      ) : (
        // Drawn, not written with the sign U+06DD: Safari puts the number beside that sign, not inside it.
        <span ref={ref} className="q-sign relative inline-flex h-[1.3em] w-[1.3em] items-center justify-center align-middle leading-none">
          <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <rect x="7.5" y="7.5" width="25" height="25" rx="2" />
            <rect x="7.5" y="7.5" width="25" height="25" rx="2" transform="rotate(45 20 20)" />
          </svg>
          <span className={`relative font-sans font-bold ${ayah > 99 ? 'text-[0.38em]' : 'text-[0.5em]'}`}>{arabic(ayah)}</span>
        </span>
      )}
    </span>
  );
}
