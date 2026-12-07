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
  karaokeMode?: 'kf' | 'word-by-word';
  frameBorder?: string;
  frameColorAss?: string;
  ayahBadge?: {
    xPct: number;
    yPct: number;
    colorAss: string;
    ayahNumber: number;
  };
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
  const totalStartMs = words.length > 0 ? words[0].startMs : 0;
  const totalEndMs = words.length > 0 ? words[words.length - 1].endMs : 10000;

  // Draw Frame Border using ASS vector drawing (\p1) if enabled
  if (style.frameBorder && style.frameBorder !== 'none') {
    const pad = Math.round(36 * (playResX / 1080));
    const x1 = pad;
    const y1 = pad;
    const x2 = playResX - pad;
    const y2 = playResY - pad;
    const borderCol = style.frameColorAss ?? style.highlightColorAss;
    const isArch =
      style.frameBorder === 'islamic-arch' ||
      style.frameBorder === 'mihrab-dome' ||
      style.frameBorder === 'royal-double' ||
      style.frameBorder === 'calligraphy-arch';
    const archH = Math.round((x2 - x1) * 0.42);
    const midX = Math.round((x1 + x2) / 2);
    const drawCmd = isArch
      ? `m ${x1} ${y1 + archH} b ${x1} ${y1} ${midX - 120} ${y1} ${midX} ${y1} b ${midX + 120} ${y1} ${x2} ${y1} ${x2} ${y1 + archH} l ${x2} ${y2} l ${x1} ${y2} l ${x1} ${y1 + archH}`
      : `m ${x1} ${y1} l ${x2} ${y1} l ${x2} ${y2} l ${x1} ${y2} l ${x1} ${y1}`;
    events.push(
      `Dialogue: 0,${formatAssTime(totalStartMs)},${formatAssTime(totalEndMs)},QuranOverlay,,0,0,0,,{\\an7\\pos(0,0)\\1a&HFF&\\3a&H60&\\bord3\\shad0\\3c${borderCol}\\p1}${drawCmd}{\\p0}`,
    );
  }

  // Draw Diamond Ayah Badge if enabled
  if (style.ayahBadge) {
    const bx = Math.round((style.ayahBadge.xPct / 100) * playResX);
    const by = Math.round((style.ayahBadge.yPct / 100) * playResY);
    const r = Math.round(44 * (playResX / 1080));
    const badgeCol = style.ayahBadge.colorAss;
    const diamond = `m ${bx} ${by - r} l ${bx + r} ${by} l ${bx} ${by + r} l ${bx - r} ${by} l ${bx} ${by - r}`;
    events.push(
      `Dialogue: 2,${formatAssTime(totalStartMs)},${formatAssTime(totalEndMs)},QuranOverlay,,0,0,0,,{\\an7\\pos(0,0)\\1c&H1F1107&\\1a&H30&\\3c${badgeCol}\\bord3\\shad0\\p1}${diamond}{\\p0}`,
    );
    events.push(
      `Dialogue: 3,${formatAssTime(totalStartMs)},${formatAssTime(totalEndMs)},QuranOverlay,,0,0,0,,{\\an5\\pos(${bx},${by})\\fs${Math.round(40 * (playResX / 1080))}\\b1\\c${badgeCol}}${style.ayahBadge.ayahNumber}`,
    );
  }

  const mode = style.karaokeMode ?? 'kf';
  for (const [, ayahWords] of byAyah) {
    if (ayahWords.length === 0) continue;
    const lineStart = ayahWords[0].startMs;
    const lineEnd = ayahWords[ayahWords.length - 1].endMs;

    if (mode === 'word-by-word') {
      // Emit per-word time slices so Arabic highlights strictly Right-to-Left without LTR \kf wipe
      for (let activeIdx = 0; activeIdx < ayahWords.length; activeIdx += 1) {
        const wActive = ayahWords[activeIdx];
        const sliceStart = activeIdx === 0 ? lineStart : wActive.startMs;
        const sliceEnd = activeIdx === ayahWords.length - 1 ? lineEnd : ayahWords[activeIdx + 1].startMs;
        if (sliceEnd <= sliceStart) continue;

        const parts: string[] = [];
        ayahWords.forEach((w, idx) => {
          const col = idx === activeIdx ? style.highlightColorAss : style.arabicColorAss;
          const seg = `{\\c${col}}${w.tokenCanonical}`;
          if (idx > 0 && idx % 4 === 0 && ayahWords.length > 4) {
            parts.push(`\\N\u200F${seg}`);
          } else if (idx > 0) {
            parts.push(` ${seg}`);
          } else {
            parts.push(seg);
          }
        });

        events.push(
          `Dialogue: 1,${formatAssTime(sliceStart)},${formatAssTime(sliceEnd)},QuranArabic,,0,0,0,,{\\an5\\pos(${arabicX},${arabicY})}\u202B${parts.join('')}\u202C`,
        );
      }
    } else {
      // Default \kf karaoke mode (used by unit test assertions)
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
