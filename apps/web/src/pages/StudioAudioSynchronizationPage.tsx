import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Film, Mic, Save, Timer } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  AlignmentJobDetail,
  AlignmentRevisionItem,
  ProjectSummary,
  SyncCanonicalAyah,
  TemplateItem,
  UserProfile,
  VerificationCheckResult,
  WordTimingEntry,
} from '@quran-reels/shared-types';
import { StudioHeader } from '../components/studio/StudioHeader.tsx';
import { StudioSidebar } from '../components/studio/StudioSidebar.tsx';
import { CreationProgressStepper } from '../components/studio-setup/CreationProgressStepper.tsx';
import { SyncAyahNavPanel } from '../components/studio-sync/SyncAyahNavPanel.tsx';
import { SyncStatusSidebar } from '../components/studio-sync/SyncStatusSidebar.tsx';
import { SyncWaveformTimeline } from '../components/studio-sync/SyncWaveformTimeline.tsx';
import { SyncWordTimingsTable } from '../components/studio-sync/SyncWordTimingsTable.tsx';
import { api, ApiError } from '../services/api.ts';

interface StudioAudioSynchronizationPageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function StudioAudioSynchronizationPage({
  user,
  accessToken,
  onLogout,
}: StudioAudioSynchronizationPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);

  // Project & Canonical Data
  const [projectTitle, setProjectTitle] = useState('Untitled Quran Video');
  const [recitationId, setRecitationId] = useState<string | null>(null);
  const [reciterName, setReciterName] = useState<string | null>(null);
  const [reading, setReading] = useState<string>('hafs_an_asim');
  const [recitationDurationMs, setRecitationDurationMs] = useState(0);
  const [ayahs, setAyahs] = useState<SyncCanonicalAyah[]>([]);
  const [activeAyahIndex, setActiveAyahIndex] = useState(0);

  // Audio Stream
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [seekRequestMs, setSeekRequestMs] = useState<{ ms: number; seq: number; play?: boolean } | null>(null);
  const seekSeqRef = useRef(0);

  // Alignment, Timings, Undo/Redo, Revisions & Verification
  const [alignmentJob, setAlignmentJob] = useState<AlignmentJobDetail | null>(null);
  const [timings, setTimings] = useState<WordTimingEntry[]>([]);
  const [savedTimingsSnapshot, setSavedTimingsSnapshot] = useState<WordTimingEntry[]>([]);
  const [undoStack, setUndoStack] = useState<WordTimingEntry[][]>([]);
  const [redoStack, setRedoStack] = useState<WordTimingEntry[][]>([]);
  const [revisions, setRevisions] = useState<AlignmentRevisionItem[]>([]);
  const [verificationChecks, setVerificationChecks] = useState<VerificationCheckResult[]>([]);

  // UI States
  const [manualEditMode, setManualEditMode] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [retryingAyah, setRetryingAyah] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [pageError, setPageError] = useState<string | null>(null);

  const pollTimerRef = useRef<number | null>(null);

  const loadLatestSyncState = useCallback(async () => {
    if (!projectId) return;
    try {
      const [latestRes, projListRes, tplRes] = await Promise.all([
        api.getLatestProjectAlignment(accessToken, projectId),
        api.listProjects(accessToken, 1, 6),
        api.getTemplates(),
      ]);

      setProjectTitle(latestRes.project.title);
      setRecitationId(latestRes.project.recitationId);
      setReciterName(latestRes.project.reciterName);
      setReading(latestRes.project.reading);
      setRecitationDurationMs(latestRes.project.recitationDurationMs);
      setAyahs(latestRes.ayahs);
      setRevisions(latestRes.revisions);
      setProjects(projListRes.projects);
      setTemplates(tplRes.templates);

      if (latestRes.alignment) {
        setAlignmentJob(latestRes.alignment);
        setTimings(latestRes.alignment.words);
        setSavedTimingsSnapshot(latestRes.alignment.words);
        if (
          latestRes.alignment.status === 'processing' ||
          latestRes.alignment.status === 'queued'
        ) {
          setSyncing(true);
        } else {
          setSyncing(false);
        }
      }

      if (latestRes.project.recitationId) {
        try {
          const s = await api.getRecitationStreamUrl(accessToken, latestRes.project.recitationId);
          setStreamUrl(s.streamUrl);
          setStreamError(null);
        } catch (err) {
          setStreamUrl(null);
          setStreamError(
            err instanceof ApiError ? err.message : 'Selected recitation audio stream unavailable.',
          );
        }
      }
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to load synchronization data.');
    }
  }, [accessToken, projectId]);

  useEffect(() => {
    if (!projectId) {
      navigate('/app/studio/new', { replace: true });
      return;
    }
    void loadLatestSyncState();
  }, [loadLatestSyncState, navigate, projectId]);

  // Background Job Polling / Recovery
  useEffect(() => {
    if (
      !alignmentJob ||
      (alignmentJob.status !== 'processing' && alignmentJob.status !== 'queued')
    ) {
      return;
    }

    let cancelled = false;
    async function poll() {
      try {
        const res = await api.getAlignmentJob(accessToken, alignmentJob!.id);
        if (cancelled) return;
        setAlignmentJob(res.alignment);
        if (res.alignment.status !== 'processing' && res.alignment.status !== 'queued') {
          setSyncing(false);
          setTimings(res.alignment.words);
          setSavedTimingsSnapshot(res.alignment.words);
          setUndoStack([]);
          setRedoStack([]);
          await loadLatestSyncState();
        } else {
          pollTimerRef.current = window.setTimeout(poll, 1200);
        }
      } catch {
        if (!cancelled) {
          pollTimerRef.current = window.setTimeout(poll, 2000);
        }
      }
    }

    pollTimerRef.current = window.setTimeout(poll, 900);
    return () => {
      cancelled = true;
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, [accessToken, alignmentJob, loadLatestSyncState]);

  const activeAyah = ayahs[activeAyahIndex] ?? null;
  const activeAyahKey = activeAyah ? `${activeAyah.surahNumber}:${activeAyah.ayahNumber}` : '';

  const timingsByWordId = useMemo(
    () => new Map(timings.map((t) => [t.wordId, t])),
    [timings],
  );

  const activeAyahTimings = useMemo(() => {
    if (!activeAyah) return [];
    return activeAyah.words
      .map((w) => timingsByWordId.get(w.wordId))
      .filter((t): t is WordTimingEntry => Boolean(t));
  }, [activeAyah, timingsByWordId]);

  const totalWords = useMemo(
    () => ayahs.reduce((sum, a) => sum + a.words.length, 0),
    [ayahs],
  );

  // Live pre-approval verification summary
  const liveChecks: VerificationCheckResult[] = useMemo(() => {
    if (verificationChecks.length > 0) return verificationChecks;
    const allTimed = totalWords > 0 && timings.length === totalWords;
    const isApproved = alignmentJob?.status === 'approved';
    return [
      {
        code: 'QURAN_TEXT',
        label: 'Quran text',
        passed: ayahs.length > 0 && totalWords > 0,
        detail: `${totalWords} canonical Arabic tokens loaded`,
      },
      {
        code: 'AYAH_SEQUENCE',
        label: 'Ayah sequence',
        passed: ayahs.length > 0,
        detail: `${ayahs.length} Ayahs in canonical order`,
      },
      {
        code: 'AUDIO_COVERAGE',
        label: 'Audio coverage',
        passed: Boolean(recitationId) && recitationDurationMs > 0,
        detail: recitationId ? 'Verified recitation linked' : 'No recitation linked',
      },
      {
        code: 'TIMING_ALIGNMENT',
        label: 'Timing alignment',
        passed: allTimed,
        detail: allTimed ? 'All words have timing boundaries' : 'Run Auto Sync (AI) first',
      },
      {
        code: 'QIRAAT_COMPAT',
        label: "Qira'at compatibility",
        passed: Boolean(recitationId),
        detail: reading,
      },
      {
        code: 'HUMAN_REVIEW',
        label: 'Human review & approval',
        passed: isApproved,
        detail: isApproved ? 'Approved by reviewer' : 'Pending review & approval',
      },
    ];
  }, [
    alignmentJob?.status,
    ayahs.length,
    reading,
    recitationDurationMs,
    recitationId,
    timings.length,
    totalWords,
    verificationChecks,
  ]);

  function requestSeek(ms: number, play = false) {
    seekSeqRef.current += 1;
    setSeekRequestMs({ ms, seq: seekSeqRef.current, play });
  }

  const handleAudioTimeUpdateMs = useCallback(
    (ms: number) => {
      setCurrentTimeMs(ms);
      const matched = timings.find((t) => ms >= t.startMs && ms <= t.endMs);
      if (matched) {
        const idx = ayahs.findIndex(
          (a) =>
            a.surahNumber === matched.surahNumber &&
            a.ayahNumber === matched.ayahNumber,
        );
        if (idx >= 0 && idx !== activeAyahIndex) {
          setActiveAyahIndex(idx);
        }
      }
    },
    [activeAyahIndex, ayahs, timings],
  );

  function handleSelectAyah(ayah: SyncCanonicalAyah) {
    const idx = ayahs.findIndex(
      (a) => a.surahNumber === ayah.surahNumber && a.ayahNumber === ayah.ayahNumber,
    );
    if (idx >= 0) {
      setActiveAyahIndex(idx);
      const firstWord = ayah.words[0];
      const t = firstWord ? timingsByWordId.get(firstWord.wordId) : undefined;
      if (t) requestSeek(t.startMs);
    }
  }

  async function handleRunAutoSync() {
    if (!projectId) return;
    setPageError(null);
    setVerificationChecks([]);
    setSyncing(true);
    try {
      const started = await api.startAlignmentJob(
        accessToken,
        projectId,
        recitationId ?? undefined,
      );
      setAlignmentJob({
        id: started.jobId,
        projectId,
        recitationId: recitationId ?? '',
        modelVersion: 'pending',
        reading,
        status: 'processing',
        overallConfidence: null,
        errorMessage: null,
        approvedAt: null,
        words: [],
      });
    } catch (err) {
      setSyncing(false);
      setPageError(err instanceof ApiError ? err.message : 'Failed to start AI Auto Sync.');
    }
  }

  async function handleRetryActiveAyah() {
    if (!alignmentJob || !activeAyah) return;
    setRetryingAyah(true);
    setPageError(null);
    try {
      await api.retryAyahAlignment(
        accessToken,
        alignmentJob.id,
        activeAyah.surahNumber,
        activeAyah.ayahNumber,
      );
      await loadLatestSyncState();
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to re-align Ayah.');
    } finally {
      setRetryingAyah(false);
    }
  }

  function handleUpdateWordTiming(wordId: number, startMs: number, endMs: number) {
    setUndoStack((prev) => [...prev.slice(-19), timings]);
    setRedoStack([]);
    setSaveState('idle');
    setTimings((prev) =>
      prev.map((w) =>
        w.wordId === wordId
          ? {
              ...w,
              startMs: Math.max(0, startMs),
              endMs: Math.max(startMs + 1, endMs),
              isManualOverride: true,
            }
          : w,
      ),
    );
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, timings]);
    setUndoStack((u) => u.slice(0, -1));
    setTimings(prev);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, timings]);
    setRedoStack((r) => r.slice(0, -1));
    setTimings(next);
  }

  function handleResetAyah() {
    if (!activeAyah) return;
    const activeIds = new Set(activeAyah.words.map((w) => w.wordId));
    const snapMap = new Map(savedTimingsSnapshot.map((t) => [t.wordId, t]));
    setUndoStack((prev) => [...prev.slice(-19), timings]);
    setRedoStack([]);
    setTimings((prev) =>
      prev.map((w) => (activeIds.has(w.wordId) ? snapMap.get(w.wordId) ?? w : w)),
    );
  }

  async function saveCorrections(approve: boolean): Promise<boolean> {
    if (!alignmentJob || timings.length === 0) {
      setPageError('Run Auto Sync (AI) before saving or approving timings.');
      return false;
    }
    setSaveState('saving');
    setPageError(null);
    try {
      await api.saveAlignmentCorrections(accessToken, alignmentJob.id, {
        approve,
        timings: timings.map((t) => ({
          wordId: t.wordId,
          startMs: t.startMs,
          endMs: t.endMs,
        })),
      });
      await loadLatestSyncState();
      setSaveState('saved');
      return true;
    } catch (err) {
      setSaveState('error');
      setPageError(err instanceof ApiError ? err.message : 'Failed to save timing revisions.');
      return false;
    }
  }

  async function handleContinue() {
    if (!projectId) return;
    const ok = await saveCorrections(true);
    if (!ok) return;

    try {
      const { report } = await api.verifyProject(accessToken, projectId);
      setVerificationChecks(report.checks);
      if (!report.passed) {
        setPageError('Mandatory synchronization verification checks failed. Review items on the right.');
        return;
      }
      navigate(`/app/studio/design?projectId=${encodeURIComponent(projectId)}`);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Verification gate failed.');
    }
  }

  const firstSurah = ayahs[0];
  const ayahRangeLabel =
    ayahs.length > 0
      ? `${ayahs[0].ayahNumber}–${ayahs[ayahs.length - 1].ayahNumber} (${ayahs.length} Ayahs)`
      : '0 Ayahs';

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
          pageTitle={projectTitle}
          user={user}
          searchQuery={headerSearch}
          onSearchChange={setHeaderSearch}
          projects={projects}
          templates={templates}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onSelectProject={(id) => navigate(`/app/studio/sync?projectId=${id}`)}
          onSelectTemplate={() => navigate('/app/studio/new?method=template')}
          onOpenSettings={() => navigate('/app/studio?section=settings')}
          onLogout={onLogout}
        />

        <main className="w-full flex-1 space-y-3.5 overflow-y-auto px-3.5 py-3.5 pb-28 sm:px-5 md:pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1">
              <CreationProgressStepper
                currentStep={4}
                title="Audio Synchronization"
                subtitle="Synchronize the Quran text with the selected recitation (word by word)."
              />
            </div>
            {saveState === 'saved' && (
              <span className="rounded-full border border-[#0D806A]/60 bg-[#0D806A]/20 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">
                Draft Saved
              </span>
            )}
          </div>

          {/* Project Context Bar */}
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

          {pageError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200"
            >
              {pageError}
            </div>
          )}

          {/* 3-Column STU-005 Studio Grid */}
          <div className="grid gap-3.5 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <SyncAyahNavPanel
                ayahs={ayahs}
                activeAyahKey={activeAyahKey}
                timingsByWordId={timingsByWordId}
                onSelectAyah={handleSelectAyah}
                onRunAutoSync={() => void handleRunAutoSync()}
                onRetryActiveAyah={() => void handleRetryActiveAyah()}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onResetAyah={handleResetAyah}
                canUndo={undoStack.length > 0}
                canRedo={redoStack.length > 0}
                syncing={syncing}
                retryingAyah={retryingAyah}
                manualEditMode={manualEditMode}
                onToggleManualEdit={() => setManualEditMode((m) => !m)}
                hasAlignmentJob={Boolean(alignmentJob)}
              />
            </div>

            <div className="space-y-3.5 lg:col-span-6">
              <SyncWaveformTimeline
                ayah={activeAyah}
                timings={activeAyahTimings}
                streamUrl={streamUrl}
                streamError={streamError}
                currentTimeMs={currentTimeMs}
                onTimeUpdateMs={handleAudioTimeUpdateMs}
                onPrevAyah={() => activeAyahIndex > 0 && handleSelectAyah(ayahs[activeAyahIndex - 1])}
                onNextAyah={() =>
                  activeAyahIndex < ayahs.length - 1 && handleSelectAyah(ayahs[activeAyahIndex + 1])
                }
                hasPrevAyah={activeAyahIndex > 0}
                hasNextAyah={activeAyahIndex < ayahs.length - 1}
                seekRequestMs={seekRequestMs}
              />

              <SyncWordTimingsTable
                ayah={activeAyah}
                timings={activeAyahTimings}
                approved={alignmentJob?.status === 'approved'}
                manualEditMode={manualEditMode}
                activeTimeMs={currentTimeMs}
                onUpdateTiming={handleUpdateWordTiming}
                onPlayWord={(ms) => requestSeek(ms, true)}
              />
            </div>

            <div className="lg:col-span-3">
              <SyncStatusSidebar
                status={alignmentJob?.status ?? 'unaligned'}
                totalAyahs={ayahs.length}
                totalWords={totalWords}
                audioDurationMs={recitationDurationMs}
                avgConfidence={alignmentJob?.overallConfidence ?? null}
                checks={liveChecks}
                revisions={revisions}
                errorMessage={alignmentJob?.errorMessage ?? null}
              />
            </div>
          </div>

          {/* Bottom Navigation Bar */}
          <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF6A]/25 bg-[#07111F]/95 px-4 py-3 backdrop-blur md:static md:rounded-2xl md:border md:bg-[#101C2C] md:px-5">
            <button
              type="button"
              onClick={() => navigate(`/app/studio/audio?projectId=${encodeURIComponent(projectId ?? '')}`)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/30 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Audio Selection
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void saveCorrections(false)}
                disabled={saveState === 'saving' || !alignmentJob || timings.length === 0}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/40 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5 text-[#D4AF6A]" />
                {saveState === 'saving' ? 'Saving...' : 'Save Draft'}
              </button>

              <button
                type="button"
                onClick={() => void handleContinue()}
                disabled={!alignmentJob || timings.length === 0 || syncing}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-5 py-2 text-xs font-bold text-[#07111F] shadow-lg transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Continue to Design
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
