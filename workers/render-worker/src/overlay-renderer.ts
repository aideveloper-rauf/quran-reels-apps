import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface OverlayRenderWord {
  wordId: number;
  ayahNumber: number;
  tokenCanonical: string;
  startMs: number;
  endMs: number;
}

export interface OverlayRenderInput {
  width: number;
  height: number;
  fontsDir: string;
  words: OverlayRenderWord[];
  translationsByAyah: Map<number, string>;
  design: {
    themeColor?: string;
    quranTextStyle?: string;
    translationStyle?: string;
    highlightEffect?: string;
    showAyahNumber?: boolean;
    autoWordHighlight?: boolean;
    typography?: {
      arabicFontFamily?: string;
      arabicFontSize?: number;
      arabicLineHeight?: number;
      arabicColor?: string;
      highlightColor?: string;
      arabicShadow?: boolean;
      translationFontSize?: number;
      translationColor?: string;
    };
    layout?: {
      arabicX?: number;
      arabicY?: number;
      translationX?: number;
      translationY?: number;
      ayahBadgeX?: number;
      ayahBadgeY?: number;
      frameBorder?: string;
    };
    elements?: Array<{
      type: string;
      label: string;
      enabled: boolean;
      xPct: number;
      yPct: number;
      scale?: number;
      opacity?: number;
      color?: string;
    }>;
    branding?: {
      watermarkText?: string;
      logoUrl?: string;
      watermarkPosition?: string;
    };
  };
  customTextClips: Array<{
    startMs: number;
    endMs: number;
    text: string;
    xPct: number;
    yPct: number;
    fontSize: number;
    color: string;
  }>;
  showArabic: boolean;
  showTranslation: boolean;
  showAyahBadge: boolean;
  showElements: boolean;
  durationMs: number;
}

export interface RenderedOverlaySlice {
  pngPath: string;
  startSec: number;
  endSec: number;
}

async function findBrowserBinary(): Promise<string | null> {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter((x): x is string => Boolean(x));

  for (const bin of candidates) {
    try {
      await fs.access(bin);
      return bin;
    } catch {
      // try next
    }
  }
  return null;
}

const FONT_FILE_MAP: Record<string, string> = {
  Amiri: 'Amiri-Regular.ttf',
  'Aref Ruqaa': 'ArefRuqaa-Regular.ttf',
  'Scheherazade New': 'ScheherazadeNew-Regular.ttf',
  'Noto Naskh Arabic': 'NotoNaskhArabic-Regular.ttf',
  Lateef: 'Lateef-Regular.ttf',
  'Reem Kufi': 'ReemKufi-Regular.ttf',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Design values come from user-editable project JSON and are interpolated into CSS /
 * HTML executed by a headless browser. Only allow safe colour syntaxes so a value like
 * `red;}</style><script>` cannot inject markup or styles.
 */
function safeCssColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const v = value.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  if (/^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*)?\)$/.test(v)) return v;
  if (/^hsla?\(\s*[\d.]+(deg)?\s*,\s*[\d.]+%\s*,\s*[\d.]+%\s*(,\s*[\d.]+%?\s*)?\)$/.test(v)) return v;
  if (/^[a-zA-Z]{3,20}$/.test(v)) return v;
  return fallback;
}

function safeNumber(value: unknown, fallback: number, min = -10000, max = 10000): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function safeImageSrc(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
  if (/^https:\/\/[^\s"'<>]+$/.test(value)) return escapeHtml(value);
  return null;
}

function getBorderCss(border: string | undefined): string {
  switch (border) {
    case 'none':
      return 'display:none;';
    case 'islamic-arch':
    case 'royal-double':
    case 'calligraphy-arch':
    case 'mihrab-dome':
      return 'border-radius:999px 999px 32px 32px; border: 3px solid rgba(212,175,106,0.65);';
    case 'double-line':
    case 'classic-frame':
      return 'border-radius:36px; border: 6px double rgba(212,175,106,0.7);';
    case 'emerald-glow':
      return 'border-radius:36px; border: 3px solid rgba(13,128,106,0.85); box-shadow: 0 0 28px rgba(13,128,106,0.45);';
    default:
      return 'border-radius:36px; border: 2px solid rgba(212,175,106,0.45);';
  }
}

export async function renderOverlaySlicesWithBrowser(
  workDir: string,
  input: OverlayRenderInput,
): Promise<RenderedOverlaySlice[] | null> {
  const browserBin = await findBrowserBinary();
  if (!browserBin) return null;

  const userDataDir = path.join(workDir, 'chrome-profile');
  await fs.mkdir(userDataDir, { recursive: true });

  const proc = spawn(
    browserBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      `--window-size=${input.width},${input.height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  let wsUrl: string | null = null;
  try {
    wsUrl = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Browser DevTools startup timeout')), 10000);
      let stderrBuf = '';
      proc.stderr?.on('data', (chunk: Buffer) => {
        stderrBuf += chunk.toString();
        const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
      proc.on('exit', (code) => {
        clearTimeout(timeout);
        reject(new Error(`Browser exited early (${code})`));
      });
    });

    const targetsRes = await fetch(wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '/json/list'));
    const targets = (await targetsRes.json()) as Array<{ webSocketDebuggerUrl?: string; type?: string }>;
    const pageWsUrl = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)?.webSocketDebuggerUrl;
    if (!pageWsUrl) throw new Error('No page target found in headless browser');

    const ws = new WebSocket(pageWsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener('open', () => resolve());
      ws.addEventListener('error', (e) => reject(e));
    });

    let msgId = 1;
    const sendCdp = (method: string, params: Record<string, unknown> = {}) =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const id = msgId++;
        const onMsg = (ev: MessageEvent) => {
          const data = JSON.parse(String(ev.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
          if (data.id === id) {
            ws.removeEventListener('message', onMsg);
            if (data.error) reject(new Error(data.error.message));
            else resolve(data.result ?? {});
          }
        };
        ws.addEventListener('message', onMsg);
        ws.send(JSON.stringify({ id, method, params }));
      });

    await sendCdp('Emulation.setDeviceMetricsOverride', {
      width: input.width,
      height: input.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sendCdp('Emulation.setDefaultBackgroundColorOverride', {
      color: { r: 0, g: 0, b: 0, a: 0 },
    });

    // Build font-face CSS from bundled TTFs
    const typo = input.design.typography ?? {};
    const layout = input.design.layout ?? {};
    const fontFamily = typo.arabicFontFamily || 'Amiri';
    const fontFile = FONT_FILE_MAP[fontFamily] ?? 'Amiri-Regular.ttf';
    const fontPath = path.join(input.fontsDir, fontFile);
    const fontBytes = await fs.readFile(fontPath);
    const fontDataUri = `data:font/ttf;base64,${fontBytes.toString('base64')}`;

    const scaleRatio = input.width / 288;
    const arabicPx = Math.round(safeNumber(typo.arabicFontSize, 28, 4, 200) * scaleRatio);
    const transPx = Math.max(24, Math.round(safeNumber(typo.translationFontSize, 13, 4, 200) * scaleRatio));
    const arabicColor = safeCssColor(typo.arabicColor, '#F5F1E8');
    const hlColor = safeCssColor(typo.highlightColor, '#D4AF6A');
    const transColor = safeCssColor(typo.translationColor, '#D5DCE6');
    const lineHeight = safeNumber(typo.arabicLineHeight, 1.85, 0.5, 5);
    const hlEffect = input.design.highlightEffect ?? 'glow';
    const isBold = input.design.quranTextStyle === 'uthmani-bold';

    // Group words by Ayah
    const byAyah = new Map<number, OverlayRenderWord[]>();
    for (const w of input.words) {
      const list = byAyah.get(w.ayahNumber) ?? [];
      list.push(w);
      byAyah.set(w.ayahNumber, list);
    }

    // Build time slices: one per word (or one per Ayah if autoWordHighlight is off)
    const slices: Array<{ startMs: number; endMs: number; ayahNum: number; activeWordId: number | null }> = [];
    for (const [ayahNum, ayahWords] of byAyah) {
      if (ayahWords.length === 0) continue;
      const ayahStart = ayahWords[0].startMs;
      const ayahEnd = ayahWords[ayahWords.length - 1].endMs;
      if (input.design.autoWordHighlight === false) {
        slices.push({ startMs: ayahStart, endMs: ayahEnd, ayahNum, activeWordId: null });
      } else {
        for (let i = 0; i < ayahWords.length; i += 1) {
          const s = i === 0 ? ayahStart : ayahWords[i].startMs;
          const e = i === ayahWords.length - 1 ? ayahEnd : ayahWords[i + 1].startMs;
          if (e > s) {
            slices.push({ startMs: s, endMs: e, ayahNum, activeWordId: ayahWords[i].wordId });
          }
        }
      }
    }

    const htmlShell = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @font-face {
    font-family: 'QuranFont';
    src: url('${fontDataUri}') format('truetype');
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${input.width}px;
    height: ${input.height}px;
    background: transparent !important;
    overflow: hidden;
    font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .stage { position: relative; width: 100%; height: 100%; }
  .frame-border {
    position: absolute;
    left: ${Math.round(28 * (input.width / 1080))}px;
    right: ${Math.round(28 * (input.width / 1080))}px;
    top: ${Math.round(28 * (input.width / 1080))}px;
    bottom: ${Math.round(28 * (input.width / 1080))}px;
    ${getBorderCss(layout.frameBorder)}
  }
  .ayah-badge {
    position: absolute;
    left: ${layout.ayahBadgeX ?? 50}%;
    top: ${layout.ayahBadgeY ?? 20}%;
    transform: translate(-50%, -50%) rotate(45deg);
    width: ${Math.round(78 * (input.width / 1080))}px;
    height: ${Math.round(78 * (input.width / 1080))}px;
    border: 3px solid ${hlColor};
    background: rgba(7, 17, 31, 0.82);
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: ${hlColor};
    font-size: ${Math.round(34 * (input.width / 1080))}px;
    font-weight: 700;
  }
  .ayah-badge span { transform: rotate(-45deg); }
  .arabic-wrap {
    position: absolute;
    left: ${safeNumber(layout.arabicX, 50, 0, 100)}%;
    top: ${safeNumber(layout.arabicY, 46, 0, 100)}%;
    transform: translate(-50%, -50%);
    width: 88%;
    direction: rtl;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: ${Math.round(18 * (input.width / 1080))}px ${Math.round(24 * (input.width / 1080))}px;
    font-family: 'QuranFont', serif;
    font-size: ${arabicPx}px;
    line-height: ${lineHeight};
    font-weight: ${isBold ? 700 : 400};
    color: ${arabicColor};
    text-shadow: ${typo.arabicShadow !== false ? '0 4px 18px rgba(0,0,0,0.85)' : 'none'};
    text-align: center;
  }
  .word { padding: 4px 10px; border-radius: 12px; }
  .translation {
    position: absolute;
    left: ${safeNumber(layout.translationX, 50, 0, 100)}%;
    top: ${safeNumber(layout.translationY, 70, 0, 100)}%;
    transform: translate(-50%, -50%);
    width: 86%;
    text-align: center;
    color: ${transColor};
    font-size: ${transPx}px;
    line-height: 1.4;
    text-shadow: 0 3px 12px rgba(0,0,0,0.85);
  }
  .custom-clip {
    position: absolute;
    transform: translate(-50%, -50%);
    font-weight: 600;
    text-shadow: 0 3px 12px rgba(0,0,0,0.85);
    text-align: center;
  }
  .branding {
    position: absolute;
    bottom: ${Math.round(48 * (input.height / 1920))}px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 12px;
    background: rgba(0,0,0,0.5);
    padding: 8px 18px;
    border-radius: 14px;
    color: rgba(245,241,232,0.92);
    font-size: ${Math.round(26 * (input.width / 1080))}px;
    font-weight: 600;
  }
  .branding img { width: ${Math.round(36 * (input.width / 1080))}px; height: ${Math.round(36 * (input.width / 1080))}px; border-radius: 999px; object-fit: cover; }
</style>
</head>
<body><div id="root" class="stage"></div></body>
</html>`;

    await sendCdp('Page.setDocumentContent', {
      frameId: (await sendCdp('Page.getFrameTree') as { frameTree: { frame: { id: string } } }).frameTree.frame.id,
      html: htmlShell,
    });
    await sendCdp('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true });

    const rendered: RenderedOverlaySlice[] = [];
    for (let i = 0; i < slices.length; i += 1) {
      const sl = slices[i];
      const ayahWords = byAyah.get(sl.ayahNum) ?? [];
      const wordsHtml = ayahWords
        .map((w) => {
          const isAct = w.wordId === sl.activeWordId;
          let st = '';
          if (isAct) {
            if (hlEffect === 'fill') st = `background:${hlColor};color:#07111F;`;
            else if (hlEffect === 'underline') st = `border-bottom:4px solid ${hlColor};color:${hlColor};`;
            else if (hlEffect === 'box') st = `border:2px solid ${hlColor};background:rgba(7,17,31,0.65);color:${hlColor};`;
            else st = `color:${hlColor};text-shadow:0 0 28px ${hlColor};`;
          }
          return `<span class="word" style="${st}">${escapeHtml(w.tokenCanonical)}</span>`;
        })
        .join('');

      const transText = input.translationsByAyah.get(sl.ayahNum) ?? '';
      const midMs = (sl.startMs + sl.endMs) / 2;
      const activeClipsHtml = input.customTextClips
        .filter((c) => midMs >= c.startMs && midMs <= c.endMs)
        .map(
          (c) =>
            `<div class="custom-clip" style="left:${safeNumber(c.xPct, 50, 0, 100)}%;top:${safeNumber(c.yPct, 50, 0, 100)}%;color:${safeCssColor(c.color, '#F5F1E8')};font-size:${Math.round(safeNumber(c.fontSize, 16, 4, 200) * scaleRatio)}px;">${escapeHtml(String(c.text ?? ''))}</div>`,
        )
        .join('');

      const brandingHtml =
        input.design.branding?.watermarkText || input.design.branding?.logoUrl
          ? `<div class="branding">${safeImageSrc(input.design.branding.logoUrl) ? `<img src="${safeImageSrc(input.design.branding.logoUrl)}" />` : ''}${input.design.branding.watermarkText ? `<span>${escapeHtml(input.design.branding.watermarkText)}</span>` : ''}</div>`
          : '';

      const stageHtml = [
        `<div class="frame-border"></div>`,
        input.showAyahBadge ? `<div class="ayah-badge"><span>${sl.ayahNum}</span></div>` : '',
        input.showArabic ? `<div class="arabic-wrap">${wordsHtml}</div>` : '',
        input.showTranslation && transText ? `<div class="translation">${escapeHtml(transText)}</div>` : '',
        activeClipsHtml,
        brandingHtml,
      ].join('');

      await sendCdp('Runtime.evaluate', {
        expression: `document.getElementById('root').innerHTML = ${JSON.stringify(stageHtml)};`,
      });

      const shot = (await sendCdp('Page.captureScreenshot', {
        format: 'png',
        omitBackground: true,
      })) as { data: string };

      const pngPath = path.join(workDir, `overlay_${i}.png`);
      await fs.writeFile(pngPath, Buffer.from(shot.data, 'base64'));
      rendered.push({
        pngPath,
        startSec: Number((sl.startMs / 1000).toFixed(3)),
        endSec: Number((sl.endMs / 1000).toFixed(3)),
      });
    }

    ws.close();
    return rendered;
  } finally {
    proc.kill();
  }
}
