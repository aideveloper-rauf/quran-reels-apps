/**
 * The moving background of a video made of several clips, and everything laid between it and the
 * texts (effects, videos on top). Each short piece is made on its own with at most two sources
 * open, so a video with many clips needs no more memory than one with two.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { clipSpans, moveAt, stagePanes, unitPx, type ClipSpan, type Scene, type SceneElement, type Stage } from '@quran-reels/scene';

const run = promisify(execFile);
const exec = (bin: string, args: string[]) => run(bin, args, { maxBuffer: 32 * 1024 * 1024 });

export interface SourceFile {
  path: string;
  video: boolean;
  /** Length of a video in ms (0 = unknown). */
  ms: number;
}

/** Length of a media file, read from FFmpeg's own description of it. */
export async function fileMs(bin: string, file: string): Promise<number> {
  const text = await run(bin, ['-hide_banner', '-i', file]).then(
    (r) => r.stderr,
    (e: { stderr?: string }) => e.stderr ?? '',
  );
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(text);
  return m ? Math.round((Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000) : 0;
}

/** Path inside an FFmpeg filter. */
export const filterPath = (p: string) => p.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");

const even = (v: number) => Math.max(2, Math.round(v / 2) * 2);

interface PaneOpts {
  bin: string;
  dir: string;
  stage: Stage;
  files: Map<string, SourceFile>;
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  /** Colour and blur, the same for all clips. */
  look: string[];
  /** Tint and dark edges, drawn into the pieces. */
  shade: string | null;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Every piece carries the same colour labels. (The call that joins everything also has
 * `-reinit_filter 0`: pieces with different labels make FFmpeg rebuild its filters in the middle
 * of the video, and the texts are then missing until their next change.)
 */
const LABELS = 'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709';

/** For pieces that are read once more right after: large, but quick to write and to read. */
export const FOR_READING = ['-preset', 'ultrafast', '-tune', 'fastdecode', '-crf', '17'];

const num = (v: number) => Number(v.toFixed(6)).toString();

/** One silent video per window of the picture, as long as the whole video. */
export async function renderPanes(o: PaneOpts): Promise<Array<{ path: string; x: number; y: number }>> {
  const panes = stagePanes(o.stage.layout, o.width > o.height);
  const at = (ms: number) => Math.round((ms * o.fps) / 1000);
  const jobs: Array<{ out: string; make: () => Promise<unknown> }> = [];
  const result: Array<{ path: string; x: number; y: number; parts: string[] }> = [];

  const source = (span: ClipSpan, fromFrame: number, w: number, h: number): { input: string[]; filter: string } => {
    const c = span.clip;
    const f = o.files.get(c.mediaId ?? c.url ?? '');
    const fit = `crop='min(iw,ih*${w}/${h})':'min(ih,iw*${h}/${w})',scale=${w}:${h}:flags=bicubic,setsar=1`;
    const frames = Math.max(1, at(span.endMs + (o.stage.transition === 'fade' || o.stage.transition === 'slide' ? span.outMs : 0)) - at(span.startMs));
    const since = fromFrame - at(span.startMs);
    let move = '';
    if (c.move && c.move !== 'none') {
      // Corner positions in parts of a pixel: a whole-pixel crop would tremble on slow moves.
      const a = moveAt(c.move, 0);
      const b = moveAt(c.move, 1);
      const p = `min(1,(on+${since})/${frames})`;
      const s = `(${num(a.scale)}+${num(b.scale - a.scale)}*${p})`;
      const x = `(${num(a.x)}+${num(b.x - a.x)}*${p})`;
      const l = `W*(0.5-0.5/${s}-${x})`;
      const r = `W*(0.5+0.5/${s}-${x})`;
      const t = `H*(0.5-0.5/${s})`;
      const d = `H*(0.5+0.5/${s})`;
      move = `,perspective=x0='${l}':y0='${t}':x1='${r}':y1='${t}':x2='${l}':y2='${d}':x3='${r}':y3='${d}':interpolation=linear:eval=frame`;
    }
    const look = [...o.look, 'format=yuv420p'].join(',');
    if (!f) return { input: ['-f', 'lavfi', '-i', `color=c=0x091624:s=${w}x${h}:r=${o.fps}`], filter: 'format=yuv420p' };
    if (!f.video) return { input: ['-i', f.path], filter: `${fit.replace('flags=bicubic', 'flags=bicubic:out_color_matrix=bt709:out_range=tv,format=yuv420p')},${look},loop=loop=-1:size=1:start=0,fps=${o.fps},setpts=N/${o.fps}/TB${move}` };
    const speed = c.speed ?? 1;
    const offset = (c.trimMs ?? 0) + (since / o.fps) * 1000 * speed;
    const ss = f.ms > 0 ? offset % f.ms : offset;
    return { input: ['-stream_loop', '-1', '-ss', (ss / 1000).toFixed(3), '-i', f.path], filter: `setpts=(PTS-STARTPTS)/${speed},fps=${o.fps},${fit},${look}${move}` };
  };

  for (const [k, r] of panes.entries()) {
    const x = even(r.x * o.width);
    const y = even(r.y * o.height);
    const px = r.x === 0 ? 0 : x;
    const py = r.y === 0 ? 0 : y;
    const w = r.x + r.w > 0.999 ? o.width - px : even((r.x + r.w) * o.width) - px;
    const h = r.y + r.h > 0.999 ? o.height - py : even((r.y + r.h) * o.height) - py;
    const spans = clipSpans(o.stage, k, o.durationMs);
    const parts: string[] = [];
    const add = (frames: number, inputs: string[], graph: string) => {
      if (frames <= 0) return;
      const out = path.join(o.dir, `pane${k}-${String(parts.length).padStart(3, '0')}.mp4`);
      parts.push(out);
      jobs.push({
        out,
        make: () =>
          exec(o.bin, ['-y', ...inputs, ...(o.shade ? ['-i', o.shade] : []), '-filter_complex', o.shade ? `${graph};[${inputs.filter((x) => x === '-i').length}:v]crop=${w}:${h}:${px}:${py},format=yuva420p[dark];[v][dark]overlay=0:0:format=yuv420:eof_action=repeat,${LABELS}[out]` : `${graph};[v]${LABELS}[out]`, '-map', '[out]', '-frames:v', String(frames), '-r', String(o.fps), '-an', '-c:v', 'libx264', ...FOR_READING, '-pix_fmt', 'yuv420p', '-g', String(o.fps), '-video_track_timescale', '90000', out]),
      });
    };
    if (!spans.length) add(at(o.durationMs), ['-f', 'lavfi', '-i', `color=c=0x091624:s=${w}x${h}:r=${o.fps}`], '[0:v]format=yuv420p[v]');
    spans.forEach((s, i) => {
      const from = at(s.startMs);
      const to = i === spans.length - 1 ? at(o.durationMs) : at(s.endMs);
      const through = o.stage.transition === 'black' || o.stage.transition === 'white';
      if (through) {
        const src = source(s, from, w, h);
        const fin = s.inMs ? `,fade=t=in:st=0:d=${s.inMs / 2000}:color=${o.stage.transition}` : '';
        const fout = s.outMs ? `,fade=t=out:st=${num((to - from) / o.fps - s.outMs / 2000)}:d=${s.outMs / 2000}:color=${o.stage.transition}` : '';
        add(to - from, src.input, `[0:v]${src.filter}${fin}${fout}[v]`);
        return;
      }
      const mid = Math.min(to, at(s.startMs + s.inMs));
      if (i > 0 && mid > from) {
        const a = source(spans[i - 1], from, w, h);
        const b = source(s, from, w, h);
        const d = num((mid - from) / o.fps);
        add(
          mid - from,
          [...a.input, ...b.input],
          o.stage.transition === 'slide'
            ? `color=c=black:s=${w}x${h}:r=${o.fps}[k];[0:v]${a.filter}[a];[1:v]${b.filter}[b];[k][a]overlay=x='-W*t/${d}':y=0[c];[c][b]overlay=x='W-W*t/${d}':y=0,format=yuv420p[v]`
            : `[0:v]${a.filter}[a];[1:v]${b.filter},format=yuva420p,fade=t=in:st=0:d=${d}:alpha=1[b];[a][b]overlay=0:0:format=yuv420,format=yuv420p[v]`,
        );
      }
      const src = source(s, mid, w, h);
      add(to - mid, src.input, `[0:v]${src.filter}[v]`);
    });
    result.push({ path: path.join(o.dir, `pane${k}.mp4`), x: px, y: py, parts });
  }

  let next = 0;
  let done = 0;
  await Promise.all(
    [0, 1].map(async () => {
      while (next < jobs.length) {
        await jobs[next++].make();
        o.onProgress?.(++done, jobs.length);
      }
    }),
  );
  for (const p of result) {
    if (p.parts.length === 1) p.path = p.parts[0];
    else {
      const list = `${p.path}.txt`;
      await fs.writeFile(list, p.parts.map((x) => `file '${path.basename(x)}'`).join('\n') + '\n');
      await exec(o.bin, ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', p.path]);
    }
  }
  return result.map(({ path: file, x, y }) => ({ path: file, x, y }));
}

/** Adds inputs to one FFmpeg call and keeps count of them. */
export class Graph {
  inputs: string[] = [];
  count = 0;
  steps: string[] = [];
  private label = 0;
  input(...args: string[]): number {
    this.inputs.push(...args);
    return this.count++;
  }
  /** Runs `filter` on the named streams and returns the name of the result. */
  add(from: string[], filter: string): string {
    const out = `s${this.label++}`;
    this.steps.push(`${from.map((f) => `[${f}]`).join('')}${filter}[${out}]`);
    return out;
  }
}

/** A white shape on black, for videos with round corners. */
async function makeMask(bin: string, file: string, w: number, h: number, shape: 'rounded' | 'circle'): Promise<void> {
  const r = Math.round(w * 0.06);
  const inside =
    shape === 'circle'
      ? `lte(pow((X+0.5-${w / 2})/${w / 2},2)+pow((Y+0.5-${h / 2})/${h / 2},2),1)`
      : `lte(hypot(max(0,max(${r}-X,X-${w - 1 - r})),max(0,max(${r}-Y,Y-${h - 1 - r}))),${r})`;
  await exec(bin, ['-y', '-f', 'lavfi', '-i', `color=c=black:s=${w}x${h},format=gray,geq=lum='255*${inside}'`, '-frames:v', '1', file]);
}

/** Effect, dark edges and laid-over videos, one after the other, on top of `base`. */
export async function layOver(
  g: Graph,
  base: string,
  o: { bin: string; dir: string; scene: Scene; width: number; height: number; fps: number; durationMs: number; fxFile: string | null; shadeFile: string | null; files: Map<string, SourceFile> },
): Promise<string> {
  let v = base;
  const { width: W, height: H } = o;
  const fx = o.scene.fx;
  if (fx && o.fxFile) {
    const i = g.input('-stream_loop', '-1', '-i', o.fxFile);
    const fit = `fps=${o.fps},crop='min(iw,ih*${W}/${H})':'min(ih,iw*${H}/${W})',scale=${W}:${H}:flags=bilinear,setsar=1`;
    const s = fx.strength.toFixed(3);
    if (fx.colour) {
      const a = g.add([v], 'format=gbrp');
      const b = g.add([`${i}:v`], `${fit},format=gbrp`);
      v = g.add([a, b], `blend=all_mode=screen:all_opacity=${s},format=yuv420p`);
    } else {
      const a = g.add([v], 'format=yuv420p');
      // Black must be a real 0 here, or the whole picture gets a grey veil.
      const b = g.add([`${i}:v`], `${fit},format=yuv420p,lutyuv=y='clip((val-16)*255/219,0,255)'`);
      v = g.add([a, b], `blend=c0_mode=screen:c0_opacity=${s}:c1_mode=normal:c2_mode=normal`);
    }
  }
  if (o.shadeFile) {
    const i = g.input('-i', o.shadeFile);
    const b = g.add([`${i}:v`], 'format=yuva420p');
    v = g.add([v, b], 'overlay=0:0:format=yuv420:eof_action=repeat');
  }
  const u = unitPx(W, H);
  for (const [n, e] of o.scene.videoOverlays.entries()) {
    const f = o.files.get(e.media?.mediaId ?? e.media?.url ?? '');
    if (!f || !e.media) continue;
    v = await layVideo(g, v, e, f, n, u, o);
  }
  return v;
}

async function layVideo(g: Graph, base: string, e: SceneElement, f: SourceFile, n: number, u: number, o: { bin: string; dir: string; width: number; height: number; fps: number; durationMs: number }): Promise<string> {
  const w = even(e.baseWidth * e.scale * e.stretchX * u);
  const h = even(e.baseWidth * e.scale * e.aspect * e.stretchY * u);
  const from = (e.startMs ?? 0) / 1000;
  const to = Math.min(o.durationMs, e.endMs ?? o.durationMs) / 1000;
  if (to <= from || w > o.width * 4 || h > o.height * 4) return base;
  const trim = f.ms > 0 ? (e.media!.trimMs ?? 0) % f.ms : (e.media!.trimMs ?? 0);
  const i = f.video ? g.input('-stream_loop', '-1', '-ss', (trim / 1000).toFixed(3), '-t', (to - from + 0.2).toFixed(3), '-i', f.path) : g.input('-loop', '1', '-t', (to - from + 0.2).toFixed(3), '-i', f.path);
  let s = g.add([`${i}:v`], `setpts=PTS-STARTPTS+${num(from)}/TB,fps=${o.fps},crop='min(iw,ih*${w}/${h})':'min(ih,iw*${h}/${w})',scale=${w}:${h}:flags=bicubic,setsar=1${e.flipX ? ',hflip' : ''},format=yuva420p`);
  const shape = e.media!.shape;
  if (shape !== 'none') {
    const mask = path.join(o.dir, `mask${n}.png`);
    await makeMask(o.bin, mask, w, h, shape);
    const m = g.input('-loop', '1', '-framerate', String(o.fps), '-i', mask);
    const grey = g.add([`${m}:v`], `format=gray,setpts=PTS-STARTPTS+${num(from)}/TB`);
    s = g.add([s, grey], 'alphamerge=shortest=1');
  }
  const more: string[] = [];
  if (e.opacity < 1) more.push(`colorchannelmixer=aa=${e.opacity.toFixed(3)}`);
  if (e.rotation) more.push(`rotate=${num((e.rotation * Math.PI) / 180)}:ow='rotw(${num((e.rotation * Math.PI) / 180)})':oh='roth(${num((e.rotation * Math.PI) / 180)})':c=none`);
  if (more.length) s = g.add([s], more.join(','));
  return g.add([base, s], `overlay=x='${num((e.x / 100) * o.width)}-w/2':y='${num((e.y / 100) * o.height)}-h/2':format=yuv420:eof_action=pass:enable='between(t,${num(from)},${num(to)})'`);
}

export interface SoundTrack {
  file: string;
  startMs: number;
  endMs: number;
  trimMs: number;
  volume: number;
  fadeInMs: number;
  fadeOutMs: number;
  loop: boolean;
}
/** The recitation with voice, sounds and own audio under it. */
export function mixAudio(g: Graph, recitation: string, volume: number, tracks: SoundTrack[], durationMs: number): string {
  const main = g.add([recitation], `aresample=48000,aformat=channel_layouts=stereo,volume=${volume.toFixed(3)},apad`);
  const all = [main];
  for (const t of tracks) {
    const end = Math.min(t.endMs, durationMs);
    const len = (end - t.startMs) / 1000;
    if (len <= 0.02 || t.volume <= 0) continue;
    const i = g.input(...(t.loop ? ['-stream_loop', '-1'] : []), '-i', t.file);
    const fades = `${t.fadeInMs > 0 ? `,afade=t=in:st=0:d=${Math.min(len, t.fadeInMs / 1000)}` : ''}${t.fadeOutMs > 0 ? `,afade=t=out:st=${Math.max(0, len - t.fadeOutMs / 1000).toFixed(3)}:d=${Math.min(len, t.fadeOutMs / 1000)}` : ''}`;
    all.push(g.add([`${i}:a`], `aresample=48000,aformat=channel_layouts=stereo,atrim=start=${(t.trimMs / 1000).toFixed(3)}:duration=${len.toFixed(3)},asetpts=PTS-STARTPTS,volume=${t.volume.toFixed(3)}${fades},adelay=${Math.round(t.startMs)}:all=1`));
  }
  const sum = all.length > 1 ? g.add(all, `amix=inputs=${all.length}:duration=first:normalize=0`) : main;
  return g.add([sum], 'alimiter=limit=0.97:level=0');
}
