import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildScene, filterCss, unitPx } from '@quran-reels/scene';
import { SceneCanvas, type GesturePhase, type LayerAction, type LayerTransformPatch } from '../components/scene/SceneCanvas.tsx';
import { ScenePropertiesPanel, type TextLayerPatch } from '../components/scene/ScenePropertiesPanel.tsx';
import type { TextPreset } from '../components/scene/CreativeAssetSections.tsx';
import { TEXT_STYLE_PRESETS, type LookPreset } from '@quran-reels/scene';
import {
  ArrowLeft,
  BookOpen,
  Crop,
  Film,
  Frame,
  Gauge,
  Image as ImageIcon,
  Maximize2,
  Mic,
  MousePointer,
  Palette,
  Pause,
  Play,
  Save,
  Shapes,
  Sliders,
  Sparkles,
  Star,
  Timer,
  Type,
  Video,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  DesignElementItem,
  EditorClip,
  EditorTrack,
  MediaAssetItem,
  ProjectDesignConfig,
  ProjectSummary,
  SyncCanonicalAyah,
  TemplateItem,
  UserProfile,
  WordTimingEntry,
} from '@quran-reels/shared-types';
import { StudioHeader } from '../components/studio/StudioHeader.tsx';
import { StudioSidebar } from '../components/studio/StudioSidebar.tsx';
import { ELEMENT_PRESETS } from '../components/studio-design/DesignTabPanels.tsx';
import { getTemplatePreviewImage } from '../components/studio-design/templateVisuals.ts';
import { getFrameBorderClass } from '../components/studio-design/frameBorders.ts';
import { EditorExportModal } from '../components/studio-editor/EditorExportModal.tsx';
import {
  EditorLeftAssetsPanel,
  type EditorLeftTab,
} from '../components/studio-editor/EditorLeftAssetsPanel.tsx';
import {
  EditorPropertiesPanel,
  type EditorRightTab,
} from '../components/studio-editor/EditorPropertiesPanel.tsx';
import { EditorTimelinePanel } from '../components/studio-editor/EditorTimelinePanel.tsx';
import { CreationProgressStepper } from '../components/studio-setup/CreationProgressStepper.tsx';
import { api, ApiError } from '../services/api.ts';

interface StudioEditorPageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

const DEFAULT_DESIGN: ProjectDesignConfig = {
  themeColor: 'gold',
  quranTextStyle: 'uthmani-standard',
  translationStyle: 'clean-modern',
  highlightEffect: 'glow',
  animation: 'smooth-fade',
  backgroundAudioEnabled: false,
  autoWordHighlight: true,
  showAyahNumber: true,
  useArabicCalligraphy: false,
  cinematicEffects: true,
};

const THEME_ACCENTS: Record<ProjectDesignConfig['themeColor'], string> = {
  gold: '#D4AF6A',
  emerald: '#0D806A',
  teal: '#14B8A6',
  sapphire: '#3B82F6',
  ruby: '#E11D48',
  amethyst: '#8B5CF6',
};

function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const TIMELINE_H_KEY = 'qr.editor.timelineHeight';
const TIMELINE_MIN_H = 170;
const TIMELINE_MAX_H = 560;
/** Default dock height: ~30% of the window (230px on a 768px laptop, 300px on 1000px). */
function defaultTimelineHeight(): number {
  return typeof window === 'undefined' ? 290 : clampTimelineHeight(Math.round(window.innerHeight * 0.3));
}
function clampTimelineHeight(h: number): number {
  // Always leave room for the canvas: the timeline never takes more than half the window.
  const viewportCap = typeof window !== 'undefined' ? Math.max(TIMELINE_MIN_H, Math.round(window.innerHeight * 0.5)) : TIMELINE_MAX_H;
  return Math.round(Math.min(TIMELINE_MAX_H, viewportCap, Math.max(TIMELINE_MIN_H, h)));
}

export function StudioEditorPage({
  user,
  accessToken,
  onLogout,
}: StudioEditorPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetItem[]>([]);

  // Project & Canonical Data
  const [projectTitle, setProjectTitle] = useState('Untitled Quran Video');
  const [reciterName, setReciterName] = useState<string | null>(null);
  const [ayahs, setAyahs] = useState<SyncCanonicalAyah[]>([]);
  const [timings, setTimings] = useState<WordTimingEntry[]>([]);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [totalDurationMs, setTotalDurationMs] = useState(60000);

  // Visual / Design Config
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [selectedBackgroundMediaId, setSelectedBackgroundMediaId] = useState<string | null>(null);
  const [backgroundMediaUrl, setBackgroundMediaUrl] = useState<string | null>(null);
  const [mediaPreviewUrls, setMediaPreviewUrls] = useState<Record<string, string>>({});
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [resolution, setResolution] = useState<'720p' | '1080p' | '1440p' | '2160p'>('1080p');
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [design, setDesign] = useState<ProjectDesignConfig>(DEFAULT_DESIGN);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragTargetRef = useRef<string | null>(null);

  // Layer Style Properties
  const [fontSize, setFontSize] = useState(28);
  const [textColor, setTextColor] = useState('#F5F1E8');
  const [highlightColor, setHighlightColor] = useState('#D4AF6A');
  const [alignment, setAlignment] = useState<'left' | 'center' | 'right'>('center');
  const [lineSpacing, setLineSpacing] = useState(1.85);
  const [audioVolume, setAudioVolume] = useState(0.9);

  // Multi-track Timeline & Undo/Redo
  const [tracks, setTracks] = useState<EditorTrack[]>([]);
  const [clips, setClips] = useState<EditorClip[]>([]);
  const [undoStack, setUndoStack] = useState<Array<{ tracks: EditorTrack[]; clips: EditorClip[]; design: ProjectDesignConfig }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ tracks: EditorTrack[]; clips: EditorClip[]; design: ProjectDesignConfig }>>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [timelineZoom, setTimelineZoom] = useState(1);

  // Playback
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);

  // UI States
  const [leftTab, setLeftTab] = useState<EditorLeftTab>('media');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'video' | 'image' | 'audio'>('all');
  const [rightTab, setRightTab] = useState<EditorRightTab>('properties');
  const [activeTool, setActiveTool] = useState<string>('select');
  const [selectedCanvasTarget, setSelectedCanvasTarget] = useState<string | null>('arabic');
  const [rightPanelMode, setRightPanelMode] = useState<'layer' | 'project'>('layer');
  useEffect(() => {
    if (selectedCanvasTarget) setRightPanelMode('layer');
  }, [selectedCanvasTarget]);
  const resizeRef = useRef<{
    target: string;
    startX: number;
    startVal: number;
  } | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [pageError, setPageError] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const autosaveRef = useRef<number | null>(null);

  useEffect(() => {
    if (!projectId) {
      navigate('/app/studio/new', { replace: true });
      return;
    }

    let cancelled = false;
    async function init() {
      try {
        const [projRes, syncRes, editorRes, tplRes, mediaRes, projListRes] = await Promise.all([
          api.getProject(accessToken, projectId!),
          api.getLatestProjectAlignment(accessToken, projectId!),
          api.getEditorState(accessToken, projectId!),
          api.getTemplates(),
          api.listMedia(accessToken),
          api.listProjects(accessToken, 1, 6),
        ]);
        if (cancelled) return;

        const proj = projRes.project;
        setProjectTitle(proj.title || 'Untitled Quran Video');
        setAyahs(syncRes.ayahs);
        setTimings(syncRes.alignment?.words ?? []);
        setReciterName(syncRes.project.reciterName);
        setTotalDurationMs(editorRes.totalDurationMs);
        setTracks(editorRes.tracks);
        setClips(editorRes.clips);
        setSelectedTrackId(editorRes.tracks[0]?.id ?? null);
        setSelectedClipId(editorRes.clips[0]?.id ?? null);
        setTemplates(tplRes.templates);
        setMediaAssets(mediaRes.media);
        setProjects(projListRes.projects);
        setSelectedTemplateId(proj.templateId || tplRes.templates[0]?.id || null);
        setSelectedBackgroundMediaId(proj.backgroundMediaId || null);

        const s = (proj.settings ?? {}) as Record<string, unknown>;
        if (s.aspectRatio === '9:16' || s.aspectRatio === '1:1' || s.aspectRatio === '16:9') {
          setAspectRatio(s.aspectRatio);
        }
        if (s.resolution === '720p' || s.resolution === '1080p') {
          setResolution(s.resolution);
        }
        if (s.fps === 24 || s.fps === 30 || s.fps === 60) {
          setFps(s.fps);
        }
        if (s.design && typeof s.design === 'object') {
          const merged = { ...DEFAULT_DESIGN, ...(s.design as Partial<ProjectDesignConfig>) };
          setDesign(merged);
          if (merged.typography) {
            setFontSize(merged.typography.arabicFontSize);
            setTextColor(merged.typography.arabicColor);
            setLineSpacing(merged.typography.arabicLineHeight);
            if (merged.typography.highlightColor) {
              setHighlightColor(merged.typography.highlightColor);
            }
          }
        }

        if (syncRes.project.recitationId) {
          try {
            const st = await api.getRecitationStreamUrl(accessToken, syncRes.project.recitationId);
            if (!cancelled) setStreamUrl(st.streamUrl);
          } catch {
            // Audio stream unavailable
          }
        }
        setHydrated(true);
      } catch (err) {
        if (!cancelled) {
          setPageError(err instanceof ApiError ? err.message : 'Failed to load video editor.');
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [accessToken, navigate, projectId]);

  const fetchedMediaIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (mediaAssets.length === 0) return;
    let cancelled = false;
    const missing = mediaAssets
      .filter((m) => m.assetType !== 'audio' && !fetchedMediaIdsRef.current.has(m.id))
      .slice(0, 24);
    if (missing.length === 0) return;
    for (const m of missing) fetchedMediaIdsRef.current.add(m.id);
    Promise.all(
      missing.map(async (m) => {
        try {
          const r = await api.getMediaStreamUrl(accessToken, m.id);
          return [m.id, r.streamUrl] as const;
        } catch {
          return null;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const item of entries) {
        if (item) next[item[0]] = item[1];
      }
      if (Object.keys(next).length > 0) {
        setMediaPreviewUrls((prev) => ({ ...prev, ...next }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [accessToken, mediaAssets]);

  useEffect(() => {
    if (!selectedBackgroundMediaId) {
      setBackgroundMediaUrl(null);
      return;
    }
    let cancelled = false;
    api
      .getMediaStreamUrl(accessToken, selectedBackgroundMediaId)
      .then((r) => {
        if (!cancelled) setBackgroundMediaUrl(r.streamUrl);
      })
      .catch(() => {
        if (!cancelled) setBackgroundMediaUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, selectedBackgroundMediaId]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = audioVolume;
      audioRef.current.muted = muted;
      audioRef.current.playbackRate = speed;
    }
  }, [audioVolume, muted, speed]);

  useEffect(() => {
    function onWinMove(e: PointerEvent) {
      const r = resizeRef.current;
      if (!r) return;
      const dx = e.clientX - r.startX;
      if (r.target === 'arabic') {
        const nextSz = Math.max(16, Math.min(56, Math.round(r.startVal + dx * 0.25)));
        setFontSize(nextSz);
        setDesign((prev) => ({
          ...prev,
          typography: {
            arabicFontFamily: prev.typography?.arabicFontFamily ?? 'Amiri',
            arabicFontSize: nextSz,
            arabicLineHeight: prev.typography?.arabicLineHeight ?? lineSpacing,
            arabicLetterSpacing: prev.typography?.arabicLetterSpacing ?? 0,
            arabicColor: prev.typography?.arabicColor ?? textColor,
            arabicStrokeWidth: prev.typography?.arabicStrokeWidth ?? 0,
            arabicShadow: prev.typography?.arabicShadow ?? true,
            translationFontSize: prev.typography?.translationFontSize ?? 13,
            translationColor: prev.typography?.translationColor ?? '#D5DCE6',
            highlightColor: prev.typography?.highlightColor ?? highlightColor,
          },
        }));
      } else if (r.target.startsWith('el:')) {
        const elId = r.target.slice(3);
        const nextScale = Math.max(0.5, Math.min(2.2, Number((r.startVal + dx * 0.01).toFixed(2))));
        setDesign((prev) => ({
          ...prev,
          elements: (prev.elements ?? []).map((el) =>
            el.id === elId ? { ...el, scale: nextScale } : el,
          ),
        }));
      } else if (r.target.startsWith('clip:')) {
        const clipId = r.target.slice(5);
        const nextSz = Math.max(10, Math.min(48, Math.round(r.startVal + dx * 0.2)));
        setClips((prev) =>
          prev.map((c) =>
            c.id === clipId ? { ...c, properties: { ...c.properties, fontSize: nextSz } } : c,
          ),
        );
      }
    }
    function onWinUp() {
      resizeRef.current = null;
    }
    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
    };
  }, [highlightColor, lineSpacing, textColor]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    const tick = () => {
      if (audioRef.current) {
        setCurrentTimeMs(Math.round(audioRef.current.currentTime * 1000));
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing]);

  const saveEditor = useCallback(
    async (summary = 'Autosaved editor draft') => {
      if (!projectId || !hydrated) return;
      setSaveState('saving');
      try {
        await api.updateProject(accessToken, projectId, {
          templateId: selectedTemplateId,
          backgroundMediaId: selectedBackgroundMediaId,
          settings: { aspectRatio, resolution, fps, design },
        });
        await api.saveEditorState(accessToken, projectId, {
          tracks,
          clips,
          summary,
        });
        setSaveState('saved');
      } catch (err) {
        setSaveState('error');
        setPageError(err instanceof ApiError ? err.message : 'Failed to save editor draft.');
      }
    },
    [
      accessToken,
      aspectRatio,
      clips,
      design,
      fps,
      hydrated,
      projectId,
      resolution,
      selectedBackgroundMediaId,
      selectedTemplateId,
      tracks,
    ],
  );

  // Debounced autosave
  useEffect(() => {
    if (!hydrated) return;
    if (autosaveRef.current !== null) window.clearTimeout(autosaveRef.current);
    autosaveRef.current = window.setTimeout(() => {
      void saveEditor('Autosaved editor changes');
    }, 1500);
    return () => {
      if (autosaveRef.current !== null) window.clearTimeout(autosaveRef.current);
    };
  }, [clips, design, hydrated, saveEditor, tracks]);

  // Undo/redo covers the timeline AND every canvas/design change (move, resize, styles...).
  function pushHistory() {
    setUndoStack((u) => [...u.slice(-49), { tracks, clips, design }]);
    setRedoStack([]);
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { tracks, clips, design }]);
    setUndoStack((u) => u.slice(0, -1));
    setTracks(prev.tracks);
    setClips(prev.clips);
    setDesign(prev.design);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { tracks, clips, design }]);
    setRedoStack((r) => r.slice(0, -1));
    setTracks(next.tracks);
    setClips(next.clips);
    setDesign(next.design);
  }

  // Keyboard shortcuts: Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo (outside text inputs).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function handleSeek(ms: number) {
    const clamped = Math.max(0, Math.min(totalDurationMs, ms));
    setCurrentTimeMs(clamped);
    if (audioRef.current) {
      audioRef.current.currentTime = clamped / 1000;
    }
  }

  function togglePlay() {
    const el = audioRef.current;
    if (!el || !streamUrl) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }

  function handleToggleTrackProp(trackId: string, prop: 'isVisible' | 'isLocked' | 'isMuted') {
    pushHistory();
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, [prop]: !t[prop] } : t)));
  }

  function handleSplitSelectedClip() {
    const clip = clips.find((c) => c.id === selectedClipId);
    if (!clip) return;
    const splitAt = currentTimeMs > clip.startMs + 200 && currentTimeMs < clip.endMs - 200
      ? currentTimeMs
      : Math.round((clip.startMs + clip.endMs) / 2);
    if (splitAt <= clip.startMs || splitAt >= clip.endMs) return;

    pushHistory();
    const first: EditorClip = { ...clip, endMs: splitAt };
    const second: EditorClip = {
      ...clip,
      id: crypto.randomUUID(),
      startMs: splitAt,
      label: `${clip.label} (2)`,
    };
    setClips((prev) => prev.flatMap((c) => (c.id === clip.id ? [first, second] : [c])));
  }

  function handleDeleteSelectedClip() {
    if (!selectedClipId) return;
    pushHistory();
    setClips((prev) => prev.filter((c) => c.id !== selectedClipId));
    setSelectedClipId(null);
  }

  function handleDuplicateSelectedClip() {
    const clip = clips.find((c) => c.id === selectedClipId);
    if (!clip) return;
    pushHistory();
    const dur = clip.endMs - clip.startMs;
    const copy: EditorClip = {
      ...clip,
      id: crypto.randomUUID(),
      startMs: Math.min(totalDurationMs - 100, clip.endMs),
      endMs: Math.min(totalDurationMs, clip.endMs + dur),
      label: `${clip.label} (Copy)`,
    };
    setClips((prev) => [...prev, copy]);
    setSelectedClipId(copy.id);
  }

  async function handleUploadMedia(file: File) {
    setUploadingMedia(true);
    try {
      const assetType = file.type.startsWith('video/')
        ? 'video'
        : file.type.startsWith('audio/')
          ? 'audio'
          : 'image';
      const intent = await api.requestMediaUploadIntent(accessToken, {
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        assetType,
      });
      await api.uploadFileDirectToR2(intent.presignedPutUrl, file);
      await api.completeMediaUpload(accessToken, intent.mediaId);
      const list = await api.listMedia(accessToken);
      setMediaAssets(list.media);
      if (assetType !== 'audio') {
        setSelectedBackgroundMediaId(intent.mediaId);
      }
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to upload media.');
    } finally {
      setUploadingMedia(false);
    }
  }

  const activeTiming = useMemo(
    () => timings.find((t) => currentTimeMs >= t.startMs && currentTimeMs < t.endMs) ?? null,
    [currentTimeMs, timings],
  );

  const activeAyah = useMemo(() => {
    if (activeTiming) {
      const found = ayahs.find(
        (a) =>
          a.surahNumber === activeTiming.surahNumber &&
          a.ayahNumber === activeTiming.ayahNumber,
      );
      if (found) return found;
    }
    return ayahs[0] ?? null;
  }, [activeTiming, ayahs]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [selectedTemplateId, templates],
  );

  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) ?? null;
  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;
  const arabicTrackVisible = tracks.find((t) => t.trackType === 'arabic_text')?.isVisible ?? true;
  const transTrackVisible = tracks.find((t) => t.trackType === 'translation_text')?.isVisible ?? true;
  const ayahBadgeVisible = tracks.find((t) => t.trackType === 'ayah_numbers')?.isVisible ?? true;
  const elementsVisible = tracks.find((t) => t.trackType === 'decorative_elements')?.isVisible ?? true;
  const bgVideoVisible = tracks.find((t) => t.trackType === 'background_video')?.isVisible ?? true;
  const bgImageVisible = tracks.find((t) => t.trackType === 'background_image')?.isVisible ?? true;
  const selectedMediaAsset = mediaAssets.find((m) => m.id === selectedBackgroundMediaId) ?? null;
  const previewBg =
    backgroundMediaUrl ||
    design.presetBackgroundUrl ||
    getTemplatePreviewImage(activeTemplate?.id, activeTemplate?.category);
  const firstSurah = ayahs[0];

  const layout = design.layout ?? {
    arabicX: 50,
    arabicY: 46,
    translationX: 50,
    translationY: 70,
    ayahBadgeX: 50,
    ayahBadgeY: 20,
    safeZoneGuides: false,
    vignetteIntensity: 45,
    backgroundBlur: 0,
    kenBurnsZoom: true,
    frameBorder: 'gold-thin' as const,
  };
  const typo = design.typography ?? {
    arabicFontFamily: 'Amiri' as const,
    arabicFontSize: fontSize,
    arabicLineHeight: lineSpacing,
    arabicLetterSpacing: 0,
    arabicColor: textColor,
    arabicStrokeWidth: 0,
    arabicShadow: true,
    translationFontSize: 13,
    translationColor: '#D5DCE6',
    highlightColor,
  };
  const accentHex = THEME_ACCENTS[design.themeColor] ?? '#D4AF6A';

  // ---- Shared scene (identical to the MP4 renderer) -----------------------------------
  const scene = useMemo(() => {
    const translations: Record<number, string> = {};
    for (const a of ayahs) if (a.translationText) translations[a.ayahNumber] = a.translationText;
    const trackVisible = new Map(tracks.map((t) => [t.id, t.isVisible]));
    return buildScene({
      design: design as unknown as Record<string, unknown>,
      words: timings.map((w) => ({
        wordId: w.wordId,
        ayahNumber: w.ayahNumber,
        token: w.tokenCanonical,
        startMs: w.startMs,
        endMs: w.endMs,
      })),
      translations,
      customTextClips: clips
        .filter((c) => typeof c.properties?.customText === 'string' && trackVisible.get(c.trackId) !== false)
        .map((c) => ({ id: c.id, startMs: c.startMs, endMs: c.endMs, properties: c.properties })),
      visibility: {
        arabic: arabicTrackVisible,
        translation: transTrackVisible,
        ayahBadge: ayahBadgeVisible,
        elements: elementsVisible,
      },
      durationMs: totalDurationMs,
      meta: {
        surahName: ayahs[0]?.surahNameTransliteration ?? '',
        surahNumber: ayahs[0]?.surahNumber ?? 0,
        reciterName: reciterName ?? '',
      },
    });
  }, [ayahs, tracks, design, timings, clips, arabicTrackVisible, transTrackVisible, ayahBadgeVisible, elementsVisible, totalDurationMs, reciterName]);

  // Docked timeline height (desktop), persisted like an NLE panel layout.
  const [timelineHeight, setTimelineHeight] = useState<number>(() => {
    const saved = Number(typeof window !== 'undefined' ? window.localStorage.getItem(TIMELINE_H_KEY) : NaN);
    return Number.isFinite(saved) && saved > 0 ? clampTimelineHeight(saved) : defaultTimelineHeight();
  });
  useEffect(() => {
    window.localStorage.setItem(TIMELINE_H_KEY, String(timelineHeight));
  }, [timelineHeight]);
  function startTimelineResize(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = timelineHeight;
    const onMove = (ev: PointerEvent) => setTimelineHeight(clampTimelineHeight(startH + (startY - ev.clientY)));
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  // Canvas size follows the available space (bigger, sharper preview than a fixed 248px phone).
  const stageAreaRef = useRef<HTMLDivElement | null>(null);
  const [stageArea, setStageArea] = useState({ w: 360, h: 560 });
  useEffect(() => {
    const el = stageAreaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setStageArea({ w: Math.max(160, width), h: Math.max(200, height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const canvasSize = useMemo(() => {
    const ratio = aspectRatio === '9:16' ? 9 / 16 : aspectRatio === '1:1' ? 1 : 16 / 9;
    const pad = 28;
    let h = stageArea.h - pad;
    let w = h * ratio;
    if (w > stageArea.w - pad) {
      w = stageArea.w - pad;
      h = w / ratio;
    }
    return { width: Math.max(120, Math.round(w)), height: Math.max(120, Math.round(h)) };
  }, [aspectRatio, stageArea]);
  const bgFilterCss = filterCss(scene.filter, scene.backgroundBlur * unitPx(canvasSize.width, canvasSize.height));

  // Snapshot of the selected layer when a gesture starts; resize is relative to it.
  const gestureStartRef = useRef<{ fontSize?: number; scale?: number } | null>(null);

  function updateTypography(patch: Record<string, unknown>) {
    setDesign((prev) => ({
      ...prev,
      typography: { ...(prev.typography ?? typo), ...patch } as ProjectDesignConfig['typography'],
    }));
  }

  function updateLayout(patch: Record<string, unknown>) {
    setDesign((prev) => ({
      ...prev,
      layout: { ...(prev.layout ?? layout), ...patch } as ProjectDesignConfig['layout'],
    }));
  }

  function handleLayerTransform(id: string, patch: LayerTransformPatch, phase: GesturePhase) {
    if (phase === 'start') {
      pushHistory();
      if (id === 'arabic') gestureStartRef.current = { fontSize: scene.arabic.style.fontSize };
      else if (id === 'translation') gestureStartRef.current = { fontSize: scene.translation.style.fontSize };
      else if (id === 'ayahBadge') gestureStartRef.current = { scale: scene.ayahBadge.scale };
      else if (id.startsWith('el:')) gestureStartRef.current = { scale: scene.elements.find((e) => e.id === id.slice(3))?.scale ?? 1 };
      else if (id.startsWith('clip:')) gestureStartRef.current = { fontSize: scene.customTexts.find((c) => c.id === id.slice(5))?.style.fontSize ?? 16 };
      setSelectedCanvasTarget(id);
      setRightTab('properties');
      return;
    }
    if (phase === 'end') {
      gestureStartRef.current = null;
      return;
    }
    const start = gestureStartRef.current ?? {};
    const clampPos = (v: number) => Math.max(-20, Math.min(120, v));
    const scaled = (base: number | undefined, min: number, max: number) =>
      Math.max(min, Math.min(max, Number(((base ?? 1) * (patch.scaleFactor ?? 1)).toFixed(2))));

    if (id === 'arabic' || id === 'translation') {
      const key = id === 'arabic' ? 'arabic' : 'translation';
      if (patch.x !== undefined || patch.y !== undefined) {
        updateLayout({
          ...(patch.x !== undefined ? { [`${key}X`]: clampPos(patch.x) } : {}),
          ...(patch.y !== undefined ? { [`${key}Y`]: clampPos(patch.y) } : {}),
        });
      }
      const typoPatch: Record<string, unknown> = {};
      if (patch.scaleFactor !== undefined) {
        const next = id === 'arabic' ? scaled(start.fontSize, 8, 160) : scaled(start.fontSize, 6, 90);
        typoPatch[id === 'arabic' ? 'arabicFontSize' : 'translationFontSize'] = Math.round(next * 2) / 2;
        if (id === 'arabic') setFontSize(Math.round(next));
      }
      if (patch.rotation !== undefined) typoPatch[`${key}Rotation`] = patch.rotation;
      if (patch.widthPct !== undefined) typoPatch[`${key}WidthPct`] = patch.widthPct;
      if (Object.keys(typoPatch).length) updateTypography(typoPatch);
    } else if (id === 'ayahBadge') {
      updateLayout({
        ...(patch.x !== undefined ? { ayahBadgeX: clampPos(patch.x) } : {}),
        ...(patch.y !== undefined ? { ayahBadgeY: clampPos(patch.y) } : {}),
        ...(patch.scaleFactor !== undefined ? { ayahBadgeScale: scaled(start.scale, 0.2, 6) } : {}),
      });
    } else if (id.startsWith('el:')) {
      const elId = id.slice(3);
      setDesign((prev) => ({
        ...prev,
        elements: (prev.elements ?? []).map((el) =>
          el.id !== elId
            ? el
            : {
                ...el,
                ...(patch.x !== undefined ? { xPct: clampPos(patch.x) } : {}),
                ...(patch.y !== undefined ? { yPct: clampPos(patch.y) } : {}),
                ...(patch.scaleFactor !== undefined ? { scale: scaled(start.scale, 0.05, 12) } : {}),
                ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
              },
        ),
      }));
    } else if (id.startsWith('clip:')) {
      const clipId = id.slice(5);
      setClips((prev) =>
        prev.map((c) =>
          c.id !== clipId
            ? c
            : {
                ...c,
                properties: {
                  ...c.properties,
                  ...(patch.x !== undefined ? { xPct: clampPos(patch.x) } : {}),
                  ...(patch.y !== undefined ? { yPct: clampPos(patch.y) } : {}),
                  ...(patch.scaleFactor !== undefined ? { fontSize: scaled(start.fontSize, 4, 200) } : {}),
                  ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
                  ...(patch.widthPct !== undefined ? { widthPct: patch.widthPct } : {}),
                },
              },
        ),
      );
    }
  }

  function handleLayerAction(action: LayerAction, id: string) {
    pushHistory();
    if (id.startsWith('el:')) {
      const elId = id.slice(3);
      setDesign((prev) => {
        const list = [...(prev.elements ?? [])];
        const idx = list.findIndex((el) => el.id === elId);
        if (idx === -1) return prev;
        if (action === 'delete') list.splice(idx, 1);
        else if (action === 'duplicate') {
          const copy = { ...list[idx], id: `el-${Date.now().toString(36)}`, xPct: list[idx].xPct + 4, yPct: list[idx].yPct + 4 };
          list.splice(idx + 1, 0, copy);
          setSelectedCanvasTarget(`el:${copy.id}`);
        } else {
          const z = (list[idx].z ?? idx) + (action === 'forward' ? 1 : -1);
          list[idx] = { ...list[idx], z };
        }
        return { ...prev, elements: list };
      });
      if (action === 'delete') setSelectedCanvasTarget(null);
    } else if (id.startsWith('clip:')) {
      const clipId = id.slice(5);
      if (action === 'delete') {
        setClips((prev) => prev.filter((c) => c.id !== clipId));
        setSelectedCanvasTarget(null);
      } else if (action === 'duplicate') {
        setClips((prev) => {
          const src = prev.find((c) => c.id === clipId);
          if (!src) return prev;
          const copy = {
            ...src,
            id: `clip-${Date.now().toString(36)}`,
            properties: { ...src.properties, yPct: Number(src.properties.yPct ?? 82) - 6 },
          };
          setSelectedCanvasTarget(`clip:${copy.id}`);
          return [...prev, copy];
        });
      }
    }
  }

  // Continuous controls (sliders, colour pickers) record one undo step per burst of edits.
  const lastHistoryPushRef = useRef(0);
  function pushHistoryThrottled() {
    const now = Date.now();
    if (now - lastHistoryPushRef.current > 700) pushHistory();
    lastHistoryPushRef.current = now;
  }

  function handleTextLayerChange(id: string, patch: TextLayerPatch) {
    pushHistoryThrottled();
    if (id === 'arabic' || id === 'translation') {
      const prefix = id;
      const typoPatch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined) continue;
        if (id === 'arabic' && (k === 'italic' || k === 'align')) continue; // Arabic is always centred RTL
        typoPatch[`${prefix}${k.charAt(0).toUpperCase()}${k.slice(1)}`] = v;
      }
      if (id === 'arabic' && typeof patch.fontSize === 'number') setFontSize(Math.round(patch.fontSize));
      if (id === 'arabic' && typeof patch.color === 'string') setTextColor(patch.color);
      updateTypography(typoPatch);
    } else if (id.startsWith('clip:')) {
      const clipId = id.slice(5);
      const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
      setClips((prev) => prev.map((c) => (c.id === clipId ? { ...c, properties: { ...c.properties, ...clean } } : c)));
    }
  }

  function handleHighlightChange(patch: { highlightEffect?: string; highlightColor?: string; autoWordHighlight?: boolean }) {
    pushHistoryThrottled();
    if (patch.highlightColor) {
      setHighlightColor(patch.highlightColor);
      updateTypography({ highlightColor: patch.highlightColor });
    }
    if (patch.highlightEffect !== undefined || patch.autoWordHighlight !== undefined) {
      setDesign((prev) => ({
        ...prev,
        ...(patch.highlightEffect ? { highlightEffect: patch.highlightEffect as ProjectDesignConfig['highlightEffect'] } : {}),
        ...(patch.autoWordHighlight !== undefined ? { autoWordHighlight: patch.autoWordHighlight } : {}),
      }));
    }
  }

  function handleElementChange(elementId: string, patch: Record<string, unknown>) {
    pushHistoryThrottled();
    setDesign((prev) => ({
      ...prev,
      elements: (prev.elements ?? []).map((el) => (el.id === elementId ? ({ ...el, ...patch } as DesignElementItem) : el)),
    }));
  }

  function handleBadgeChange(patch: { scale?: number; color?: string; textColor?: string }) {
    pushHistoryThrottled();
    if (patch.scale !== undefined) updateLayout({ ayahBadgeScale: patch.scale });
    if (patch.color !== undefined) updateTypography({ ayahBadgeColor: patch.color });
    if (patch.textColor !== undefined) updateTypography({ ayahBadgeTextColor: patch.textColor });
  }

  function handleClipPropsChange(clipId: string, patch: Record<string, unknown>) {
    pushHistoryThrottled();
    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              label: typeof patch.customText === 'string' ? patch.customText.slice(0, 60) || 'Text' : c.label,
              properties: { ...c.properties, ...patch },
            }
          : c,
      ),
    );
  }

  function handleApplyLook(look: LookPreset) {
    pushHistory();
    const style = TEXT_STYLE_PRESETS.find((p) => p.id === look.textStyle);
    setHighlightColor(look.highlightColor);
    setDesign((prev) => ({
      ...prev,
      lookPreset: look.id,
      transition: look.transition,
      filter: look.filter,
      highlightEffect: look.highlightEffect as ProjectDesignConfig['highlightEffect'],
      layout: { ...(prev.layout ?? layout), frameBorder: look.frameBorder } as ProjectDesignConfig['layout'],
      typography: {
        ...(prev.typography ?? typo),
        arabicFontFamily: look.arabicFont,
        translationFontFamily: look.translationFont,
        highlightColor: look.highlightColor,
        arabicStylePreset: look.textStyle,
        ...(style
          ? {
              arabicColor: style.color ?? prev.typography?.arabicColor ?? '#F5F1E8',
              arabicStrokeWidth: style.strokeWidth ?? 0,
              arabicStrokeColor: style.strokeColor,
              arabicShadow: style.shadow ?? true,
              arabicGlow: style.glow ?? 0,
              arabicGlowColor: style.glowColor,
              arabicGradient: style.gradient ?? null,
              arabicPanel: style.panel ?? null,
            }
          : {}),
      } as ProjectDesignConfig['typography'],
    }));
  }

  function handleAddTextPreset(preset: TextPreset, at?: { x: number; y: number }) {
    const elTrack = tracks.find((t) => t.trackType === 'decorative_elements' && !t.isLocked);
    if (!elTrack) {
      setPageError('Unlock the Decorative Elements track to add text.');
      return;
    }
    pushHistory();
    const style = TEXT_STYLE_PRESETS.find((p) => p.id === preset.stylePreset);
    const startMs = Math.min(Math.max(0, totalDurationMs - 1000), Math.max(0, currentTimeMs));
    const endMs = Math.min(totalDurationMs, startMs + 5000);
    const newClip: EditorClip = {
      id: `clip-txt-${Date.now().toString(36)}`,
      projectId: projectId ?? '',
      trackId: elTrack.id,
      label: preset.label,
      startMs,
      endMs,
      sourceStartMs: 0,
      sourceEndMs: endMs - startMs,
      assetId: null,
      properties: {
        customText: preset.text,
        xPct: at?.x ?? 50,
        yPct: at?.y ?? preset.yPct,
        fontSize: preset.fontSize,
        fontFamily: preset.fontFamily,
        fontWeight: preset.fontWeight ?? 400,
        stylePreset: preset.stylePreset,
        ...(style
          ? { color: style.color, strokeWidth: style.strokeWidth, strokeColor: style.strokeColor, shadow: style.shadow, glow: style.glow, glowColor: style.glowColor, gradient: style.gradient ?? null, panel: style.panel ?? null }
          : {}),
        animIn: 'fade',
        animOut: 'fade',
      },
    };
    setClips((prev) => [...prev, newClip]);
    setSelectedTrackId(elTrack.id);
    setSelectedClipId(newClip.id);
    setSelectedCanvasTarget(`clip:${newClip.id}`);
    setRightTab('properties');
  }

  /** Adds a vector element from the shared library at the canvas centre and selects it. */
  function handleAddLibraryElement(assetKey: string, label: string, at?: { x: number; y: number }) {
    pushHistory();
    const id = `el-${assetKey}-${Date.now().toString(36)}`;
    setDesign((prev) => ({
      ...prev,
      elements: [
        ...(prev.elements ?? []),
        {
          id,
          type: 'library',
          assetKey,
          label: label.slice(0, 80),
          enabled: true,
          xPct: at?.x ?? 50,
          yPct: at?.y ?? 50,
          scale: 1,
          opacity: 1,
          color: accentHex,
          z: (prev.elements ?? []).length + 1,
        },
      ],
    }));
    setSelectedCanvasTarget(`el:${id}`);
    setRightTab('properties');
  }

  function handleSelectBackgroundMedia(mediaId: string | null) {
    setSelectedBackgroundMediaId(mediaId);
    if (!mediaId) return;
    const asset = mediaAssets.find((m) => m.id === mediaId);
    if (!asset) return;
    const targetTrackType =
      asset.assetType === 'video'
        ? 'background_video'
        : asset.assetType === 'audio'
          ? 'recitation_audio'
          : 'background_image';
    const targetTrack = tracks.find((t) => t.trackType === targetTrackType);
    if (!targetTrack) return;
    pushHistory();
    const existing = clips.find((c) => c.trackId === targetTrack.id);
    const assetLabel = `${asset.assetType.toUpperCase()} (${Math.round(asset.sizeBytes / 1024)} KB)`;
    if (existing) {
      setClips((prev) =>
        prev.map((c) =>
          c.id === existing.id
            ? { ...c, assetId: asset.id, label: assetLabel }
            : c,
        ),
      );
      setSelectedTrackId(targetTrack.id);
      setSelectedClipId(existing.id);
    } else {
      const newClip: EditorClip = {
        id: `clip-${Date.now().toString(36)}`,
        projectId: projectId ?? '',
        trackId: targetTrack.id,
        label: assetLabel,
        startMs: 0,
        endMs: totalDurationMs,
        sourceStartMs: 0,
        sourceEndMs: totalDurationMs,
        assetId: asset.id,
        properties: {},
      };
      setClips((prev) => [...prev, newClip]);
      setSelectedTrackId(targetTrack.id);
      setSelectedClipId(newClip.id);
    }
    if (asset.assetType === 'audio' && mediaPreviewUrls[asset.id]) {
      setStreamUrl(mediaPreviewUrls[asset.id]);
    }
  }

  function handleToggleDesignElement(preset: (typeof ELEMENT_PRESETS)[number]) {
    const existing = (design.elements ?? []).find((el) => el.type === preset.type);
    let nextElements: DesignElementItem[];
    if (existing) {
      nextElements = (design.elements ?? []).map((el) =>
        el.id === existing.id ? { ...el, enabled: !el.enabled } : el,
      );
    } else {
      const created: DesignElementItem = {
        id: `el-${preset.type}-${Date.now().toString(36)}`,
        type: preset.type,
        label: preset.label,
        enabled: true,
        xPct: 50,
        yPct: preset.defaultY,
        scale: 1,
        opacity: 1,
        color: accentHex,
      };
      nextElements = [...(design.elements ?? []), created];
    }
    setDesign((prev) => ({ ...prev, elements: nextElements }));
    const elTrack = tracks.find((t) => t.trackType === 'decorative_elements');
    if (elTrack) setSelectedTrackId(elTrack.id);
  }

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragTargetRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xPct = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(92, Math.max(8, ((e.clientY - rect.top) / rect.height) * 100));
    const target = dragTargetRef.current;

    if (target === 'arabic') {
      setDesign((prev) => ({ ...prev, layout: { ...layout, arabicX: xPct, arabicY: yPct } }));
    } else if (target === 'translation') {
      setDesign((prev) => ({ ...prev, layout: { ...layout, translationX: xPct, translationY: yPct } }));
    } else if (target === 'ayahBadge') {
      setDesign((prev) => ({ ...prev, layout: { ...layout, ayahBadgeX: xPct, ayahBadgeY: yPct } }));
    } else if (target.startsWith('el:')) {
      const elId = target.slice(3);
      setDesign((prev) => ({
        ...prev,
        elements: (prev.elements ?? []).map((el) => (el.id === elId ? { ...el, xPct, yPct } : el)),
      }));
    } else if (target.startsWith('clip:')) {
      const clipId = target.slice(5);
      setClips((prev) =>
        prev.map((c) =>
          c.id === clipId ? { ...c, properties: { ...c.properties, xPct, yPct } } : c,
        ),
      );
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#07111F] text-[#F5F1E8]">
      <StudioSidebar
        isAdmin={user.roles.includes('admin')}
        activeSection="projects"
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectSection={(sec) => navigate(`/app/studio?section=${sec}`)}
        onCreateNewVideo={() => navigate('/app/studio/new')}
      />

      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <StudioHeader
          pageTitle={projectTitle}
          user={user}
          searchQuery={headerSearch}
          onSearchChange={setHeaderSearch}
          projects={projects}
          templates={templates}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onSelectProject={(id) => navigate(`/app/studio/editor?projectId=${id}`)}
          onSelectTemplate={(id) => setSelectedTemplateId(id)}
          onOpenSettings={() => navigate('/app/studio?section=settings')}
          onLogout={onLogout}
        />

        {/*
          Desktop (lg+) is a fixed NLE workspace like Premiere Pro / CapCut: the page itself never
          scrolls; the asset, canvas and inspector panels scroll inside themselves and the timeline
          is docked at the bottom with a draggable splitter.
        */}
        <main className="w-full flex-1 space-y-3 overflow-y-auto px-3.5 py-3 pb-28 sm:px-5 md:pb-5 lg:flex lg:min-h-0 lg:flex-col lg:gap-2 lg:space-y-0 lg:overflow-hidden lg:pb-2">
          <div className="lg:hidden">
            <CreationProgressStepper
              currentStep={6}
              title="Video Editor"
              subtitle="Edit and finalize your Quran video with synchronized audio, visuals and effects."
            />
          </div>

          {/* Project Context Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C]/85 px-3.5 py-1.5 text-xs lg:shrink-0 lg:flex-nowrap lg:overflow-x-auto [scrollbar-width:none] lg:[&>span]:shrink-0 lg:[&>span]:whitespace-nowrap">
            <span className="flex items-center gap-1.5 text-[#AAB5C3] lg:hidden 2xl:flex">
              <Film className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Project: <strong className="text-[#F5F1E8]">{projectTitle}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#AAB5C3]">
              <BookOpen className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Surah:{' '}
              <strong className="text-[#F5F1E8]">
                {firstSurah ? `${firstSurah.surahNameTransliteration} (${firstSurah.surahNumber})` : '--'}
              </strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#AAB5C3] lg:hidden 2xl:flex">
              <Mic className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Reciter: <strong className="text-[#F5F1E8]">{reciterName ?? 'Not selected'}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#AAB5C3]">
              <Timer className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Duration: <strong className="font-mono text-[#F5F1E8]">{formatClock(totalDurationMs)}</strong>
            </span>
            <span className="text-[#AAB5C3]">
              Format: <strong className="text-[#D4AF6A]">{aspectRatio} ({resolution})</strong>
            </span>
            <span
              className={`w-24 rounded-full border px-2 py-0.5 text-center text-[10px] font-semibold transition-colors ${
                saveState === 'saving'
                  ? 'border-[#D4AF6A]/40 bg-[#D4AF6A]/10 text-[#D4AF6A]'
                  : saveState === 'saved'
                    ? 'border-[#0D806A]/60 bg-[#0D806A]/20 text-[#6ee7b7]'
                    : 'border-transparent bg-transparent text-transparent'
              }`}
            >
              {saveState === 'saving' ? 'Saving...' : 'Draft Saved'}
            </span>
            {/* Desktop: project actions live in the top bar so the timeline can own the bottom. */}
            <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
              <button
                type="button"
                onClick={() => navigate(`/app/studio/design?projectId=${encodeURIComponent(projectId ?? '')}`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF6A]/30 bg-[#07111F] px-2.5 py-1 text-[11px] font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"
              >
                <ArrowLeft className="h-3 w-3" />
                Design
              </button>
              <button
                type="button"
                onClick={() => void saveEditor('Manual Save Draft')}
                disabled={saveState === 'saving'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF6A]/40 bg-[#07111F] px-2.5 py-1 text-[11px] font-semibold text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-50"
              >
                <Save className="h-3 w-3 text-[#D4AF6A]" />
                Save
              </button>
              <button
                type="button"
                onClick={() => void saveEditor('Pre-render save').then(() => setExportModalOpen(true))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-3 py-1 text-[11px] font-bold text-[#07111F] hover:opacity-95"
              >
                <Play className="h-3 w-3 fill-current" />
                Render &amp; Export
              </button>
            </div>
          </div>

          {pageError && (
            <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-200 lg:shrink-0">
              {pageError}
            </div>
          )}

          {/* Top 3-Column Editor Workspace */}
          <div className="grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-12 lg:gap-2">
            <div className="lg:col-span-3 lg:min-h-0">
              <EditorLeftAssetsPanel
                onAddLibraryElement={(key, label) => handleAddLibraryElement(key, label)}
                onAddTextPreset={(preset) => handleAddTextPreset(preset)}
                onApplyLook={handleApplyLook}
                previewImage={previewBg}
                accent={accentHex}
                activeTab={leftTab}
                onChangeTab={setLeftTab}
                mediaFilter={mediaFilter}
                onChangeMediaFilter={setMediaFilter}
                mediaAssets={mediaAssets}
                mediaPreviewUrls={mediaPreviewUrls}
                templates={templates}
                selectedTemplateId={selectedTemplateId}
                selectedBackgroundMediaId={selectedBackgroundMediaId}
                elements={design.elements ?? []}
                design={design}
                onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
                onSelectTemplate={(tpl) => {
                  setSelectedTemplateId(tpl.id);
                  setDesign((prev) => ({ ...prev, presetBackgroundUrl: undefined }));
                }}
                onSelectBackgroundMedia={handleSelectBackgroundMedia}
                onUploadMedia={(f) => void handleUploadMedia(f)}
                uploadingMedia={uploadingMedia}
                onToggleDesignElement={handleToggleDesignElement}
                onSelectElementTrack={(trackType) => {
                  const found = tracks.find((t) => t.trackType === trackType);
                  if (found) setSelectedTrackId(found.id);
                }}
              />
            </div>

            {/* Central Video Composition Preview */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#D4AF6A]/30 bg-[#0b1626] p-3 lg:col-span-6 lg:min-h-0 lg:p-2">
              {streamUrl && (
                <audio
                  ref={audioRef}
                  src={streamUrl}
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) {
                      const actualMs = Math.round(d * 1000);
                      setTotalDurationMs(actualMs);
                      setClips((prev) =>
                        prev.map((c) => ({
                          ...c,
                          startMs: Math.min(c.startMs, Math.max(0, actualMs - 200)),
                          endMs: c.endMs > actualMs ? actualMs : c.endMs,
                        })),
                      );
                    }
                  }}
                  onTimeUpdate={(e) => setCurrentTimeMs(Math.round(e.currentTarget.currentTime * 1000))}
                  onEnded={() => setPlaying(false)}
                />
              )}

              <div className="flex flex-1 items-center justify-between gap-2 overflow-hidden lg:min-h-0">
                {/* Left Vertical Canvas Tool Rail */}
                <div className="hidden shrink-0 flex-col gap-1 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/90 p-1.5 sm:flex lg:max-h-full lg:overflow-y-auto [scrollbar-width:none]">
                  {(
                    [
                      ['select', 'Select', MousePointer, () => { setActiveTool('select'); setRightTab('properties'); }],
                      [
                        'text',
                        'Text',
                        Type,
                        () => {
                          setActiveTool('text');
                          const elTrack = tracks.find((t) => t.trackType === 'decorative_elements' && !t.isLocked);
                          if (!elTrack) return;
                          pushHistory();
                          const startMs = Math.min(Math.max(0, totalDurationMs - 1000), Math.max(0, currentTimeMs));
                          const endMs = Math.min(totalDurationMs, startMs + 5000);
                          const newClip: EditorClip = {
                            id: `clip-txt-${Date.now().toString(36)}`,
                            projectId: projectId ?? '',
                            trackId: elTrack.id,
                            label: 'Custom Text',
                            startMs,
                            endMs,
                            sourceStartMs: 0,
                            sourceEndMs: endMs - startMs,
                            assetId: null,
                            properties: {
                              customText: 'Custom Text',
                              xPct: 50,
                              yPct: 82,
                              fontSize: 16,
                              color: '#F5F1E8',
                            },
                          };
                          setClips((prev) => [...prev, newClip]);
                          setSelectedTrackId(elTrack.id);
                          setSelectedClipId(newClip.id);
                          setSelectedCanvasTarget(`clip:${newClip.id}`);
                          setRightTab('properties');
                        },
                      ],
                      ['image', 'Image', ImageIcon, () => { setActiveTool('image'); setLeftTab('media'); setMediaFilter('image'); setRightTab('properties'); }],
                      ['video', 'Video', Video, () => { setActiveTool('video'); setLeftTab('media'); setMediaFilter('video'); setRightTab('properties'); }],
                      [
                        'shape',
                        'Shape',
                        Shapes,
                        () => {
                          setActiveTool('shape');
                          setLeftTab('elements');
                          const preset = ELEMENT_PRESETS[2];
                          const existing = (design.elements ?? []).find((el) => el.type === preset.type);
                          const elId = existing?.id ?? `el-${preset.type}-${Date.now().toString(36)}`;
                          if (!existing) {
                            setDesign((prev) => ({
                              ...prev,
                              elements: [
                                ...(prev.elements ?? []),
                                {
                                  id: elId,
                                  type: preset.type,
                                  label: preset.label,
                                  enabled: true,
                                  xPct: 50,
                                  yPct: preset.defaultY,
                                  scale: 1,
                                  opacity: 1,
                                  color: accentHex,
                                },
                              ],
                            }));
                          } else if (!existing.enabled) {
                            setDesign((prev) => ({
                              ...prev,
                              elements: (prev.elements ?? []).map((el) =>
                                el.id === elId ? { ...el, enabled: true } : el,
                              ),
                            }));
                          }
                          setSelectedCanvasTarget(`el:${elId}`);
                          setRightTab('properties');
                        },
                      ],
                      [
                        'sticker',
                        'Sticker',
                        Star,
                        () => {
                          setActiveTool('sticker');
                          setLeftTab('elements');
                          const preset = ELEMENT_PRESETS[6];
                          const existing = (design.elements ?? []).find((el) => el.type === preset.type);
                          const elId = existing?.id ?? `el-${preset.type}-${Date.now().toString(36)}`;
                          if (!existing) {
                            setDesign((prev) => ({
                              ...prev,
                              elements: [
                                ...(prev.elements ?? []),
                                {
                                  id: elId,
                                  type: preset.type,
                                  label: preset.label,
                                  enabled: true,
                                  xPct: 50,
                                  yPct: preset.defaultY,
                                  scale: 1,
                                  opacity: 1,
                                  color: accentHex,
                                },
                              ],
                            }));
                          } else if (!existing.enabled) {
                            setDesign((prev) => ({
                              ...prev,
                              elements: (prev.elements ?? []).map((el) =>
                                el.id === elId ? { ...el, enabled: true } : el,
                              ),
                            }));
                          }
                          setSelectedCanvasTarget(`el:${elId}`);
                          setRightTab('properties');
                        },
                      ],
                      ['frame', 'Frame', Frame, () => { setActiveTool('frame'); setRightTab('effects'); }],
                    ] as const
                  ).map(([id, lbl, Icon, action]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={action}
                      title={lbl}
                      className={`flex flex-col items-center gap-0.5 rounded-lg px-1.5 py-1 text-[9px] transition ${
                        activeTool === id
                          ? 'bg-[#0D806A]/25 text-[#6ee7b7] ring-1 ring-[#0D806A]/60'
                          : 'text-[#AAB5C3] hover:bg-[#101C2C] hover:text-[#D4AF6A]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{lbl}</span>
                    </button>
                  ))}
                </div>

                <div ref={stageAreaRef} className="flex h-[62vh] min-h-[520px] max-h-[860px] flex-1 items-center justify-center overflow-hidden lg:h-full lg:min-h-0 lg:max-h-none">
                <div
                  className={`relative overflow-hidden bg-[#040a14] shadow-2xl ring-1 ring-[#D4AF6A]/50 ${
                    aspectRatio === '9:16' ? 'rounded-[18px]' : 'rounded-[12px]'
                  }`}
                  style={{ width: canvasSize.width, height: canvasSize.height }}
                >
                  <SceneCanvas
                    scene={scene}
                    timeMs={currentTimeMs}
                    width={canvasSize.width}
                    height={canvasSize.height}
                    selectedId={selectedCanvasTarget}
                    onSelect={(id) => {
                      setSelectedCanvasTarget(id);
                      if (id?.startsWith('clip:')) setSelectedClipId(id.slice(5));
                      if (id) setRightTab('properties');
                    }}
                    onTransform={handleLayerTransform}
                    onAction={handleLayerAction}
                    onDropAsset={(payload, at) => {
                      if (payload.kind === 'element') handleAddLibraryElement(payload.key, payload.label, at);
                    }}
                    showSafeZone={Boolean(layout.safeZoneGuides)}
                    background={
                      <div className="absolute inset-0 bg-[#07111F]">
                    {/* Background Video or Image / Gradient */}
                    {backgroundMediaUrl && selectedMediaAsset?.assetType === 'video' ? (
                      bgVideoVisible && (
                        <video
                          src={backgroundMediaUrl}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="absolute inset-0 h-full w-full object-cover"
                          style={{
                            filter: bgFilterCss,
                          }}
                        />
                      )
                    ) : (
                      bgImageVisible &&
                      (previewBg.includes('gradient(') ? (
                        <div
                          className="absolute inset-0"
                          style={{
                            background: previewBg,
                            filter: bgFilterCss,
                          }}
                        />
                      ) : (
                        <img
                          src={previewBg}
                          alt="Composition background"
                          onError={(e) => {
                            e.currentTarget.src = getTemplatePreviewImage(
                              activeTemplate?.id,
                              activeTemplate?.category,
                            );
                          }}
                          className="absolute inset-0 h-full w-full object-cover"
                          style={{
                            filter: bgFilterCss,
                          }}
                        />
                      ))
                    )}
                      </div>
                    }
                  />
                </div>
                </div>

                {/* Right Vertical Canvas Tool Rail */}
                <div className="hidden shrink-0 flex-col gap-1 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/90 p-1.5 sm:flex lg:max-h-full lg:overflow-y-auto [scrollbar-width:none]">
                  {(
                    [
                      ['transform', 'Transform', Sliders, () => { setActiveTool('transform'); setSelectedCanvasTarget('arabic'); setRightTab('properties'); }],
                      ['animate', 'Animate', Sparkles, () => { setActiveTool('animate'); setRightTab('animation'); }],
                      ['effect', 'Effect', Wand2, () => { setActiveTool('effect'); setRightTab('effects'); }],
                      ['filter', 'Filter', Palette, () => { setActiveTool('filter'); setLeftTab('effects'); setRightTab('effects'); }],
                      ['color', 'Color', Palette, () => { setActiveTool('color'); setRightTab('properties'); }],
                      ['speed', 'Speed', Gauge, () => { setActiveTool('speed'); setRightTab('properties'); }],
                      [
                        'crop',
                        'Crop',
                        Crop,
                        () => {
                          setActiveTool('crop');
                          setRightTab('properties');
                          setAspectRatio((r) =>
                            r === '9:16' ? '1:1' : r === '1:1' ? '16:9' : '9:16',
                          );
                        },
                      ],
                    ] as const
                  ).map(([id, lbl, Icon, action]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={action}
                      title={lbl}
                      className={`flex flex-col items-center gap-0.5 rounded-lg px-1.5 py-1 text-[9px] transition ${
                        activeTool === id
                          ? 'bg-[#0D806A]/25 text-[#6ee7b7] ring-1 ring-[#0D806A]/60'
                          : 'text-[#AAB5C3] hover:bg-[#101C2C] hover:text-[#D4AF6A]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{lbl}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview Transport Controls */}
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] px-3 py-1.5">
                <button
                  type="button"
                  aria-label={playing ? 'Pause' : 'Play'}
                  disabled={!streamUrl}
                  onClick={togglePlay}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0D806A] text-[#F5F1E8] disabled:opacity-40"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                </button>
                <span className="font-mono text-[11px] text-[#F5F1E8]">
                  {formatClock(currentTimeMs)} / {formatClock(totalDurationMs)}
                </span>
                <input
                  type="range"
                  aria-label="Seek composition"
                  min={0}
                  max={totalDurationMs}
                  value={Math.min(currentTimeMs, totalDurationMs)}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="h-1.5 flex-1 accent-[#0D806A]"
                />
                <button
                  type="button"
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  onClick={() => setMuted((m) => !m)}
                  className="text-[#AAB5C3] hover:text-[#F5F1E8]"
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="rounded border border-[#D4AF6A]/25 bg-[#101C2C] px-1.5 py-0.5 text-[10px]"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1.0x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                </select>
                <button
                  type="button"
                  aria-label="Open export preview"
                  onClick={() => setExportModalOpen(true)}
                  className="text-[#AAB5C3] hover:text-[#F5F1E8]"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2 lg:col-span-3 lg:flex lg:min-h-0 lg:flex-col lg:gap-2 lg:space-y-0">
              <div role="tablist" aria-label="Inspector mode" className="grid grid-cols-2 gap-1 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] p-1">
                {(
                  [
                    ['layer', 'Layer'],
                    ['project', 'Project & Timeline'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={rightPanelMode === mode}
                    onClick={() => setRightPanelMode(mode)}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold ${rightPanelMode === mode ? 'bg-[#0D806A] text-white' : 'text-[#AAB5C3] hover:text-[#F5F1E8]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {rightPanelMode === 'layer' ? (
                <div className="max-h-[calc(100vh-220px)] overflow-y-auto rounded-2xl border border-[#D4AF6A]/20 bg-[#0B1626] p-3 lg:max-h-none lg:min-h-0 lg:flex-1">
                  {selectedCanvasTarget && scene && (
                    selectedCanvasTarget === 'arabic' ||
                    selectedCanvasTarget === 'translation' ||
                    selectedCanvasTarget === 'ayahBadge' ||
                    scene.elements.some((e) => `el:${e.id}` === selectedCanvasTarget) ||
                    scene.customTexts.some((c) => `clip:${c.id}` === selectedCanvasTarget)
                  ) ? (
                    <ScenePropertiesPanel
                      scene={scene}
                      selectedId={selectedCanvasTarget}
                      onTextChange={handleTextLayerChange}
                      onHighlightChange={handleHighlightChange}
                      onElementChange={handleElementChange}
                      onBadgeChange={handleBadgeChange}
                      onClipChange={handleClipPropsChange}
                    />
                  ) : (
                    <div className="space-y-2 py-6 text-center">
                      <p className="text-sm font-semibold text-[#F5F1E8]">Nothing selected</p>
                      <p className="text-xs text-[#AAB5C3]">
                        Click the Arabic text, translation, Ayah badge, a text layer or an element on the canvas to edit it.
                        Drag to move, pull the corner handles to resize, use the top handle to rotate.
                      </p>
                      <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                        {(['arabic', 'translation', 'ayahBadge'] as const).map((id) => (
                          <button key={id} type="button" onClick={() => setSelectedCanvasTarget(id)} className="rounded-lg border border-[#D4AF6A]/30 px-2 py-1 text-[11px] text-[#D5DCE6] hover:border-[#D4AF6A]">
                            {id === 'arabic' ? 'Arabic text' : id === 'translation' ? 'Translation' : 'Ayah badge'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
              <EditorPropertiesPanel
                selectedTrack={selectedTrack}
                selectedClip={selectedClip}
                design={design}
                aspectRatio={aspectRatio}
                fontSize={fontSize}
                textColor={textColor}
                highlightColor={highlightColor}
                alignment={alignment}
                lineSpacing={lineSpacing}
                audioVolume={audioVolume}
                activeTab={rightTab}
                onChangeTab={setRightTab}
                selectedCanvasTarget={selectedCanvasTarget}
                activeTool={activeTool}
                speed={speed}
                onChangeSpeed={setSpeed}
                onChangeAspectRatio={setAspectRatio}
                onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
                onChangeFontSize={(sz) => {
                  setFontSize(sz);
                  setDesign((prev) => ({
                    ...prev,
                    typography: { ...typo, arabicFontSize: sz },
                  }));
                }}
                onChangeTextColor={(col) => {
                  setTextColor(col);
                  setDesign((prev) => ({
                    ...prev,
                    typography: { ...typo, arabicColor: col },
                  }));
                }}
                onChangeHighlightColor={(col) => {
                  setHighlightColor(col);
                  setDesign((prev) => ({
                    ...prev,
                    typography: { ...typo, highlightColor: col },
                  }));
                }}
                onChangeAlignment={setAlignment}
                onChangeLineSpacing={(sp) => {
                  setLineSpacing(sp);
                  setDesign((prev) => ({
                    ...prev,
                    typography: { ...typo, arabicLineHeight: sp },
                  }));
                }}
                onChangeAudioVolume={setAudioVolume}
                onUpdateClipBounds={(clipId, startMs, endMs) => {
                  pushHistory();
                  setClips((prev) =>
                    prev.map((c) =>
                      c.id === clipId ? { ...c, startMs, endMs: Math.max(startMs + 100, endMs) } : c,
                    ),
                  );
                }}
                onUpdateClipProperties={(clipId, props) => {
                  setClips((prev) =>
                    prev.map((c) =>
                      c.id === clipId
                        ? {
                            ...c,
                            label:
                              typeof props.customText === 'string' && props.customText.trim()
                                ? props.customText.trim().slice(0, 24)
                                : c.label,
                            properties: props,
                          }
                        : c,
                    ),
                  );
                }}
              />
              )}
            </div>
          </div>

          {/* Splitter: drag to resize the docked timeline (desktop) */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize timeline"
            aria-valuemin={TIMELINE_MIN_H}
            aria-valuemax={TIMELINE_MAX_H}
            aria-valuenow={timelineHeight}
            tabIndex={0}
            onPointerDown={startTimelineResize}
            onDoubleClick={() => setTimelineHeight(defaultTimelineHeight())}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') setTimelineHeight((h) => clampTimelineHeight(h + 24));
              if (e.key === 'ArrowDown') setTimelineHeight((h) => clampTimelineHeight(h - 24));
            }}
            title="Drag to resize the timeline (double-click to reset)"
            className="group hidden h-2 shrink-0 cursor-row-resize items-center justify-center lg:flex"
          >
            <span className="h-1 w-16 rounded-full bg-[#D4AF6A]/25 transition group-hover:bg-[#D4AF6A]/70 group-focus-visible:bg-[#D4AF6A]" />
          </div>

          {/* 8-Track Multi-track Timeline, docked */}
          <div
            className="lg:h-[var(--tl-h)] lg:shrink-0"
            style={{ '--tl-h': `${timelineHeight}px` } as React.CSSProperties}
          >
          <EditorTimelinePanel
            tracks={tracks}
            clips={clips}
            timings={timings}
            totalDurationMs={totalDurationMs}
            currentTimeMs={currentTimeMs}
            selectedTrackId={selectedTrackId}
            selectedClipId={selectedClipId}
            zoom={timelineZoom}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onZoomChange={setTimelineZoom}
            onSeek={handleSeek}
            onSelectTrack={setSelectedTrackId}
            onSelectClip={(c) => setSelectedClipId(c.id)}
            onToggleTrackProp={handleToggleTrackProp}
            onSplitSelectedClip={handleSplitSelectedClip}
            onDeleteSelectedClip={handleDeleteSelectedClip}
            onDuplicateSelectedClip={handleDuplicateSelectedClip}
            onUpdateClipBounds={(clipId, startMs, endMs) => {
              setClips((prev) =>
                prev.map((c) =>
                  c.id === clipId ? { ...c, startMs, endMs: Math.max(startMs + 150, endMs) } : c,
                ),
              );
            }}
            onUpdateWordTiming={(wordId: number, startMs: number, endMs: number) => {
              setTimings((prev) => {
                const idx = prev.findIndex((w) => w.wordId === wordId);
                if (idx === -1) return prev;
                const next = prev.map((w) => ({ ...w }));
                const clampedStart = Math.max(0, Math.min(totalDurationMs - 100, startMs));
                const clampedEnd = Math.max(clampedStart + 100, Math.min(totalDurationMs, endMs));
                next[idx].startMs = clampedStart;
                next[idx].endMs = clampedEnd;
                next[idx].isManualOverride = true;

                // Auto-arrange subsequent words forward so none overlap
                for (let j = idx + 1; j < next.length; j += 1) {
                  const prevEnd = next[j - 1].endMs;
                  if (next[j].startMs < prevEnd) {
                    const dur = Math.max(100, next[j].endMs - next[j].startMs);
                    const newStart = Math.min(totalDurationMs - 100, prevEnd);
                    next[j].startMs = newStart;
                    next[j].endMs = Math.min(totalDurationMs, Math.max(newStart + 100, newStart + dur));
                  }
                }

                // Auto-arrange preceding words backward if needed so none overlap
                for (let j = idx - 1; j >= 0; j -= 1) {
                  const nextStart = next[j + 1].startMs;
                  if (next[j].endMs > nextStart) {
                    const dur = Math.max(100, next[j].endMs - next[j].startMs);
                    const newEnd = Math.max(100, nextStart);
                    next[j].endMs = newEnd;
                    next[j].startMs = Math.max(0, Math.min(newEnd - 100, newEnd - dur));
                  }
                }
                return next;
              });
            }}
            onAddClipToTrack={(trackId) => {
              const track = tracks.find((t) => t.id === trackId);
              if (!track || track.isLocked) return;
              pushHistory();
              const startMs = Math.min(totalDurationMs - 1000, Math.max(0, currentTimeMs));
              const endMs = Math.min(totalDurationMs, startMs + 4000);
              const newClip = {
                id: `clip-${Date.now().toString(36)}`,
                projectId: projectId ?? '',
                trackId,
                label: `${track.label} Clip`,
                startMs,
                endMs,
                sourceStartMs: 0,
                sourceEndMs: endMs - startMs,
                assetId: null,
                properties: {},
              };
              setClips((prev) => [...prev, newClip]);
              setSelectedClipId(newClip.id);
            }}
            onAddTextOverlay={() => {
              const elTrack =
                tracks.find((t) => t.trackType === 'decorative_elements' && !t.isLocked) ??
                tracks.find((t) => !t.isLocked && t.trackType !== 'arabic_text');
              if (!elTrack) return;
              pushHistory();
              const startMs = Math.min(Math.max(0, totalDurationMs - 1000), Math.max(0, currentTimeMs));
              const endMs = Math.min(totalDurationMs, startMs + 5000);
              const newClip: EditorClip = {
                id: `clip-txt-${Date.now().toString(36)}`,
                projectId: projectId ?? '',
                trackId: elTrack.id,
                label: 'Custom Text',
                startMs,
                endMs,
                sourceStartMs: 0,
                sourceEndMs: endMs - startMs,
                assetId: null,
                properties: {
                  customText: 'Custom Text',
                  xPct: 50,
                  yPct: 82,
                  fontSize: 16,
                  color: '#F5F1E8',
                },
              };
              setClips((prev) => [...prev, newClip]);
              setSelectedTrackId(elTrack.id);
              setSelectedClipId(newClip.id);
            }}
            onQuickAddTrackAction={(kind) => {
              if (kind === 'image') setLeftTab('media');
              else if (kind === 'overlay') setLeftTab('elements');
              else if (kind === 'effect') setLeftTab('effects');
              else if (kind === 'transition') setLeftTab('transitions');
            }}
          />
          </div>

          {/* Bottom Action Bar (mobile/tablet; on desktop these actions are in the top bar) */}
          <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF6A]/25 bg-[#07111F]/95 px-4 py-3 backdrop-blur md:static md:rounded-2xl md:border md:bg-[#101C2C] md:px-5 lg:hidden">
            <button
              type="button"
              onClick={() => navigate(`/app/studio/design?projectId=${encodeURIComponent(projectId ?? '')}`)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/30 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Design
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void saveEditor('Manual Save Draft')}
                disabled={saveState === 'saving'}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/40 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-[#D4AF6A]" />
                {saveState === 'saving' ? 'Saving...' : 'Save Draft'}
              </button>

              <button
                type="button"
                onClick={() => void saveEditor('Pre-render save').then(() => setExportModalOpen(true))}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-5 py-2 text-xs font-bold text-[#07111F] shadow-lg transition-opacity hover:opacity-95"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Render &amp; Export
              </button>
            </div>
          </div>
        </main>
      </div>

      {projectId && (
        <EditorExportModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          accessToken={accessToken}
          projectId={projectId}
          templateId={selectedTemplateId}
          initialAspectRatio={aspectRatio}
          initialResolution={resolution}
          initialFps={fps}
          previewBgUrl={previewBg}
          previewIsVideo={Boolean(backgroundMediaUrl && selectedMediaAsset?.assetType === 'video')}
          durationMs={totalDurationMs}
          watermarkText={design.branding?.watermarkText ?? ''}
        />
      )}
    </div>
  );
}
