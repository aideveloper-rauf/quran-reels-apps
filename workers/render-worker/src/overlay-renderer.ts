/**
 * Headless-browser overlay renderer.
 *
 * Renders the SAME scene HTML the Studio editor shows (via @quran-reels/scene) at the exact
 * output resolution, one transparent PNG per key time, and writes an FFmpeg concat list so the
 * whole overlay is a single timed image stream (one overlay filter, any number of frames).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSceneFrame, sceneKeyTimes, type Scene } from '@quran-reels/scene';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FONTSOURCE_DIR = path.join(REPO_ROOT, 'node_modules', '@fontsource');

export interface SceneOverlayResult {
  concatPath: string;
  frameCount: number;
}

async function findBrowserBinary(): Promise<string | null> {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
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

/** Families referenced by the scene (text layers, custom texts and built-in element text). */
function sceneFontFamilies(scene: Scene): string[] {
  const set = new Set<string>(['Amiri', 'Amiri Quran', 'Inter']);
  set.add(scene.arabic.style.fontFamily);
  set.add(scene.translation.style.fontFamily);
  for (const c of scene.customTexts) set.add(c.style.fontFamily);
  return Array.from(set);
}

/**
 * Builds @font-face CSS from the exact @fontsource files the editor uses, inlined as data URIs
 * (the page is about:blank, so file:// URLs are not reliable).
 */
async function buildFontFaceCss(families: string[]): Promise<string> {
  const blocks: string[] = [];
  for (const family of families) {
    const pkg = family.toLowerCase().replace(/\s+/g, '-');
    for (const weight of ['400', '700']) {
      let css: string;
      try {
        css = await fs.readFile(path.join(FONTSOURCE_DIR, pkg, `${weight}.css`), 'utf8');
      } catch {
        continue;
      }
      const faces = css.match(/@font-face\s*{[^}]*}/g) ?? [];
      for (const face of faces) {
        const m = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(face);
        if (!m) continue;
        const bytes = await fs.readFile(path.join(FONTSOURCE_DIR, pkg, 'files', m[1]));
        const src = `src: url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2');`;
        blocks.push(face.replace(/src:[^;]+;/, src).replace(/font-display:[^;]+;/, 'font-display: block;'));
      }
    }
  }
  return blocks.join('\n');
}

export async function renderSceneOverlayWithBrowser(
  workDir: string,
  opts: { scene: Scene; width: number; height: number; fps: number },
): Promise<SceneOverlayResult | null> {
  const browserBin = await findBrowserBinary();
  if (!browserBin) return null;

  const { scene, width, height } = opts;
  const userDataDir = path.join(workDir, 'chrome-profile');
  await fs.mkdir(userDataDir, { recursive: true });

  const proc = spawn(
    browserBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  try {
    const wsUrl = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Browser DevTools startup timeout')), 15000);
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

    try {
      await sendCdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await sendCdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });

      const families = sceneFontFamilies(scene);
      const fontCss = await buildFontFaceCss(families);
      const htmlShell = `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
html,body{margin:0;padding:0;background:transparent;width:${width}px;height:${height}px;overflow:hidden;-webkit-font-smoothing:antialiased}
*{box-sizing:border-box}</style></head><body><div id="root"></div></body></html>`;

      const frameTree = (await sendCdp('Page.getFrameTree')) as { frameTree: { frame: { id: string } } };
      await sendCdp('Page.setDocumentContent', { frameId: frameTree.frameTree.frame.id, html: htmlShell });
      // Force-load every family used, for both Arabic and Latin glyph ranges.
      await sendCdp('Runtime.evaluate', {
        expression: `Promise.all(${JSON.stringify(families)}.flatMap(f => ['400','700'].map(w => document.fonts.load(w + ' 40px "' + f + '"', 'بسم Aa')))).then(() => document.fonts.ready).then(() => true)`,
        awaitPromise: true,
      });

      const times = sceneKeyTimes(scene, opts.fps);
      const tStart = Date.now();
      const frames: Array<{ file: string; startMs: number }> = [];
      let prevHtml = '';
      for (const t of times) {
        const html = renderSceneFrame(scene, t, { width, height });
        if (html === prevHtml) continue; // unchanged frame: the previous one simply lasts longer
        prevHtml = html;
        await sendCdp('Runtime.evaluate', {
          expression: `document.getElementById('root').innerHTML = ${JSON.stringify(html)}; document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => r(true))))`,
          awaitPromise: true,
        });
        const shot = (await sendCdp('Page.captureScreenshot', {
          format: 'png',
          optimizeForSpeed: true, // faster PNG encoding; still lossless with alpha
          clip: { x: 0, y: 0, width, height, scale: 1 },
        })) as { data: string };
        const file = `frame_${String(frames.length).padStart(5, '0')}.png`;
        await fs.writeFile(path.join(workDir, file), Buffer.from(shot.data, 'base64'));
        frames.push({ file, startMs: t });
      }

      if (process.env.RENDER_DEBUG) {
        console.info(`[overlay] ${frames.length} frames in ${Date.now() - tStart}ms (${width}x${height})`);
      }
      if (frames.length === 0) return null;

      // ffconcat list: each frame lasts until the next key time; the last one until the end.
      const lines = ['ffconcat version 1.0'];
      for (let i = 0; i < frames.length; i += 1) {
        const end = i + 1 < frames.length ? frames[i + 1].startMs : scene.durationMs;
        const dur = Math.max(0.001, (end - frames[i].startMs) / 1000);
        lines.push(`file '${frames[i].file}'`, `duration ${dur.toFixed(3)}`);
      }
      lines.push(`file '${frames[frames.length - 1].file}'`); // makes the last duration apply
      const concatPath = path.join(workDir, 'overlay.ffconcat');
      await fs.writeFile(concatPath, lines.join('\n') + '\n');
      return { concatPath, frameCount: frames.length };
    } finally {
      ws.close();
    }
  } finally {
    proc.kill();
  }
}
