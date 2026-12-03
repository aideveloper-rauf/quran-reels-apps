export interface AssWordInput {
  ayahNumber: number;
  wordPosition: number;
  tokenCanonical: string;
  startMs: number;
  endMs: number;
}

export interface AssTemplateStyle {
  arabicFont: string;
  arabicFontSize: number;
  arabicColorAss: string;
  highlightColorAss: string;
  safeMarginPx: number;
  playResX?: number;
  playResY?: number;
  marginV?: number;
}

function formatAssTime(ms: number): string {
  const totalCs = Math.max(0, Math.floor(ms / 10));
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = totalMin % 60;
  const hr = Math.floor(totalMin / 60);
  return `${hr}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

/**
 * Generates an ASS subtitle file for deterministic FFmpeg rendering with
 * word-by-word karaoke highlighting (\kf) using canonical Arabic tokens verbatim.
 */
export function generateQuranAssScript(
  words: AssWordInput[],
  style: AssTemplateStyle,
): string {
  const playResX = style.playResX ?? 1080;
  const playResY = style.playResY ?? 1920;
  const marginV = style.marginV ?? 160;
  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${playResX}`,
    `PlayResY: ${playResY}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: QuranArabic,${style.arabicFont},${style.arabicFontSize},${style.highlightColorAss},${style.arabicColorAss},&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,1,5,${style.safeMarginPx},${style.safeMarginPx},${marginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  // Group words by Ayah so each Ayah displays as a clean, synchronized line
  const byAyah = new Map<number, AssWordInput[]>();
  for (const w of words) {
    const list = byAyah.get(w.ayahNumber) ?? [];
    list.push(w);
    byAyah.set(w.ayahNumber, list);
  }

  const events: string[] = [];
  for (const [, ayahWords] of byAyah) {
    if (ayahWords.length === 0) continue;
    const lineStart = ayahWords[0].startMs;
    const lineEnd = ayahWords[ayahWords.length - 1].endMs;

    const karaokeSegments = ayahWords.map((w) => {
      const durCs = Math.max(1, Math.round((w.endMs - w.startMs) / 10));
      return `{\\kf${durCs}}${w.tokenCanonical}`;
    });

    events.push(
      `Dialogue: 0,${formatAssTime(lineStart)},${formatAssTime(lineEnd)},QuranArabic,,0,0,0,,${karaokeSegments.join(' ')}`,
    );
  }

  return [...header, ...events, ''].join('\n');
}
