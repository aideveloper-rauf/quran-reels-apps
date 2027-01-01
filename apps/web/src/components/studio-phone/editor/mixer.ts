/** Plays the added sounds (voice, effects, own audio) in time with the recitation, with their volume and fades. */
import type { AudioTrackItem } from '@quran-reels/shared-types';

export type MixTrack = AudioTrackItem & { src: string | undefined };

let ctx: AudioContext | null = null;
export function audioContext(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      // An iPhone with its ring switch off would otherwise play none of these sounds.
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session && session.type === 'auto') session.type = 'playback';
      ctx = new Ctx();
    }
    return ctx;
  } catch {
    return null;
  }
}
const buffers = new Map<string, Promise<AudioBuffer | null>>();
export function soundBuffer(src: string): Promise<AudioBuffer | null> {
  let b = buffers.get(src);
  if (!b) {
    b = (async () => {
      const c = audioContext();
      if (!c) return null;
      const res = await fetch(src);
      if (!res.ok) throw new Error(String(res.status));
      return c.decodeAudioData(await res.arrayBuffer());
    })().catch(() => {
      buffers.delete(src);
      return null;
    });
    buffers.set(src, b);
  }
  return b;
}

/** Plays one sound at once, to hear it before adding it. Returns a function that stops it. */
export function tryOut(src: string, onEnd: () => void): () => void {
  const c = audioContext();
  let node: AudioBufferSourceNode | null = null;
  let off = false;
  void c?.resume();
  void soundBuffer(src).then((b) => {
    if (off || !c || !b) return onEnd();
    node = c.createBufferSource();
    node.buffer = b;
    node.connect(c.destination);
    node.onended = onEnd;
    node.start(0, 0, 6);
  });
  return () => {
    off = true;
    try {
      node?.stop();
    } catch {
      /* not started */
    }
  };
}

export class Mixer {
  tracks: MixTrack[] = [];
  private nodes: AudioBufferSourceNode[] = [];
  private t0 = 0;
  private c0 = 0;
  private run = 0;
  load(tracks: MixTrack[]) {
    this.tracks = tracks;
    for (const t of tracks) if (t.src) void soundBuffer(t.src);
  }
  /** Called directly in the tap on Play: a phone allows sound only then. */
  wake() {
    if (this.tracks.length) void audioContext()?.resume();
  }
  start(ms: number) {
    this.stop();
    const c = ctx;
    if (!c || !this.tracks.length) return;
    const run = ++this.run;
    this.t0 = ms;
    this.c0 = c.currentTime;
    for (const t of this.tracks) {
      if (!t.src || t.endMs <= ms || t.volume <= 0) continue;
      void soundBuffer(t.src).then((b) => {
        if (!b || run !== this.run) return;
        const now = this.t0 + (c.currentTime - this.c0) * 1000;
        const from = Math.max(now, t.startMs);
        if (from >= t.endMs) return;
        const into = (from - t.startMs + (t.trimMs ?? 0)) / 1000;
        if (!t.loop && into >= b.duration) return;
        const when = c.currentTime + (from - now) / 1000;
        const at = (x: number) => when + (x - from) / 1000;
        const node = c.createBufferSource();
        node.buffer = b;
        node.loop = t.loop === true;
        const gain = c.createGain();
        const fadeIn = t.fadeInMs ?? 0;
        const fadeOut = t.fadeOutMs ?? 0;
        const level = (x: number) => t.volume * Math.min(1, fadeIn ? (x - t.startMs) / fadeIn : 1, fadeOut ? (t.endMs - x) / fadeOut : 1);
        gain.gain.setValueAtTime(Math.max(0, level(from)), when);
        if (fadeIn && t.startMs + fadeIn > from) gain.gain.linearRampToValueAtTime(t.volume, at(t.startMs + fadeIn));
        if (fadeOut && t.endMs > from) {
          gain.gain.setValueAtTime(Math.max(0, level(Math.max(from, t.endMs - fadeOut))), at(Math.max(from, t.endMs - fadeOut)));
          gain.gain.linearRampToValueAtTime(0, at(t.endMs));
        }
        node.connect(gain).connect(c.destination);
        node.start(when, t.loop ? into % b.duration : into);
        node.stop(at(t.endMs));
        this.nodes.push(node);
      });
    }
  }
  /** The recitation waited for its file, or was moved: everything starts again at the right place. */
  follow(ms: number) {
    if (!ctx || !this.tracks.length) return;
    if (Math.abs(this.t0 + (ctx.currentTime - this.c0) * 1000 - ms) > 160) this.start(ms);
  }
  stop() {
    this.run += 1;
    for (const n of this.nodes)
      try {
        n.stop();
      } catch {
        /* ended already */
      }
    this.nodes = [];
  }
}
