import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  ProjectSummary,
  QuranAyah,
  QuranEdition,
  StudioSummaryStats,
  TemplateItem,
  UserProfile,
} from '@quran-reels/shared-types';
import { AuthPanel } from '../components/AuthPanel.tsx';
import { MyWorkspace } from '../components/MyWorkspace.tsx';
import { QuranLibrary } from '../components/QuranLibrary.tsx';
import { ReelWizard } from '../components/ReelWizard.tsx';
import { RenderStudio } from '../components/RenderStudio.tsx';
import { DemoAndPreviewModal } from '../components/home/DemoAndPreviewModal.tsx';
import { TEMPLATE_CARDS, type TemplateCardSpec } from '../components/home/homeData.ts';
import { MyProjectsView } from '../components/studio/MyProjectsView.tsx';
import { RecitationLibraryView } from '../components/studio/RecitationLibraryView.tsx';
import { RecentProjectsSection } from '../components/studio/RecentProjectsSection.tsx';
import { RecommendedTemplatesSection } from '../components/studio/RecommendedTemplatesSection.tsx';
import { StartCreatingSection } from '../components/studio/StartCreatingSection.tsx';
import { StudioHeader } from '../components/studio/StudioHeader.tsx';
import { StudioSidebar, type StudioSectionKey } from '../components/studio/StudioSidebar.tsx';
import { SystemSettingsPanel } from '../components/studio/SystemSettingsPanel.tsx';
import { StudioWelcomeBanner } from '../components/studio/StudioWelcomeBanner.tsx';
import { api, ApiError } from '../services/api.ts';

interface StudioHomePageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

const SECTION_TITLES: Record<StudioSectionKey, string> = {
  home: 'Studio Home',
  projects: 'My Projects',
  quran: 'Quran Explorer',
  recitations: 'Recitation Library & Alignment',
  templates: 'Templates & Reel Wizard',
  media: 'Media Library',
  exports: 'My Exports',
  settings: 'Account & Settings',
  admin: 'Admin Panel',
};

export function StudioHomePage({ user, accessToken, onLogout }: StudioHomePageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const section: StudioSectionKey =
    (searchParams.get('section') as StudioSectionKey) || 'home';
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [stats, setStats] = useState<StudioSummaryStats | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsTotal, setProjectsTotal] = useState(0);
  const [projectsPage, setProjectsPage] = useState(1);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [editions, setEditions] = useState<QuranEdition[]>([]);
  const [demoAyah, setDemoAyah] = useState<QuranAyah | null>(null);

  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [creatingScratch, setCreatingScratch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Demo / Template Preview Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('Quran Video Studio — Live Demo');
  const [modalCard, setModalCard] = useState<TemplateCardSpec | null>(null);

  const loadDashboard = useCallback(
    async (pageNum = 1) => {
      setLoadingDashboard(true);
      setError(null);
      try {
        const [sumRes, projRes, tplRes, edRes] = await Promise.all([
          api.getStudioSummary(accessToken),
          api.listProjects(accessToken, pageNum, 4),
          api.getTemplates(),
          api.getEditions(),
        ]);

        setStats(sumRes.summary);
        setProjects(projRes.projects);
        setProjectsTotal(projRes.pagination?.total ?? projRes.projects.length);
        setTemplates(tplRes.templates);
        setEditions(edRes.editions);

        if (edRes.editions[0]) {
          const ayahRes = await api.getSurahAyahs(94, edRes.editions[0].id).catch(() => null);
          const ayah6 = ayahRes?.ayahs.find((a) => a.ayahNumber === 6) ?? ayahRes?.ayahs[0] ?? null;
          setDemoAyah(ayah6);
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load studio dashboard.');
      } finally {
        setLoadingDashboard(false);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    void loadDashboard(projectsPage);
  }, [loadDashboard, projectsPage]);

  function navigateSection(next: StudioSectionKey) {
    setSearchParams(next === 'home' ? {} : { section: next });
  }

  async function handleCreateFromScratch() {
    if (!editions[0]) {
      navigateSection('templates');
      return;
    }
    setCreatingScratch(true);
    setError(null);
    try {
      await api.createProject(accessToken, {
        title: `Untitled Quran Reel ${new Date().toLocaleDateString()}`,
        editionId: editions[0].id,
        verses: [],
      });
      await loadDashboard(1);
      navigateSection('templates');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create draft project.');
    } finally {
      setCreatingScratch(false);
    }
  }

  async function handleDeleteProject(projectId: string) {
    try {
      await api.deleteProject(accessToken, projectId);
      await loadDashboard(projectsPage);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete project.');
    }
  }

  function handleOpenPreview(tpl?: TemplateItem) {
    if (tpl) {
      const spec = tpl.spec as { thumbnailUrl?: string; durationLabel?: string };
      setModalTitle(`Template Preview: ${tpl.name}`);
      setModalCard({
        id: tpl.id,
        templateId: tpl.id,
        name: tpl.name,
        surahNumber: 94,
        ayahNumber: 6,
        referenceLabel: 'Surah Ash-Sharh (94:6)',
        translationFallback: 'Indeed, with hardship [will be] ease.',
        durationLabel: spec.durationLabel || '0:30',
        imageUrl: spec.thumbnailUrl || '/images/hero-mosque.jpg',
        gradientClass: 'from-[#17283D] via-[#0B1726] to-[#07111F]',
        accentColor: '#D4AF6A',
      });
    } else {
      setModalTitle('Quran Video Studio — Canonical Word-by-Word Demo');
      setModalCard(TEMPLATE_CARDS[3]);
    }
    setModalOpen(true);
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#07111F] text-[#F5F1E8]">
      <StudioSidebar
        isAdmin={user.roles.includes('admin')}
        activeSection={section}
        onSelectSection={navigateSection}
        onCreateNewVideo={() => navigate('/app/studio/new')}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <StudioHeader
          pageTitle={SECTION_TITLES[section] ?? 'Studio Home'}
          user={user}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          projects={projects}
          templates={templates}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onSelectProject={() => navigateSection('projects')}
          onSelectTemplate={() => navigateSection('templates')}
          onOpenSettings={() => navigateSection('settings')}
          onLogout={onLogout}
        />

        <main className="w-full flex-1 space-y-5 overflow-y-auto px-3.5 py-3.5 sm:px-5">
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void loadDashboard(projectsPage)}
                className="rounded-lg border border-rose-400/40 px-3 py-1 text-xs font-medium hover:bg-rose-900/40"
              >
                Retry
              </button>
            </div>
          )}

          {section === 'home' && (
            <>
              <StudioWelcomeBanner
                stats={stats}
                loading={loadingDashboard}
                onCreateNewVideo={() => navigate('/app/studio/new')}
                onWatchDemo={() => handleOpenPreview()}
              />

              <StartCreatingSection
                creatingScratch={creatingScratch}
                onCreateFromScratch={() => navigate('/app/studio/new?method=scratch')}
                onStartWithTemplate={() => navigate('/app/studio/new?method=template')}
                onUseMyRecitation={() => navigate('/app/studio/new?method=recitation')}
                onStartWithQuran={() => navigate('/app/studio/new?method=quran')}
              />

              <RecentProjectsSection
                projects={projects}
                loading={loadingDashboard}
                page={projectsPage}
                total={projectsTotal}
                limit={4}
                onPageChange={(p) => setProjectsPage(p)}
                onViewAll={() => navigateSection('projects')}
                onContinueEditing={(id) => navigate(`/app/studio/new?projectId=${id}`)}
                onVerifyProject={() => navigateSection('exports')}
                onDeleteProject={(id) => void handleDeleteProject(id)}
              />

              <RecommendedTemplatesSection
                templates={templates}
                loading={loadingDashboard}
                onBrowseAll={() => navigateSection('templates')}
                onPreviewTemplate={(tpl) => handleOpenPreview(tpl)}
                onUseTemplate={(tpl) =>
                  navigate(`/app/studio/new?method=template&template=${encodeURIComponent(tpl.id)}`)
                }
              />
            </>
          )}

          {section === 'projects' && <MyProjectsView accessToken={accessToken} />}
          {section === 'quran' && <QuranLibrary accessToken={accessToken} />}
          {section === 'recitations' && <RecitationLibraryView accessToken={accessToken} />}
          {section === 'templates' && (
            <ReelWizard
              accessToken={accessToken}
              onNavigateTab={(tab) =>
                navigateSection(
                  tab === 'alignment' ? 'recitations' : tab === 'render' ? 'exports' : 'projects',
                )
              }
            />
          )}
          {section === 'media' && <MyWorkspace accessToken={accessToken} />}
          {section === 'exports' && <RenderStudio accessToken={accessToken} />}
          {section === 'settings' && (
            <div className="space-y-6">
              <AuthPanel
                user={user}
                accessToken={accessToken}
                onAuthenticated={() => undefined}
                onLogout={onLogout}
              />
              {user.roles.includes('admin') && (
                <button
                  type="button"
                  onClick={() => navigateSection('admin')}
                  className="w-full rounded-xl border border-[#D4AF6A]/40 bg-[#101C2C] p-4 text-left text-sm text-[#F5F1E8] hover:border-[#D4AF6A]"
                >
                  <span className="font-semibold text-[#D4AF6A]">Administrator tools →</span>
                  <span className="mt-1 block text-xs text-[#AAB5C3]">
                    Manage users, roles &amp; privileges, AI providers, Quran data and system settings.
                  </span>
                </button>
              )}
            </div>
          )}
          {section === 'admin' && <SystemSettingsPanel user={user} accessToken={accessToken} />}
        </main>
      </div>

      <DemoAndPreviewModal
        open={modalOpen}
        title={modalTitle}
        templateCard={modalCard}
        ayah={demoAyah}
        editionLabel={editions[0]?.id ?? 'tanzil-uthmani-v1'}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
