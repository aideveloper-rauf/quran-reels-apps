/** Files from the phone: made ready (size, type), uploaded, measured. */
import { api } from '../../../services/api.ts';
import { rememberMedia } from '../../scene/StageMedia.tsx';

export interface Uploaded {
  mediaId: string;
  kind: 'image' | 'video' | 'audio';
  name: string;
  /** Height / width. */
  aspect: number;
  durationMs: number;
}
const MAX = 75 * 1024 * 1024;
const TYPES: Record<string, string> = {
  'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/vnd.wave': 'audio/wav', 'audio/mp3': 'audio/mpeg', 'audio/m4a': 'audio/mp4', 'audio/x-m4a': 'audio/mp4', 'audio/aacp': 'audio/aac', 'audio/x-aac': 'audio/aac', 'video/x-m4v': 'video/mp4',
};
const BY_END: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const END: Record<string, string> = { 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('This picture could not be opened.'));
    im.src = src;
  });
const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('The picture could not be prepared.'))), type, q));

/** Pictures are brought to a size a video can use; any kind the phone can show becomes JPEG or PNG. */
async function readyPicture(blob: Blob): Promise<{ blob: Blob; aspect: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const im = await loadImage(url);
    const scale = Math.min(1, 2160 / Math.max(im.naturalWidth, im.naturalHeight));
    const aspect = im.naturalHeight / im.naturalWidth;
    if (scale === 1 && /^image\/(jpeg|png|webp)$/.test(blob.type) && blob.size < 4_000_000) return { blob, aspect };
    const c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * scale);
    c.height = Math.round(im.naturalHeight * scale);
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
    // Cut-out pictures keep their see-through parts.
    return { blob: blob.type === 'image/png' || blob.type === 'image/webp' ? await toBlob(c, 'image/png') : await toBlob(c, 'image/jpeg', 0.9), aspect };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function measure(url: string, kind: 'video' | 'audio'): Promise<{ aspect: number; durationMs: number }> {
  return new Promise((resolve) => {
    const el = document.createElement(kind);
    const done = () => {
      const v = el as HTMLVideoElement;
      resolve({ aspect: kind === 'video' && v.videoWidth ? v.videoHeight / v.videoWidth : 9 / 16, durationMs: Number.isFinite(el.duration) ? Math.round(el.duration * 1000) : 0 });
      el.removeAttribute('src');
    };
    const timer = window.setTimeout(done, 6000);
    el.preload = 'metadata';
    el.muted = true;
    el.onloadedmetadata = el.onerror = () => {
      window.clearTimeout(timer);
      done();
    };
    el.src = url;
    el.load();
  });
}

export async function uploadMedia(token: string, file: Blob & { name?: string }, onProgress: (pct: number) => void, knownMs = 0): Promise<Uploaded> {
  const name = file.name || 'file';
  const raw = (file.type || '').split(';')[0].toLowerCase();
  const type = TYPES[raw] ?? (raw || BY_END[name.split('.').pop()?.toLowerCase() ?? ''] || '');
  const kind = type.startsWith('video/') ? 'video' : type.startsWith('audio/') ? 'audio' : type.startsWith('image/') ? 'image' : null;
  if (!kind || (kind !== 'image' && !END[type])) throw new Error('This kind of file cannot be used. Pictures, MP4 / MOV videos and MP3 / M4A / WAV sounds work.');
  onProgress(1);
  let blob: Blob = raw === type ? file : file.slice(0, file.size, type);
  let aspect = 1;
  let durationMs = knownMs;
  if (kind === 'image') ({ blob, aspect } = await readyPicture(blob));
  if (blob.size > MAX) throw new Error(`This file has ${Math.round(blob.size / 1024 / 1024)} MB. Up to 75 MB can be used: please choose a shorter one.`);
  const local = URL.createObjectURL(blob);
  if (kind !== 'image' && !knownMs) ({ aspect, durationMs } = await measure(local, kind));
  const mime = blob.type || type;
  const base = name.replace(/\.[a-z0-9]+$/i, '').slice(0, 120) || kind;
  const intent = await api.requestMediaUploadIntent(token, { fileName: `${base}.${END[mime] ?? 'bin'}`, mimeType: mime, sizeBytes: blob.size, assetType: kind });
  await api.uploadFileDirectToR2(intent.presignedPutUrl, new File([blob], base, { type: mime }), (p) => onProgress(Math.max(1, Math.min(97, p))));
  await api.completeMediaUpload(token, intent.mediaId);
  // The file on the phone is used for the preview: nothing has to be loaded again.
  rememberMedia(intent.mediaId, local);
  return { mediaId: intent.mediaId, kind, name: base, aspect, durationMs };
}

export const newId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
