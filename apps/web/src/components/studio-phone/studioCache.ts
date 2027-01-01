/**
 * What the phone Studio showed last time, kept on this phone so it opens at once; the fresh list
 * replaces it a moment later. Forgotten when the person signs out.
 */
import type { ProjectSummary, TemplateItem } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';

const LIST = 'qs.studio.list';
const TEMPLATES = 'qs.studio.templates';
function read<T>(key: string): T | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(v) ? (v as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* no room or no storage: it only loads a little slower */
  }
}
export const lastProjects = () => read<ProjectSummary[]>(LIST);
export const keepProjects = (p: ProjectSummary[]) => write(LIST, p.slice(0, 30));
export const lastTemplates = () => read<TemplateItem[]>(TEMPLATES);
export function forgetStudio() {
  try {
    localStorage.removeItem(LIST);
  } catch {
    /* nothing was kept */
  }
}
const fresh = () =>
  api.getTemplates().then((r) => {
    write(TEMPLATES, r.templates);
    return r;
  });
/** The templates of last time at once, renewed in the background; only the first time it waits. */
export function quickTemplates(): Promise<{ templates: TemplateItem[] }> {
  const old = lastTemplates();
  const now = fresh();
  if (!old?.length) return now;
  void now.catch(() => undefined);
  return Promise.resolve({ templates: old });
}
