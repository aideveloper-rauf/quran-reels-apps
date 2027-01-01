/** Saves a finished video on the phone, or hands it to another app. */
import { api } from '../../../services/api.ts';

const fileName = (title: string) => title.replace(/[^\w\- ]+/g, '').trim() || 'quran-video';
export interface VideoFile {
  /** Plays the video. */
  url: string;
  /** Saves the video as a file. */
  saveUrl: string;
  file: File | null;
}
export const isApple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * The video as a file, loaded before a button is pressed: a phone opens its share menu (which has
 * "Save Video" on an iPhone) only directly after a tap, not after a long download.
 */
export async function loadVideoFile(accessToken: string, exportId: string, title: string, onProgress?: (pct: number) => void): Promise<VideoFile> {
  const name = fileName(title);
  const [play, save] = await Promise.all([api.getExportDownload(accessToken, exportId), api.getExportDownload(accessToken, exportId, name)]);
  const v = { url: play.downloadUrl, saveUrl: save.downloadUrl };
  try {
    const res = await fetch(v.url);
    if (!res.ok || !res.body) throw new Error(String(res.status));
    const total = Number(res.headers.get('content-length')) || 0;
    const parts: BlobPart[] = [];
    let got = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value as BlobPart);
      got += value.length;
      if (total) onProgress?.(Math.min(100, Math.round((got / total) * 100)));
    }
    if (total && got < total) throw new Error('The connection was lost.');
    return { ...v, file: new File(parts, `${name}.mp4`, { type: 'video/mp4' }) };
  } catch {
    return { ...v, file: null };
  }
}

function download(href: string, name: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const shares = (v: VideoFile) => Boolean(v.file && navigator.canShare?.({ files: [v.file] }));
async function openMenu(v: VideoFile): Promise<boolean> {
  try {
    // Only the file: with a title or text some apps take the text and leave the video out.
    await navigator.share({ files: [v.file!] });
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return false;
    throw err;
  }
}

/** Saves the video. Returns what to tell the user, or null. Call it directly in a tap. */
export async function saveVideo(v: VideoFile): Promise<string | null> {
  if (isApple() && shares(v)) {
    try {
      return (await openMenu(v)) ? 'Saved, if you chose “Save Video”. You find it in Photos.' : null;
    } catch {
      /* fall through to the file download */
    }
  }
  const name = v.file?.name ?? 'quran-video.mp4';
  if (v.file && !isApple()) {
    const url = URL.createObjectURL(v.file);
    download(url, name);
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } else download(v.saveUrl, name);
  return isApple() ? 'The video is being saved in the Files app, under Downloads.' : 'The video is saved in your downloads.';
}

/** Hands the video to another app through the phone's share menu. */
export async function shareVideo(v: VideoFile, app?: string): Promise<string | null> {
  if (!shares(v)) {
    const note = await saveVideo(v);
    return `${note ?? ''} ${app && app !== 'More' ? `Open ${app} and choose it there.` : 'This browser cannot hand videos to other apps.'}`.trim();
  }
  try {
    await openMenu(v);
    return null;
  } catch {
    return 'The share menu could not be opened. Use “Save to phone” instead.';
  }
}
