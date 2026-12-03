import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Film,
  Maximize2,
  Mic,
  Pause,
  Play,
  Save,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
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
import { getTemplatePreviewImage } from '../components/studio-design/templateVisuals.ts';
import { EditorExportModal } from '../components/studio-editor/EditorExportModal.tsx';
import {
  EditorLeftAssetsPanel,
  type EditorLeftTab,
} from '../components/studio-editor/EditorLeftAssetsPanel.tsx';
import { EditorPropertiesPanel } from '../components/studio-editor/EditorPropertiesPanel.tsx';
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

function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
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
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [design, setDesign] = useState<ProjectDesignConfig>(DEFAULT_DESIGN);

  // Layer Style Properties
  const [fontSize, setFontSize] = useState(28);
  const [textColor, setTextColor] = useState('#F5F1E8');
  const [highlightColor, setHighlightColor] = useState('#D4AF6A');
  const [alignment, setAlignment] = useState<'left' | 'center' | 'right'>('center');
  const [lineSpacing, setLineSpacing] = useState(1.5);
  const [audioVolume, setAudioVolume] = useState(0.9);

  // Multi-track Timeline & Undo/Redo
  const [tracks, setTracks] = useState<EditorTrack[]>([]);
  const [clips, setClips] = useState<EditorClip[]>([]);
  const [undoStack, setUndoStack] = useState<Array<{ tracks: EditorTrack[]; clips: EditorClip[] }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ tracks: EditorTrack[]; clips: EditorClip[] }>>([]);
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
          setDesign({ ...DEFAULT_DESIGN, ...(s.design as Partial<ProjectDesignConfig>) });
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

  function pushHistory() {
    setUndoStack((u) => [...u.slice(-19), { tracks, clips }]);
    setRedoStack([]);
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { tracks, clips }]);
    setUndoStack((u) => u.slice(0, -1));
    setTracks(prev.tracks);
    setClips(prev.clips);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { tracks, clips }]);
    setRedoStack((r) => r.slice(0, -1));
    setTracks(next.tracks);
    setClips(next.clips);
  }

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
  const bgImageVisible = tracks.find((t) => t.trackType === 'background_image')?.isVisible ?? true;
  const previewBg = backgroundMediaUrl || getTemplatePreviewImage(activeTemplate?.id, activeTemplate?.category);
  const firstSurah = ayahs[0];

  return (
    <div className="flex h-screen overflow-hidden bg-[#07111F] text-[#F5F1E8]">
      <StudioSidebar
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

        <main className="w-full flex-1 space-y-3 overflow-y-auto px-3.5 py-3 pb-28 sm:px-5 md:pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1">
              <CreationProgressStepper
                currentStep={6}
                title="Video Editor"
                subtitle="Edit and finalize your Quran video with synchronized audio, visuals and effects."
              />
            </div>
            {saveState === 'saved' && (
              <span className="rounded-full border border-[#0D806A]/60 bg-[#0D806A]/20 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">
                Draft Saved
              </span>
            )}
          </div>

          {/* Project Context Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C]/85 px-3.5 py-1.5 text-xs">
            <span className="flex items-center gap-1.5 text-[#AAB5C3]">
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
            <span className="flex items-center gap-1.5 text-[#AAB5C3]">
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
          </div>

          {pageError && (
            <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-200">
              {pageError}
            </div>
          )}

          {/* Top 3-Column Editor Workspace */}
          <div className="grid gap-3 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <EditorLeftAssetsPanel
                activeTab={leftTab}
                onChangeTab={setLeftTab}
                mediaAssets={mediaAssets}
                templates={templates}
                selectedTemplateId={selectedTemplateId}
                selectedBackgroundMediaId={selectedBackgroundMediaId}
                onSelectTemplate={(tpl) => setSelectedTemplateId(tpl.id)}
                onSelectBackgroundMedia={setSelectedBackgroundMediaId}
                onUploadMedia={(f) => void handleUploadMedia(f)}
                uploadingMedia={uploadingMedia}
                onSelectElementTrack={(trackType) => {
                  const found = tracks.find((t) => t.trackType === trackType);
                  if (found) setSelectedTrackId(found.id);
                }}
              />
            </div>

            {/* Central Video Composition Preview */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#D4AF6A]/30 bg-[#0b1626] p-3 lg:col-span-6 lg:h-[420px]">
              {streamUrl && (
                <audio
                  ref={audioRef}
                  src={streamUrl}
                  preload="metadata"
                  onTimeUpdate={(e) => setCurrentTimeMs(Math.round(e.currentTarget.currentTime * 1000))}
                  onEnded={() => setPlaying(false)}
                />
              )}

              <div className="flex flex-1 items-center justify-center overflow-hidden">
                <div
                  className={`relative flex flex-col overflow-hidden bg-[#040a14] shadow-2xl ${
                    aspectRatio === '9:16'
                      ? 'w-[196px] aspect-[9/16] rounded-[28px] border-[3px] border-[#2f3b4d] p-1.5 ring-1 ring-[#D4AF6A]/60'
                      : aspectRatio === '1:1'
                        ? 'w-[300px] aspect-square rounded-[18px] border-[3px] border-[#2f3b4d] p-1.5 ring-1 ring-[#D4AF6A]/50'
                        : 'w-full max-w-[460px] aspect-video rounded-[16px] border-[3px] border-[#2f3b4d] p-1.5 ring-1 ring-[#D4AF6A]/50'
                  }`}
                >
                  <div
                    className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#07111F] ${
                      aspectRatio === '9:16' ? 'rounded-[22px]' : 'rounded-[12px]'
                    }`}
                  >
                    {aspectRatio === '9:16' && (
                      <div
                        aria-hidden="true"
                        className="absolute top-2 z-20 flex h-3 w-14 items-center justify-center rounded-full bg-[#050a12] ring-1 ring-white/10"
                      >
                        <span className="h-1 w-6 rounded-full bg-[#1a2433]" />
                      </div>
                    )}
                    {bgImageVisible && (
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
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-[#07111F]/65 via-[#07111F]/35 to-[#07111F]/85" />

                    {arabicTrackVisible && activeAyah && (
                      <div
                        dir="rtl"
                        className={`relative z-10 flex flex-wrap gap-x-2 gap-y-1 px-4 font-arabic leading-relaxed ${
                          alignment === 'left'
                            ? 'justify-start text-left'
                            : alignment === 'right'
                              ? 'justify-end text-right'
                              : 'justify-center text-center'
                        }`}
                        style={{ fontSize: `${fontSize}px`, lineHeight: lineSpacing, color: textColor }}
                      >
                        {activeAyah.words.map((w) => {
                          const isActive = activeTiming?.wordId === w.wordId;
                          return (
                            <span
                              key={w.wordId}
                              className="rounded px-1 transition-colors"
                              style={
                                isActive
                                  ? { color: highlightColor, textShadow: `0 0 14px ${highlightColor}` }
                                  : undefined
                              }
                            >
                              {w.tokenCanonical}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {transTrackVisible && activeAyah?.translationText && (
                      <p className="relative z-10 mt-2 max-w-[90%] text-center text-xs text-[#F5F1E8]/90">
                        {activeAyah.translationText}
                      </p>
                    )}
                  </div>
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

            <div className="lg:col-span-3">
              <EditorPropertiesPanel
                selectedTrack={selectedTrack}
                selectedClip={selectedClip}
                design={design}
                fontSize={fontSize}
                textColor={textColor}
                highlightColor={highlightColor}
                alignment={alignment}
                lineSpacing={lineSpacing}
                audioVolume={audioVolume}
                onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
                onChangeFontSize={setFontSize}
                onChangeTextColor={setTextColor}
                onChangeHighlightColor={setHighlightColor}
                onChangeAlignment={setAlignment}
                onChangeLineSpacing={setLineSpacing}
                onChangeAudioVolume={setAudioVolume}
                onUpdateClipBounds={(clipId, startMs, endMs) => {
                  pushHistory();
                  setClips((prev) =>
                    prev.map((c) =>
                      c.id === clipId ? { ...c, startMs, endMs: Math.max(startMs + 100, endMs) } : c,
                    ),
                  );
                }}
              />
            </div>
          </div>

          {/* 8-Track Multi-track Timeline */}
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
                clipType: track.trackType,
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
          />

          {/* Bottom Action Bar */}
          <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF6A]/25 bg-[#07111F]/95 px-4 py-3 backdrop-blur md:static md:rounded-2xl md:border md:bg-[#101C2C] md:px-5">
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
                onClick={() => setExportModalOpen(true)}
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
        />
      )}
    </div>
  );
}
