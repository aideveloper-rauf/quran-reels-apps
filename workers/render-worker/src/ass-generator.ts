export interface AssWordInput {
  ayahNumber: number;
  wordPosition: number;
  tokenCanonical: string;
  startMs: number;
  endMs: number;
}

export interface AssOverlayItem {
  startMs: number;
  endMs: number;
  text: string;
  xPct: number;
  yPct: number;
  fontSizePx?: number;
  colorAss?: string;
  isArabic?: boolean;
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
  arabicXPct?: number;
  arabicYPct?: number;
  arabicBold?: boolean;
  overlays?: AssOverlayItem[];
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
  const arabicX = Math.round(((style.arabicXPct ?? 50) / 100) * playResX);
  const arabicY = Math.round(((style.arabicYPct ?? 46) / 100) * playResY);
  const transFontSize = Math.max(24, Math.round(style.arabicFontSize * 0.45));
  const boldFlag = style.arabicBold ? -1 : 0;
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
    `Style: QuranArabic,${style.arabicFont},${style.arabicFontSize},${style.highlightColorAss},${style.arabicColorAss},&H00000000,&H80000000,${boldFlag},0,0,0,100,100,0,0,1,3,2,5,${style.safeMarginPx},${style.safeMarginPx},${marginV},178`,
    `Style: QuranOverlay,Arial,${transFontSize},&H00E6DCD5,&H00E6DCD5,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,2,1,5,${style.safeMarginPx},${style.safeMarginPx},80,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  // Group words by Ayah so each Ayah displays as a clean, synchronized block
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

    // Insert balanced line breaks (\N) every 4 words when Ayah has > 4 words
    const parts: string[] = [];
    ayahWords.forEach((w, idx) => {
      const durCs = Math.max(1, Math.round((w.endMs - w.startMs) / 10));
      const seg = `{\\kf${durCs}}${w.tokenCanonical}`;
      if (idx > 0 && idx % 4 === 0 && ayahWords.length > 4) {
        parts.push(`\\N\u200F${seg}`);
      } else if (idx > 0) {
        parts.push(` ${seg}`);
      } else {
        parts.push(seg);
      }
    });

    events.push(
      `Dialogue: 1,${formatAssTime(lineStart)},${formatAssTime(lineEnd)},QuranArabic,,0,0,0,,{\\an5\\pos(${arabicX},${arabicY})}\u202B${parts.join('')}\u202C`,
    );
  }

  for (const ov of style.overlays ?? []) {
    if (!ov.text.trim()) continue;
    const ox = Math.round((ov.xPct / 100) * playResX);
    const oy = Math.round((ov.yPct / 100) * playResY);
    const fsTag = ov.fontSizePx ? `\\fs${ov.fontSizePx}` : '';
    const colTag = ov.colorAss ? `\\c${ov.colorAss}` : '';
    const fnTag = ov.isArabic ? `\\fn${style.arabicFont}` : '';
    const cleanText = ov.text.replace(/\r?\n/g, '\\N');
    events.push(
      `Dialogue: 2,${formatAssTime(ov.startMs)},${formatAssTime(ov.endMs)},QuranOverlay,,0,0,0,,{\\pos(${ox},${oy})${fnTag}${fsTag}${colTag}}${cleanText}`,
    );
  }

  return [...header, ...events, ''].join('\n');
}
