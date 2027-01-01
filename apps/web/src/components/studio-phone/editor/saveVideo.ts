/** Downloads a finished video, or hands it to the phone's share menu (Instagram, WhatsApp…). */
import { api } from '../../../services/api.ts';

const fileName = (title: string) => title.replace(/[^\w\- ]+/g, '').trim() || 'quran-video';

export async function saveVideo(accessToken: string, exportId: string, title: string) {
  // The link itself makes the browser save the file: no need to load the video into the page.
  const { downloadUrl } = await api.getExportDownload(accessToken, exportId, fileName(title));
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * The video as a file, loaded before the Share button is pressed: a phone only opens its share
 * menu directly after a tap, not after a long download.
 */
export async function loadVideoFile(accessToken: string, exportId: string, title: string): Promise<{ url: string; file: File | null }> {
  const { downloadUrl } = await api.getExportDownload(accessToken, exportId, fileName(title));
  try {
    const res = await fetch(downloadUrl);
    if (!res.ok) throw new Error(String(res.status));
    return { url: downloadUrl, file: new File([await res.blob()], `${fileName(title)}.mp4`, { type: 'video/mp4' }) };
  } catch {
    return { url: downloadUrl, file: null };
  }
}

/** Returns a message for the screen, or null when the share menu opened. */
export async function shareVideo(v: { url: string; file: File | null }, title: string): Promise<string | null> {
  try {
    if (v.file && navigator.canShare?.({ files: [v.file] })) await navigator.share({ files: [v.file], title });
    else if (navigator.share) await navigator.share({ title, url: v.url });
    else {
      await navigator.clipboard.writeText(v.url);
      return 'Private link copied. It works for a limited time.';
    }
    return null;
  } catch (err) {
    return err instanceof DOMException && err.name === 'AbortError' ? null : 'The share menu could not be opened. Use Download instead.';
  }
}
