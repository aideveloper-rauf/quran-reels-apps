import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Film,
  Globe,
  Layers,
  Mic,
  Monitor,
  Plus,
  Ratio,
  Settings2,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { prefillLabel, readReelPrefill, reelPrefillQuery } from '../components/studio-discover/reelPrefill.ts';
import type {
  ProjectSetupSettings,
  ProjectSummary,
  QuranEdition,
  RendererCapabilities,
  TemplateItem,
  UserProfile,
} from '@quran-reels/shared-types';
import { StudioHeader } from '../components/studio/StudioHeader.tsx';
import { StudioSelect } from '../components/studio/StudioSelect.tsx';
import { StudioSidebar } from '../components/studio/StudioSidebar.tsx';
import { StepActionBar } from '../components/studio-setup/StepActionBar.tsx';
import { CreationProgressStepper } from '../components/studio-setup/CreationProgressStepper.tsx';
import {
  getOutputDimensions,
  ProjectSummaryCard,
} from '../components/studio-setup/ProjectSummaryCard.tsx';
import { api, ApiError } from '../services/api.ts';
import {
  formatTemplateDuration,
  templateDesign,
  templateDurationSec,
  templateImage,
  templateThumb,
  templateSetup,
} from '../components/studio-design/templateDefaults.ts';

interface StudioSetupPageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

const DEFAULT_SETTINGS: ProjectSetupSettings = {
  description: '',
  creationMethod: 'scratch',
  projectLanguage: 'en',
  aspectRatio: '9:16',
  resolution: '1080p',
  fps: 30,
  outputFormat: 'mp4',
  videoCodec: 'h264',
  audioCodec: 'aac',
  audioMode: 'recitation_only',
  arabicFont: 'Amiri',
  showTranslation: true,
  highlightStyle: 'gold-glow',
  autosaveEnabled: true,
  istiadhaIntro: false,
};

const DURATION_PRESETS = [30, 60, 90, 120, 180];

export function StudioSetupPage({ user, accessToken, onLogout }: StudioSetupPageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialProjectId = searchParams.get('projectId');
  const initialMethodParam = searchParams.get('method') as ProjectSetupSettings['creationMethod'] | null;
  const initialTemplateParam = searchParams.get('template');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [editions, setEditions] = useState<QuranEdition[]>([]);
  const [capabilities, setCapabilities] = useState<RendererCapabilities>({
    aspectRatios: ['9:16', '1:1', '16:9'],
    resolutions: ['720p', '1080p'],
    frameRates: [24, 30, 60],
    minDurationSec: 30,
    maxDurationSec: 180,
    outputFormats: ['mp4'],
    videoCodecs: ['h264'],
    audioCodecs: ['aac'],
    arabicFonts: ['Amiri'],
  });

  // Form state
  const [projectId, setProjectId] = useState<string | null>(initialProjectId);
  // Surah/ayah range handed over from Discover ("Make a reel"); only for new projects.
  const [prefill] = useState(() => (initialProjectId ? null : readReelPrefill(searchParams)));
  const defaultTitle = prefill ? `Quran Reel ${prefillLabel(prefill)}` : 'Untitled Quran Video';
  const [title, setTitle] = useState(defaultTitle);
  const [durationSec, setDurationSec] = useState<number>(60);
  const [customDurationMode, setCustomDurationMode] = useState(false);
  const [templateId, setTemplateId] = useState<string | null>(initialTemplateParam);
  const [settings, setSettings] = useState<ProjectSetupSettings>({
    ...DEFAULT_SETTINGS,
    creationMethod:
      initialMethodParam && ['scratch', 'template', 'recitation', 'quran'].includes(initialMethodParam)
        ? initialMethodParam
        : 'scratch',
  });

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [loadingProject, setLoadingProject] = useState(Boolean(initialProjectId));
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  const hydratedRef = useRef(false);
  /** Template whose defaults were last applied to this form (new projects only). */
  const appliedTemplateRef = useRef<string | null>(null);
  const creatingPromiseRef = useRef<Promise<string> | null>(null);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const [capRes, edRes, tplRes, projListRes] = await Promise.all([
          api.getRendererCapabilities(),
          api.getEditions(),
          api.getTemplates(),
          api.listProjects(accessToken, 1, 6),
        ]);
        if (!active) return;
        setCapabilities(capRes.capabilities);
        setEditions(edRes.editions);
        setTemplates(tplRes.templates);
        setProjects(projListRes.projects);

        if (prefill) {
          const surahList = await api.getSurahs().catch(() => null);
          const meta = surahList?.surahs.find((x) => x.surahNumber === prefill.surah);
          if (active && meta) {
            const range = prefill.from === prefill.to ? `${prefill.from}` : `${prefill.from}–${prefill.to}`;
            setTitle((cur) => (cur === defaultTitle ? `${meta.nameTransliteration} ${range}` : cur));
          }
        }

        if (initialProjectId) {
          const existing = await api.getProject(accessToken, initialProjectId);
          if (!active) return;
          setProjectId(existing.project.id);
          setTitle(existing.project.title);
          setDurationSec(existing.project.targetDurationSec);
          setCustomDurationMode(!DURATION_PRESETS.includes(existing.project.targetDurationSec));
          setTemplateId(existing.project.templateId);
          setSettings(existing.project.settings);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load setup data.');
        }
      } finally {
        if (active) {
          setLoadingProject(false);
          hydratedRef.current = true;
        }
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, [accessToken, initialProjectId]);

  /** Applies a template's own duration, canvas, frame rate and design to the form. */
  const applyTemplateDefaults = useCallback(
    (tpl: TemplateItem) => {
      appliedTemplateRef.current = tpl.id;
      const dur = Math.min(capabilities.maxDurationSec, Math.max(capabilities.minDurationSec, templateDurationSec(tpl)));
      setDurationSec(dur);
      setCustomDurationMode(!DURATION_PRESETS.includes(dur));
      const canvas = templateSetup(tpl);
      setSettings((s) => ({
        ...s,
        creationMethod: 'template',
        aspectRatio: capabilities.aspectRatios.includes(canvas.aspectRatio) ? canvas.aspectRatio : s.aspectRatio,
        resolution: capabilities.resolutions.includes(canvas.resolution) ? canvas.resolution : s.resolution,
        fps: capabilities.frameRates.includes(canvas.fps) ? canvas.fps : s.fps,
        // Typography/colours of the template; the Design step starts from these.
        design: templateDesign(tpl) as ProjectSetupSettings['design'],
      }));
    },
    [capabilities],
  );

  // "Use this template" (?template=…): a new project starts with that template's settings.
  useEffect(() => {
    if (initialProjectId || !templateId || appliedTemplateRef.current === templateId) return;
    const tpl = templates.find((t) => t.id === templateId);
    if (tpl) applyTemplateDefaults(tpl);
  }, [applyTemplateDefaults, initialProjectId, templateId, templates]);

  const activeTemplate = templates.find((t) => t.id === templateId) ?? null;

  const isTitleValid = title.trim().length >= 1 && title.trim().length <= 255;
  const isDurationValid =
    Number.isInteger(durationSec) &&
    durationSec >= capabilities.minDurationSec &&
    durationSec <= capabilities.maxDurationSec;
  const isFormValid = isTitleValid && isDurationValid;

  const persistProject = useCallback(async (): Promise<string | null> => {
    if (!isFormValid || !editions[0]) return null;
    if (initialProjectId && !hydratedRef.current) return null; // existing project not loaded yet
    setSaveState('saving');
    setError(null);

    try {
      let currentId = projectId;
      if (!currentId) {
        if (!creatingPromiseRef.current) {
          creatingPromiseRef.current = api
            .createProject(accessToken, {
              title: title.trim(),
              editionId: editions[0].id,
              templateId,
              targetDurationSec: durationSec,
              settings,
              verses: [],
            })
            .then((res) => res.id)
            .finally(() => {
              creatingPromiseRef.current = null;
            });
        }
        currentId = await creatingPromiseRef.current;
        setProjectId(currentId);
        setSearchParams({ projectId: currentId }, { replace: true });
      } else {
        await api.updateProject(accessToken, currentId, {
          title: title.trim(),
          templateId,
          targetDurationSec: durationSec,
          settings,
        });
      }
      setSaveState('saved');
      return currentId;
    } catch (err) {
      setSaveState('error');
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not save project. Your changes are preserved locally.',
      );
      return null;
    }
  }, [accessToken, durationSec, editions, isFormValid, projectId, setSearchParams, settings, templateId, title]);

  // Debounced autosave when editing an existing project (or after initial hydration)
  useEffect(() => {
    if (!hydratedRef.current || !settings.autosaveEnabled || !projectId || !isFormValid) {
      return;
    }
    const timer = window.setTimeout(() => {
      void persistProject();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [durationSec, isFormValid, persistProject, projectId, settings, title]);

  async function handleContinue() {
    if (!isFormValid) {
      setError('Please enter a valid project name and duration (30–180 seconds).');
      return;
    }
    const savedId = await persistProject();
    if (savedId) {
      navigate(
        `/app/studio/quran?projectId=${encodeURIComponent(savedId)}${prefill ? `&${reelPrefillQuery(prefill)}` : ''}`,
      );
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#07111F] text-[#F5F1E8]">
      <StudioSidebar
        isAdmin={user.roles.includes('admin')}
        activeSection="home"
        onSelectSection={(sec) => navigate(`/app/studio?section=${sec}`)}
        onCreateNewVideo={() => navigate('/app/studio/new')}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <StudioHeader
          pageTitle="New Video Project"
          user={user}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          projects={projects}
          templates={templates}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onSelectProject={(id) => navigate(`/app/studio/new?projectId=${id}`)}
          onSelectTemplate={(tplId) => {
            setTemplateId(tplId);
            const tpl = templates.find((t) => t.id === tplId);
            if (tpl) applyTemplateDefaults(tpl);
            else setSettings((s) => ({ ...s, creationMethod: 'template' }));
          }}
          onOpenSettings={() => navigate('/app/studio?section=settings')}
          onLogout={onLogout}
        />

        <main className="w-full flex-1 space-y-5 overflow-y-auto px-3.5 py-3.5 pb-6 sm:px-5">
          <CreationProgressStepper currentStep={1} 
                projectId={projectId}
              />

          {activeTemplate && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#D4AF6A]/35 bg-[#D4AF6A]/5 p-2.5 text-xs text-[#CBD5E1]">
              <img src={templateThumb(activeTemplate)} alt="" className="h-12 w-9 shrink-0 rounded-md object-cover" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#F5F1E8]">Template: {activeTemplate.name}</p>
                <p className="text-[#8FA0B5]">
                  Template settings applied: {formatTemplateDuration(templateDurationSec(activeTemplate))} &middot;{' '}
                  {templateSetup(activeTemplate).aspectRatio} &middot; {templateSetup(activeTemplate).resolution} &middot;{' '}
                  {templateSetup(activeTemplate).fps} fps &middot; {String(activeTemplate.spec?.arabicFont ?? 'Amiri')}. You can still change
                  any of them below.
                </p>
              </div>
              {!initialProjectId && (
                <button
                  type="button"
                  onClick={() => applyTemplateDefaults(activeTemplate)}
                  className="rounded-lg border border-[#D4AF6A]/50 px-2.5 py-1 font-semibold text-[#D4AF6A] hover:bg-[#D4AF6A]/10"
                >
                  Reset to template
                </button>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          {loadingProject ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="h-[520px] animate-pulse rounded-2xl border border-[#D4AF6A]/20 bg-[#101C2C] lg:col-span-8" />
              <div className="h-[520px] animate-pulse rounded-2xl border border-[#D4AF6A]/20 bg-[#101C2C] lg:col-span-4" />
            </div>
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-12">
              {/* Left: Main Configuration Form */}
              <div className="space-y-5 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-5 sm:p-6 lg:col-span-8">
                {/* Project Information */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-base font-bold text-[#F5F1E8]">
                      <FileText className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                      Project Information
                    </h3>
                    {saveState !== 'idle' && (
                      <span className="text-xs text-[#6ee7b7]">
                        {saveState === 'saving'
                          ? 'Saving...'
                          : saveState === 'saved'
                            ? 'Saved'
                            : 'Save failed'}
                      </span>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="project-name" className="mb-1.5 block text-xs font-medium text-[#F5F1E8]">
                        Project Name <span className="text-rose-400">*</span>
                      </label>
                      <input
                        id="project-name"
                        type="text"
                        required
                        maxLength={255}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full rounded-xl border border-[#D4AF6A]/30 bg-[#07111F] px-3.5 py-2.5 text-sm text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none"
                        placeholder="Untitled Quran Video"
                      />
                      {!isTitleValid && (
                        <p className="mt-1 text-xs text-rose-300">Project name is required.</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="project-lang" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#F5F1E8]">
                        <Globe className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
                        Project Language
                      </label>
                      <StudioSelect
                        id="project-lang"
                        ariaLabel="Project Language"
                        value={settings.projectLanguage}
                        onChange={(val) => setSettings((s) => ({ ...s, projectLanguage: val }))}
                        options={[
                          { value: 'en', label: 'English' },
                          { value: 'ar', label: 'العربية (Arabic)' },
                          { value: 'ta', label: 'தமிழ் (Tamil)' },
                          { value: 'hi', label: 'हिन्दी (Hindi)' },
                          { value: 'ur', label: 'اردو (Urdu)' },
                          { value: 'tr', label: 'Türkçe (Turkish)' },
                          { value: 'id', label: 'Bahasa Indonesia' },
                          { value: 'fr', label: 'Français (French)' },
                          { value: 'ms', label: 'Bahasa Melayu' },
                          { value: 'bn', label: 'বাংলা (Bengali)' },
                        ]}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="project-desc" className="mb-1.5 block text-xs font-medium text-[#F5F1E8]">
                      Description <span className="text-[#AAB5C3]">(Optional)</span>
                    </label>
                    <textarea
                      id="project-desc"
                      rows={2}
                      maxLength={300}
                      value={settings.description}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, description: e.target.value }))
                      }
                      placeholder="Add a short description for your video..."
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3.5 py-2 text-sm text-[#F5F1E8] placeholder-[#AAB5C3]/60 focus:border-[#D4AF6A] focus:outline-none"
                    />
                    <p className="text-right text-[11px] text-[#AAB5C3]">
                      {settings.description.length} / 300
                    </p>
                  </div>
                </section>

                {/* Creation Method */}
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                    <Layers className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                    Creation Method <span className="text-rose-400">*</span>
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {(
                      [
                        {
                          key: 'scratch',
                          label: 'Start from Scratch',
                          desc: 'Start a new video and configure everything.',
                          icon: Plus,
                        },
                        {
                          key: 'template',
                          label: 'Start with Template',
                          desc: 'Choose a ready-made design and customize it.',
                          icon: Layers,
                        },
                        {
                          key: 'recitation',
                          label: 'Use My Recitation',
                          desc: 'Upload your own Quran recitation (audio).',
                          icon: Mic,
                        },
                        {
                          key: 'quran',
                          label: 'Start with Quran',
                          desc: 'Select a Surah and Ayah(s) first.',
                          icon: BookOpen,
                        },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const selected = settings.creationMethod === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() =>
                            setSettings((s) => ({ ...s, creationMethod: m.key }))
                          }
                          className={`relative flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                            selected
                              ? 'border-[#D4AF6A] bg-[#0D2129] shadow-[0_0_16px_rgba(212,175,106,0.15)]'
                              : 'border-[#D4AF6A]/20 bg-[#07111F]/70 hover:border-[#D4AF6A]/50'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <Icon className="h-5 w-5 text-[#D4AF6A]" aria-hidden="true" />
                            {selected && (
                              <CheckCircle2 className="h-4 w-4 text-[#0D806A]" aria-hidden="true" />
                            )}
                          </div>
                          <span className="mt-2.5 text-xs font-semibold text-[#F5F1E8]">
                            {m.label}
                          </span>
                          <span className="mt-1 text-[11px] leading-snug text-[#AAB5C3]">
                            {m.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Video Format & Resolution */}
                <div className="grid gap-5 md:grid-cols-2">
                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                      <Ratio className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                      Video Format (Aspect Ratio) <span className="text-rose-400">*</span>
                    </h3>
                    <div className="grid grid-cols-3 gap-2.5">
                      {(
                        [
                          { ratio: '9:16', sub: 'Reels & Shorts', recommended: true },
                          { ratio: '1:1', sub: 'Square Video', recommended: false },
                          { ratio: '16:9', sub: 'Landscape', recommended: false },
                        ] as const
                      ).map((item) => {
                        const supported =
                          capabilities.aspectRatios.includes(item.ratio);
                        const selected = settings.aspectRatio === item.ratio;
                        return (
                          <button
                            key={item.ratio}
                            type="button"
                            disabled={!supported}
                            onClick={() =>
                              setSettings((s) => ({ ...s, aspectRatio: item.ratio }))
                            }
                            className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              selected
                                ? 'border-[#D4AF6A] bg-[#0D2129]'
                                : 'border-[#D4AF6A]/20 bg-[#07111F]/70 hover:border-[#D4AF6A]/50'
                            }`}
                          >
                            <span className="text-sm font-bold text-[#F5F1E8]">{item.ratio}</span>
                            {item.recommended && (
                              <span className="mt-1 rounded bg-[#0D806A] px-1.5 py-0.5 text-[9px] font-semibold text-[#F5F1E8]">
                                Recommended
                              </span>
                            )}
                            <span className="mt-1 text-[10px] text-[#AAB5C3]">{item.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                      <Monitor className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                      Output Resolution <span className="text-rose-400">*</span>
                    </h3>
                    <div className="space-y-2.5">
                      {(['1080p', '720p'] as const).map((res) => {
                        const dims = getOutputDimensions(settings.aspectRatio, res);
                        const selected = settings.resolution === res;
                        return (
                          <button
                            key={res}
                            type="button"
                            disabled={!capabilities.resolutions.includes(res)}
                            onClick={() => setSettings((s) => ({ ...s, resolution: res }))}
                            className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                              selected
                                ? 'border-[#D4AF6A] bg-[#0D2129]'
                                : 'border-[#D4AF6A]/20 bg-[#07111F]/70 hover:border-[#D4AF6A]/50'
                            }`}
                          >
                            <span className="font-semibold text-[#F5F1E8]">
                              {res === '1080p' ? '1080p (Full HD)' : '720p (HD)'}
                            </span>
                            <span className="flex items-center gap-2 text-[#AAB5C3]">
                              {dims.width} × {dims.height}
                              {res === '1080p' && (
                                <span className="rounded bg-[#D4AF6A] px-1.5 py-0.5 text-[9px] font-bold text-[#07111F]">
                                  Recommended
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </div>

                {/* Frame Rate & Duration */}
                <div className="grid gap-5 md:grid-cols-2">
                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                      <Film className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                      Frame Rate <span className="text-rose-400">*</span>
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {([24, 30, 60] as const).map((fps) => {
                        const supported = capabilities.frameRates.includes(fps);
                        const selected = settings.fps === fps;
                        return (
                          <button
                            key={fps}
                            type="button"
                            disabled={!supported}
                            onClick={() => setSettings((s) => ({ ...s, fps }))}
                            className={`rounded-xl border py-2 text-xs font-semibold transition disabled:opacity-40 ${
                              selected
                                ? 'border-[#D4AF6A] bg-[#0D2129] text-[#D4AF6A]'
                                : 'border-[#D4AF6A]/20 bg-[#07111F]/70 text-[#F5F1E8]'
                            }`}
                          >
                            {fps} FPS
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                      <Clock className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                      Target Duration <span className="text-rose-400">*</span>
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {DURATION_PRESETS.map((sec) => {
                        const selected = !customDurationMode && durationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => {
                              setCustomDurationMode(false);
                              setDurationSec(sec);
                            }}
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                              selected
                                ? 'border-[#D4AF6A] bg-[#0D2129] text-[#D4AF6A]'
                                : 'border-[#D4AF6A]/20 bg-[#07111F]/70 text-[#F5F1E8]'
                            }`}
                          >
                            {sec}s
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setCustomDurationMode((m) => !m)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          customDurationMode
                            ? 'border-[#D4AF6A] bg-[#0D2129] text-[#D4AF6A]'
                            : 'border-[#D4AF6A]/20 bg-[#07111F]/70 text-[#F5F1E8]'
                        }`}
                      >
                        Custom
                      </button>
                    </div>
                    {customDurationMode && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          min={capabilities.minDurationSec}
                          max={capabilities.maxDurationSec}
                          value={durationSec}
                          onChange={(e) => setDurationSec(Number(e.target.value))}
                          aria-label="Custom duration in seconds"
                          className="w-28 rounded-lg border border-[#D4AF6A]/35 bg-[#07111F] px-3 py-1.5 text-xs text-[#F5F1E8]"
                        />
                        <span className="text-xs text-[#AAB5C3]">
                          seconds ({capabilities.minDurationSec}–{capabilities.maxDurationSec}s)
                        </span>
                      </div>
                    )}
                    {!isDurationValid && (
                      <p className="text-xs text-rose-300">
                        Duration must be between {capabilities.minDurationSec} and{' '}
                        {capabilities.maxDurationSec} seconds.
                      </p>
                    )}
                  </section>
                </div>

                {/* Advanced Settings (Collapsible) */}
                <section className="rounded-xl border border-[#D4AF6A]/25 bg-[#07111F]/65">
                  <button
                    type="button"
                    aria-expanded={advancedOpen}
                    onClick={() => setAdvancedOpen((o) => !o)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-[#F5F1E8]"
                  >
                    <span className="flex items-center gap-2">
                      <Settings2 className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                      Advanced Settings (Optional)
                      <span className="font-normal text-[#AAB5C3]">
                        Output format, codecs, audio, fonts, translation and more.
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#D4AF6A] transition-transform ${
                        advancedOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {advancedOpen && (
                    <div className="grid gap-4 border-t border-[#D4AF6A]/15 p-4 text-xs sm:grid-cols-2">
                      <div>
                        <span className="block text-[#AAB5C3] mb-1">Container &amp; Codecs</span>
                        <p className="rounded-lg border border-[#D4AF6A]/20 bg-[#101C2C] px-3 py-2 text-[#F5F1E8]">
                          MP4 · H.264 Video · AAC Audio
                        </p>
                      </div>
                      <div>
                        <label htmlFor="adv-font" className="block text-[#AAB5C3] mb-1">
                          Arabic Font Preference
                        </label>
                        <StudioSelect
                          id="adv-font"
                          ariaLabel="Arabic Font Preference"
                          value={settings.arabicFont}
                          onChange={() => setSettings((s) => ({ ...s, arabicFont: 'Amiri' }))}
                          options={[
                            { value: 'Amiri', label: 'Amiri (Verified Quranic Shaping)' },
                          ]}
                        />
                      </div>
                      <div>
                        <label htmlFor="adv-highlight" className="block text-[#AAB5C3] mb-1">
                          Word Highlight Style
                        </label>
                        <StudioSelect
                          id="adv-highlight"
                          ariaLabel="Word Highlight Style"
                          value={settings.highlightStyle}
                          onChange={(val) =>
                            setSettings((s) => ({
                              ...s,
                              highlightStyle: val as ProjectSetupSettings['highlightStyle'],
                            }))
                          }
                          options={[
                            { value: 'gold-glow', label: 'Gold Glow' },
                            { value: 'emerald-fill', label: 'Emerald Fill' },
                            { value: 'subtle-underline', label: 'Subtle Underline' },
                          ]}
                        />
                      </div>
                      <div className="flex flex-col justify-center gap-2 pt-2">
                        <label className="flex items-center gap-2 text-[#F5F1E8]">
                          <input
                            type="checkbox"
                            checked={settings.showTranslation}
                            onChange={(e) =>
                              setSettings((s) => ({ ...s, showTranslation: e.target.checked }))
                            }
                            className="accent-[#0D806A]"
                          />
                          Show Translation by Default
                        </label>
                        <label className="flex items-center gap-2 text-[#F5F1E8]">
                          <input
                            type="checkbox"
                            checked={settings.autosaveEnabled}
                            onChange={(e) =>
                              setSettings((s) => ({ ...s, autosaveEnabled: e.target.checked }))
                            }
                            className="accent-[#0D806A]"
                          />
                          Enable Debounced Autosave
                        </label>
                      </div>
                    </div>
                  )}
                </section>
              </div>

              {/* Right: Live Project Summary */}
              <div className="lg:col-span-4">
                <ProjectSummaryCard title={title} durationSec={durationSec} settings={settings} />
              </div>
            </div>
          )}

        </main>
        <StepActionBar
          step={1}
          backLabel="Back to Studio"
          onBack={() => navigate('/app/studio')}
          onSave={() => void persistProject()}
          saving={saveState === 'saving'}
          saveDisabled={!isFormValid}
          continueLabel="Continue to Quran Selection"
          onContinue={() => void handleContinue()}
          continueDisabled={!isFormValid}
          loading={loadingProject}
          hint={'Enter a project name and a valid duration.'}
          error={error}
        />
      </div>
    </div>
  );
}
