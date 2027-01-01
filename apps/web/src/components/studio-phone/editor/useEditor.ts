/**
 * One project in the phone editor: loading, every change with undo, and saving a moment later.
 * It uses the same project data as the computer Studio, so a video can be started on one and
 * finished on the other.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildScene, ISTIADHA_TEXT, type Scene } from '@quran-reels/scene';
import type { EditorClip, EditorTrack, ProjectDesignConfig, ProjectSetupSettings, StudioReciterOption, SyncCanonicalAyah, TemplateItem, WordTimingEntry } from '@quran-reels/shared-types';
import { api } from '../../../services/api.ts';
import { designMediaIds, useMediaUrls } from '../../scene/StageMedia.tsx';
import { previewWords } from '../../studio-design/DesignLivePreviewPanel.tsx';
import { templateDesign } from '../../studio-design/templateDefaults.ts';
import { DEFAULT_DESIGN, errText, type ProjectState } from '../kit.tsx';
import { quickTemplates } from '../studioCache.ts';

/** What undo brings back. Words, reciter and ayahs are not part of it: they live on the server. */
interface Snapshot {
  design: ProjectDesignConfig;
  templateId: string | null;
  backgroundMediaId: string | null;
  showTranslation: boolean;
  clips: EditorClip[];
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
type Repeat = { wordId: number; startMs: number; endMs: number };
type TimedWord = { wordId: number; startMs: number; endMs: number };

/** Waits for a sync that the server still measures (own recordings have no published word times). */
async function waitForSync(token: string, jobId: string): Promise<void> {
  for (let i = 0; i < 90; i += 1) {
    const { alignment } = await api.getAlignmentJob(token, jobId);
    if (alignment.status === 'approved') return;
    if (alignment.status === 'needs_review') {
      await api.saveAlignmentCorrections(token, jobId, { approve: true, timings: alignment.words.map((w) => ({ wordId: w.wordId, startMs: w.startMs, endMs: w.endMs })) });
      return;
    }
    if (alignment.status === 'failed' || alignment.status === 'rejected') throw new Error(alignment.errorMessage ?? 'The words could not be matched to this recording.');
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error('Matching the words takes longer than usual. Please open the video again in a few minutes.');
}

/** Gives a project its reciter for its ayahs and matches the words. */
export async function setReciter(token: string, projectId: string, range: { surah: number; from: number; to: number }, reciter: { id: string } | { recitationId: string }): Promise<void> {
  const recitation = 'id' in reciter ? (await api.discover.importRecitation(token, { reciter: reciter.id, ...range })).recitation : null;
  const recitationId = recitation?.id ?? (reciter as { recitationId: string }).recitationId;
  const seconds = recitation ? Math.ceil(recitation.durationMs / 1000) : null;
  await api.updateProject(token, projectId, { recitationId, ...(seconds ? { targetDurationSec: Math.max(30, Math.min(180, seconds)) } : {}) });
  const { jobId, status } = await api.startAlignmentJob(token, projectId, recitationId);
  if (status !== 'approved') await waitForSync(token, jobId);
}

/** The catalogue reciter of a recitation ("rec:<id>"; older ones "qurani:<id>"). */
export const catalogId = (reciterId: string | null | undefined): string | null => /^(?:rec|qurani):(.+)$/.exec(reciterId ?? '')?.[1] ?? null;

export const rangeOf = (verses: Array<{ surahNumber: number; ayahNumber: number }>) => {
  if (!verses.length) return null;
  const surah = verses[0].surahNumber;
  const nums = verses.filter((v) => v.surahNumber === surah).map((v) => v.ayahNumber);
  return { surah, from: Math.min(...nums), to: Math.max(...nums) };
};
export const versesOf = (r: { surah: number; from: number; to: number }) => Array.from({ length: r.to - r.from + 1 }, (_, i) => ({ surahNumber: r.surah, ayahNumber: r.from + i }));

export function useEditor(token: string, projectId: string) {
  const [project, setProject] = useState<ProjectState | null>(null);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [ayahs, setAyahs] = useState<SyncCanonicalAyah[]>([]);
  const [words, setWordsState] = useState<WordTimingEntry[]>([]);
  const [repeats, setRepeats] = useState<Repeat[]>([]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [recitationMs, setRecitationMs] = useState(0);
  const [reciterName, setReciterName] = useState<string | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [tracks, setTracks] = useState<EditorTrack[]>([]);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<SaveState>('idle');
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);

  const snapRef = useRef(snap);
  snapRef.current = snap;
  const dirty = useRef({ design: false, clips: false, words: false });
  const lastPush = useRef({ key: '', at: 0 });
  const wordsRef = useRef(words);
  wordsRef.current = words;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const jobRef = useRef(jobId);
  jobRef.current = jobId;

  const load = useCallback(async () => {
    try {
      const [p, sync, tpl, ed] = await Promise.all([api.getProject(token, projectId), api.getLatestProjectAlignment(token, projectId), quickTemplates(), api.getEditorState(token, projectId)]);
      const s = p.project.settings;
      setProject(p.project);
      setTemplates(tpl.templates);
      setAyahs(sync.ayahs);
      const ok = sync.alignment && (sync.alignment.status === 'approved' || sync.alignment.status === 'needs_review') ? sync.alignment : null;
      setWordsState(ok?.words ?? []);
      setRepeats(ok?.repeats ?? []);
      setJobId(ok?.id ?? null);
      setRecitationMs(sync.project.recitationDurationMs);
      setReciterName(sync.project.reciterName);
      setTracks(ed.tracks);
      // A reload (new ayahs or reciter) keeps the design that is being edited.
      if (snapRef.current) setSnap((cur) => cur && { ...cur, clips: ed.clips });
      else {
        const own = p.project.templateId ? tpl.templates.find((t) => t.id === p.project.templateId) : null;
        // No template yet: the first one of the video's shape, so the video can always be made.
        const first = p.project.templateId ? null : (tpl.templates.find((t) => t.aspectRatio === s.aspectRatio) ?? tpl.templates[0] ?? null);
        const base = own ?? first;
        setSnap({
          design: s.design ? { ...DEFAULT_DESIGN, ...s.design } : base ? { ...DEFAULT_DESIGN, ...templateDesign(base) } : DEFAULT_DESIGN,
          templateId: p.project.templateId ?? first?.id ?? null,
          backgroundMediaId: p.project.backgroundMediaId,
          showTranslation: s.showTranslation !== false,
          clips: ed.clips,
        });
        if (first || !s.design) dirty.current.design = true;
      }
      if (sync.project.recitationId) {
        const r = await api.getRecitationStreamUrl(token, sync.project.recitationId).catch(() => null);
        setStreamUrl(r?.streamUrl ?? null);
      } else setStreamUrl(null);
      setError(null);
    } catch (err) {
      setError(errText(err, 'This video could not be opened.'));
    }
  }, [token, projectId]);
  useEffect(() => {
    void load();
  }, [load]);

  /** Changes the video. Changes with the same key close together are one undo step (a moving slider). */
  const change = useCallback((fn: (s: Snapshot) => Partial<Snapshot>, key = '') => {
    const cur = snapRef.current;
    if (!cur) return;
    const patch = fn(cur);
    const now = Date.now();
    if (!key || key !== lastPush.current.key || now - lastPush.current.at > 900) {
      setPast((p) => [...p.slice(-59), cur]);
      setFuture([]);
    }
    lastPush.current = { key, at: now };
    if (patch.clips) dirty.current.clips = true;
    if (Object.keys(patch).some((k) => k !== 'clips')) dirty.current.design = true;
    const next = { ...cur, ...patch };
    snapRef.current = next;
    setSnap(next);
  }, []);
  const design = useCallback((patch: Partial<ProjectDesignConfig> | ((d: ProjectDesignConfig) => Partial<ProjectDesignConfig>), key = '') => change((s) => ({ design: { ...s.design, ...(typeof patch === 'function' ? patch(s.design) : patch) } }), key), [change]);

  const travel = (from: Snapshot[], setFrom: typeof setPast, setTo: typeof setPast) => {
    const target = from[from.length - 1];
    const cur = snapRef.current;
    if (!target || !cur) return;
    setFrom(from.slice(0, -1));
    setTo((t) => [...t, cur]);
    lastPush.current = { key: '', at: 0 };
    dirty.current.design = true;
    if (target.clips !== cur.clips) dirty.current.clips = true;
    snapRef.current = target;
    setSnap(target);
  };

  const setWords = useCallback((next: WordTimingEntry[]) => {
    dirty.current.words = true;
    wordsRef.current = next;
    setWordsState(next);
  }, []);

  // One save at a time; what changes meanwhile is saved right after.
  const running = useRef<Promise<boolean> | null>(null);
  const save = useCallback(async (): Promise<boolean> => {
    while (running.current) await running.current;
    const s = snapRef.current;
    const d = { ...dirty.current };
    if (!s || !(d.design || d.clips || d.words)) return true;
    dirty.current = { design: false, clips: false, words: false };
    setSaving('saving');
    const job = (async () => {
      try {
        const timings: TimedWord[] = wordsRef.current.map((w) => ({ wordId: w.wordId, startMs: w.startMs, endMs: w.endMs }));
        if (d.design) await api.updateProject(token, projectId, { templateId: s.templateId, backgroundMediaId: s.backgroundMediaId, settings: { design: s.design, showTranslation: s.showTranslation } });
        if (d.clips) await api.saveEditorState(token, projectId, { tracks: tracksRef.current, clips: s.clips, summary: 'Edited on a phone' });
        if (d.words && jobRef.current) await api.saveAlignmentCorrections(token, jobRef.current, { approve: true, timings });
        setSaving('saved');
        return true;
      } catch {
        // Keep it marked as unsaved, so the next change or the export tries again.
        for (const k of ['design', 'clips', 'words'] as const) dirty.current[k] ||= d[k];
        setSaving('error');
        return false;
      }
    })();
    running.current = job;
    const ok = await job;
    running.current = null;
    return ok;
  }, [token, projectId]);

  useEffect(() => {
    const d = dirty.current;
    if (!(d.design || d.clips || d.words)) return;
    const timer = window.setTimeout(() => void save(), 900);
    return () => window.clearTimeout(timer);
  }, [snap, words, save]);
  // Leaving the editor or the app saves at once.
  useEffect(() => {
    const hide = () => document.visibilityState === 'hidden' && void save();
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      void save();
    };
  }, [save]);

  const setSettings = useCallback(
    async (patch: Partial<ProjectSetupSettings>) => {
      setProject((p) => p && { ...p, settings: { ...p.settings, ...patch } });
      await api.updateProject(token, projectId, { settings: patch });
    },
    [token, projectId],
  );

  const durationMs = Math.max(1000, recitationMs || (project?.targetDurationSec ?? 30) * 1000);
  const sceneWords = useMemo(() => previewWords(ayahs, words, durationMs), [ayahs, words, durationMs]);
  const textClips = useMemo(() => (snap?.clips ?? []).filter((c) => typeof c.properties?.customText === 'string'), [snap?.clips]);

  /** Whether an uploaded file is a picture or a video. */
  const mediaKind = useCallback(async (id: string) => {
    const t = (await api.listMedia(token).catch(() => null))?.media.find((m) => m.id === id)?.assetType;
    return t === 'video' || t === 'image' ? t : null;
  }, [token]);
  const mediaUrls = useMediaUrls(token, designMediaIds(snap?.design));

  /** The same scene the finished video is made from. */
  const scene = useMemo<Scene | null>(() => {
    if (!snap || !project) return null;
    const visible = new Map(tracks.map((t) => [t.id, t.isVisible]));
    const kind = (k: EditorTrack['trackType']) => tracks.find((t) => t.trackType === k)?.isVisible ?? true;
    const layer = (id: string) => snap.design.layers?.find((l) => l.id === id)?.visible ?? true;
    const translations: Record<number, string> = {};
    for (const a of ayahs) if (a.translationText) translations[a.ayahNumber] = a.translationText;
    return buildScene({
      mediaUrls,
      intro: project.settings.istiadhaIntro === true ? { text: ISTIADHA_TEXT } : null,
      design: snap.design as unknown as Record<string, unknown>,
      words: sceneWords,
      repeats: words.length ? repeats : undefined,
      translations,
      customTextClips: textClips.filter((c) => visible.get(c.trackId) !== false).map((c) => ({ id: c.id, startMs: c.startMs, endMs: c.endMs, properties: c.properties })),
      visibility: { arabic: kind('arabic_text') && layer('arabic'), translation: snap.showTranslation && kind('translation_text') && layer('translation'), ayahBadge: kind('ayah_numbers') && layer('ayah_number'), elements: kind('decorative_elements') },
      durationMs,
      meta: { surahName: ayahs[0]?.surahNameTransliteration ?? '', surahNumber: ayahs[0]?.surahNumber ?? 0, reciterName: reciterName ?? '' },
    });
  }, [snap, project, tracks, ayahs, sceneWords, repeats, words.length, textClips, durationMs, reciterName, mediaUrls]);

  return {
    token,
    projectId,
    project,
    setProject,
    setSettings,
    templates,
    ayahs,
    words,
    setWords,
    synced: words.length > 0,
    durationMs,
    reciterName,
    streamUrl,
    tracks,
    snap,
    scene,
    mediaUrls,
    mediaKind,
    textClips,
    error,
    saving,
    change,
    design,
    undo: past.length ? () => travel(past, setPast, setFuture) : null,
    redo: future.length ? () => travel(future, setFuture, setPast) : null,
    save,
    reload: load,
  };
}
export type Editor = ReturnType<typeof useEditor>;
export type { StudioReciterOption };
