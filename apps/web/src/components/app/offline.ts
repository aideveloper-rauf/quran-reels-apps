/** Recitations kept on this device (Cache Storage), so a surah plays without a connection. */
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api.ts';

const STORE = 'qs-audio-v1';
const keyOf = (reciter: string, surah: number) => `/offline-audio/${reciter}/${surah}`;
export interface Saved {
  reciter: string;
  surah: number;
  bytes: number;
}
const has = () => typeof caches !== 'undefined';
const changed = () => window.dispatchEvent(new Event('qs-offline'));

export async function savedUrl(reciter: string, surah: number): Promise<string | null> {
  if (!has() || !reciter) return null;
  try {
    const hit = await (await caches.open(STORE)).match(keyOf(reciter, surah));
    return hit ? URL.createObjectURL(await hit.blob()) : null;
  } catch {
    return null;
  }
}

export async function listSaved(): Promise<Saved[]> {
  if (!has()) return [];
  const store = await caches.open(STORE);
  const out: Saved[] = [];
  for (const req of await store.keys()) {
    const m = /\/offline-audio\/([^/]+)\/(\d+)$/.exec(new URL(req.url).pathname);
    const res = m && (await store.match(req));
    if (m && res) out.push({ reciter: m[1], surah: Number(m[2]), bytes: Number(res.headers.get('Content-Length')) || 0 });
  }
  return out.sort((a, b) => a.reciter.localeCompare(b.reciter) || a.surah - b.surah);
}

export async function saveSurah(reciter: string, surah: number, onProgress?: (share: number) => void) {
  if (!has()) throw new Error('storage');
  const res = await fetch(`/api/v1/discover/audio-download?reciter=${encodeURIComponent(reciter)}&surah=${surah}`);
  if (!res.ok || !res.body) throw new Error('download');
  const total = Number(res.headers.get('Content-Length')) || 0;
  const parts: BlobPart[] = [];
  let got = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.byteLength;
    if (total) onProgress?.(got / total);
  }
  if (total && got < total) throw new Error('download');
  const blob = new Blob(parts, { type: 'audio/mpeg' });
  await (await caches.open(STORE)).put(keyOf(reciter, surah), new Response(blob, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(blob.size) } }));
  void navigator.storage?.persist?.().catch(() => undefined);
  // The text and times go into the app's own copy as they are read once.
  await Promise.allSettled([api.getSurahAyahs(surah), api.discover.timings(reciter, surah), api.discover.wordTimings(reciter, surah), api.discover.audio(reciter, surah)]);
  changed();
}
export async function removeSaved(reciter: string, surah: number) {
  await (await caches.open(STORE)).delete(keyOf(reciter, surah));
  changed();
}

export function useSaved() {
  const [saved, setSaved] = useState<Saved[]>([]);
  const refresh = useCallback(() => void listSaved().then(setSaved).catch(() => undefined), []);
  useEffect(() => {
    refresh();
    window.addEventListener('qs-offline', refresh);
    return () => window.removeEventListener('qs-offline', refresh);
  }, [refresh]);
  return saved;
}
export const megabytes = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(bytes ? 0.1 : 0, bytes / 1e6).toFixed(bytes >= 1e7 ? 0 : 1)} MB`);
