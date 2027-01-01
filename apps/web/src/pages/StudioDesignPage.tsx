import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
  Loader2,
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
import { DesignStudioPanel, type DesignConfigSection } from '../components/studio-design/DesignStudioPanel.tsx';
import { isVideoUrl, templateDesign, templateImage, templateThumb, templateVideo } from '../components/studio-design/templateDefaults.ts';
import { TemplateLibraryPanel } from '../components/studio-design/TemplateLibraryPanel.tsx';
import { StepActionBar } from '../components/studio-setup/StepActionBar.tsx';
import { LayersPanel } from '../components/scene/LayersPanel.tsx';
import { AssetPickerModal, type PickerBackground, type PickerTab } from '../components/scene/AssetPickerModal.tsx';
import { AiDesignAssistPanel } from '../components/studio-design/AiDesignAssistPanel.tsx';
import { applyAiSuggestion } from '../components/studio-design/designPresets.ts';
import { CURATED_BACKGROUNDS } from '../components/studio-design/templateVisuals.ts';
import type { AiDesignSuggestion } from '../services/api.ts';
import { ScenePropertiesPanel, type TextLayerPatch } from '../components/scene/ScenePropertiesPanel.tsx';
import type { LayerAction } from '../components/scene/SceneCanvas.tsx';
import {
  deleteElement,
  duplicateElement,
  fullLayerOrder,
  listLayers,
  moveLayer,
  setElementVisible,
  setLayerLocked,
  type LayerRow,
} from '../components/scene/designLayers.ts';
import type { Scene } from '@quran-reels/scene';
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
  const [repeats, setRepeats] = useState<Array<{ wordId: number; startMs: number; endMs: number }> | undefined>();
  const [streamUrl, setStreamUrl] = useState<string | null>(null);

  // Design State
  const [activeTab, setActiveTab] = useState<DesignWorkspaceTab>('templates');
  const [tabNonce, setTabNonce] = useState(0);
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

  /** One undo step for the current design (used before canvas gestures and layer edits). */
  const pushDesignHistory = useCallback(() => {
    setDesign((prev) => {
      setDesignUndo((u) => [...u.slice(-29), prev]);
      setDesignRedo([]);
      return prev;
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

  /** Quick Actions open the asset picker on the matching tab (logo opens Branding). */
  function handleQuickAction(action: DesignQuickActionId) {
    const map: Record<DesignQuickActionId, PickerTab | null> = {
      add_text: 'text',
      add_image: 'image',
      add_video: 'video',
      add_shape: 'shapes',
      add_icon: 'icons',
      add_dua: 'dua',
      add_timer: 'timer',
      add_logo: null,
    };
    const tab = map[action];
    if (tab) setPicker({ open: true, tab });
    else setActiveTab('branding');
  }

  // Throttled history for continuous controls (sliders / colour pickers): one undo step per burst.
  const lastHistoryAt = useRef(0);
  const updateDesignThrottled = useCallback((patch: Partial<ProjectDesignConfig>) => {
    const now = Date.now();
    const push = now - lastHistoryAt.current > 700;
    lastHistoryAt.current = now;
    setDesign((prev) => {
      if (push) {
        setDesignUndo((u) => [...u.slice(-29), prev]);
        setDesignRedo([]);
      }
      return { ...prev, ...patch };
    });
  }, []);

  const aiBackgrounds = CURATED_BACKGROUNDS.map((b) => ({ id: b.id, name: b.name, category: b.category }));
  function handleApplyAi(sugg: AiDesignSuggestion) {
    updateDesignWithHistory(
      applyAiSuggestion(design, sugg, (id) => {
        const bg = CURATED_BACKGROUNDS.find((b) => b.id === id);
        return bg ? bg.imageUrl ?? bg.gradientCss ?? null : null;
      }),
    );
    if (sugg.backgroundId) setSelectedBackgroundMediaId(null);
  }


  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [selectedBackgroundMediaId, setSelectedBackgroundMediaId] = useState<string | null>(null);
  const [backgroundMediaUrl, setBackgroundMediaUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [resolution, setResolution] = useState<'720p' | '1080p' | '1440p' | '2160p'>('1080p');
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [istiadhaIntro, setIstiadhaIntro] = useState(false);
  const [picker, setPicker] = useState<{ open: boolean; tab: PickerTab }>({ open: false, tab: 'shapes' });
  // Signed preview links for uploaded images / videos shown in the picker (fetched once per asset).
  const [mediaThumbs, setMediaThumbs] = useState<Record<string, string>>({});
  const thumbRequested = useRef(new Set<string>());

  useEffect(() => {
    if (!picker.open || (picker.tab !== 'image' && picker.tab !== 'video')) return;
    const need = mediaAssets.filter((m) => m.assetType !== 'audio' && !thumbRequested.current.has(m.id));
    if (need.length === 0) return;
    for (const m of need) thumbRequested.current.add(m.id);
    let alive = true;
    void Promise.all(need.map((m) => api.getMediaStreamUrl(accessToken, m.id).then((r) => [m.id, r.streamUrl] as const).catch(() => null))).then((pairs) => {
      if (!alive) return;
      setMediaThumbs((prev) => {
        const next = { ...prev };
        for (const p of pairs) if (p) next[p[0]] = p[1];
        return next;
      });
    });
    return () => {
      alive = false;
    };
  }, [picker.open, picker.tab, mediaAssets, accessToken]);

  const [showTranslation, setShowTranslation] = useState(true);
  const [design, setDesign] = useState<ProjectDesignConfig>(DEFAULT_DESIGN);

  // ---- Layers & Properties (same engine as the Video Editor) ------------------------------
  const [selectedLayer, setSelectedLayer] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'layers' | 'properties'>('layers');
  const [previewScene, setPreviewScene] = useState<Scene | null>(null);
  const layerVisibleMap = new Map((design.layers ?? []).map((l) => [l.id, l.visible]));
  const builtinVisible = (id: 'arabic' | 'translation' | 'ayahBadge') =>
    id === 'ayahBadge'
      ? (layerVisibleMap.get('ayah_number') ?? true) && design.showAyahNumber !== false
      : id === 'translation'
        ? showTranslation && (layerVisibleMap.get('translation') ?? true)
        : (layerVisibleMap.get('arabic') ?? true);
  const layerRows: LayerRow[] = listLayers(design, [], builtinVisible);

  function setBuiltinVisible(id: string, visible: boolean) {
    const key = id === 'ayahBadge' ? 'ayah_number' : id;
    const base = design.layers && design.layers.length ? design.layers : DEFAULT_DESIGN_LAYERS;
    const has = base.some((l) => l.id === key);
    const layers = has ? base.map((l) => (l.id === key ? { ...l, visible } : l)) : [...base, { id: key, label: key, visible }];
    updateDesignWithHistory({ layers, ...(id === 'ayahBadge' && visible ? { showAyahNumber: true } : {}) });
    if (id === 'translation' && visible) setShowTranslation(true);
  }

  function handleLayerRowVisible(row: LayerRow) {
    if (row.kind === 'element') updateDesignWithHistory(setElementVisible(design, row.id, !row.visible));
    else setBuiltinVisible(row.id, !row.visible);
    if (row.visible && selectedLayer === row.id) setSelectedLayer(null);
  }

  function handleDesignLayerAction(action: LayerAction | 'front' | 'back', id: string) {
    if (action === 'delete') {
      if (!id.startsWith('el:')) return;
      updateDesignWithHistory(deleteElement(design, id));
      setSelectedLayer(null);
    } else if (action === 'duplicate') {
      if (!id.startsWith('el:')) return;
      const { patch, newId } = duplicateElement(design, id);
      updateDesignWithHistory(patch);
      if (newId) setSelectedLayer(newId);
    } else {
      updateDesignWithHistory(moveLayer(design, [], id, action));
    }
  }

  /** New elements always go on top so they are never hidden behind the Ayah. */
  function addElementOnTop(el: NonNullable<ProjectDesignConfig['elements']>[number]) {
    // Functional update: several elements added in the same click (e.g. a Du'a and its meaning)
    // must all survive, so each one builds on the latest design, not a stale snapshot.
    setDesign((prev) => {
      setDesignUndo((u) => [...u.slice(-29), prev]);
      setDesignRedo([]);
      const withEl = { ...prev, elements: [...(prev.elements ?? []), el] };
      const order = fullLayerOrder(withEl).filter((x) => x !== `el:${el.id}`);
      return {
        ...withEl,
        layout: { ...(prev.layout ?? DEFAULT_DESIGN.layout), layerOrder: [...order, `el:${el.id}`] } as ProjectDesignConfig['layout'],
      };
    });
    setSelectedLayer(`el:${el.id}`);
    setInspectorTab('properties');
  }


  function handleTextChange(id: string, patch: TextLayerPatch) {
    if (id !== 'arabic' && id !== 'translation') return;
    const typoPatch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      if (id === 'arabic' && (k === 'italic' || k === 'align')) continue;
      typoPatch[`${id}${k.charAt(0).toUpperCase()}${k.slice(1)}`] = v;
    }
    updateDesignWithHistory({ typography: { ...(design.typography ?? {}), ...typoPatch } as ProjectDesignConfig['typography'] });
  }

  function handleTextChangeThrottled(id: 'arabic' | 'translation', patch: TextLayerPatch) {
    const typoPatch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      if (id === 'arabic' && (k === 'italic' || k === 'align')) continue;
      typoPatch[`${id}${k.charAt(0).toUpperCase()}${k.slice(1)}`] = v;
    }
    updateDesignThrottled({ typography: { ...(design.typography ?? {}), ...typoPatch } as ProjectDesignConfig['typography'] });
  }

  // Keyboard on the Design step: Ctrl+Z / Ctrl+Y, Delete selected element, Esc deselect.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleDesignUndo();
      } else if (mod && ((k === 'z' && e.shiftKey) || k === 'y')) {
        e.preventDefault();
        handleDesignRedo();
      } else if (mod && k === 'd' && selectedLayer?.startsWith('el:')) {
        e.preventDefault();
        handleDesignLayerAction('duplicate', selectedLayer);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayer?.startsWith('el:')) {
        e.preventDefault();
        handleDesignLayerAction('delete', selectedLayer);
      } else if (e.key === 'Escape') {
        setSelectedLayer(null);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });


  // UI States
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [pageError, setPageError] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const hydratedRef = useRef(false);
  hydratedRef.current = hydrated;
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
        setRepeats(latestSync.alignment?.repeats);
        setReciterName(latestSync.project.reciterName);
        setRecitationDurationMs(latestSync.project.recitationDurationMs);

        setSelectedTemplateId(proj.templateId || tplRes.templates[0]?.id || null);
        // A template is already chosen: open on the Design tab (template list stays one click away).
        if (proj.templateId) setActiveTab('design');
        setSelectedBackgroundMediaId(proj.backgroundMediaId || null);

        const s = (proj.settings ?? {}) as Record<string, unknown>;
        if (s.resolution === '720p' || s.resolution === '1080p' || s.resolution === '1440p' || s.resolution === '2160p') setResolution(s.resolution);
        if (s.fps === 24 || s.fps === 30 || s.fps === 60) setFps(s.fps);
        setIstiadhaIntro(s.istiadhaIntro === true);
        if (s.aspectRatio === '9:16' || s.aspectRatio === '1:1' || s.aspectRatio === '16:9') {
          setAspectRatio(s.aspectRatio);
        }
        if (typeof s.showTranslation === 'boolean') {
          setShowTranslation(s.showTranslation);
        }
        if (s.design && typeof s.design === 'object') {
          setDesign({ ...DEFAULT_DESIGN, ...(s.design as Partial<ProjectDesignConfig>) });
        } else {
          // No saved design yet: start from the project's template (as its card shows it).
          const tpl = proj.templateId ? tplRes.templates.find((t) => t.id === proj.templateId) : null;
          if (tpl) setDesign({ ...DEFAULT_DESIGN, ...templateDesign(tpl) });
          // A custom template chosen in the Template Library is applied to the new project once.
          try {
            const pending = window.sessionStorage.getItem('qr.pendingDesign');
            if (pending) {
              window.sessionStorage.removeItem('qr.pendingDesign');
              const parsed = JSON.parse(pending) as { design?: Partial<ProjectDesignConfig>; aspectRatio?: string };
              if (parsed.design && typeof parsed.design === 'object') setDesign({ ...DEFAULT_DESIGN, ...parsed.design });
              if (parsed.aspectRatio === '9:16' || parsed.aspectRatio === '1:1' || parsed.aspectRatio === '16:9') setAspectRatio(parsed.aspectRatio);
            }
          } catch {
            // ignore malformed session data
          }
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
    // Still loading the saved design: saving now would replace it with the defaults.
    if (!hydratedRef.current) return true;
    setSaveState('saving');
    setPageError(null);
    try {
      await api.updateProject(accessToken, projectId, {
        templateId: selectedTemplateId,
        backgroundMediaId: selectedBackgroundMediaId,
        settings: {
          aspectRatio,
          resolution,
          fps,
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
    fps,
    projectId,
    resolution,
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

        <main className="w-full flex-1 space-y-3.5 overflow-y-auto px-3.5 py-3.5 pb-6 sm:px-5">
          <CreationProgressStepper
            currentStep={5}
            title="Template & Design"
            subtitle="Choose a template and customize the visual design for your Quran video."
          
                projectId={projectId}
                onBeforeNavigate={persistDesign}
              />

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
                    onClick={() => {
                      setActiveTab(id);
                      setTabNonce((n) => n + 1);
                    }}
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
          <div className="relative grid gap-3.5 md:grid-cols-2 xl:grid-cols-12">
            {!hydrated && (
              <div role="status" aria-live="polite" className="absolute inset-0 z-40 flex items-center justify-center rounded-2xl bg-[#07111F]/75 backdrop-blur-sm">
                <span className="flex items-center gap-2 rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] px-4 py-2.5 text-sm text-[#F5F1E8]">
                  {pageError ? (
                    <>
                      <span className="text-rose-200">{pageError}</span>
                      <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-[#D4AF6A] px-3 py-1 text-xs font-bold text-[#07111F]">
                        Reload
                      </button>
                    </>
                  ) : (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-[#D4AF6A]" /> Loading your project…
                    </>
                  )}
                </span>
              </div>
            )}
            {/* Left: configuration for the active tab (always the same width, so nothing jumps) */}
            <div className="min-w-0 space-y-3.5 md:col-span-2 xl:col-span-5 xl:h-[720px]">
            {activeTab === 'templates' && (
              <div className="grid gap-3.5 lg:grid-cols-2 xl:h-full [&>div]:min-h-0 [&>div]:overflow-y-auto">
                <div>
                  <TemplateLibraryPanel
                    mode="templates"
                    templates={templates}
                    selectedTemplateId={selectedTemplateId}
                    onSelectTemplate={(tpl) => {
                      setSelectedTemplateId(tpl.id);
                      setDesign((prev) => ({ ...prev, ...templateDesign(tpl), presetBackgroundUrl: null }));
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

                <div>
                  <DesignCustomizationPanel
                    aspectRatio={aspectRatio}
                    onChangeAspectRatio={setAspectRatio}
                    design={design}
                    onChangeDesign={updateDesignWithHistory}
                  />
                </div>
              </div>
            )}

            {activeTab !== 'templates' && (
              <div className="h-full">
                <DesignStudioPanel
                  aspectRatio={aspectRatio}
                  showTranslation={showTranslation}
                  design={design}
                  initialSection={
                    ({
                      design: 'layout',
                      elements: 'elements',
                      background: 'background',
                      text: 'quran_text',
                      animations: 'animations',
                      transitions: 'transitions',
                      overlays: 'visualizer',
                      filters: 'background',
                      branding: 'branding',
                      ai_tools: 'ai',
                    }[activeTab as string] ?? 'layout') as DesignConfigSection
                  }
                  sectionNonce={tabNonce}
                  onChangeAspectRatio={setAspectRatio}
                  onChangeShowTranslation={setShowTranslation}
                  onChangeDesign={updateDesignThrottled}
                  onSelectPresetBackground={(url) => {
                    updateDesignWithHistory({ presetBackgroundUrl: url });
                    setSelectedBackgroundMediaId(null);
                  }}
                  onResetDesign={() => updateDesignWithHistory(DEFAULT_DESIGN)}
                  scene={previewScene}
                  onTextChange={handleTextChangeThrottled}
                  onOpenPicker={(tab) => setPicker({ open: true, tab })}
                  resolution={resolution}
                  onChangeResolution={setResolution}
                  fps={fps}
                  onChangeFps={setFps}
                  previewImage={design.presetBackgroundUrl && !design.presetBackgroundUrl.includes('gradient(') && !isVideoUrl(design.presetBackgroundUrl) ? design.presetBackgroundUrl : null}
                  templateMedia={{ video: templateVideo(activeTemplate), still: templateImage(activeTemplate) }}
                  aiSlot={
                    <AiDesignAssistPanel
                      accessToken={accessToken}
                      projectId={projectId}
                      backgrounds={aiBackgrounds}
                      onApply={handleApplyAi}
                      onUndo={handleDesignUndo}
                      canUndo={designUndo.length > 0}
                    />
                  }
                />
              </div>
            )}
            </div>

            <div className="xl:col-span-3 xl:h-[720px]">
              <DesignLivePreviewPanel
                accessToken={accessToken}
                aspectRatio={aspectRatio}
                template={activeTemplate}
                backgroundMediaUrl={backgroundMediaUrl}
                backgroundMimeType={selectedMedia?.mimeType ?? null}
                design={design}
                showTranslation={showTranslation}
                ayahs={ayahs}
                timings={timings}
                repeats={repeats}
                streamUrl={streamUrl}
                durationMs={recitationDurationMs}
                onOpenFullscreen={() => setFullscreenOpen(true)}
                onChangeDesign={(patch) => setDesign((prev) => ({ ...prev, ...patch }))}
                selectedId={selectedLayer}
                onSelect={(id) => {
                  setSelectedLayer(id);
                  if (id) setInspectorTab('properties');
                }}
                onLayerAction={handleDesignLayerAction}
                onScene={setPreviewScene}
                onGestureStart={pushDesignHistory}
                istiadhaIntro={istiadhaIntro}
              />
            </div>

            <div className="md:col-span-2 xl:col-span-4 xl:h-[720px]">
              <DesignLayersOptionsPanel
                tab={inspectorTab}
                onTabChange={setInspectorTab}
                layersContent={
                  <LayersPanel
                    className="flex-1"
                    layers={layerRows}
                    selectedId={selectedLayer}
                    onSelect={(id) => setSelectedLayer(id)}
                    onToggleVisible={handleLayerRowVisible}
                    onToggleLock={(row) => updateDesignWithHistory(setLayerLocked(design, row.id, !row.locked))}
                    onDelete={(row) => handleDesignLayerAction('delete', row.id)}
                    onDuplicate={(row) => handleDesignLayerAction('duplicate', row.id)}
                    onMove={(row, to) => updateDesignWithHistory(moveLayer(design, [], row.id, to))}
                  />
                }
                propertiesContent={
                  selectedLayer && previewScene && layerRows.some((r) => r.id === selectedLayer) ? (
                    <div>
                      {selectedLayer.startsWith('el:') && (
                        <div className="mb-2 flex gap-1.5">
                          <button type="button" onClick={() => handleDesignLayerAction('duplicate', selectedLayer)} className="flex-1 rounded-lg border border-[#D4AF6A]/25 px-2 py-1 text-[10px] font-semibold text-[#D5DCE6] hover:border-[#D4AF6A]">Duplicate</button>
                          <button type="button" onClick={() => handleDesignLayerAction('front', selectedLayer)} className="flex-1 rounded-lg border border-[#D4AF6A]/25 px-2 py-1 text-[10px] font-semibold text-[#D5DCE6] hover:border-[#D4AF6A]">To front</button>
                          <button type="button" onClick={() => handleDesignLayerAction('delete', selectedLayer)} className="flex-1 rounded-lg bg-rose-500/15 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/25">Delete</button>
                        </div>
                      )}
                      {previewScene.elements.some((e) => `el:${e.id}` === selectedLayer) || ['arabic', 'translation', 'ayahBadge'].includes(selectedLayer) ? (
                        <ScenePropertiesPanel
                          scene={previewScene}
                          selectedId={selectedLayer}
                          onTextChange={handleTextChange}
                          onHighlightChange={(patch) =>
                            updateDesignWithHistory({
                              ...(patch.highlightEffect ? { highlightEffect: patch.highlightEffect as ProjectDesignConfig['highlightEffect'] } : {}),
                              ...(patch.autoWordHighlight !== undefined ? { autoWordHighlight: patch.autoWordHighlight } : {}),
                              ...(patch.highlightColor ? { typography: { ...(design.typography ?? {}), highlightColor: patch.highlightColor } as ProjectDesignConfig['typography'] } : {}),
                            })
                          }
                          onElementChange={(elementId, patch) =>
                            updateDesignWithHistory({
                              elements: (design.elements ?? []).map((el) => (el.id === elementId ? ({ ...el, ...patch } as typeof el) : el)),
                            })
                          }
                          onBadgeChange={(patch) =>
                            updateDesignWithHistory({
                              ...(patch.scale !== undefined ? { layout: { ...(design.layout ?? DEFAULT_DESIGN.layout), ayahBadgeScale: patch.scale } as ProjectDesignConfig['layout'] } : {}),
                              ...(patch.color !== undefined || patch.textColor !== undefined
                                ? {
                                    typography: {
                                      ...(design.typography ?? {}),
                                      ...(patch.color !== undefined ? { ayahBadgeColor: patch.color } : {}),
                                      ...(patch.textColor !== undefined ? { ayahBadgeTextColor: patch.textColor } : {}),
                                    } as ProjectDesignConfig['typography'],
                                  }
                                : {}),
                            })
                          }
                          onClipChange={() => undefined}
                        />
                      ) : (
                        <p className="text-[11px] text-[#AAB5C3]">This layer is hidden. Show it in Layers to edit it.</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] leading-relaxed text-[#AAB5C3]">
                      Click the Arabic text, translation, Ayah badge or an element in the preview (or a row in Layers) to edit its font, size, colour and effects.
                    </p>
                  )
                }
                design={design}
                showTranslation={showTranslation}
                onToggleShowTranslation={setShowTranslation}
                onChangeDesign={updateDesignWithHistory}
                onQuickAction={handleQuickAction}
                aiSlot={
                  <AiDesignAssistPanel
                    compact
                    accessToken={accessToken}
                    projectId={projectId}
                    backgrounds={aiBackgrounds}
                    onApply={handleApplyAi}
                    onUndo={handleDesignUndo}
                    canUndo={designUndo.length > 0}
                  />
                }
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
                        setDesign((prev) => ({ ...prev, ...templateDesign(tpl), presetBackgroundUrl: null }));
                      }}
                      className={`group relative h-14 w-24 shrink-0 overflow-hidden rounded-xl border transition ${
                        selected
                          ? 'border-[#0D806A] ring-2 ring-[#0D806A]/50'
                          : 'border-white/15 hover:border-[#D4AF6A]/60'
                      }`}
                    >
                      <img
                        src={templateThumb(tpl)}
                        loading="lazy"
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

        </main>
        <StepActionBar
          step={5}
          backLabel="Back to Synchronization"
          onBack={() => void persistDesign().finally(() => navigate(`/app/studio/sync?projectId=${encodeURIComponent(projectId ?? '')}`))}
          onSave={() => void persistDesign()}
          saving={saveState === 'saving'}
          saveDisabled={false}
          extra={(
              <button
                type="button"
                onClick={() => setFullscreenOpen(true)}
                className="hidden items-center gap-2 rounded-xl border border-[#D4AF6A]/40 bg-[#101C2C] px-4 py-2 text-xs font-semibold text-[#D4AF6A] hover:border-[#D4AF6A] sm:inline-flex"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Preview Full Video
              </button>
            )}
          continueLabel="Continue to Editor"
          onContinue={() => void handleContinue()}
          continueDisabled={!selectedTemplateId}
          error={pageError}
          loading={!hydrated}
          hint={'Choose a template to continue.'}
        />
      </div>

      <AssetPickerModal
        open={picker.open}
        initialTab={picker.tab}
        accent={design.typography?.highlightColor || '#D4AF6A'}
        onClose={() => setPicker((p) => ({ ...p, open: false }))}
        onAdd={(el) => addElementOnTop({ ...el, id: `el-${el.type}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` } as NonNullable<ProjectDesignConfig['elements']>[number])}
        backgrounds={[
          ...CURATED_BACKGROUNDS.map((b): PickerBackground => ({
            id: `curated:${b.id}`,
            name: b.name,
            kind: b.gradientCss ? 'gradient' : 'image',
            thumb: b.imageUrl,
            gradient: b.gradientCss,
            selected: !selectedBackgroundMediaId && design.presetBackgroundUrl === (b.imageUrl ?? b.gradientCss),
          })),
          ...mediaAssets
            .filter((m) => m.assetType !== 'audio')
            .map((m): PickerBackground => ({
              id: m.id,
              name: m.fileName || `${m.assetType} upload`,
              kind: m.assetType === 'video' ? 'video' : 'image',
              thumb: mediaThumbs[m.id] ?? (m.id === selectedBackgroundMediaId ? backgroundMediaUrl ?? undefined : undefined),
              selected: m.id === selectedBackgroundMediaId,
            })),
        ]}
        onPickBackground={(b) => {
          if (b.id.startsWith('curated:')) {
            const bg = CURATED_BACKGROUNDS.find((c) => `curated:${c.id}` === b.id);
            updateDesignWithHistory({ presetBackgroundUrl: bg?.imageUrl ?? bg?.gradientCss ?? null });
            setSelectedBackgroundMediaId(null);
          } else {
            setSelectedBackgroundMediaId(b.id);
          }
        }}
        onUploadBackground={(f) => void handleUploadBackground(f)}
        uploading={uploadingMedia}
      />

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
              accessToken={accessToken}
              aspectRatio={aspectRatio}
              template={activeTemplate}
              backgroundMediaUrl={backgroundMediaUrl}
              backgroundMimeType={selectedMedia?.mimeType ?? null}
              design={design}
              showTranslation={showTranslation}
              ayahs={ayahs}
              timings={timings}
              repeats={repeats}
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
