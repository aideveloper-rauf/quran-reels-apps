import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Film, Loader2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  ProjectSummary,
  DiscoverReciter,
  StudioReciterOption,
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
import { StepActionBar } from '../components/studio-setup/StepActionBar.tsx';
import { CreationProgressStepper } from '../components/studio-setup/CreationProgressStepper.tsx';
import { api, ApiError } from '../services/api.ts';
import { PREFERRED_RECITER_KEY } from '../components/studio-discover/reelPrefill.ts';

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
  const [projectLoaded, setProjectLoaded] = useState(false);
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
      } finally {
        if (!cancelled) setProjectLoaded(true);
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

  // The reciters of our own catalogue, shown inside the Recitation Library. The server says which of
  // them can serve the project's ayahs (any part of a surah is cut from the whole recording).
  const [quraniReciters, setQuraniReciters] = useState<DiscoverReciter[]>([]);
  const [surahAyahCounts, setSurahAyahCounts] = useState<Map<number, number>>(new Map());
  const [preparing, setPreparing] = useState<{ name: string; ayahs: number } | null>(null);
  const [prepareError, setPrepareError] = useState<{ title: string; message: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    api.discover
      .reciters()
      .then((r) => !cancelled && setQuraniReciters(r.reciters.filter((x) => x.isQuranRecitation)))
      .catch(() => {
        /* the library still lists our own recordings */
      });
    api
      .getSurahs()
      .then((r) => !cancelled && setSurahAyahCounts(new Map(r.surahs.map((x) => [x.surahNumber, x.ayahCount]))))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const selectionRange = useMemo(() => {
    const surahsInProject = [...new Set(projectVerses.map((v) => v.surahNumber))];
    if (surahsInProject.length !== 1) return null;
    const nums = projectVerses.map((v) => v.ayahNumber);
    const from = Math.min(...nums);
    const to = Math.max(...nums);
    const count = surahAyahCounts.get(surahsInProject[0]);
    return { surah: surahsInProject[0], from, to, wholeSurah: Boolean(count) && from === 1 && to === count, count: count ?? to };
  }, [projectVerses, surahAyahCounts]);

  const [usable, setUsable] = useState<Map<string, StudioReciterOption>>(new Map());
  useEffect(() => {
    if (!selectionRange || !surahAyahCounts.size) return;
    let cancelled = false;
    api.discover
      .studioReciters(selectionRange.surah, selectionRange.from, selectionRange.to)
      .then((r) => !cancelled && setUsable(new Map(r.reciters.filter((x) => !x.tooLong).map((x) => [x.identifier, x]))))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selectionRange, surahAyahCounts]);

  const quraniEntries = useMemo<Recitation[]>(() => {
    if (!selectionRange) return [];
    const q = searchQuery.trim().toLowerCase();
    return quraniReciters
      .filter((r) => usable.has(r.identifier))
      .filter((r) => !readingFilter || readingFilter === 'hafs_an_asim')
      .filter((r) => !styleFilter || (r.recitationType ?? '').toLowerCase() === styleFilter.toLowerCase())
      .filter((r) => !q || r.englishName.toLowerCase().includes(q) || r.name.includes(searchQuery.trim()))
      .map((r) => ({
        id: `rec:${r.identifier}`,
        reciterId: `rec:${r.identifier}`,
        reciterName: r.englishName,
        reciterNameArabic: r.name,
        style: r.recitationType,
        surahNumber: selectionRange.surah,
        ayahStart: selectionRange.from,
        ayahEnd: selectionRange.to,
        reading: 'hafs_an_asim',
        durationMs: usable.get(r.identifier)?.durationMs ?? 0,
        licenseType: 'MP3Quran.net',
        attributionText: `Recitation: ${r.englishName}, MP3Quran.net`,
        isUserUpload: false,
        hasAudioStream: true,
        reciterImageUrl: r.imageUrl,
        reciterCountry: r.nationality?.en ?? null,
        quraniReciter: r.identifier,
        exactAyahTiming: usable.get(r.identifier)?.words === true,
      }));
  }, [quraniReciters, usable, selectionRange, readingFilter, styleFilter, searchQuery]);

  /** Photo/country for a prepared recording (its reciter id is "rec:<id>", older ones "qurani:<id>"). */
  const decorate = useCallback(
    (rec: Recitation): Recitation => {
      const id = /^(?:rec|qurani):(.+)$/.exec(rec.reciterId ?? '')?.[1] ?? null;
      const info = id ? quraniReciters.find((r) => r.identifier === id) : null;
      return info
        ? { ...rec, reciterImageUrl: info.imageUrl, reciterCountry: info.nationality?.en ?? null, exactAyahTiming: Boolean(info.syncReady || info.ayahSync) }
        : rec;
    },
    [quraniReciters],
  );

  // Filter & sort for Favorites / Recent / Library
  const visibleRecitations = useMemo(() => {
    let items = activeTab === 'library' || activeTab === 'favorites' ? [...recitations, ...quraniEntries] : [...recitations];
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
  }, [activeTab, favoriteIds, projectVerses, recentIds, recitations, quraniEntries, sortBy]);

  // The creator's own recordings (uploads and Qurani.ai recitations) are not in the shared
  // library list, so a saved or newly prepared selection is looked up here too.
  const [myRecitations, setMyRecitations] = useState<Recitation[]>([]);
  const reloadMyRecitations = useCallback(async () => {
    try {
      const res = await api.getRecitations({ mine: true }, accessToken);
      setMyRecitations(res.recitations);
    } catch {
      /* the library still works without them */
    }
  }, [accessToken]);
  useEffect(() => {
    void reloadMyRecitations();
  }, [reloadMyRecitations]);

  const selectedRecitation = useMemo(() => {
    const rec =
      recitations.find((r) => r.id === selectedRecitationId) ?? myRecitations.find((r) => r.id === selectedRecitationId) ?? null;
    return rec ? decorate(rec) : null;
  }, [recitations, myRecitations, selectedRecitationId, decorate]);

  /** The list row to highlight: a prepared Qurani.ai recording highlights its reciter's row. */
  const listSelectedId =
    activeTab === 'library' && selectedRecitation?.reciterId && /^(?:rec|qurani):/.test(selectedRecitation.reciterId) ? selectedRecitation.reciterId : selectedRecitationId;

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

  /** Choosing a Qurani.ai reciter prepares its recording for the project's ayahs, then selects it. */
  async function prepareQuraniRecitation(entry: Recitation, autoPlay: boolean) {
    if (!selectionRange || !entry.quraniReciter) return;
    const ayahCount = entry.ayahEnd - entry.ayahStart + 1;
    setPrepareError(null);
    setPreparing({ name: entry.reciterName ?? 'Reciter', ayahs: ayahCount });
    try {
      const res = await api.discover.importRecitation(accessToken, {
        reciter: entry.quraniReciter,
        surah: entry.surahNumber,
        from: entry.ayahStart,
        to: entry.ayahEnd,
      });
      setMyRecitations((prev) => [res.recitation, ...prev.filter((r) => r.id !== res.recitation.id)]);
      handleSelectRecitation(res.recitation);
      if (autoPlay) setAutoPlaySeq((n) => n + 1);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      const title =
        code === 'NEEDS_PER_AYAH_AUDIO'
          ? 'Whole-surah recording only'
          : code === 'RIWAYAH_NOT_SUPPORTED' || code === 'NUMBERING_DIFFERS'
            ? 'Different riwayah'
            : code.startsWith('PROVIDER') || code === 'AUDIO_DOWNLOAD_FAILED'
              ? 'The recitation library is not responding'
              : `${entry.reciterName ?? 'This reciter'} could not be prepared`;
      setPrepareError({ title, message: `${message}${message.includes('choose') || message.includes('Choose') ? '' : ' Please choose another reciter.'}` });
    } finally {
      setPreparing(null);
    }
  }

  // A reciter chosen on the Recitation Library page ("Use in a reel") is prepared automatically.
  const preferredApplied = useRef(false);
  useEffect(() => {
    if (preferredApplied.current || !projectLoaded || selectedRecitationId || quraniReciters.length === 0 || !selectionRange) return;
    let preferred: string | null = null;
    try {
      preferred = sessionStorage.getItem(PREFERRED_RECITER_KEY);
    } catch {
      /* ignore */
    }
    if (!preferred) return;
    preferredApplied.current = true;
    try {
      sessionStorage.removeItem(PREFERRED_RECITER_KEY);
    } catch {
      /* ignore */
    }
    const entry = quraniEntries.find((e) => e.quraniReciter === preferred);
    const info = quraniReciters.find((r) => r.identifier === preferred);
    if (entry) {
      void prepareQuraniRecitation(entry, false);
    } else if (info) {
      setPrepareError({
        title: `${info.englishName} can’t recite this selection`,
        message: `${info.englishName} only has whole-surah recordings, so it can be used when the whole surah is selected. Choose a reciter marked “Exact ayah timing”, or go back and select the whole surah.`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectLoaded, selectedRecitationId, quraniReciters, quraniEntries, selectionRange]);

  function handleSelectRecitation(rec: Recitation) {
    if (rec.quraniReciter) {
      void prepareQuraniRecitation(rec, false);
      return;
    }
    setPrepareError(null);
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
    // Still loading the saved recitation: saving now would overwrite it with nothing.
    if (!projectLoaded) return true;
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

        <main className="w-full flex-1 space-y-4 overflow-y-auto px-3.5 py-3.5 pb-6 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1">
              <CreationProgressStepper
                currentStep={3}
                title="Recitation Selection"
                subtitle="Select a verified Quran recitation or upload your own audio recording."
              
                projectId={projectId}
                onBeforeNavigate={handleSaveDraft}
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
                selectedRecitationId={listSelectedId}
                favoriteIds={favoriteIds}
                onSelectRecitation={handleSelectRecitation}
                onPlayRecitation={(rec) => {
                  if (rec.quraniReciter) {
                    void prepareQuraniRecitation(rec, true);
                    return;
                  }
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

            <div className="space-y-3 lg:col-span-4">
              {preparing && (
                <div className="flex items-center gap-2 rounded-xl border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 px-3 py-2.5 text-xs text-[#F5F1E8]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF6A]" />
                  Preparing {preparing.name} — {preparing.ayahs} ayah{preparing.ayahs === 1 ? '' : 's'}…
                </div>
              )}
              {prepareError && (
                <div className="flex gap-2 rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-100">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <div>
                    <p className="font-semibold">{prepareError.title}</p>
                    <p className="text-amber-100/80">{prepareError.message}</p>
                  </div>
                </div>
              )}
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

        </main>
        <StepActionBar
          step={3}
          backLabel="Back to Quran"
          onBack={() => void handleSaveDraft().finally(() => navigate(`/app/studio/quran?projectId=${encodeURIComponent(projectId ?? '')}`))}
          onSave={() => void handleSaveDraft()}
          saving={saveState === 'saving'}
          saveDisabled={false}
          continueLabel="Continue to Synchronization"
          onContinue={() => void handleContinue()}
          continueDisabled={!selectedRecitationId || !compatibility?.compatible}
          loading={!projectLoaded || loadingList || validating || (Boolean(selectedRecitationId) && compatibility === null)}
          hint={!selectedRecitationId ? 'Select a recitation to continue.' : 'The selected recitation does not cover your verses.'}
          error={pageError}
        />
      </div>
    </div>
  );
}
