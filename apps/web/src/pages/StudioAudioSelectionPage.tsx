import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Film, Save } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  ProjectSummary,
  Recitation,
  TemplateItem,
  UserProfile,
} from '@quran-reels/shared-types';
import { StudioHeader } from '../components/studio/StudioHeader.tsx';
import { StudioSidebar } from '../components/studio/StudioSidebar.tsx';
import { AudioFiltersPanel } from '../components/studio-audio/AudioFiltersPanel.tsx';
import {
  getRecitationCoverage,
  RecitationListPanel,
  type AudioLibraryTab,
} from '../components/studio-audio/RecitationListPanel.tsx';
import {
  SelectedRecitationPanel,
  type RecitationCompatibilityResult,
} from '../components/studio-audio/SelectedRecitationPanel.tsx';
import { CreationProgressStepper } from '../components/studio-setup/CreationProgressStepper.tsx';
import { api, ApiError } from '../services/api.ts';

interface StudioAudioSelectionPageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

const FAV_STORAGE_KEY = 'quran_reels_fav_recitations';
const RECENT_STORAGE_KEY = 'quran_reels_recent_recitations';
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

function readIdList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function StudioAudioSelectionPage({
  user,
  accessToken,
  onLogout,
}: StudioAudioSelectionPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);

  // Project context from backend
  const [projectTitle, setProjectTitle] = useState('Untitled Quran Video');
  const [projectSettings, setProjectSettings] = useState<Record<string, unknown>>({});
  const [projectDurationSec, setProjectDurationSec] = useState(60);
  const [projectVerses, setProjectVerses] = useState<Array<{ surahNumber: number; ayahNumber: number }>>([]);
  const [projectReading, setProjectReading] = useState<string>('hafs_an_asim');

  // Filters & Tabs
  const [activeTab, setActiveTab] = useState<AudioLibraryTab>('library');
  const [readingFilter, setReadingFilter] = useState('');
  const [styleFilter, setStyleFilter] = useState('');
  const [onlyMatchingSurah, setOnlyMatchingSurah] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'duration'>('name');

  // Recitation Data
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedRecitationId, setSelectedRecitationId] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set(readIdList(FAV_STORAGE_KEY)));
  const [recentIds, setRecentIds] = useState<string[]>(() => readIdList(RECENT_STORAGE_KEY));

  // Playback & Compatibility
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [autoPlaySeq, setAutoPlaySeq] = useState(0);
  const [compatibility, setCompatibility] = useState<RecitationCompatibilityResult | null>(null);
  const [validating, setValidating] = useState(false);

  // Upload State
  const lastUploadFileRef = useRef<File | null>(null);
  const [uploadState, setUploadState] = useState<{
    uploading: boolean;
    progress: number;
    fileName: string | null;
    error: string | null;
  }>({
    uploading: false,
    progress: 0,
    fileName: null,
    error: null,
  });

  // Save & Page State
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [pageError, setPageError] = useState<string | null>(null);

  const primarySurah = projectVerses[0]?.surahNumber;

  // Load initial project + header data
  useEffect(() => {
    if (!projectId) {
      navigate('/app/studio/new', { replace: true });
      return;
    }

    let cancelled = false;
    async function loadProjectContext() {
      try {
        const [projRes, listRes, tplRes, editionsRes] = await Promise.all([
          api.getProject(accessToken, projectId!),
          api.listProjects(accessToken, 1, 6),
          api.getTemplates(),
          api.getEditions(),
        ]);
        if (cancelled) return;

        const proj = projRes.project;
        setProjectTitle(proj.title || 'Untitled Quran Video');
        setProjectSettings((proj.settings as Record<string, unknown>) ?? {});
        setProjectDurationSec(proj.targetDurationSec ?? 60);
        setProjectVerses(
          (proj.verses ?? []).map((v: { surahNumber: number; ayahNumber: number }) => ({
            surahNumber: v.surahNumber,
            ayahNumber: v.ayahNumber,
          })),
        );
        if (proj.recitationId) {
          setSelectedRecitationId(proj.recitationId);
        }

        const matchedEdition = editionsRes.editions.find((e: { id: string; reading: string }) => e.id === proj.editionId);
        if (matchedEdition?.reading) {
          setProjectReading(matchedEdition.reading);
        }

        setProjects(listRes.projects);
        setTemplates(tplRes.templates);
      } catch (err) {
        if (!cancelled) {
          setPageError(
            err instanceof ApiError ? err.message : 'Unable to load project context.',
          );
        }
      }
    }

    void loadProjectContext();
    return () => {
      cancelled = true;
    };
  }, [accessToken, navigate, projectId]);

  const fetchRecitations = useCallback(async () => {
    setLoadingList((prev) => (recitations.length === 0 ? true : prev));
    try {
      const res = await api.getRecitations(
        {
          mine: activeTab === 'uploads' || activeTab === 'extract_video' ? true : undefined,
          surahNumber: onlyMatchingSurah && primarySurah ? primarySurah : undefined,
          reading: readingFilter || undefined,
          style: styleFilter || undefined,
          q: searchQuery.trim() || undefined,
        },
        accessToken,
      );
      setRecitations(res.recitations);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to load recitations.');
    } finally {
      setLoadingList(false);
    }
  }, [accessToken, activeTab, onlyMatchingSurah, primarySurah, readingFilter, recitations.length, searchQuery, styleFilter]);

  useEffect(() => {
    void fetchRecitations();
  }, [fetchRecitations]);

  // Filter & sort for Favorites / Recent / Library
  const visibleRecitations = useMemo(() => {
    let items = [...recitations];
    if (activeTab === 'favorites') {
      items = items.filter((r) => favoriteIds.has(r.id));
    } else if (activeTab === 'recent') {
      const order = new Map(recentIds.map((id, idx) => [id, idx]));
      items = items
        .filter((r) => order.has(r.id))
        .sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
    }

    if (activeTab !== 'recent') {
      // Recordings that fully cover the project's verses come first, then partial, then the rest.
      const rank = { full: 0, partial: 1, none: 2, no_audio: 3 } as const;
      items.sort((a, b) => {
        const byCoverage =
          rank[getRecitationCoverage(a, projectVerses)] - rank[getRecitationCoverage(b, projectVerses)];
        if (byCoverage !== 0) return byCoverage;
        return sortBy === 'duration'
          ? a.durationMs - b.durationMs
          : (a.reciterName ?? '').localeCompare(b.reciterName ?? '');
      });
    }
    return items;
  }, [activeTab, favoriteIds, projectVerses, recentIds, recitations, sortBy]);

  const selectedRecitation = useMemo(
    () => recitations.find((r) => r.id === selectedRecitationId) ?? null,
    [recitations, selectedRecitationId],
  );

  // Fetch stream URL & run backend compatibility check whenever selection changes
  useEffect(() => {
    if (!selectedRecitationId || !projectId) {
      setStreamUrl(null);
      setStreamError(null);
      setCompatibility(null);
      return;
    }

    let cancelled = false;
    async function inspectSelected(recId: string) {
      setStreamLoading(true);
      setStreamError(null);
      setValidating(true);

      const [streamRes, compatRes] = await Promise.allSettled([
        api.getRecitationStreamUrl(accessToken, recId),
        api.validateProjectRecitation(accessToken, projectId!, recId),
      ]);

      if (cancelled) return;

      if (streamRes.status === 'fulfilled') {
        setStreamUrl(streamRes.value.streamUrl);
      } else {
        setStreamUrl(null);
        const msg =
          streamRes.reason instanceof ApiError
            ? streamRes.reason.message
            : 'Audio preview stream is not available for this recording.';
        setStreamError(msg);
      }
      setStreamLoading(false);

      if (compatRes.status === 'fulfilled') {
        setCompatibility(compatRes.value);
      } else {
        setCompatibility({
          compatible: false,
          missingVerses: [],
          checks: [],
          summaryMessage:
            compatRes.reason instanceof ApiError
              ? compatRes.reason.message
              : 'Unable to validate recitation compatibility.',
        });
      }
      setValidating(false);
    }

    void inspectSelected(selectedRecitationId);
    return () => {
      cancelled = true;
    };
  }, [accessToken, projectId, selectedRecitationId]);

  function handleSelectRecitation(rec: Recitation) {
    setSelectedRecitationId(rec.id);
    setSaveState('idle');
    setRecentIds((prev) => {
      const next = [rec.id, ...prev.filter((id) => id !== rec.id)].slice(0, 15);
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }

  function handleToggleFavorite(recId: string) {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(recId)) {
        next.delete(recId);
      } else {
        next.add(recId);
      }
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(Array.from(next)));
      return next;
    });
  }

  async function handleUploadFile(file: File) {
    lastUploadFileRef.current = file;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedExt = ['mp3', 'wav', 'm4a'];
    if (!allowedExt.includes(ext)) {
      setUploadState({
        uploading: false,
        progress: 0,
        fileName: file.name,
        error: 'Unsupported format. Please upload MP3, WAV, or M4A audio.',
      });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadState({
        uploading: false,
        progress: 0,
        fileName: file.name,
        error: 'File exceeds the 50 MB limit.',
      });
      return;
    }

    const mimeMap: Record<string, string> = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      m4a: 'audio/mp4',
    };
    const mimeType = file.type || mimeMap[ext] || 'audio/mpeg';
    const surahNumber = projectVerses[0]?.surahNumber ?? 1;
    const ayahNums = projectVerses
      .filter((v) => v.surahNumber === surahNumber)
      .map((v) => v.ayahNumber);
    const ayahStart = ayahNums.length > 0 ? Math.min(...ayahNums) : 1;
    const ayahEnd = ayahNums.length > 0 ? Math.max(...ayahNums) : 1;

    setUploadState({
      uploading: true,
      progress: 5,
      fileName: file.name,
      error: null,
    });

    try {
      const intent = await api.requestRecitationUploadIntent(accessToken, {
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
        surahNumber,
        ayahStart,
        ayahEnd,
        reading: projectReading,
      });

      await api.uploadFileDirectToR2(intent.presignedPutUrl, file, (pct) => {
        setUploadState((prev) => ({ ...prev, progress: Math.max(10, Math.min(95, pct)) }));
      });

      await api.completeRecitationUpload(accessToken, intent.recitationId);
      setUploadState({ uploading: false, progress: 100, fileName: null, error: null });
      setActiveTab('uploads');
      await fetchRecitations();
      setSelectedRecitationId(intent.recitationId);
    } catch (err) {
      setUploadState({
        uploading: false,
        progress: 0,
        fileName: file.name,
        error: err instanceof ApiError ? err.message : 'Upload failed. Please retry.',
      });
    }
  }

  async function handleExtractFromVideo(file: File, format: 'mp3' | 'wav') {
    const surahNumber = projectVerses[0]?.surahNumber ?? 1;
    const ayahNums = projectVerses
      .filter((v) => v.surahNumber === surahNumber)
      .map((v) => v.ayahNumber);
    const ayahStart = ayahNums.length > 0 ? Math.min(...ayahNums) : 1;
    const ayahEnd = ayahNums.length > 0 ? Math.max(...ayahNums) : 1;

    setUploadState({ uploading: true, progress: 15, fileName: file.name, error: null });
    try {
      const intent = await api.requestMediaUploadIntent(accessToken, {
        fileName: file.name,
        mimeType: file.type || 'video/mp4',
        sizeBytes: file.size,
        assetType: 'video',
      });
      await api.uploadFileDirectToR2(intent.presignedPutUrl, file, (pct) => {
        setUploadState((prev) => ({ ...prev, progress: Math.max(15, Math.min(75, pct)) }));
      });
      await api.completeMediaUpload(accessToken, intent.mediaId);
      setUploadState((prev) => ({ ...prev, progress: 85 }));
      const extracted = await api.extractAudioFromVideo(accessToken, {
        mediaId: intent.mediaId,
        format,
        surahNumber,
        ayahStart,
        ayahEnd,
        reading: projectReading,
      });
      setUploadState({ uploading: false, progress: 100, fileName: null, error: null });
      setActiveTab('uploads');
      await fetchRecitations();
      setSelectedRecitationId(extracted.recitationId);
      setAutoPlaySeq((s) => s + 1);
    } catch (err) {
      setUploadState({
        uploading: false,
        progress: 0,
        fileName: file.name,
        error: err instanceof ApiError ? err.message : 'Video audio extraction failed.',
      });
    }
  }

  async function handleDeleteUpload(recId: string) {
    try {
      await api.deleteRecitation(accessToken, recId);
      if (selectedRecitationId === recId) {
        setSelectedRecitationId(null);
      }
      await fetchRecitations();
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to delete uploaded recitation.');
    }
  }

  async function handleSaveDraft(): Promise<boolean> {
    if (!projectId) return false;
    setSaveState('saving');
    setPageError(null);
    try {
      await api.updateProject(accessToken, projectId, {
        recitationId: selectedRecitationId,
      });
      setSaveState('saved');
      return true;
    } catch (err) {
      setSaveState('error');
      setPageError(err instanceof ApiError ? err.message : 'Failed to save recitation selection.');
      return false;
    }
  }

  async function handleContinue() {
    if (!projectId || !selectedRecitationId) {
      setPageError('Please select or upload a compatible recitation before continuing.');
      return;
    }
    if (!compatibility?.compatible) {
      setPageError(
        compatibility?.summaryMessage ??
          'Selected recitation is not compatible with your chosen verses.',
      );
      return;
    }
    const saved = await handleSaveDraft();
    if (!saved) return;
    navigate(`/app/studio/sync?projectId=${encodeURIComponent(projectId)}`);
  }

  const aspectRatio = String(projectSettings.aspectRatio ?? '9:16');
  const resolution = String(projectSettings.resolution ?? '1080p');
  const fps = Number(projectSettings.fps ?? 30);

  return (
    <div className="flex h-screen overflow-hidden bg-[#07111F] text-[#F5F1E8]">
      <StudioSidebar
        isAdmin={user.roles.includes('admin')}
        activeSection="recitations"
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectSection={(sec) => navigate(`/app/studio?section=${sec}`)}
        onCreateNewVideo={() => navigate('/app/studio/new')}
      />

      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <StudioHeader
          pageTitle={`New Video Project — ${projectTitle}`}
          user={user}
          searchQuery={headerSearch}
          onSearchChange={setHeaderSearch}
          projects={projects}
          templates={templates}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onSelectProject={(id) => navigate(`/app/studio/audio?projectId=${id}`)}
          onSelectTemplate={() => navigate('/app/studio/new?method=template')}
          onOpenSettings={() => navigate('/app/studio?section=settings')}
          onLogout={onLogout}
        />

        <main className="w-full flex-1 space-y-4 overflow-y-auto px-3.5 py-3.5 pb-28 sm:px-5 md:pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1">
              <CreationProgressStepper
                currentStep={3}
                title="Recitation Selection"
                subtitle="Select a verified Quran recitation or upload your own audio recording."
              />
            </div>
            {saveState === 'saved' && (
              <span className="rounded-full border border-[#0D806A]/60 bg-[#0D806A]/20 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">
                Draft Saved
              </span>
            )}
          </div>

          {/* Existing Project Context Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C]/80 px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-[#F5F1E8]">
                <Film className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
                {projectTitle}
              </span>
              <span className="text-[#AAB5C3]">
                {aspectRatio} • {resolution} • {fps} FPS • {projectDurationSec}s
              </span>
            </div>
            <div className="text-[#AAB5C3]">
              Selected Verses:{' '}
              <strong className="text-[#D4AF6A]">
                {projectVerses.length > 0
                  ? `${projectVerses.length} Ayah(s) (Surah ${projectVerses[0].surahNumber})`
                  : 'None'}
              </strong>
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

          {/* 3-Column STU-004 Layout */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <AudioFiltersPanel
                reading={readingFilter}
                style={styleFilter}
                onlyMatchingSurah={onlyMatchingSurah}
                onChangeReading={setReadingFilter}
                onChangeStyle={setStyleFilter}
                onToggleMatchingSurah={setOnlyMatchingSurah}
                onReset={() => {
                  setReadingFilter('');
                  setStyleFilter('');
                  setOnlyMatchingSurah(true);
                  setSearchQuery('');
                }}
              />
            </div>

            <div className="lg:col-span-5">
              <RecitationListPanel
                activeTab={activeTab}
                onChangeTab={setActiveTab}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                sortBy={sortBy}
                onSortChange={setSortBy}
                recitations={visibleRecitations}
                projectVerses={projectVerses}
                loading={loadingList}
                selectedRecitationId={selectedRecitationId}
                favoriteIds={favoriteIds}
                onSelectRecitation={handleSelectRecitation}
                onPlayRecitation={(rec) => {
                  handleSelectRecitation(rec);
                  setAutoPlaySeq((s) => s + 1);
                }}
                onToggleFavorite={handleToggleFavorite}
                onDeleteUpload={(id) => void handleDeleteUpload(id)}
                onUploadFile={(f) => void handleUploadFile(f)}
                onExtractFromVideo={(f, fmt) => void handleExtractFromVideo(f, fmt)}
                uploadState={uploadState}
                onRetryUpload={() => {
                  if (lastUploadFileRef.current) {
                    void handleUploadFile(lastUploadFileRef.current);
                  }
                }}
              />
            </div>

            <div className="lg:col-span-4">
              <SelectedRecitationPanel
                recitation={selectedRecitation}
                streamUrl={streamUrl}
                streamLoading={streamLoading}
                streamError={streamError}
                compatibility={compatibility}
                validating={validating}
                autoPlaySeq={autoPlaySeq}
              />
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF6A]/25 bg-[#07111F]/95 px-4 py-3 backdrop-blur md:static md:rounded-2xl md:border md:bg-[#101C2C] md:px-5">
            <button
              type="button"
              onClick={() => navigate(`/app/studio/quran?projectId=${encodeURIComponent(projectId ?? '')}`)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/30 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Quran
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleSaveDraft()}
                disabled={saveState === 'saving'}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/40 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
                {saveState === 'saving' ? 'Saving...' : 'Save Draft'}
              </button>

              <button
                type="button"
                onClick={() => void handleContinue()}
                disabled={!selectedRecitationId || !compatibility?.compatible}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-5 py-2 text-xs font-bold text-[#07111F] shadow-lg transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Continue to Audio Synchronization
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
