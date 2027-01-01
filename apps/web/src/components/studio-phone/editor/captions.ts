/** Captions made from the translation: a few words at a time, in step with the recitation. */
import type { CaptionCue } from '@quran-reels/shared-types';
import { activeAyahAt, type Scene } from '@quran-reels/scene';
import { newId } from './media.ts';

const size = (s: string) => s.length + 2;

/** Splits a text into lines of at most `max` words, rather at a comma or full stop. */
export function splitLines(text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur: string[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const left = words.length - i - 1;
    if (left && (cur.length >= max || (/[,.;:!?،؛]$/.test(w) && cur.length >= Math.ceil(max / 2) && left > 1))) {
      out.push(cur.join(' '));
      cur = [];
    }
  });
  if (cur.length === 1 && out.length) out[out.length - 1] += ` ${cur[0]}`;
  else if (cur.length) out.push(cur.join(' '));
  return out;
}
/** Shares the time from a to b among the lines, by their length. */
export function timeLines(lines: string[], a: number, b: number): CaptionCue[] {
  const all = lines.reduce((s, l) => s + size(l), 0);
  let at = a;
  return lines.map((text) => {
    const startMs = Math.round(at);
    at += ((b - a) * size(text)) / all;
    return { id: newId('cap'), startMs, endMs: Math.round(at), text };
  });
}
/** When each ayah is on screen. */
function ayahTimes(scene: Scene): Array<{ ayah: number; start: number; end: number }> {
  const out: Array<{ ayah: number; start: number; end: number }> = [];
  for (const ayah of scene.ayahOrder) {
    const w = activeAyahAt(scene, (scene.ayahStartMs.get(ayah) ?? 0) + 1);
    if (w && w.ayah === ayah) out.push(w);
  }
  return out;
}
export function translationCues(scene: Scene, max: number): CaptionCue[] {
  return ayahTimes(scene).flatMap((w) => {
    const text = scene.translations.get(w.ayah)?.trim();
    return text ? timeLines(splitLines(text, max), w.start, Math.min(w.end, scene.durationMs)) : [];
  });
}
/** What the captions depend on: another reciter, other ayahs or another language make them anew. */
export const cueKey = (scene: Scene): string => JSON.stringify([scene.durationMs, [...scene.ayahStartMs], [...scene.translations].map(([a, t]) => [a, t.length])]);
