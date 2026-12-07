import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  ProjectSummary,
  QuranAyah,
  QuranEdition,
  QuranSurah,
  Recitation,
  TemplateItem,
  TranslationItem,
  UserProfile,
} from '@quran-reels/shared-types';
import { StudioHeader } from '../components/studio/StudioHeader.tsx';
import { StudioSidebar } from '../components/studio/StudioSidebar.tsx';
import {
  AyahBrowserPanel,
  type SelectedVerseRef,
} from '../components/studio-quran/AyahBrowserPanel.tsx';
import { SelectedVersesPanel } from '../components/studio-quran/SelectedVersesPanel.tsx';
import { SurahExplorerPanel } from '../components/studio-quran/SurahExplorerPanel.tsx';
import { CreationProgressStepper } from '../components/studio-setup/CreationProgressStepper.tsx';
import { api, ApiError } from '../services/api.ts';

interface StudioQuranSelectionPageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

function sortCanonical(verses: SelectedVerseRef[]): SelectedVerseRef[] {
  return [...verses].sort((a, b) =>
    a.surahNumber !== b.surahNumber
      ? a.surahNumber - b.surahNumber
      : a.ayahNumber - b.ayahNumber,
  );
}

export function StudioQuranSelectionPage({
  user,
  accessToken,
  onLogout,
}: StudioQuranSelectionPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);

  const [projectTitle, setProjectTitle] = useState('My First Quran Video');
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [editions, setEditions] = useState<QuranEdition[]>([]);
  const [translations, setTranslations] = useState<TranslationItem[]>([]);
  const [recitations, setRecitations] = useState<Recitation[]>([]);

  const [selectedEditionId, setSelectedEditionId] = useState('');
  const [selectedTranslationId, setSelectedTranslationId] = useState<string | null>(null);
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(1);
  const [currentAyahs, setCurrentAyahs] = useState<QuranAyah[]>([]);
  const [selectedVerses, setSelectedVerses] = useState<SelectedVerseRef[]>([]);

  const [selectionMode, setSelectionMode] = useState<'single' | 'range'>('single');
  const [rangeAnchorAyah, setRangeAnchorAyah] = useState<number | null>(null);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingAyahs, setLoadingAyahs] = useState(false);
  const [ayahError, setAyahError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    summaryMessage: string;
    checks: Array<{ code: string; label: string; passed: boolean; detail: string }>;
  } | null>(null);

  const ayahCacheRef = useRef<Map<string, QuranAyah[]>>(new Map());

  const loadSurahAyahs = useCallback(
    async (surahNum: number, editionId: string, translationId: string | null) => {
      if (!editionId) return [];
      const cacheKey = `${editionId}:${translationId ?? 'none'}:${surahNum}`;
      const cached = ayahCacheRef.current.get(cacheKey);
      if (cached) {
        setCurrentAyahs(cached);
        setAyahError(null);
        return cached;
      }

      setLoadingAyahs(true);
      setAyahError(null);
      try {
        const res = await api.getSurahAyahs(surahNum, editionId, translationId);
        ayahCacheRef.current.set(cacheKey, res.ayahs);
        setCurrentAyahs(res.ayahs);
        return res.ayahs;
      } catch (err) {
        setCurrentAyahs([]);
        setAyahError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load canonical Quran Ayahs from the database.',
        );
        return [];
      } finally {
        setLoadingAyahs(false);
      }
    },
    [],
  );

  // Initial load: existing project + 114 surahs + editions + translations + recitations
  useEffect(() => {
    if (!projectId) {
      navigate('/app/studio/new', { replace: true });
      return;
    }

    let active = true;
    async function init() {
      setLoadingInitial(true);
      setPageError(null);
      try {
        const [projRes, surahRes, edRes, transRes, recRes, projListRes, tplRes] = await Promise.all([
          api.getProject(accessToken, projectId!),
          api.getSurahs(),
          api.getEditions(),
          api.getTranslations(),
          api.getRecitations(),
          api.listProjects(accessToken, 1, 6),
          api.getTemplates(),
        ]);
        if (!active) return;

        setProjectTitle(projRes.project.title);
        setSurahs(surahRes.surahs);
        setEditions(edRes.editions);
        setTranslations(transRes.translations);
        setRecitations(recRes.recitations);
        setProjects(projListRes.projects);
        setTemplates(tplRes.templates);

        const activeEdId = projRes.project.editionId || edRes.editions[0]?.id || '';
        const projectLang = String((projRes.project.settings as Record<string, unknown>)?.projectLanguage ?? 'en');
        const langMatchedTranslation = transRes.translations.find(
          (t) => t.languageCode.toLowerCase() === projectLang.toLowerCase(),
        );
        const activeTransId =
          projRes.project.translationId ??
          langMatchedTranslation?.id ??
          transRes.translations[0]?.id ??
          null;
        setSelectedEditionId(activeEdId);
        setSelectedTranslationId(activeTransId);

        // Restore saved project_verses
        if (projRes.project.verses.length > 0 && activeEdId) {
          const uniqueSurahs = Array.from(new Set(projRes.project.verses.map((v) => v.surahNumber)));
          const loadedMap = new Map<string, QuranAyah>();
          await Promise.all(
            uniqueSurahs.map(async (sNum) => {
              const list = await api
                .getSurahAyahs(sNum, activeEdId, activeTransId)
                .then((r) => r.ayahs)
                .catch(() => []);
              for (const a of list) {
                loadedMap.set(`${a.surahNumber}:${a.ayahNumber}`, a);
              }
            }),
          );
          if (!active) return;

          const restored: SelectedVerseRef[] = [];
          for (const v of projRes.project.verses) {
            const found = loadedMap.get(`${v.surahNumber}:${v.ayahNumber}`);
            const surahMeta = surahRes.surahs.find((s) => s.surahNumber === v.surahNumber);
            if (found) {
              restored.push({
                surahNumber: v.surahNumber,
                ayahNumber: v.ayahNumber,
                surahNameArabic: surahMeta?.nameArabic ?? '',
                surahNameTransliteration: surahMeta?.nameTransliteration ?? `Surah ${v.surahNumber}`,
                textCanonical: found.textCanonical,
                wordCount: found.words.length,
              });
            }
          }
          setSelectedVerses(sortCanonical(restored));
          setSelectedSurahNumber(projRes.project.verses[0].surahNumber);
        }
      } catch (err) {
        if (active) {
          setPageError(err instanceof ApiError ? err.message : 'Failed to load project or Quran data.');
        }
      } finally {
        if (active) setLoadingInitial(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [accessToken, navigate, projectId]);

  // Load Ayahs when Surah, Edition, or Translation changes
  useEffect(() => {
    if (!selectedEditionId) return;
    setRangeAnchorAyah(null);
    void loadSurahAyahs(selectedSurahNumber, selectedEditionId, selectedTranslationId);
  }, [loadSurahAyahs, selectedEditionId, selectedSurahNumber, selectedTranslationId]);

  const activeSurah = useMemo(
    () => surahs.find((s) => s.surahNumber === selectedSurahNumber) ?? null,
    [selectedSurahNumber, surahs],
  );

  const selectedKeys = useMemo(
    () => new Set(selectedVerses.map((v) => `${v.surahNumber}:${v.ayahNumber}`)),
    [selectedVerses],
  );

  const recitationCountForSurah = useMemo(
    () => recitations.filter((r) => r.surahNumber === selectedSurahNumber).length,
    [recitations, selectedSurahNumber],
  );

  function toVerseRef(ayah: QuranAyah): SelectedVerseRef {
    return {
      surahNumber: ayah.surahNumber,
      ayahNumber: ayah.ayahNumber,
      surahNameArabic: activeSurah?.nameArabic ?? '',
      surahNameTransliteration: activeSurah?.nameTransliteration ?? `Surah ${ayah.surahNumber}`,
      textCanonical: ayah.textCanonical,
      wordCount: ayah.words.length,
    };
  }

  function handleToggleAyah(ayah: QuranAyah) {
    setValidationResult(null);
    const key = `${ayah.surahNumber}:${ayah.ayahNumber}`;

    if (selectionMode === 'single') {
      setSelectedVerses((prev) => {
        if (prev.some((v) => `${v.surahNumber}:${v.ayahNumber}` === key)) {
          return prev.filter((v) => `${v.surahNumber}:${v.ayahNumber}` !== key);
        }
        return sortCanonical([...prev, toVerseRef(ayah)]);
      });
      return;
    }

    // Range mode: first click selects & anchors start Ayah; second click completes the range
    if (rangeAnchorAyah === null) {
      setRangeAnchorAyah(ayah.ayahNumber);
      setSelectedVerses((prev) => {
        if (prev.some((v) => `${v.surahNumber}:${v.ayahNumber}` === key)) return prev;
        return sortCanonical([...prev, toVerseRef(ayah)]);
      });
      return;
    }

    const start = Math.min(rangeAnchorAyah, ayah.ayahNumber);
    const end = Math.max(rangeAnchorAyah, ayah.ayahNumber);
    const rangeItems = currentAyahs
      .filter((a) => a.ayahNumber >= start && a.ayahNumber <= end)
      .map(toVerseRef);

    setSelectedVerses((prev) => {
      const existing = new Map(prev.map((v) => [`${v.surahNumber}:${v.ayahNumber}`, v]));
      for (const item of rangeItems) {
        existing.set(`${item.surahNumber}:${item.ayahNumber}`, item);
      }
      return sortCanonical(Array.from(existing.values()));
    });
    setRangeAnchorAyah(null);
  }

  async function handleSaveDraft(): Promise<boolean> {
    if (!projectId) return false;
    setSaveState('saving');
    setPageError(null);
    try {
      await api.updateProject(accessToken, projectId, {
        editionId: selectedEditionId || undefined,
        translationId: selectedTranslationId,
        verses: selectedVerses.map((v) => ({
          surahNumber: v.surahNumber,
          ayahNumber: v.ayahNumber,
        })),
      });
      setSaveState('saved');
      return true;
    } catch (err) {
      setSaveState('error');
      setPageError(
        err instanceof ApiError
          ? err.message
          : 'Failed to save verse selection. Your selection is preserved locally.',
      );
      return false;
    }
  }

  async function handleContinue() {
    if (!projectId) return;
    if (selectedVerses.length === 0) {
      setValidationResult({
        valid: false,
        summaryMessage: 'Please select at least 1 canonical Ayah before continuing.',
        checks: [],
      });
      return;
    }

    const saved = await handleSaveDraft();
    if (!saved) return;

    try {
      const res = await api.validateProjectVerses(accessToken, projectId);
      setValidationResult(res);
      if (res.valid) {
        navigate(`/app/studio/audio?projectId=${encodeURIComponent(projectId)}`);
      }
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Quran integrity validation failed.');
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#07111F] text-[#F5F1E8]">
      <StudioSidebar
        isAdmin={user.roles.includes('admin')}
        activeSection="quran"
        onSelectSection={(sec) => navigate(`/app/studio?section=${sec}`)}
        onCreateNewVideo={() => navigate('/app/studio/new')}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <StudioHeader
          pageTitle={`New Video Project — ${projectTitle}`}
          user={user}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          projects={projects}
          templates={templates}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onSelectProject={(id) => navigate(`/app/studio/quran?projectId=${id}`)}
          onSelectTemplate={() => navigate('/app/studio/new?method=template')}
          onOpenSettings={() => navigate('/app/studio?section=settings')}
          onLogout={onLogout}
        />

        <main className="w-full flex-1 space-y-4 overflow-y-auto px-3.5 py-3.5 pb-28 sm:px-5 md:pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1">
              <CreationProgressStepper
                currentStep={2}
                title="Quran Verse Selection"
                subtitle="Choose the Surah and Ayahs you want to include in your video."
              />
            </div>
            {saveState === 'saved' && (
              <span className="rounded-full border border-[#0D806A]/60 bg-[#0D806A]/20 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">
                Draft Saved
              </span>
            )}
          </div>

          {pageError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200"
            >
              {pageError}
            </div>
          )}

          {/* 3-Column STU-003 Layout */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <SurahExplorerPanel
                surahs={surahs}
                selectedSurahNumber={selectedSurahNumber}
                loading={loadingInitial}
                onSelectSurah={(num) => setSelectedSurahNumber(num)}
              />
            </div>

            <div className="lg:col-span-6">
              <AyahBrowserPanel
                surah={activeSurah}
                ayahs={currentAyahs}
                loading={loadingInitial || loadingAyahs}
                error={ayahError}
                selectionMode={selectionMode}
                rangeAnchorAyah={rangeAnchorAyah}
                selectedKeys={selectedKeys}
                recitationCountForSurah={recitationCountForSurah}
                onChangeMode={(m) => {
                  setSelectionMode(m);
                  setRangeAnchorAyah(null);
                }}
                onToggleAyah={handleToggleAyah}
              />
            </div>

            <div className="lg:col-span-3">
              <SelectedVersesPanel
                selectedVerses={selectedVerses}
                editions={editions}
                selectedEditionId={selectedEditionId}
                translations={translations}
                selectedTranslationId={selectedTranslationId}
                validationResult={validationResult}
                onRemoveVerse={(s, a) =>
                  setSelectedVerses((prev) =>
                    prev.filter((v) => !(v.surahNumber === s && v.ayahNumber === a)),
                  )
                }
                onClearAll={() => {
                  setSelectedVerses([]);
                  setValidationResult(null);
                }}
                onChangeEdition={(edId) => {
                  setSelectedEditionId(edId);
                  setValidationResult(null);
                }}
                onChangeTranslation={(tId) => {
                  setSelectedTranslationId(tId);
                  setValidationResult(null);
                }}
              />
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="fixed bottom-0 left-0 right-0 z-30 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF6A]/25 bg-[#07111F]/95 px-4 py-3 backdrop-blur-md md:static md:rounded-2xl md:border md:bg-[#101C2C]/80 md:px-5">
            <button
              type="button"
              onClick={() => navigate(`/app/studio/new?projectId=${encodeURIComponent(projectId ?? '')}`)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A] sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Setup
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={saveState === 'saving'}
                onClick={() => void handleSaveDraft()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/45 bg-[#07111F] px-4 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-45 sm:text-sm"
              >
                <Save className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                {saveState === 'saving' ? 'Saving...' : 'Save Draft'}
              </button>

              <button
                type="button"
                disabled={saveState === 'saving' || selectedVerses.length === 0}
                onClick={() => void handleContinue()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-5 py-2 text-xs font-bold text-[#07111F] shadow-lg hover:brightness-105 disabled:opacity-45 sm:text-sm"
              >
                Continue to Recitation Selection
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
