import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const cache = new Map<string, string>();

/** Locates ffmpeg / ffprobe: FFMPEG_PATH / FFPROBE_PATH, then PATH, then the WinGet install. */
export async function resolveMediaBin(name: 'ffmpeg' | 'ffprobe'): Promise<string> {
  const hit = cache.get(name);
  if (hit) return hit;
  const envPath = name === 'ffmpeg' ? process.env.FFMPEG_PATH : process.env.FFPROBE_PATH;
  const exeName = process.platform === 'win32' ? `${name}.exe` : name;
  const candidates = [
    envPath,
    name,
    path.join(
      process.env.LOCALAPPDATA || '',
      'Microsoft',
      'WinGet',
      'Packages',
      'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe',
      'ffmpeg-9.1-full_build',
      'bin',
      exeName,
    ),
  ].filter((x): x is string => Boolean(x));

  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ['-version'], { timeout: 5000 });
      cache.set(name, bin);
      return bin;
    } catch {
      // Try next candidate
    }
  }
  return name;
}
