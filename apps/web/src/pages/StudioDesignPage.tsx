import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Film,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Mic,
  Palette,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Timer,
  Type,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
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
import { DesignCustomizationPanel } from '../components/studio-design/DesignCustomizationPanel.tsx';
import {
  DEFAULT_DESIGN_LAYERS,
  DesignLayersOptionsPanel,
  type DesignQuickActionId,
} from '../components/studio-design/DesignLayersOptionsPanel.tsx';
import { DesignLivePreviewPanel } from '../components/studio-design/DesignLivePreviewPanel.tsx';
import {
  DesignBackgroundTabPanel,
  DesignElementsTabPanel,
  DesignTextStyleTabPanel,
  ELEMENT_PRESETS,
} from '../components/studio-design/DesignTabPanels.tsx';
import { DesignStudioPanel, type DesignConfigSection } from '../components/studio-design/DesignStudioPanel.tsx';
import { getTemplatePreviewImage } from '../components/studio-design/templateVisuals.ts';
import { TemplateLibraryPanel } from '../components/studio-design/TemplateLibraryPanel.tsx';
import { CreationProgressStepper } from '../components/studio-setup/CreationProgressStepper.tsx';
import { api, ApiError } from '../services/api.ts';

interface StudioDesignPageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

type DesignWorkspaceTab =
  | 'templates'
  | 'design'
  | 'elements'
  | 'background'
  | 'text'
  | 'animations'
  | 'transitions'
  | 'overlays'
  | 'filters'
  | 'branding'
  | 'ai_tools';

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
  layers: DEFAULT_DESIGN_LAYERS,
};

function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function StudioDesignPage({
  user,
  accessToken,
  onLogout,
}: StudioDesignPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetItem[]>([]);

  // Project Context
  const [projectTitle, setProjectTitle] = useState('Untitled Quran Video');
  const [reciterName, setReciterName] = useState<string | null>(null);
  const [recitationDurationMs, setRecitationDurationMs] = useState(0);
  const [ayahs, setAyahs] = useState<SyncCanonicalAyah[]>([]);
  const [timings, setTimings] = useState<WordTimingEntry[]>([]);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);

  // Design State
  const [activeTab, setActiveTab] = useState<DesignWorkspaceTab>('templates');
  const [designUndo, setDesignUndo] = useState<ProjectDesignConfig[]>([]);
  const [designRedo, setDesignRedo] = useState<ProjectDesignConfig[]>([]);
  const [savedTemplateNotice, setSavedTemplateNotice] = useState(false);

  const updateDesignWithHistory = useCallback((patch: Partial<ProjectDesignConfig>) => {
    setDesign((prev) => {
      setDesignUndo((u) => [...u.slice(-14), prev]);
      setDesignRedo([]);
      return { ...prev, ...patch };
    });
  }, []);

  function handleDesignUndo() {
    if (designUndo.length === 0) return;
    const prev = designUndo[designUndo.length - 1];
    setDesignRedo((r) => [...r, design]);
    setDesignUndo((u) => u.slice(0, -1));
    setDesign(prev);
  }

  function handleDesignRedo() {
    if (designRedo.length === 0) return;
    const next = designRedo[designRedo.length - 1];
    setDesignUndo((u) => [...u, design]);
    setDesignRedo((r) => r.slice(0, -1));
    setDesign(next);
  }

  function handleSaveCustomTemplate() {
    try {
      const existingRaw = window.localStorage.getItem('quran_reels_custom_templates');
      const existing = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
      existing.unshift({
        id: `custom-${Date.now().toString(36)}`,
        name: `${projectTitle} Preset`,
        aspectRatio,
        design,
        createdAt: new Date().toISOString(),
      });
      window.localStorage.setItem('quran_reels_custom_templates', JSON.stringify(existing.slice(0, 20)));
      setSavedTemplateNotice(true);
      window.setTimeout(() => setSavedTemplateNotice(false), 2500);
    } catch {
      // ignore storage errors
    }
  }

  function handleQuickAction(action: DesignQuickActionId) {
    if (action === 'add_text') {
      setActiveTab('text');
    } else if (action === 'add_image' || action === 'add_video') {
      setActiveTab('background');
    } else if (action === 'add_logo') {
      setActiveTab('branding');
    } else if (action === 'add_shape' || action === 'add_icon' || action === 'add_dua' || action === 'add_timer') {
      const presetIdx =
        action === 'add_dua' ? 0 : action === 'add_timer' ? 4 : action === 'add_icon' ? 6 : 2;
      const preset = ELEMENT_PRESETS[presetIdx];
      const existing = (design.elements ?? []).find((el) => el.type === preset.type);
      if (existing) {
        updateDesignWithHistory({
          elements: (design.elements ?? []).map((el) =>
            el.id === existing.id ? { ...el, enabled: true } : el,
          ),
        });
      } else {
        updateDesignWithHistory({
          elements: [
            ...(design.elements ?? []),
            {
              id: `el-${preset.type}-${Date.now().toString(36)}`,
              type: preset.type,
              label: preset.label,
              enabled: true,
              xPct: 50,
              yPct: preset.defaultY,
              scale: 1,
              opacity: 1,
              color: '#D4AF6A',
            },
          ],
        });
      }
    }
  }

  function handleAiAssist() {
    updateDesignWithHistory({
      themeColor: 'gold',
      highlightEffect: 'glow',
      animation: 'smooth-fade',
      particlesEnabled: true,
      layout: {
        arabicX: 50,
        arabicY: 45,
        translationX: 50,
        translationY: 72,
        ayahBadgeX: 50,
        ayahBadgeY: 18,
        safeZoneGuides: false,
        vignetteIntensity: 48,
        backgroundBlur: 0,
        kenBurnsZoom: true,
        frameBorder: 'mihrab-dome',
      },
    });
  }
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [selectedBackgroundMediaId, setSelectedBackgroundMediaId] = useState<string | null>(null);
  const [backgroundMediaUrl, setBackgroundMediaUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [showTranslation, setShowTranslation] = useState(true);
  const [design, setDesign] = useState<ProjectDesignConfig>(DEFAULT_DESIGN);

  // UI States
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [pageError, setPageError] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const autosaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!projectId) {
      navigate('/app/studio/new', { replace: true });
      return;
    }

    let cancelled = false;
    async function init() {
      try {
        const [projRes, latestSync, tplRes, mediaRes, projListRes] = await Promise.all([
          api.getProject(accessToken, projectId!),
          api.getLatestProjectAlignment(accessToken, projectId!),
          api.getTemplates(),
          api.listMedia(accessToken),
          api.listProjects(accessToken, 1, 6),
        ]);
        if (cancelled) return;

        const proj = projRes.project;
        setProjectTitle(proj.title || 'Untitled Quran Video');
        setTemplates(tplRes.templates);
        setMediaAssets(mediaRes.media);
        setProjects(projListRes.projects);
        setAyahs(latestSync.ayahs);
        setTimings(latestSync.alignment?.words ?? []);
        setReciterName(latestSync.project.reciterName);
        setRecitationDurationMs(latestSync.project.recitationDurationMs);

        setSelectedTemplateId(proj.templateId || tplRes.templates[0]?.id || null);
        setSelectedBackgroundMediaId(proj.backgroundMediaId || null);

        const s = (proj.settings ?? {}) as Record<string, unknown>;
        if (s.aspectRatio === '9:16' || s.aspectRatio === '1:1' || s.aspectRatio === '16:9') {
          setAspectRatio(s.aspectRatio);
        }
        if (typeof s.showTranslation === 'boolean') {
          setShowTranslation(s.showTranslation);
        }
        if (s.design && typeof s.design === 'object') {
          setDesign({ ...DEFAULT_DESIGN, ...(s.design as Partial<ProjectDesignConfig>) });
        }

        if (latestSync.project.recitationId) {
          try {
            const st = await api.getRecitationStreamUrl(accessToken, latestSync.project.recitationId);
            if (!cancelled) setStreamUrl(st.streamUrl);
          } catch {
            // Audio stream optional if unavailable
          }
        }
        setHydrated(true);
      } catch (err) {
        if (!cancelled) {
          setPageError(err instanceof ApiError ? err.message : 'Failed to load design workspace.');
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [accessToken, navigate, projectId]);

  // Fetch signed URL when custom background changes
  useEffect(() => {
    if (!selectedBackgroundMediaId) {
      setBackgroundMediaUrl(null);
      return;
    }
    let cancelled = false;
    api
      .getMediaStreamUrl(accessToken, selectedBackgroundMediaId)
      .then((res) => {
        if (!cancelled) setBackgroundMediaUrl(res.streamUrl);
      })
      .catch(() => {
        if (!cancelled) setBackgroundMediaUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, selectedBackgroundMediaId]);

  const persistDesign = useCallback(async (): Promise<boolean> => {
    if (!projectId) return false;
    setSaveState('saving');
    setPageError(null);
    try {
      await api.updateProject(accessToken, projectId, {
        templateId: selectedTemplateId,
        backgroundMediaId: selectedBackgroundMediaId,
        settings: {
          aspectRatio,
          showTranslation,
          design,
        },
      });
      setSaveState('saved');
      return true;
    } catch (err) {
      setSaveState('error');
      setPageError(err instanceof ApiError ? err.message : 'Failed to save design settings.');
      return false;
    }
  }, [
    accessToken,
    aspectRatio,
    design,
    projectId,
    selectedBackgroundMediaId,
    selectedTemplateId,
    showTranslation,
  ]);

  // Debounced autosave
  useEffect(() => {
    if (!hydrated) return;
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = window.setTimeout(() => {
      void persistDesign();
    }, 900);
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [aspectRatio, design, hydrated, persistDesign, selectedBackgroundMediaId, selectedTemplateId, showTranslation]);

  async function handleUploadBackground(file: File) {
    setUploadingMedia(true);
    setUploadError(null);
    try {
      const isVideo = file.type.startsWith('video/');
      const intent = await api.requestMediaUploadIntent(accessToken, {
        fileName: file.name,
        mimeType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
        sizeBytes: file.size,
        assetType: isVideo ? 'video' : 'image',
      });
      await api.uploadFileDirectToR2(intent.presignedPutUrl, file);
      await api.completeMediaUpload(accessToken, intent.mediaId);
      const list = await api.listMedia(accessToken);
      setMediaAssets(list.media);
      setSelectedBackgroundMediaId(intent.mediaId);
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Failed to upload background.');
    } finally {
      setUploadingMedia(false);
    }
  }

  async function handleDeleteMedia(mediaId: string) {
    try {
      await api.deleteMedia(accessToken, mediaId);
      if (selectedBackgroundMediaId === mediaId) {
        setSelectedBackgroundMediaId(null);
      }
      const list = await api.listMedia(accessToken);
      setMediaAssets(list.media);
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Failed to delete media asset.');
    }
  }

  async function handleContinue() {
    if (!projectId) return;
    const saved = await persistDesign();
    if (!saved) return;

    try {
      const validation = await api.validateProjectDesign(accessToken, projectId, {
        templateId: selectedTemplateId ?? undefined,
        backgroundMediaId: selectedBackgroundMediaId,
        aspectRatio,
      });
      if (!validation.valid) {
        const failed = validation.checks.filter((c) => !c.passed).map((c) => c.detail);
        setPageError(failed.join(' • ') || validation.summaryMessage);
        return;
      }
      navigate(`/app/studio/editor?projectId=${encodeURIComponent(projectId)}`);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to validate design.');
    }
  }

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [selectedTemplateId, templates],
  );

  const selectedMedia = useMemo(
    () => mediaAssets.find((m) => m.id === selectedBackgroundMediaId) ?? null,
    [mediaAssets, selectedBackgroundMediaId],
  );

  const firstSurah = ayahs[0];
  const ayahRangeLabel =
    ayahs.length > 0
      ? `${ayahs[0].ayahNumber}–${ayahs[ayahs.length - 1].ayahNumber} (${ayahs.length} Ayahs)`
      : '0 Ayahs';

  return (
    <div className="flex h-screen overflow-hidden bg-[#07111F] text-[#F5F1E8]">
      <StudioSidebar
        activeSection="templates"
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
          onSelectProject={(id) => navigate(`/app/studio/design?projectId=${id}`)}
          onSelectTemplate={(id) => setSelectedTemplateId(id)}
          onOpenSettings={() => navigate('/app/studio?section=settings')}
          onLogout={onLogout}
        />

        <main className="w-full flex-1 space-y-3.5 overflow-y-auto px-3.5 py-3.5 pb-28 sm:px-5 md:pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1">
              <CreationProgressStepper
                currentStep={5}
                title="Template & Design"
                subtitle="Choose a template and customize the visual design for your Quran video."
              />
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                saveState === 'saving'
                  ? 'border-[#D4AF6A]/40 bg-[#D4AF6A]/10 text-[#D4AF6A]'
                  : saveState === 'saved'
                    ? 'border-[#0D806A]/60 bg-[#0D806A]/20 text-[#6ee7b7]'
                    : 'border-transparent bg-transparent text-transparent'
              }`}
            >
              {saveState === 'saving' ? 'Saving...' : 'Draft Saved'}
            </span>
          </div>

          {/* Project Context Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C]/85 px-3.5 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-[#AAB5C3]">
              <Film className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Project: <strong className="text-[#F5F1E8]">{projectTitle}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#AAB5C3]">
              <BookOpen className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Surah:{' '}
              <strong className="text-[#F5F1E8]">
                {firstSurah
                  ? `${firstSurah.surahNameTransliteration} (${firstSurah.surahNumber})`
                  : '--'}
              </strong>
            </span>
            <span className="text-[#AAB5C3]">
              Ayahs: <strong className="text-[#F5F1E8]">{ayahRangeLabel}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#AAB5C3]">
              <Mic className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Reciter: <strong className="text-[#F5F1E8]">{reciterName ?? 'Not selected'}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#AAB5C3]">
              <Timer className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Duration: <strong className="font-mono text-[#F5F1E8]">{formatClock(recitationDurationMs)}</strong>
            </span>
          </div>

          {/* Sub-navigation Tabs + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['templates', 'Templates', LayoutGrid],
                  ['design', 'Design', Palette],
                  ['elements', 'Elements', Layers],
                  ['background', 'Background', ImageIcon],
                  ['text', 'Text Style', Type],
                  ['animations', 'Animations', Wand2],
                  ['transitions', 'Transitions', Sparkles],
                  ['overlays', 'Overlays', Layers],
                  ['filters', 'Filters & LUT', Sliders],
                  ['branding', 'Branding', Award],
                  ['ai_tools', 'AI Tools', Sparkles],
                ] as const
              ).map(([id, label, Icon]) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      active
                        ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                        : 'border-[#D4AF6A]/20 bg-[#101C2C] text-[#AAB5C3] hover:border-[#D4AF6A]/45 hover:text-[#F5F1E8]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 text-[#D4AF6A]" />
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Undo design change"
                disabled={designUndo.length === 0}
                onClick={handleDesignUndo}
                className="rounded-lg border border-[#D4AF6A]/20 bg-[#101C2C] p-1.5 text-[#AAB5C3] hover:text-[#F5F1E8] disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Redo design change"
                disabled={designRedo.length === 0}
                onClick={handleDesignRedo}
                className="rounded-lg border border-[#D4AF6A]/20 bg-[#101C2C] p-1.5 text-[#AAB5C3] hover:text-[#F5F1E8] disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateDesignWithHistory(DEFAULT_DESIGN)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/20 bg-[#101C2C] px-2.5 py-1.5 text-[11px] text-[#AAB5C3] hover:text-[#F5F1E8]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Design
              </button>
              <button
                type="button"
                onClick={handleSaveCustomTemplate}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/35 bg-[#101C2C] px-2.5 py-1.5 text-[11px] font-semibold text-[#D4AF6A] hover:border-[#D4AF6A]"
              >
                <Save className="h-3 w-3" />
                {savedTemplateNotice ? 'Template Saved!' : 'Save as Template'}
              </button>
            </div>
          </div>

          {pageError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200"
            >
              {pageError}
            </div>
          )}

          {/* 4-Panel STU-006 Grid */}
          <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-12">
            {activeTab === 'templates' && (
              <>
                <div className="xl:col-span-3">
                  <TemplateLibraryPanel
                    mode="templates"
                    templates={templates}
                    selectedTemplateId={selectedTemplateId}
                    onSelectTemplate={(tpl) => {
                      setSelectedTemplateId(tpl.id);
                      setDesign((prev) => ({ ...prev, presetBackgroundUrl: null }));
                      if (
                        tpl.aspectRatio === '9:16' ||
                        tpl.aspectRatio === '1:1' ||
                        tpl.aspectRatio === '16:9'
                      ) {
                        setAspectRatio(tpl.aspectRatio);
                      }
                    }}
                    mediaAssets={mediaAssets}
                    selectedBackgroundMediaId={selectedBackgroundMediaId}
                    onSelectBackgroundMedia={setSelectedBackgroundMediaId}
                    onUploadBackground={(f) => void handleUploadBackground(f)}
                    onDeleteMedia={(id) => void handleDeleteMedia(id)}
                    uploadingMedia={uploadingMedia}
                    uploadError={uploadError}
                    searchQuery={headerSearch}
                  />
                </div>

                <div className="xl:col-span-3">
                  <DesignCustomizationPanel
                    aspectRatio={aspectRatio}
                    onChangeAspectRatio={setAspectRatio}
                    design={design}
                    onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
                  />
                </div>
              </>
            )}

            {(activeTab === 'design' ||
              activeTab === 'animations' ||
              activeTab === 'transitions' ||
              activeTab === 'overlays' ||
              activeTab === 'filters' ||
              activeTab === 'branding' ||
              activeTab === 'ai_tools') && (
              <div className="xl:col-span-6">
                <DesignStudioPanel
                  aspectRatio={aspectRatio}
                  showTranslation={showTranslation}
                  design={design}
                  initialSection={
                    (activeTab === 'animations' || activeTab === 'transitions'
                      ? 'effects'
                      : activeTab === 'overlays'
                        ? 'visualizer'
                        : activeTab === 'filters'
                          ? 'background'
                          : activeTab === 'branding'
                            ? 'branding'
                            : activeTab === 'ai_tools'
                              ? 'ai'
                              : 'layout') as DesignConfigSection
                  }
                  onChangeAspectRatio={setAspectRatio}
                  onChangeShowTranslation={setShowTranslation}
                  onChangeDesign={updateDesignWithHistory}
                  onSelectPresetBackground={(url) =>
                    updateDesignWithHistory({ presetBackgroundUrl: url })
                  }
                  onResetDesign={() => updateDesignWithHistory(DEFAULT_DESIGN)}
                />
              </div>
            )}

            {activeTab === 'elements' && (
              <DesignElementsTabPanel
                design={design}
                onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
              />
            )}

            {activeTab === 'background' && (
              <DesignBackgroundTabPanel
                design={design}
                mediaAssets={mediaAssets}
                selectedBackgroundMediaId={selectedBackgroundMediaId}
                uploadingMedia={uploadingMedia}
                onSelectPresetBackground={(url) =>
                  setDesign((prev) => ({ ...prev, presetBackgroundUrl: url }))
                }
                onSelectBackgroundMedia={setSelectedBackgroundMediaId}
                onUploadBackground={(f) => void handleUploadBackground(f)}
                onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
              />
            )}

            {activeTab === 'text' && (
              <DesignTextStyleTabPanel
                design={design}
                onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
              />
            )}

            <div className="xl:col-span-3">
              <DesignLivePreviewPanel
                aspectRatio={aspectRatio}
                template={activeTemplate}
                backgroundMediaUrl={backgroundMediaUrl}
                backgroundMimeType={selectedMedia?.mimeType ?? null}
                design={design}
                showTranslation={showTranslation}
                ayahs={ayahs}
                timings={timings}
                streamUrl={streamUrl}
                durationMs={recitationDurationMs}
                onOpenFullscreen={() => setFullscreenOpen(true)}
                onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
              />
            </div>

            <div className="xl:col-span-3">
              <DesignLayersOptionsPanel
                design={design}
                showTranslation={showTranslation}
                onToggleShowTranslation={setShowTranslation}
                onChangeDesign={updateDesignWithHistory}
                onQuickAction={handleQuickAction}
                onGenerateWithAi={handleAiAssist}
              />
            </div>
          </div>

          {/* Bottom Template Library Strip */}
          {templates.length > 0 && (
            <section
              aria-label="Quick Template Library"
              className="rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C]/90 p-3"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F5F1E8]">Template Library</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('templates')}
                  className="text-[11px] font-semibold text-[#D4AF6A] hover:underline"
                >
                  View All ({templates.length}) →
                </button>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {templates.slice(0, 12).map((tpl) => {
                  const selected = tpl.id === selectedTemplateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setSelectedTemplateId(tpl.id);
                        setDesign((prev) => ({ ...prev, presetBackgroundUrl: null }));
                      }}
                      className={`group relative h-14 w-24 shrink-0 overflow-hidden rounded-xl border transition ${
                        selected
                          ? 'border-[#0D806A] ring-2 ring-[#0D806A]/50'
                          : 'border-white/15 hover:border-[#D4AF6A]/60'
                      }`}
                    >
                      <img
                        src={getTemplatePreviewImage(tpl.id, tpl.category)}
                        alt={tpl.name}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-1.5 py-0.5 text-[9px] text-[#F5F1E8]">
                        {tpl.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Bottom Action Bar */}
          <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF6A]/25 bg-[#07111F]/95 px-4 py-3 backdrop-blur md:static md:rounded-2xl md:border md:bg-[#101C2C] md:px-5">
            <button
              type="button"
              onClick={() => navigate(`/app/studio/sync?projectId=${encodeURIComponent(projectId ?? '')}`)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/30 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Synchronization
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void persistDesign()}
                disabled={saveState === 'saving'}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/40 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-[#D4AF6A]" />
                {saveState === 'saving' ? 'Saving...' : 'Save Draft'}
              </button>

              <button
                type="button"
                onClick={() => setFullscreenOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/40 bg-[#101C2C] px-4 py-2 text-xs font-semibold text-[#D4AF6A] hover:border-[#D4AF6A]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Preview Full Video
              </button>

              <button
                type="button"
                onClick={() => void handleContinue()}
                disabled={!selectedTemplateId}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-5 py-2 text-xs font-bold text-[#07111F] shadow-lg transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Continue to Editor
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </main>
      </div>

      {/* Real Aspect-Ratio Fullscreen Preview Modal */}
      {fullscreenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full Video Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div className="relative flex flex-col items-center">
            <button
              type="button"
              aria-label="Close preview"
              onClick={() => setFullscreenOpen(false)}
              className="absolute -right-3 -top-3 z-30 rounded-full border border-[#D4AF6A]/60 bg-[#101C2C] p-2 text-[#F5F1E8] shadow-xl hover:border-[#D4AF6A]"
            >
              <X className="h-4 w-4" />
            </button>
            <DesignLivePreviewPanel
              aspectRatio={aspectRatio}
              template={activeTemplate}
              backgroundMediaUrl={backgroundMediaUrl}
              backgroundMimeType={selectedMedia?.mimeType ?? null}
              design={design}
              showTranslation={showTranslation}
              ayahs={ayahs}
              timings={timings}
              streamUrl={streamUrl}
              durationMs={recitationDurationMs}
              onOpenFullscreen={() => setFullscreenOpen(false)}
              isFullscreenModal
            />
          </div>
        </div>
      )}
    </div>
  );
}
