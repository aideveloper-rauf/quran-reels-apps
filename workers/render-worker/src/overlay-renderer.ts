/**
 * Headless-browser overlay renderer.
 *
 * Renders the SAME scene HTML the Studio editor shows (via @quran-reels/scene) at the exact
 * output resolution, one transparent PNG per key time, and writes an FFmpeg concat list so the
 * whole overlay is a single timed image stream (one overlay filter, any number of frames).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSceneFrame, renderSceneShade, sceneKeyTimes, type Scene } from '@quran-reels/scene';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FONTSOURCE_DIR = path.join(REPO_ROOT, 'node_modules', '@fontsource');

export interface SceneOverlayResult {
  concatPath: string;
  frameCount: number;
  /** Tint and dark edges as a picture of their own, for videos laid over the background. */
  shadePath: string | null;
  /** Frames include the background (finished frames, JPEG); otherwise transparent PNG overlays. */
  opaque: boolean;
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
  for (const e of scene.elements) if (e.text) set.add(e.text.style.fontFamily);
  if (scene.captions) set.add(scene.captions.style.fontFamily); if (scene.elements.some((e) => e.variant === 'title')) set.add('Playfair Display');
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

interface BrowserPage {
  /** Shows the frame HTML and returns an image of the whole canvas (PNG with alpha, or JPEG). */
  capture(html: string): Promise<Buffer>;
  close(): void;
}

/** Starts one headless browser with a page sized to the output, fonts loaded. */
async function openBrowserPage(
  browserBin: string,
  profileDir: string,
  width: number,
  height: number,
  fontCss: string,
  families: string[],
  backgroundDataUrl: string | null,
  images: Record<string, string>,
): Promise<BrowserPage> {
  await fs.mkdir(profileDir, { recursive: true });
  const proc = spawn(
    browserBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      '--disable-extensions',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  let ws: WebSocket | null = null;
  const close = () => {
    try {
      ws?.close();
    } catch {
      // already closed
    }
    proc.kill();
  };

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
      proc.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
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

    const socket = new WebSocket(pageWsUrl);
    ws = socket;
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve());
      socket.addEventListener('error', (e) => reject(e));
    });

    let msgId = 1;
    const pending = new Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>();
    socket.addEventListener('message', (ev: MessageEvent) => {
      const data = JSON.parse(String(ev.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
      if (data.id === undefined) return;
      const waiter = pending.get(data.id);
      if (!waiter) return;
      pending.delete(data.id);
      if (data.error) waiter.reject(new Error(data.error.message));
      else waiter.resolve(data.result ?? {});
    });
    const sendCdp = (method: string, params: Record<string, unknown> = {}) =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const id = msgId++;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });

    await sendCdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sendCdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    const htmlShell = `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
html,body{margin:0;padding:0;background:${backgroundDataUrl ? `#000 url(${backgroundDataUrl}) 0 0/${width}px ${height}px no-repeat` : 'transparent'};width:${width}px;height:${height}px;overflow:hidden;-webkit-font-smoothing:antialiased}
*{box-sizing:border-box}</style></head><body><div id="root"></div></body></html>`;
    const frameTree = (await sendCdp('Page.getFrameTree')) as { frameTree: { frame: { id: string } } };
    await sendCdp('Page.setDocumentContent', { frameId: frameTree.frameTree.frame.id, html: htmlShell });
    // Force-load every family used, for both Arabic and Latin glyph ranges.
    await sendCdp('Runtime.evaluate', {
      expression: `Promise.all(${JSON.stringify(families)}.flatMap(f => ['400','700'].map(w => document.fonts.load(w + ' 40px "' + f + '"', 'بسم Aa')))).then(() => document.fonts.ready).then(() => true)`,
      awaitPromise: true,
    });

    // Pictures are handed to the page once; the frames name them by a short address.
    for (const [address, data] of Object.entries(images)) {
      await sendCdp('Runtime.evaluate', {
        expression: `(async()=>{const q=(self.__pics??=new Map());const b=atob(${JSON.stringify(data.slice(data.indexOf(',') + 1))});const a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);const u=URL.createObjectURL(new Blob([a],{type:${JSON.stringify(/^data:([^;,]+)/.exec(data)?.[1] ?? 'image/png')}}));const im=new Image();im.src=u;await im.decode().catch(()=>0);(self.__keep??=[]).push(im);q.set(${JSON.stringify(address)},u);return true})()`,
        awaitPromise: true,
      });
    }
    const hasImages = Object.keys(images).length > 0;

    const take = async (html: string): Promise<Buffer> => {
        // Two animation frames: the first one runs before the new picture is painted.
        await sendCdp('Runtime.evaluate', {
          expression: hasImages
            ? `(async()=>{let h=${JSON.stringify(html)};for(const[k,v]of self.__pics)h=h.split(k).join(v);const e=document.getElementById('root');e.innerHTML=h;await Promise.all([...e.querySelectorAll('img')].map(i=>i.decode().catch(()=>0)));await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(0))));return true})()`
            : `document.getElementById('root').innerHTML = ${JSON.stringify(html)}; document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))`,
          awaitPromise: true,
        });
        const shot = (await sendCdp('Page.captureScreenshot', {
          // Finished frames: JPEG is ~4x faster to capture than PNG. Overlays need PNG alpha.
          ...(backgroundDataUrl ? { format: 'jpeg', quality: 90 } : { format: 'png' }),
          optimizeForSpeed: true,
          clip: { x: 0, y: 0, width, height, scale: 1 },
        })) as { data: string };
        return Buffer.from(shot.data, 'base64');
    };
    return { capture: take, close };
  } catch (err) {
    close();
    throw err;
  }
}

/**
 * How many browsers capture frames at once. Each screenshot is CPU-bound (software raster +
 * PNG encoding), so several browsers in parallel cut the overlay time almost linearly.
 * RENDER_OVERLAY_CONCURRENCY overrides it.
 */
function overlayConcurrency(frameCount: number): number {
  const fromEnv = Number(process.env.RENDER_OVERLAY_CONCURRENCY);
  // One core is left for FFmpeg, the API and the database (measured: 3 browsers on 4 cores beat 2 by ~20%).
  const auto = Math.max(1, Math.min(6, os.cpus().length - 1));
  const n = Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : auto;
  // Starting a browser costs ~1 s: not worth it for a handful of frames.
  return Math.max(1, Math.min(n, Math.ceil(frameCount / 8)));
}

export async function renderSceneOverlayWithBrowser(
  workDir: string,
  opts: {
    scene: Scene;
    width: number;
    height: number;
    fps: number;
    /** Prepared still background: frames are rendered complete (opaque) instead of as overlays. */
    backgroundDataUrl?: string | null;
    /** Pictures on the video: the address used in the scene, and the picture as a data address. */
    images?: Record<string, string>;
    onProgress?: (done: number, total: number) => void;
  },
): Promise<SceneOverlayResult | null> {
  const browserBin = await findBrowserBinary();
  if (!browserBin) return null;
  const { scene, width, height } = opts;
  const tStart = Date.now();
  const bgUrl = opts.backgroundDataUrl ?? null;
  const opaque = Boolean(bgUrl);

  // Every distinct frame, in time order (an unchanged frame simply lasts longer).
  const frames: Array<{ file: string; startMs: number; html: string }> = [];
  let prevHtml = '';
  // Animations (verse transitions, element entrances) are drawn at 15 pictures a second; each
  // picture shows for 2 video frames. Halves the captures, the slowest step on our server.
  // RENDER_ANIMATION_FPS=30 restores one picture per frame.
  const animFps = Math.min(opts.fps, Number(process.env.RENDER_ANIMATION_FPS) || 15);
  for (const t of sceneKeyTimes(scene, animFps)) {
    const html = renderSceneFrame(scene, t, { width, height });
    if (html === prevHtml) continue;
    prevHtml = html;
    frames.push({ file: `frame_${String(frames.length).padStart(5, '0')}.${opaque ? 'jpg' : 'png'}`, startMs: t, html });
  }
  if (frames.length === 0) return null;

  const families = sceneFontFamilies(scene);
  const fontCss = await buildFontFaceCss(families);
  const workers = overlayConcurrency(frames.length);
  const pages = await Promise.allSettled(
    Array.from({ length: workers }, (_, k) =>
      openBrowserPage(browserBin, path.join(workDir, `chrome-profile-${k}`), width, height, fontCss, families, bgUrl, opts.images ?? {}),
    ),
  );
  const ready = pages.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (ready.length === 0) {
    const first = pages.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    throw first?.reason ?? new Error('No headless browser could be started');
  }

  let shadePath: string | null = null;
  try {
    if (scene.videoOverlays.length && !opaque) {
      shadePath = path.join(workDir, 'shade.png');
      await fs.writeFile(shadePath, await ready[0].capture(renderSceneShade(scene, { width, height })));
    }
    let next = 0;
    let done = 0;
    let reported = 0;
    await Promise.all(
      ready.map(async (page) => {
        while (next < frames.length) {
          const frame = frames[next++];
          await fs.writeFile(path.join(workDir, frame.file), await page.capture(frame.html));
          done += 1;
          if (opts.onProgress && done - reported >= Math.max(1, Math.floor(frames.length / 10))) {
            reported = done;
            opts.onProgress(done, frames.length);
          }
        }
      }),
    );
  } finally {
    for (const page of ready) page.close();
  }

  if (process.env.RENDER_DEBUG) {
    console.info(`[overlay] ${frames.length} frames in ${Date.now() - tStart}ms with ${ready.length} browser(s) (${width}x${height}${opaque ? ', finished JPEG frames' : ', PNG overlay'})`);
  }

  // ffconcat list: each frame lasts until the next key time; the last one until the end.
  const lines = ['ffconcat version 1.0'];
  for (let i = 0; i < frames.length; i += 1) {
    const end = i + 1 < frames.length ? frames[i + 1].startMs : scene.durationMs;
    const dur = Math.max(0.001, (end - frames[i].startMs) / 1000);
    if (i === frames.length - 1 && dur > 0.068) {
      // Repeat the last picture just before the end so the video track lasts the full length.
      lines.push(`file '${frames[i].file}'`, `duration ${(dur - 0.034).toFixed(3)}`, `file '${frames[i].file}'`, 'duration 0.034');
    } else {
      lines.push(`file '${frames[i].file}'`, `duration ${dur.toFixed(3)}`);
    }
  }
  lines.push(`file '${frames[frames.length - 1].file}'`); // makes the last duration apply
  const concatPath = path.join(workDir, 'overlay.ffconcat');
  await fs.writeFile(concatPath, lines.join('\n') + '\n');
  return { concatPath, frameCount: frames.length, opaque, shadePath };
}
