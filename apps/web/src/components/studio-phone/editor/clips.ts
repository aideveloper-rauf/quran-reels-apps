/** Background clips and added sounds: how they are changed. */
import type { AudioTrackItem, BackgroundClip, BackgroundStage } from '@quran-reels/shared-types';
import { BACKGROUND_VIDEOS, videoPoster } from '../../studio-design/backgroundVideos.ts';
import { templateBackground, isVideoUrl } from '../../studio-design/templateDefaults.ts';
import { newId } from './media.ts';
import type { Player } from './player.ts';
import type { Editor } from './useEditor.ts';

const EMPTY: BackgroundStage = { layout: 'full', transition: 'fade', transitionMs: 700, even: true, items: [] };

/** The lengths that are really shown (evenly shared ones are worked out by the scene). */
const withLengths = (ed: Editor, st: BackgroundStage): BackgroundClip[] => st.items.map((c) => ({ ...c, durationMs: ed.scene?.stage?.items.find((x) => x.id === c.id)?.durationMs ?? c.durationMs }));

export function setStage(ed: Editor, fn: (s: BackgroundStage) => Partial<BackgroundStage>, key = '') {
  ed.change((snap) => {
    const cur = snap.design.clips ?? EMPTY;
    const next = { ...cur, ...fn(cur) };
    return { ...(next.items.length ? { backgroundMediaId: null } : {}), design: { ...snap.design, clips: next.items.length ? next : null } };
  }, key);
}
export const setClip = (ed: Editor, id: string, patch: Partial<BackgroundClip>, key = '') => setStage(ed, (s) => ({ items: s.items.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), key);

/** Changes one length; the others keep what they have now. */
export const setClipLength = (ed: Editor, id: string, ms: number, key = '') => setStage(ed, (s) => ({ even: false, items: withLengths(ed, s).map((c) => (c.id === id ? { ...c, durationMs: Math.max(300, Math.round(ms)) } : c)) }), key);

export function addClip(ed: Editor, clip: Omit<BackgroundClip, 'id' | 'durationMs'>, ms = 5000): string {
  const id = newId('bg');
  setStage(ed, (s) => ({ items: [...(s.even === false ? withLengths(ed, s) : s.items), { ...clip, id, durationMs: ms }].slice(0, 36) }));
  return id;
}
export function moveClip(ed: Editor, id: string, by: -1 | 1) {
  setStage(ed, (s) => {
    const clip = s.items.find((c) => c.id === id);
    const same = s.items.filter((c) => c.pane === clip?.pane);
    const other = same[same.findIndex((c) => c.id === id) + by];
    if (!clip || !other) return {};
    return { items: s.items.map((c) => (c.id === id ? other : c.id === other.id ? clip : c)) };
  });
}

/** From one background to several clips: what is there now becomes the first. */
export async function startClips(ed: Editor) {
  const s = ed.snap!;
  const url = s.design.presetBackgroundUrl || templateBackground(ed.templates.find((t) => t.id === s.templateId) ?? null);
  const first: Omit<BackgroundClip, 'id' | 'durationMs'> | null = s.backgroundMediaId
    ? { pane: 0, mediaId: s.backgroundMediaId, kind: (await ed.mediaKind(s.backgroundMediaId)) ?? 'image', label: 'My background' }
    : url.includes('gradient(') || !/^(\/(images|templates|studio)\/|https:\/\/audio\.quranstudio\.org\/)/.test(url)
      ? null
      : { pane: 0, url, kind: isVideoUrl(url) ? 'video' : 'image', label: BACKGROUND_VIDEOS.find((v) => v.videoUrl === url)?.name ?? 'Background' };
  const items = first ? [{ ...first, id: newId('bg'), durationMs: 5000 }] : [];
  ed.change((x) => ({ backgroundMediaId: items.length ? null : x.backgroundMediaId, design: { ...x.design, clips: items.length ? { ...EMPTY, items } : null } }));
}
/** Back to one background: the first clip. */
export function endClips(ed: Editor) {
  ed.change((s) => {
    const c = s.design.clips?.items[0];
    return { backgroundMediaId: c?.mediaId ?? null, design: { ...s.design, clips: null, ...(c?.url ? { presetBackgroundUrl: c.url } : {}) } };
  });
}
export const clipThumb = (c: BackgroundClip, urls: Record<string, string>): string | null => (c.mediaId ? (c.kind === 'image' ? (urls[c.mediaId] ?? null) : null) : c.url ? (c.kind === 'image' ? c.url : (BACKGROUND_VIDEOS.find((v) => v.videoUrl === c.url)?.poster ?? videoPoster(c.url) ?? null)) : null);

/* ── Sounds ── */

export const tracksOf = (ed: Editor): AudioTrackItem[] => ed.snap?.design.audio?.tracks ?? [];
export const setTracks = (ed: Editor, fn: (t: AudioTrackItem[]) => AudioTrackItem[], key = '') => ed.design((d) => ({ audio: { recitationVolume: d.audio?.recitationVolume ?? 1, tracks: fn(d.audio?.tracks ?? []) } }), key);
export const setTrack = (ed: Editor, id: string, patch: Partial<AudioTrackItem>, key = '') => setTracks(ed, (l) => l.map((t) => (t.id === id ? { ...t, ...patch } : t)), key);

/** Adds a sound at the white line. Nature sounds go on softly until the end of the video. */
export function addTrack(ed: Editor, player: Player, s: { kind: AudioTrackItem['kind']; label: string; url?: string; mediaId?: string; ms: number; loop?: boolean }): string {
  const id = newId('snd');
  const startMs = Math.round(Math.max(0, Math.min(ed.durationMs - 200, player.time())));
  const endMs = Math.round(s.loop ? ed.durationMs : Math.min(ed.durationMs, startMs + (s.ms || 5000)));
  const long = endMs - startMs > 4000;
  setTracks(ed, (l) => [...l, { id, kind: s.kind, label: s.label.slice(0, 80), url: s.url, mediaId: s.mediaId, startMs, endMs, trimMs: 0, fileMs: s.ms || undefined, loop: s.loop, volume: s.kind === 'voice' ? 1 : s.loop || s.kind === 'audio' ? 0.35 : 0.8, fadeInMs: long && s.kind !== 'voice' ? 800 : 0, fadeOutMs: long && s.kind !== 'voice' ? 1200 : 0 }].slice(0, 40));
  return id;
}
