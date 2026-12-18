/**
 * Studio on a phone, part 1: dashboard (93), new video (94), surah and ayahs (95),
 * reciter (96) and word sync (97).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  CheckCircle2,
  Clapperboard,
  Download,
  FolderOpen,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Mic,
  Pause,
  Play,
  Plus,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  Search,
  Square,
  Wand2,
  XCircle,
} from 'lucide-react';
import type { DiscoverReciter, ProjectSummary, QuranSurah, Recitation, StudioSummaryStats, TemplateItem, TranslationItem } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { templateImage } from '../studio-design/templateDefaults.ts';
import { readReelPrefill } from '../studio-discover/reelPrefill.ts';
import { CARD, GOLD, GOLD_CARD, FIELD, ON, Heading, Hero, Line, Pills, Tiles, Empty } from '../app/ui.tsx';
import studioHero from '../../assets/app/studio-hero.webp';
import {
  ErrorNote,
  FullTool,
  Loading,
  SelectLine,
  STATUS_LABEL,
  Stepper,
  StudioScreen,
  bytes,
  clock,
  errText,
  nextStepUrl,
  useProjectId,
} from './kit.tsx';

type Props = { accessToken: string };

/* ───────────── 93 · Creator Studio dashboard ───────────── */

export function PhoneStudioHome({ accessToken }: Props) {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<StudioSummaryStats | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([api.getStudioSummary(accessToken), api.listProjects(accessToken, 1, 3), api.getTemplates()])
      .then(([s, p, t]) => {
        if (!alive) return;
        setSummary(s.summary);
        setProjects(p.projects);
        setTotal(p.pagination?.total ?? s.summary.totalProjects);
        setTemplates(t.templates);
      })
      .catch((err) => alive && setError(errText(err, 'The Studio could not be loaded.')));
    return () => {
      alive = false;
    };
  }, [accessToken]);

  const thumb = (p: ProjectSummary) => templateImage(templates.find((t) => t.id === p.templateId) ?? null);

  return (
    <StudioScreen title="Creator Studio" sub="Make Quran videos with real recitations" back="/profile">
      <Hero src={studioHero} className="h-[150px]" />
      <Tiles
        label="Studio"
        value={null}
        onChange={(k) => navigate(k)}
        items={[
          ['/app/studio/new', 'New Video', Plus],
          ['/app/studio?section=projects', 'My Projects', FolderOpen],
          ['/app/studio?section=templates', 'Templates', LayoutTemplate],
          ['/app/studio?section=exports', 'Exports', Download],
        ]}
      />

      <Heading>Quick Create</Heading>
      <div className="grid grid-cols-3 gap-2.5">
        {(
          [
            ['9:16', 'Reels', RectangleVertical, '/images/hero-mosque.jpg'],
            ['1:1', 'Square', Square, '/images/tpl-night-moon.jpg'],
            ['16:9', 'Landscape', RectangleHorizontal, '/images/hero-arch-mosque.jpg'],
          ] as const
        ).map(([ratio, label, Icon, src]) => (
          <Link key={ratio} to={`/app/studio/new?ratio=${ratio}`} className={`${GOLD_CARD} relative flex h-[104px] flex-col items-center justify-end overflow-hidden pb-2 active:brightness-125`}>
            <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
            <Icon className="relative h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            <span className="relative text-[14.5px] font-semibold text-white">{label}</span>
            <span className="relative text-[12.5px] tabular-nums text-[#E3ECE9]">({ratio})</span>
          </Link>
        ))}
      </div>

      <ErrorNote>{error}</ErrorNote>
      {summary && (
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          {(
            [
              [summary.totalProjects, 'Projects'],
              [summary.completedVideos, 'Videos'],
              [summary.processingJobs, 'Rendering'],
              [bytes(summary.storageUsedBytes), 'Storage'],
            ] as const
          ).map(([n, label]) => (
            <div key={label} className={`${CARD} px-1 py-2.5`}>
              <p className="text-[17px] font-bold tabular-nums text-white">{n}</p>
              <p className="text-[12.5px] text-[#C3D4CE]">{label}</p>
            </div>
          ))}
        </div>
      )}

      <Heading right={total > 3 ? <Link to="/app/studio?section=projects" className="text-[14.5px] text-[#FDE68A]">View All</Link> : undefined}>
        My Projects ({total})
      </Heading>
      {projects === null && !error ? (
        <Loading />
      ) : projects && projects.length === 0 ? (
        <Empty icon={Clapperboard}>No videos yet. Tap New Video to make your first one.</Empty>
      ) : (
        projects?.map((p) => <ProjectRow key={p.id} p={p} src={thumb(p)} />)
      )}

      <div className="mt-3 grid grid-cols-4 gap-2.5">
        {(
          [
            ['/app/studio/assistant', 'Helper', Wand2],
            ['/app/studio?section=media&full=1', 'Media', ImageIcon],
            ['/reciters', 'Reciters', Mic],
            ['/quran', 'Quran', BookOpen],
          ] as const
        ).map(([to, label, Icon]) => (
          <Link key={label} to={to} className={`${CARD} flex min-h-[74px] flex-col items-center justify-center gap-1 text-[13px] text-white active:brightness-125`}>
            <Icon className="h-6 w-6 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </div>
    </StudioScreen>
  );
}

export function ProjectRow({ p, src, menu }: { p: ProjectSummary; src: string; menu?: () => void }) {
  const [label, color] = STATUS_LABEL[p.status] ?? [p.status, 'text-[#C3D4CE]'];
  const ref = p.quranReference ?? 'No ayahs chosen yet';
  return (
    <div className={`${CARD} mb-2.5 flex items-center overflow-hidden`}>
      <Link to={nextStepUrl(p)} className="flex min-h-[78px] min-w-0 flex-1 items-center gap-3 text-start active:brightness-125">
        <img src={src} alt="" loading="lazy" className="h-[78px] w-[96px] shrink-0 object-cover" />
        <span className="min-w-0 flex-1 py-2">
          <span className="block truncate text-[16px] font-semibold text-white">{p.title}</span>
          <span className="block truncate text-[13.5px] text-[#C3D4CE]">{ref}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[13px]">
            {p.reciterName && (
              <>
                <span className="truncate text-[#C3D4CE]">{p.reciterName}</span>
                <span className="text-[#C3D4CE]">·</span>
              </>
            )}
            <span className={`shrink-0 font-semibold ${color}`}>{label}</span>
          </span>
        </span>
      </Link>
      {menu && (
        <button type="button" onClick={menu} aria-label={`More for ${p.title}`} className="flex h-[78px] w-12 shrink-0 items-center justify-center text-[22px] leading-none text-white active:bg-white/10">
          ⋮
        </button>
      )}
    </div>
  );
}

/* ───────────── 94 · Create a new Quran video ───────────── */

const RATIOS = [
  ['9:16', 'Reels', RectangleVertical],
  ['1:1', 'Square', Square],
  ['16:9', 'Landscape', RectangleHorizontal],
] as const;
type Ratio = (typeof RATIOS)[number][0];
const RES_LABEL: Record<string, string> = { '720p': '720p (HD)', '1080p': '1080p (Full HD)', '1440p': '1440p (2K)', '2160p': '2160p (4K)' };

export function PhoneStudioSetup({ accessToken }: Props) {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const projectId = sp.get('projectId');
  const prefill = useMemo(() => (projectId ? null : readReelPrefill(sp)), [projectId, sp]);
  const ratioParam = sp.get('ratio');
  const templateParam = projectId ? null : sp.get('template');
  const [title, setTitle] = useState(prefill ? `Quran Reel ${prefill.surah}:${prefill.from}${prefill.to > prefill.from ? `–${prefill.to}` : ''}` : 'My Quran Video');
  const [method, setMethod] = useState<'scratch' | 'template'>(sp.get('method') === 'template' ? 'template' : 'scratch');
  const [ratio, setRatio] = useState<Ratio>(ratioParam === '1:1' || ratioParam === '16:9' ? ratioParam : '9:16');
  const [resolution, setResolution] = useState<'720p' | '1080p' | '1440p' | '2160p'>('1080p');
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [duration, setDuration] = useState(60);
  const [caps, setCaps] = useState<{ resolutions: string[]; frameRates: number[]; min: number; max: number }>({ resolutions: ['720p', '1080p'], frameRates: [24, 30, 60], min: 30, max: 180 });
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(!projectId);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getRendererCapabilities()
      .then((r) => setCaps({ resolutions: r.capabilities.resolutions, frameRates: r.capabilities.frameRates, min: r.capabilities.minDurationSec, max: r.capabilities.maxDurationSec }))
      .catch(() => undefined);
  }, []);

  // An existing project opens with its own settings.
  useEffect(() => {
    if (!projectId) return;
    api
      .getProject(accessToken, projectId)
      .then(({ project: p }) => {
        setTitle(p.title);
        setDuration(p.targetDurationSec);
        const s = p.settings;
        setMethod(s.creationMethod === 'template' ? 'template' : 'scratch');
        setRatio(s.aspectRatio);
        setResolution(s.resolution);
        setFps(s.fps);
        setReady(true);
      })
      .catch((err) => setError(errText(err, 'This project could not be opened.')));
  }, [accessToken, projectId]);

  const durations = [30, 45, 60, 90, 120, 180].filter((d) => d >= caps.min && d <= caps.max);

  async function next() {
    if (!title.trim()) {
      setError('Please give your video a name.');
      return;
    }
    setBusy(true);
    setError(null);
    const settings = { creationMethod: method, aspectRatio: ratio, resolution, fps };
    try {
      let id = projectId;
      if (id) {
        await api.updateProject(accessToken, id, { title: title.trim(), targetDurationSec: duration, settings });
      } else {
        const { editions } = await api.getEditions();
        if (!editions[0]) throw new Error('No Quran edition is available.');
        const verses = prefill ? Array.from({ length: prefill.to - prefill.from + 1 }, (_, i) => ({ surahNumber: prefill.surah, ayahNumber: prefill.from + i })) : [];
        const res = await api.createProject(accessToken, { title: title.trim(), editionId: editions[0].id, templateId: templateParam, targetDurationSec: duration, settings, verses });
        id = res.id;
        setSp({ projectId: id }, { replace: true });
      }
      navigate(`/app/studio/quran?projectId=${encodeURIComponent(id)}`);
    } catch (err) {
      setError(errText(err, 'The project could not be saved. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <StudioScreen title={projectId ? 'Video Setup' : 'Create New Quran Video'} sub="Set up your video project">
      <Stepper at="new" projectId={projectId} />
      <ErrorNote>{error}</ErrorNote>
      {!ready ? (
        <Loading />
      ) : (
        <>
          <label className="mb-1.5 block text-[16px] font-semibold text-white" htmlFor="sp-title">
            Project Name <span className="text-[#FCA5A5]">*</span>
          </label>
          <input id="sp-title" value={title} maxLength={255} onChange={(e) => setTitle(e.target.value)} className={`${FIELD} mb-4`} />

          <p className="mb-1.5 text-[16px] font-semibold text-white">Creation Method</p>
          <div className="mb-4 grid grid-cols-2 gap-2.5">
            {(
              [
                ['scratch', 'From Scratch', Plus],
                ['template', 'Use Template', LayoutTemplate],
              ] as const
            ).map(([k, label, Icon]) => (
              <button key={k} type="button" aria-pressed={method === k} onClick={() => setMethod(k)} className={`flex h-[64px] items-center justify-center gap-2 rounded-2xl border text-[15.5px] font-semibold text-white ${method === k ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
                <Icon className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          <p className="mb-1.5 text-[16px] font-semibold text-white">Aspect Ratio</p>
          <div className="mb-4 grid grid-cols-3 gap-2.5">
            {RATIOS.map(([k, label, Icon]) => (
              <button key={k} type="button" aria-pressed={ratio === k} onClick={() => setRatio(k)} className={`flex h-[78px] flex-col items-center justify-center gap-0.5 rounded-2xl border text-white ${ratio === k ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
                <Icon className="h-6 w-6 text-[#FACC15]" aria-hidden="true" />
                <span className="text-[15px] font-bold tabular-nums">{k}</span>
                <span className="text-[12.5px] text-[#D5E2DE]">{label}</span>
              </button>
            ))}
          </div>

          <section className={`${GOLD_CARD} mb-4 px-4 py-1`} aria-label="Video settings">
            <SelectLine label="Resolution" value={resolution} onChange={setResolution} options={caps.resolutions.map((r) => [r as typeof resolution, RES_LABEL[r] ?? r])} />
            <SelectLine label="Frame Rate" value={fps} onChange={setFps} options={caps.frameRates.map((f) => [f as typeof fps, `${f} FPS`])} />
            <SelectLine label="Longest length" value={duration} onChange={setDuration} options={durations.map((d) => [d, `${d} seconds`])} />
          </section>
          {prefill && (
            <p className="mb-3 rounded-xl bg-white/5 px-3.5 py-2.5 text-[14.5px] text-[#D5E2DE]">
              Ayahs from your link: Surah {prefill.surah}, ayah {prefill.from}
              {prefill.to > prefill.from ? ` to ${prefill.to}` : ''}. You can change them in the next step.
            </p>
          )}
          <button type="button" disabled={busy} onClick={() => void next()} className={GOLD}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null} Continue to Select Quran <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </>
      )}
    </StudioScreen>
  );
}

/* ───────────── 95 · Surah and ayah selection ───────────── */

type SurahFilter = 'all' | 'makkah' | 'madinah' | 'short';
const MAX_AYAHS = 50;

export function PhoneStudioQuran({ accessToken }: Props) {
  const navigate = useNavigate();
  const projectId = useProjectId();
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [translations, setTranslations] = useState<TranslationItem[]>([]);
  const [translationId, setTranslationId] = useState<string | null>(null);
  const [editionId, setEditionId] = useState<string>('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<SurahFilter>('all');
  const [surah, setSurah] = useState<number | null>(null);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!projectId) {
      navigate('/app/studio/new', { replace: true });
      return;
    }
    Promise.all([api.getProject(accessToken, projectId), api.getSurahs(), api.getEditions(), api.getTranslations()])
      .then(([p, s, e, t]) => {
        setSurahs(s.surahs);
        setTranslations(t.translations);
        setEditionId(p.project.editionId || e.editions[0]?.id || '');
        const lang = String((p.project.settings as { projectLanguage?: string }).projectLanguage ?? 'en');
        setTranslationId(p.project.translationId ?? t.translations.find((x) => x.languageCode === lang)?.id ?? t.translations[0]?.id ?? null);
        const v = p.project.verses;
        if (v.length) {
          setSurah(v[0].surahNumber);
          const nums = v.filter((x) => x.surahNumber === v[0].surahNumber).map((x) => x.ayahNumber);
          setFrom(Math.min(...nums));
          setTo(Math.max(...nums));
        }
        setLoaded(true);
      })
      .catch((err) => setError(errText(err, 'The Quran list could not be loaded.')));
  }, [accessToken, navigate, projectId]);

  const chosen = surahs.find((s) => s.surahNumber === surah) ?? null;
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return surahs.filter((s) => {
      if (filter === 'makkah' && s.revelationPlace !== 'makkah') return false;
      if (filter === 'madinah' && s.revelationPlace !== 'madinah') return false;
      if (filter === 'short' && s.ayahCount > 20) return false;
      if (!needle) return true;
      return String(s.surahNumber) === needle || s.nameTransliteration.toLowerCase().includes(needle) || s.nameEnglish.toLowerCase().includes(needle) || s.nameArabic.includes(q.trim());
    });
  }, [surahs, q, filter]);

  function pick(s: QuranSurah) {
    setSurah(s.surahNumber);
    setFrom(1);
    setTo(Math.min(s.ayahCount, 10));
    setError(null);
  }

  const count = to - from + 1;
  async function next() {
    if (!projectId || !chosen) {
      setError('Please choose a surah first.');
      return;
    }
    if (count > MAX_AYAHS) {
      setError(`Please choose at most ${MAX_AYAHS} ayahs for one video.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.updateProject(accessToken, projectId, {
        editionId: editionId || undefined,
        translationId,
        verses: Array.from({ length: count }, (_, i) => ({ surahNumber: chosen.surahNumber, ayahNumber: from + i })),
      });
      const res = await api.validateProjectVerses(accessToken, projectId);
      if (!res.valid) {
        setError(res.summaryMessage);
        return;
      }
      navigate(`/app/studio/audio?projectId=${encodeURIComponent(projectId)}`);
    } catch (err) {
      setError(errText(err, 'Your ayahs could not be saved.'));
    } finally {
      setBusy(false);
    }
  }

  const nums = (n: number, start = 1) => Array.from({ length: n - start + 1 }, (_, i) => start + i);

  return (
    <StudioScreen title="Surah & Ayah Selection" sub="Choose a surah and the ayahs" back={projectId ? `/app/studio/new?projectId=${projectId}` : '/app/studio'}>
      <Stepper at="quran" projectId={projectId} />
      {!loaded ? (
        <>
          <ErrorNote>{error}</ErrorNote>
          {!error && <Loading />}
        </>
      ) : (
        <>
          <label className="relative mb-3 block">
            <span className="sr-only">Search surah</span>
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#C3D4CE]" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search surah (e.g. Al-Kahf or 18)" className={`${FIELD} ps-11`} />
          </label>
          <Pills
            label="Kind of surah"
            value={filter}
            onChange={setFilter}
            items={[
              ['all', 'All'],
              ['makkah', 'Makki'],
              ['madinah', 'Madani'],
              ['short', 'Short Surah'],
            ]}
          />
          <div ref={listRef} className="max-h-[46vh] overflow-y-auto overscroll-contain pe-0.5">
            {shown.map((s) => {
              const on = s.surahNumber === surah;
              return (
                <button key={s.surahNumber} type="button" aria-pressed={on} onClick={() => pick(s)} className={`mb-2 flex min-h-[62px] w-full items-center gap-3 rounded-2xl border px-3 py-2 text-start ${on ? ON : 'border-[color:var(--ap-line)] bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]'}`}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E9C46A]/70 text-[14px] font-bold tabular-nums text-white">{s.surahNumber}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold text-white">{s.nameTransliteration}</span>
                    <span className="block text-[13.5px] text-[#C3D4CE]">
                      {s.ayahCount} Ayahs · {s.revelationPlace === 'makkah' ? 'Makki' : 'Madani'}
                    </span>
                  </span>
                  <span dir="rtl" lang="ar" className="font-arabic text-[22px] text-[#FDE68A]">
                    {s.nameArabic}
                  </span>
                  {on && <CheckCircle2 className="h-6 w-6 shrink-0 text-[#86EFAC]" aria-hidden="true" />}
                </button>
              );
            })}
            {shown.length === 0 && <p className="py-6 text-center text-[15px] text-[#C3D4CE]">No surah matches “{q}”.</p>}
          </div>

          {chosen && (
            <section className={`${GOLD_CARD} mt-3 p-4`} aria-label="Selected ayahs">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[17px] font-bold text-white">
                  Selected Ayahs (<bdi dir="ltr">{count}</bdi>)
                </h2>
              </div>
              <div className="mb-3 grid grid-cols-2 gap-3">
                <label className="text-[14.5px] text-[#D5E2DE]">
                  From Ayah
                  <select value={from} onChange={(e) => { const v = Number(e.target.value); setFrom(v); if (to < v) setTo(v); }} className={`${FIELD} mt-1`}>
                    {nums(chosen.ayahCount).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label className="text-[14.5px] text-[#D5E2DE]">
                  To Ayah
                  <select value={to} onChange={(e) => setTo(Number(e.target.value))} className={`${FIELD} mt-1`}>
                    {nums(Math.min(chosen.ayahCount, from + MAX_AYAHS - 1), from).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-[#F3E6C4] px-3.5 py-2.5 text-[#2B2310]">
                <BookOpen className="h-7 w-7 shrink-0 text-[#7A5310]" aria-hidden="true" />
                <div className="min-w-0 flex-1 text-center">
                  <p className="text-[15.5px] font-bold">
                    Surah {chosen.nameTransliteration} : Ayah <bdi dir="ltr">{from === to ? from : `${from} – ${to}`}</bdi>
                  </p>
                  <p dir="rtl" lang="ar" className="font-arabic text-[18px]">
                    سورة {chosen.nameArabic} : الآية <bdi dir="ltr">{from === to ? from : `${from} – ${to}`}</bdi>
                  </p>
                </div>
              </div>
              {translations.length > 1 && (
                <div className="mt-3">
                  <SelectLine label="Translation" value={translationId ?? ''} onChange={(v) => setTranslationId(v || null)} options={translations.map((t) => [t.id, `${t.name}`] as [string, string])} />
                </div>
              )}
            </section>
          )}
          <ErrorNote>{error}</ErrorNote>
          <div className="mt-3">
            <button type="button" disabled={busy || !chosen} onClick={() => void next()} className={GOLD}>
              {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />} Continue to Select Recitation <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <FullTool to={`/app/studio/quran?projectId=${projectId}`}>Ayahs from more than one surah: open the full tool</FullTool>
        </>
      )}
    </StudioScreen>
  );
}

/* ───────────── 96 · Reciter and audio ───────────── */

interface ReciterChoice {
  key: string;
  name: string;
  nameAr: string | null;
  photo: string | null;
  style: string | null;
  /** Our own prepared recording. */
  rec?: Recitation;
  /** A reciter from Qurani.ai, prepared for the chosen ayahs when picked. */
  qurani?: DiscoverReciter;
}

export function PhoneStudioAudio({ accessToken }: Props) {
  const navigate = useNavigate();
  const projectId = useProjectId();
  const [range, setRange] = useState<{ surah: number; from: number; to: number; whole: boolean } | null>(null);
  const [own, setOwn] = useState<Recitation[]>([]);
  const [qurani, setQurani] = useState<DiscoverReciter[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [preparing, setPreparing] = useState<string | null>(null);
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!projectId) {
      navigate('/app/studio/new', { replace: true });
      return;
    }
    let alive = true;
    (async () => {
      try {
        const [p, s] = await Promise.all([api.getProject(accessToken, projectId), api.getSurahs()]);
        const v = p.project.verses;
        if (!v.length) {
          navigate(`/app/studio/quran?projectId=${encodeURIComponent(projectId)}`, { replace: true });
          return;
        }
        const sNum = v[0].surahNumber;
        const nums = v.map((x) => x.ayahNumber);
        const total = s.surahs.find((x) => x.surahNumber === sNum)?.ayahCount ?? 0;
        const r = { surah: sNum, from: Math.min(...nums), to: Math.max(...nums), whole: Math.min(...nums) === 1 && Math.max(...nums) === total };
        if (!alive) return;
        setRange(r);
        setSelectedId(p.project.recitationId);
        const [lib, mine, disc] = await Promise.all([
          api.getRecitations({ surahNumber: sNum }, accessToken).catch(() => ({ recitations: [] as Recitation[] })),
          api.getRecitations({ mine: true }, accessToken).catch(() => ({ recitations: [] as Recitation[] })),
          api.discover.reciters().catch(() => ({ reciters: [] as DiscoverReciter[] })),
        ]);
        if (!alive) return;
        const merged = [...mine.recitations, ...lib.recitations.filter((x) => !mine.recitations.some((m) => m.id === x.id))];
        setOwn(merged.filter((x) => x.surahNumber === sNum && x.ayahStart <= r.from && x.ayahEnd >= r.to));
        setQurani(disc.reciters.filter((x) => x.isQuranRecitation && (x.perAyahAudio || (r.whole && x.wholeSurahAudio))));
        const cur = merged.find((x) => x.id === p.project.recitationId);
        if (cur) setSelectedName(cur.reciterName);
        setLoaded(true);
      } catch (err) {
        if (alive) setError(errText(err, 'The reciters could not be loaded.'));
      }
    })();
    return () => {
      alive = false;
    };
  }, [accessToken, navigate, projectId]);

  // Check the chosen recording against the ayahs and get its sound.
  useEffect(() => {
    if (!projectId || !selectedId) {
      setCheck(null);
      setStreamUrl(null);
      return;
    }
    let alive = true;
    setPlaying(false);
    Promise.allSettled([api.validateProjectRecitation(accessToken, projectId, selectedId), api.getRecitationStreamUrl(accessToken, selectedId)]).then(([c, s]) => {
      if (!alive) return;
      setCheck(c.status === 'fulfilled' ? { ok: c.value.compatible, text: c.value.summaryMessage } : { ok: false, text: 'This recording could not be checked.' });
      setStreamUrl(s.status === 'fulfilled' ? s.value.streamUrl : null);
    });
    return () => {
      alive = false;
    };
  }, [accessToken, projectId, selectedId]);

  const choices = useMemo<ReciterChoice[]>(() => {
    const needle = q.trim().toLowerCase();
    const a: ReciterChoice[] = own.map((r) => ({ key: r.id, name: r.reciterName ?? 'Recitation', nameAr: r.reciterNameArabic, photo: r.reciterImageUrl ?? null, style: r.style, rec: r }));
    const ownQurani = new Set(own.map((r) => r.reciterId));
    const b: ReciterChoice[] = qurani
      .filter((r) => !ownQurani.has(`qurani:${r.identifier}`))
      .map((r) => ({ key: `qurani:${r.identifier}`, name: r.englishName, nameAr: r.name, photo: r.imageUrl, style: r.recitationType, qurani: r }));
    return [...a, ...b].filter((c) => !needle || c.name.toLowerCase().includes(needle) || (c.nameAr ?? '').includes(q.trim()));
  }, [own, qurani, q]);

  async function choose(c: ReciterChoice) {
    setError(null);
    if (c.rec) {
      setSelectedId(c.rec.id);
      setSelectedName(c.name);
      return;
    }
    if (!c.qurani || !range) return;
    setPreparing(c.key);
    try {
      const res = await api.discover.importRecitation(accessToken, {
        reciter: c.qurani.identifier,
        surah: range.surah,
        from: c.qurani.perAyahAudio ? range.from : 1,
        to: c.qurani.perAyahAudio ? range.to : range.to,
      });
      setOwn((prev) => [{ ...res.recitation, reciterImageUrl: c.photo }, ...prev.filter((r) => r.id !== res.recitation.id)]);
      setSelectedId(res.recitation.id);
      setSelectedName(c.name);
    } catch (err) {
      setError(`${errText(err, `${c.name} could not be prepared.`)} Please choose another reciter.`);
    } finally {
      setPreparing(null);
    }
  }

  function togglePlay() {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) void a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    else {
      a.pause();
      setPlaying(false);
    }
  }

  async function next() {
    if (!projectId || !selectedId) {
      setError('Please choose a reciter first.');
      return;
    }
    if (check && !check.ok) {
      setError(check.text);
      return;
    }
    setBusy(true);
    try {
      await api.updateProject(accessToken, projectId, { recitationId: selectedId });
      navigate(`/app/studio/sync?projectId=${encodeURIComponent(projectId)}`);
    } catch (err) {
      setError(errText(err, 'Your reciter could not be saved.'));
    } finally {
      setBusy(false);
    }
  }

  const isOn = (c: ReciterChoice) => (c.rec ? c.rec.id === selectedId : own.some((r) => r.id === selectedId && r.reciterId === c.key));

  return (
    <StudioScreen title="Reciter & Audio Selection" sub="Choose a reciter for your ayahs" back={projectId ? `/app/studio/quran?projectId=${projectId}` : '/app/studio'}>
      <Stepper at="audio" projectId={projectId} />
      {!loaded ? (
        <>
          <ErrorNote>{error}</ErrorNote>
          {!error && <Loading />}
        </>
      ) : (
        <>
          {range && (
            <p className="mb-3 text-center text-[14.5px] text-[#D5E2DE]">
              Surah <bdi dir="ltr">{range.surah}</bdi>, ayah <bdi dir="ltr">{range.from === range.to ? range.from : `${range.from}–${range.to}`}</bdi> · only reciters with these ayahs are shown
            </p>
          )}
          <label className="relative mb-3 block">
            <span className="sr-only">Search reciter</span>
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#C3D4CE]" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reciter (e.g. Alafasy)" className={`${FIELD} ps-11`} />
          </label>
          <div className="max-h-[48vh] overflow-y-auto overscroll-contain">
            {choices.map((c) => {
              const on = isOn(c);
              return (
                <button key={c.key} type="button" aria-pressed={on} disabled={Boolean(preparing)} onClick={() => void choose(c)} className={`mb-2 flex min-h-[66px] w-full items-center gap-3 rounded-2xl border px-3 py-2 text-start disabled:opacity-60 ${on ? ON : 'border-[color:var(--ap-line)] bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]'}`}>
                  {c.photo ? (
                    <img src={c.photo} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-full border border-[#E9C46A]/60 object-cover" />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#E9C46A]/60 bg-black/25">
                      <Mic className="h-6 w-6 text-[#FACC15]" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold text-white">{c.name}</span>
                    {c.nameAr && (
                      <span dir="rtl" lang="ar" className="block truncate text-[15px] text-[#D5E2DE]">
                        {c.nameAr}
                      </span>
                    )}
                    {c.style && <span className="block truncate text-[12.5px] capitalize text-[#A9BDB6]">{c.style}</span>}
                  </span>
                  {preparing === c.key ? (
                    <Loader2 className="h-6 w-6 shrink-0 animate-spin text-[#FACC15]" aria-label="Preparing" />
                  ) : on ? (
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-[#86EFAC]" aria-hidden="true" />
                  ) : (
                    <span className="h-6 w-6 shrink-0 rounded-full border-2 border-white/40" aria-hidden="true" />
                  )}
                </button>
              );
            })}
            {choices.length === 0 && <p className="py-6 text-center text-[15px] text-[#C3D4CE]">No reciter matches.</p>}
          </div>

          {selectedId && (
            <section className={`${GOLD_CARD} mt-3 px-4 py-3`} aria-label="Chosen recitation">
              <div className="flex items-center gap-3">
                <button type="button" onClick={togglePlay} disabled={!streamUrl} aria-label={playing ? 'Pause' : 'Play'} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[color:var(--ap-on)] bg-[var(--ap-on2)] text-white disabled:opacity-40">
                  {playing ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="ms-0.5 h-5 w-5 fill-current" aria-hidden="true" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-semibold text-white">{selectedName ?? 'Chosen recitation'}</p>
                  {check ? (
                    <p className={`flex items-center gap-1.5 text-[13.5px] ${check.ok ? 'text-[#86EFAC]' : 'text-amber-200'}`}>
                      {check.ok ? <Check className="h-4 w-4" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}
                      <span className="truncate">{check.ok ? 'Has all your ayahs' : check.text}</span>
                    </p>
                  ) : (
                    <p className="text-[13.5px] text-[#C3D4CE]">Checking…</p>
                  )}
                </div>
              </div>
              {streamUrl && <audio ref={audioRef} src={streamUrl} preload="none" onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} />}
            </section>
          )}
          <ErrorNote>{error}</ErrorNote>
          <div className="mt-3">
            <button type="button" disabled={busy || !selectedId || Boolean(preparing)} onClick={() => void next()} className={GOLD}>
              {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />} Continue to Word Sync <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <FullTool to={`/app/studio/audio?projectId=${projectId}`}>Upload your own recording: open the full tool</FullTool>
        </>
      )}
    </StudioScreen>
  );
}

/* ───────────── 97 · Audio sync and word alignment ───────────── */

export function PhoneStudioSync({ accessToken }: Props) {
  const navigate = useNavigate();
  const projectId = useProjectId();
  const [ayahs, setAyahs] = useState<Awaited<ReturnType<typeof api.getLatestProjectAlignment>>['ayahs']>([]);
  const [job, setJob] = useState<Awaited<ReturnType<typeof api.getAlignmentJob>>['alignment'] | null>(null);
  const [recitationId, setRecitationId] = useState<string | null>(null);
  const [reciter, setReciter] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [checks, setChecks] = useState<Array<{ code: string; label: string; passed: boolean; detail: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!projectId) {
      navigate('/app/studio/new', { replace: true });
      return;
    }
    api
      .getLatestProjectAlignment(accessToken, projectId)
      .then((r) => {
        if (!r.project.recitationId) {
          navigate(`/app/studio/audio?projectId=${encodeURIComponent(projectId)}`, { replace: true });
          return;
        }
        setAyahs(r.ayahs);
        setJob(r.alignment);
        setRecitationId(r.project.recitationId);
        setReciter(r.project.reciterName);
        setDurationMs(r.project.recitationDurationMs);
        setLoaded(true);
        return api.getRecitationStreamUrl(accessToken, r.project.recitationId).then((s) => setStreamUrl(s.streamUrl));
      })
      .catch((err) => setError(errText(err, 'The sync step could not be opened.')));
  }, [accessToken, navigate, projectId]);

  // While the server measures the words, ask every two seconds how far it is.
  useEffect(() => {
    if (!job || (job.status !== 'queued' && job.status !== 'processing')) {
      setRunning(false);
      return;
    }
    setRunning(true);
    const timer = window.setTimeout(() => {
      api
        .getAlignmentJob(accessToken, job.id)
        .then((r) => setJob(r.alignment))
        .catch(() => undefined);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [accessToken, job]);

  async function runSync() {
    if (!projectId) return;
    setError(null);
    setChecks([]);
    try {
      const r = await api.startAlignmentJob(accessToken, projectId, recitationId ?? undefined);
      const fresh = await api.getAlignmentJob(accessToken, r.jobId);
      setJob(fresh.alignment);
    } catch (err) {
      setError(errText(err, 'Auto Sync could not start.'));
    }
  }

  const words = job?.words ?? [];
  const timed = words.filter((w) => w.endMs > w.startMs);
  const current = words.find((w) => t >= w.startMs && t < w.endMs) ?? null;
  const ayahNow = current ? ayahs.find((a) => a.ayahNumber === current.ayahNumber && a.surahNumber === current.surahNumber) : ayahs[0];
  const done = job && (job.status === 'needs_review' || job.status === 'approved');

  function togglePlay() {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) void a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    else a.pause();
  }

  async function next() {
    if (!projectId || !job || !done) return;
    setBusy(true);
    setError(null);
    try {
      await api.saveAlignmentCorrections(accessToken, job.id, { approve: true, timings: words.map((w) => ({ wordId: w.wordId, startMs: w.startMs, endMs: w.endMs })) });
      const { report } = await api.verifyProject(accessToken, projectId);
      setChecks(report.checks);
      if (!report.passed) {
        setError('Some checks did not pass. See the list below.');
        return;
      }
      navigate(`/app/studio/design?projectId=${encodeURIComponent(projectId)}`);
    } catch (err) {
      setError(errText(err, 'The timings could not be saved.'));
    } finally {
      setBusy(false);
    }
  }

  const pct = durationMs ? Math.min(100, (t / durationMs) * 100) : 0;

  return (
    <StudioScreen title="Audio Sync & Word Alignment" sub="Match each Quran word to the recitation" back={projectId ? `/app/studio/audio?projectId=${projectId}` : '/app/studio'}>
      <Stepper at="sync" projectId={projectId} />
      {!loaded ? (
        <>
          <ErrorNote>{error}</ErrorNote>
          {!error && <Loading />}
        </>
      ) : (
        <>
          <div className={`${CARD} mb-3 flex items-center gap-3 px-3 py-2.5`}>
            <button type="button" onClick={togglePlay} disabled={!streamUrl} aria-label={playing ? 'Pause' : 'Play'} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[color:var(--ap-on)] bg-[var(--ap-on2)] text-white disabled:opacity-40">
              {playing ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="ms-0.5 h-5 w-5 fill-current" aria-hidden="true" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-white">{reciter ?? 'Recitation'}</p>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-[#FACC15]" style={{ width: `${pct}%` }} />
              </div>
            </div>
            <span className="shrink-0 text-[13.5px] tabular-nums text-[#D5E2DE]">
              {clock(t)} / {clock(durationMs)}
            </span>
            {streamUrl && (
              <audio
                ref={audioRef}
                src={streamUrl}
                preload="metadata"
                onTimeUpdate={(e) => setT(e.currentTarget.currentTime * 1000)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onLoadedMetadata={(e) => !durationMs && setDurationMs(e.currentTarget.duration * 1000)}
              />
            )}
          </div>

          {ayahNow && (
            <section className={`${GOLD_CARD} mb-3 px-4 py-4 text-center`} aria-label="Ayah words">
              <p dir="rtl" lang="ar" className="font-quran text-[26px] leading-[2.1] text-white">
                {ayahNow.words.map((w) => (
                  <span key={w.wordId} className={`rounded-md px-0.5 ${current?.wordId === w.wordId ? 'bg-[#FACC15] text-[#1A1405]' : ''}`}>
                    {w.tokenCanonical}{' '}
                  </span>
                ))}
              </p>
              {ayahNow.translationText && <p className="mt-2 text-[15px] leading-relaxed text-[#D5E2DE]">{ayahNow.translationText}</p>}
              <p className="mt-1.5 text-[13px] text-[#C3D4CE]">
                {ayahNow.surahNameTransliteration} · Ayah <bdi dir="ltr">{ayahNow.ayahNumber}</bdi>
              </p>
            </section>
          )}

          {!job || job.status === 'failed' || job.status === 'rejected' ? (
            <>
              {job?.status === 'failed' && <ErrorNote>{job.errorMessage ?? 'Auto Sync did not finish. Please run it again.'}</ErrorNote>}
              <button type="button" onClick={() => void runSync()} className={GOLD}>
                <AudioLines className="h-5 w-5" aria-hidden="true" /> Run Auto Sync
              </button>
              <p className="mt-2 text-center text-[14px] text-[#C3D4CE]">The server finds where each word starts and ends in the recitation.</p>
            </>
          ) : running ? (
            <div className={`${CARD} flex items-center gap-3 px-4 py-4`} role="status">
              <Loader2 className="h-6 w-6 animate-spin text-[#FACC15]" aria-hidden="true" />
              <p className="text-[15.5px] text-white">Matching the words to the recitation…</p>
            </div>
          ) : (
            <section className={`${GOLD_CARD} px-4 py-2`} aria-label="Sync result">
              <h2 className="flex items-center gap-2 border-b border-white/10 py-2 text-[17px] font-bold text-white">
                <CheckCircle2 className="h-5 w-5 text-[#86EFAC]" aria-hidden="true" /> Sync Result
                {job.status === 'approved' && <span className="ms-auto rounded-full border border-[#86EFAC]/60 px-2.5 py-0.5 text-[12.5px] text-[#86EFAC]">Approved</span>}
              </h2>
              <Line label="Total words">
                <span className="tabular-nums text-white">{words.length}</span>
              </Line>
              <Line label="Words with timings">
                <span className="tabular-nums text-white">{timed.length}</span>
              </Line>
              {job.overallConfidence !== null && (
                <Line label="Confidence">
                  <span className="tabular-nums text-white">{Math.round(job.overallConfidence * 100)}%</span>
                </Line>
              )}
              <button type="button" onClick={() => void runSync()} className="my-2 flex min-h-11 items-center gap-2 text-[14.5px] text-[#FDE68A]">
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Run Auto Sync again
              </button>
            </section>
          )}

          {checks.some((c) => !c.passed) && (
            <ul className="mt-3 space-y-1.5">
              {checks.map((c) => (
                <li key={c.code} className="flex items-start gap-2 text-[14.5px] text-[#E3ECE9]">
                  {c.passed ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#86EFAC]" aria-hidden="true" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" aria-hidden="true" />}
                  <span>
                    {c.label}
                    {!c.passed && <span className="block text-[13px] text-[#C3D4CE]">{c.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <ErrorNote>{error}</ErrorNote>
          {done && (
            <div className="mt-3">
              <button type="button" disabled={busy} onClick={() => void next()} className={GOLD}>
                {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />} Save & Continue <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
          <FullTool to={`/app/studio/sync?projectId=${projectId}`}>Move single words by hand: open the full word editor</FullTool>
        </>
      )}
    </StudioScreen>
  );
}

