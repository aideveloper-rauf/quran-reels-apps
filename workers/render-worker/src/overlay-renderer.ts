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
import { renderSceneLayers, renderSceneShade, sceneKeyTimes, wrapSceneLayers, type Scene } from '@quran-reels/scene';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FONTSOURCE_DIR = path.join(REPO_ROOT, 'node_modules', '@fontsource');

export interface SceneOverlayResult {
  concatPath: string;
  frameCount: number;
  /** Where the text pictures lie: they show only the part of the picture that changes. */
  x: number;
  y: number;
  /** Everything on the video that never changes (frame, ornaments, logo), drawn once. */
  still: { path: string; x: number; y: number } | null;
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

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface BrowserPage {
  /** The smallest area that holds everything these frames draw, shadows and glow included. */
  measure(htmls: string[]): Promise<Area | null>;
  /** From now on only this part of the picture is drawn. */
  show(area: Area): Promise<void>;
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

    let view: Area = { x: 0, y: 0, width, height };
    const show = async (a: Area) => {
      if (a.x === view.x && a.y === view.y && a.width === view.width && a.height === view.height) return;
      view = a;
      await sendCdp('Emulation.setDeviceMetricsOverride', { width: a.width, height: a.height, deviceScaleFactor: 1, mobile: false });
      await sendCdp('Runtime.evaluate', {
        expression: `(()=>{for(const e of [document.documentElement,document.body]){e.style.width='${a.width}px';e.style.height='${a.height}px'}const r=document.getElementById('root');r.style.cssText='position:absolute;left:${-a.x}px;top:${-a.y}px;width:${width}px;height:${height}px'})()`,
      });
    };
    const measure = async (htmls: string[]): Promise<Area | null> => {
      const r = (await sendCdp('Runtime.evaluate', {
        // Shadows, glow and the long strokes of Arabic letters reach outside an element's own box.
        expression: `(()=>{const root=document.getElementById('root');let l=1e9,t=1e9,r=-1e9,b=-1e9;const px=s=>Math.max(0,...[...s.matchAll(/(-?[\\d.]+)px/g)].map(m=>Math.abs(m[1])));
for(const h of ${JSON.stringify(htmls)}){root.innerHTML=h;const o=root.getBoundingClientRect();for(const e of root.firstElementChild.querySelectorAll('*')){const q=e.getBoundingClientRect();if(!q.width&&!q.height)continue;const c=getComputedStyle(e);const p=8+3*Math.max(px(c.textShadow),px(c.boxShadow),px(c.filter))+(e.textContent.trim()?parseFloat(c.fontSize)*.7:0)+px(c.webkitTextStrokeWidth||'');l=Math.min(l,q.left-o.left-p);t=Math.min(t,q.top-o.top-p);r=Math.max(r,q.right-o.left+p);b=Math.max(b,q.bottom-o.top+p)}}
root.innerHTML='';return r<l?null:[l,t,r,b]})()`,
        returnByValue: true,
      })) as { result?: { value?: [number, number, number, number] | null } };
      const v = r.result?.value;
      if (!v) return null;
      // Even numbers: the colours of a video are stored for every second point.
      const x = Math.max(0, Math.floor(v[0] / 2) * 2);
      const y = Math.max(0, Math.floor(v[1] / 2) * 2);
      const w = Math.min(width, Math.ceil(v[2] / 2) * 2) - x;
      const h = Math.min(height, Math.ceil(v[3] / 2) * 2) - y;
      return w > 1 && h > 1 ? { x, y, width: w, height: h } : null;
    };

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
        })) as { data: string };
        return Buffer.from(shot.data, 'base64');
    };
    return { capture: take, measure, show, close };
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

/** The layers that are the same in every frame and lie below everything that changes. */
export function splitStill(frames: string[][]): { same: string[]; rest: string[][] } {
  const z = (layer: string) => Number(/z-index:(-?\d+)/.exec(layer)?.[1] ?? 0);
  const sets = frames.map((f) => new Set(f));
  const common = new Set((frames[0] ?? []).filter((l) => l && sets.every((s) => s.has(l))));
  let lowest = Infinity;
  for (const f of frames) for (const l of f) if (l && !common.has(l)) lowest = Math.min(lowest, z(l));
  const same = (frames[0] ?? []).filter((l) => common.has(l) && z(l) < lowest);
  const taken = new Set(same);
  return { same, rest: frames.map((f) => f.filter((l) => l && !taken.has(l))) };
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
    /** Called early with the tint and dark edges as a picture (null = none), so the background can be made meanwhile. */
    onShade?: (file: string | null) => void;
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
  const frames: Array<{ file: string; startMs: number; html: string; layers: string[] }> = [];
  let prevHtml = '';
  // Animations (verse transitions, element entrances) are drawn at 15 pictures a second; each
  // picture shows for 2 video frames. Halves the captures, the slowest step on our server.
  // RENDER_ANIMATION_FPS=30 restores one picture per frame.
  const animFps = Math.min(opts.fps, Number(process.env.RENDER_ANIMATION_FPS) || 15);
  for (const t of sceneKeyTimes(scene, animFps)) {
    const layers = renderSceneLayers(scene, t, { width, height });
    const html = wrapSceneLayers(layers, { width, height });
    if (html === prevHtml) continue;
    prevHtml = html;
    frames.push({ file: `frame_${String(frames.length).padStart(5, '0')}.${opaque ? 'jpg' : 'png'}`, startMs: t, html, layers });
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

  let area: Area = { x: 0, y: 0, width, height };
  let still: SceneOverlayResult['still'] = null;
  try {
    if (!opaque) {
      const size = { width, height };
      const wrap = (layers: string[]) => wrapSceneLayers(layers, size);
      const first = ready[0];
      const empty = wrapSceneLayers([''], size);
      const shade = renderSceneShade(scene, size);
      let shadePath: string | null = null;
      if (shade !== empty) {
        shadePath = path.join(workDir, 'shade.png');
        await fs.writeFile(shadePath, await first.capture(shade));
      }
      opts.onShade?.(shadePath);

      const { same, rest } = splitStill(frames.map((f) => f.layers.slice(1)));
      const stillArea = same.length ? await first.measure([wrap(same)]) : null;
      if (stillArea) {
        await first.show(stillArea);
        const file = path.join(workDir, 'still.png');
        await fs.writeFile(file, await first.capture(wrap(same)));
        still = { path: file, x: stillArea.x, y: stillArea.y };
      }
      // What is left changes: frames that are now alike become one longer frame.
      const kept: typeof frames = [];
      frames.forEach((f, i) => {
        const html = wrap(rest[i]);
        if (kept.length && kept[kept.length - 1].html === html) return;
        kept.push({ ...f, html, file: `frame_${String(kept.length).padStart(5, '0')}.png` });
      });
      frames.splice(0, frames.length, ...kept);
      area = (await first.measure(frames.map((f) => f.html))) ?? { x: 0, y: 0, width: 2, height: 2 };
      await Promise.all(ready.map((p) => p.show(area)));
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
  return { concatPath, frameCount: frames.length, opaque, x: area.x, y: area.y, still };
}
