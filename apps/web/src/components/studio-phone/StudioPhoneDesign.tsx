/**
 * Studio on a phone, part 2: templates (98), the editor with its live preview (99), text style (100),
 * backgrounds (101), decorations (102), motion and effects (103), and design suggestions (110).
 * Every change is saved to the project a moment after it is made.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  Clapperboard,
  Film,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Mic,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import type { MediaAssetItem, ProjectDesignConfig } from '@quran-reels/shared-types';
import { ANIMATION_PRESETS, ARABIC_FONTS, ELEMENT_LIBRARY, FILTER_PRESETS, HIGHLIGHT_EFFECTS, TEXT_STYLE_PRESETS, TRANSITION_PRESETS, getLibraryElement, type LibraryElement } from '@quran-reels/scene';
import { api } from '../../services/api.ts';
import { DesignLivePreviewPanel } from '../studio-design/DesignLivePreviewPanel.tsx';
import { isVideoUrl, templateDesign, templateImage, templateVideo } from '../studio-design/templateDefaults.ts';
import { CURATED_BACKGROUNDS } from '../studio-design/templateVisuals.ts';
import { TemplateThumb } from '../studio-design/TemplateThumb.tsx';
import { BackgroundVideoPicker, VIDEO_STILLS } from '../studio-design/BackgroundVideoPicker.tsx';
import { applyAiSuggestion } from '../studio-design/designPresets.ts';
import { CARD, GOLD, GOLD_CARD, ON, Heading, Line, Pills, Tiles, Toggle } from '../app/ui.tsx';
import { DEFAULT_DESIGN, catName, ErrorNote, FullTool, Loading, Stepper, StudioScreen, errText, useProjectId, useStudioProject } from './kit.tsx';

type Props = { accessToken: string };
type Tab = 'templates' | 'text' | 'background' | 'elements' | 'motion';
const TABS: Array<[Tab, string, typeof Type]> = [
  ['templates', 'Templates', LayoutTemplate],
  ['text', 'Text', Type],
  ['background', 'Background', ImageIcon],
  ['elements', 'Elements', Shapes],
  ['motion', 'Motion', Film],
];

const FRAMES: Array<[NonNullable<ProjectDesignConfig['layout']>['frameBorder'], string]> = [
  ['none', 'None'],
  ['gold-thin', 'Gold Thin'],
  ['islamic-arch', 'Islamic Arch'],
  ['mihrab-dome', 'Mihrab Dome'],
  ['calligraphy-arch', 'Calligraphy Arch'],
  ['arabesque-gold', 'Arabesque Gold'],
  ['ornate-corner', 'Ornate Corner'],
  ['double-line', 'Double Line'],
  ['royal-double', 'Royal Double'],
  ['octagon-star', 'Octagon Star'],
  ['crescent-crest', 'Crescent Crest'],
  ['classic-frame', 'Classic'],
  ['emerald-glow', 'Emerald Glow'],
  ['glass-bezel', 'Glass Bezel'],
  ['vintage-parchment', 'Parchment'],
  ['modern-minimal', 'Minimal'],
];
const LAYOUT_DEFAULT: NonNullable<ProjectDesignConfig['layout']> = {
  arabicX: 50,
  arabicY: 46,
  translationX: 50,
  translationY: 70,
  ayahBadgeX: 50,
  ayahBadgeY: 20,
  safeZoneGuides: false,
  vignetteIntensity: 45,
  backgroundBlur: 0,
  kenBurnsZoom: true,
  frameBorder: 'gold-thin',
};
const TYPO_DEFAULT: NonNullable<ProjectDesignConfig['typography']> = {
  arabicFontFamily: 'Amiri',
  arabicFontSize: 28,
  arabicLineHeight: 1.85,
  arabicLetterSpacing: 0,
  arabicColor: '#F5F1E8',
  arabicStrokeWidth: 0,
  arabicShadow: true,
  translationFontSize: 13,
  translationColor: '#D5DCE6',
  highlightColor: '#D4AF6A',
};
const SWATCHES = ['#F5F1E8', '#FFFFFF', '#F7E3A3', '#D4AF6A', '#86EFAC', '#7DD3FC', '#FCA5A5', '#1A1405'];

/** The project's design, loaded once and saved a moment after each change. */
function useDesign(accessToken: string, projectId: string | null) {
  const ctx = useStudioProject(accessToken, projectId);
  const { project } = ctx;
  const [design, setDesign] = useState<ProjectDesignConfig>(DEFAULT_DESIGN);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [backgroundMediaId, setBackgroundMediaId] = useState<string | null>(null);
  const [showTranslation, setShowTranslation] = useState(true);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const dirty = useRef(false);

  useEffect(() => {
    if (!project || ready) return;
    const s = project.settings;
    const tpl = project.templateId ? ctx.templates.find((t) => t.id === project.templateId) : null;
    setDesign(s.design ? { ...DEFAULT_DESIGN, ...s.design } : tpl ? { ...DEFAULT_DESIGN, ...templateDesign(tpl) } : DEFAULT_DESIGN);
    // No template yet: the first one of the video's shape, so the video can always be made.
    const ratio = s.aspectRatio ?? '9:16';
    const first = project.templateId ? null : (ctx.templates.find((t) => t.aspectRatio === ratio) ?? ctx.templates[0] ?? null);
    setTemplateId(project.templateId ?? first?.id ?? null);
    if (first) dirty.current = true;
    setBackgroundMediaId(project.backgroundMediaId);
    setShowTranslation(s.showTranslation !== false);
    setReady(true);
  }, [project, ready, ctx.templates]);

  const change = useCallback((patch: Partial<ProjectDesignConfig>) => {
    dirty.current = true;
    setDesign((d) => ({ ...d, ...patch }));
  }, []);

  const save = useCallback(async () => {
    if (!projectId || !ready) return true;
    setSaving('saving');
    try {
      await api.updateProject(accessToken, projectId, { templateId, backgroundMediaId, settings: { design, showTranslation } });
      dirty.current = false;
      setSaving('saved');
      return true;
    } catch {
      setSaving('error');
      return false;
    }
  }, [accessToken, backgroundMediaId, design, projectId, ready, showTranslation, templateId]);

  useEffect(() => {
    if (!ready || !dirty.current) return;
    const timer = window.setTimeout(() => void save(), 900);
    return () => window.clearTimeout(timer);
  }, [design, templateId, backgroundMediaId, showTranslation, ready, save]);

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    dirty.current = true;
    set(v);
  };

  return {
    ...ctx,
    design,
    change,
    templateId,
    setTemplateId: touch(setTemplateId),
    backgroundMediaId,
    setBackgroundMediaId: touch(setBackgroundMediaId),
    showTranslation,
    setShowTranslation: touch(setShowTranslation),
    ready,
    saving,
    save,
  };
}

/** The video as it will look, playing with the recitation. */
function Preview({ d, accessToken, height = 'h-[440px]' }: { d: ReturnType<typeof useDesign>; accessToken: string; height?: string }) {
  const [bgUrl, setBgUrl] = useState<{ url: string; mime: string } | null>(null);
  useEffect(() => {
    if (!d.backgroundMediaId) {
      setBgUrl(null);
      return;
    }
    let alive = true;
    Promise.all([api.getMediaStreamUrl(accessToken, d.backgroundMediaId), api.listMedia(accessToken)])
      .then(([s, list]) => alive && setBgUrl({ url: s.streamUrl, mime: list.media.find((m) => m.id === d.backgroundMediaId)?.mimeType ?? 'image/jpeg' }))
      .catch(() => alive && setBgUrl(null));
    return () => {
      alive = false;
    };
  }, [accessToken, d.backgroundMediaId]);
  const template = d.templates.find((t) => t.id === d.templateId) ?? null;
  const ratio = d.project?.settings.aspectRatio ?? '9:16';
  return (
    <div className="-mx-1 mb-3">
      <DesignLivePreviewPanel
        frameClassName={ratio === '9:16' ? `${height} aspect-[9/16]` : ratio === '1:1' ? 'w-full max-w-[320px] aspect-square' : 'w-full aspect-video'}
        aspectRatio={ratio}
        template={template}
        backgroundMediaUrl={bgUrl?.url ?? null}
        backgroundMimeType={bgUrl?.mime ?? null}
        design={d.design}
        showTranslation={d.showTranslation}
        ayahs={d.ayahs}
        timings={d.timings}
        streamUrl={d.streamUrl}
        durationMs={d.durationMs}
        onOpenFullscreen={() => undefined}
        istiadhaIntro={d.project?.settings.istiadhaIntro === true}
      />
    </div>
  );
}

const SaveNote = ({ s }: { s: 'idle' | 'saving' | 'saved' | 'error' }) =>
  s === 'idle' ? null : (
    <span role="status" className={`text-[13px] ${s === 'error' ? 'text-[#FCA5A5]' : 'text-[#C3D4CE]'}`}>
      {s === 'saving' ? 'Saving…' : s === 'saved' ? 'Saved' : 'Not saved'}
    </span>
  );

/* ───────────── 98 + 100–103 · Design tabs ───────────── */

export function PhoneStudioDesign({ accessToken }: Props) {
  const navigate = useNavigate();
  const projectId = useProjectId();
  const [sp, setSp] = useSearchParams();
  const tab = (TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'templates') as Tab;
  const d = useDesign(accessToken, projectId);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!projectId) navigate('/app/studio/new', { replace: true });
  }, [navigate, projectId]);

  async function next() {
    if (!projectId) return;
    setBusy(true);
    const ok = await d.save();
    setBusy(false);
    if (ok) navigate(`/app/studio/editor?projectId=${encodeURIComponent(projectId)}`);
  }

  const titles: Record<Tab, [string, string]> = {
    templates: ['Video Template Selection', 'Choose a template for your video'],
    text: ['Text Style & Typography', 'Arabic font, translation and colours'],
    background: ['Background Library', 'Pictures, moving videos and your own media'],
    elements: ['Frames & Decorations', 'Add Islamic frames and ornaments'],
    motion: ['Animation & Effects', 'Text motion, transitions and colour'],
  };

  return (
    <StudioScreen title={titles[tab][0]} sub={titles[tab][1]} back={projectId ? `/app/studio/editor?projectId=${projectId}` : '/app/studio'} right={<SaveNote s={d.saving} />}>
      {tab === 'templates' && <Stepper at="design" projectId={projectId} />}
      <Pills label="Design" value={tab} onChange={(k) => setSp({ projectId: projectId ?? '', tab: k }, { replace: true })} items={TABS} />
      <ErrorNote>{d.error}</ErrorNote>
      {!d.ready ? (
        !d.error && <Loading />
      ) : (
        <>
          {tab === 'templates' && <TemplatesTab d={d} accessToken={accessToken} />}
          {tab === 'text' && <TextTab d={d} accessToken={accessToken} />}
          {tab === 'background' && <BackgroundTab d={d} accessToken={accessToken} />}
          {tab === 'elements' && <ElementsTab d={d} />}
          {tab === 'motion' && <MotionTab d={d} />}
          <div className="mt-4">
            <button type="button" disabled={busy} onClick={() => void next()} className={GOLD}>
              {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />} {tab === 'templates' && d.templates.length > 0 ? 'Use This Template' : 'Apply to Video'} <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <FullTool to={`/app/studio/design?projectId=${projectId}`}>Move layers by hand: open the full designer</FullTool>
        </>
      )}
    </StudioScreen>
  );
}

type D = ReturnType<typeof useDesign>;

function TemplatesTab({ d, accessToken }: { d: D; accessToken: string }) {
  const cats = useMemo(() => ['All', ...new Set(d.templates.map((t) => t.category))], [d.templates]);
  const [cat, setCat] = useState('All');
  const [suggesting, setSuggesting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const shown = d.templates.filter((t) => cat === 'All' || t.category === cat);

  async function suggest() {
    if (!d.project) return;
    setSuggesting(true);
    setNote(null);
    try {
      const r = await api.suggestDesignWithAi(accessToken, d.project.id, { backgrounds: CURATED_BACKGROUNDS.map((b) => ({ id: b.id, name: b.name, category: b.category })), variation: Math.floor(Math.random() * 1000) });
      d.change(
        applyAiSuggestion(d.design, r.suggestion, (id) => {
          const bg = CURATED_BACKGROUNDS.find((b) => b.id === id);
          return bg ? bg.imageUrl ?? bg.gradientCss ?? null : null;
        }),
      );
      if (r.suggestion.backgroundId) d.setBackgroundMediaId(null);
      if (!d.templateId && d.templates[0]) d.setTemplateId(d.templates[0].id);
      // The built-in designer adds a line meant for the admin panel; the creator does not need it.
      setNote(`${r.suggestion.title}: ${r.suggestion.rationale.replace(/\s*\(Built-in designer[^)]*\)/, '')}`);
    } catch (err) {
      setNote(errText(err, 'No suggestion could be made just now.'));
    } finally {
      setSuggesting(false);
    }
  }

  return (
    <>
      {d.templates.length === 0 ? (
        <p className={`${CARD} mb-1 px-4 py-3 text-[15px] leading-relaxed text-[#D5E2DE]`}>No video templates are set up yet. You can still design your video with the Text, Background, Elements and Motion tabs.</p>
      ) : (
        <Pills label="Template kind" value={cat} onChange={setCat} items={cats.map((c) => [c, catName(c)] as [string, string])} />
      )}
      <div className="grid grid-cols-2 gap-2.5">
        {shown.map((t) => {
          const on = t.id === d.templateId;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                d.setTemplateId(t.id);
                d.change({ ...templateDesign(t), presetBackgroundUrl: null });
              }}
              className={`relative h-[168px] overflow-hidden rounded-2xl border-2 text-start ${on ? 'border-[#86EFAC] shadow-[0_0_16px_var(--ap-glow)]' : 'border-[#B8923F]/60'}`}
            >
              <TemplateThumb template={t} badgeAt="top-2 left-2" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-2.5 pb-2 pt-8">
                <span className="block truncate text-[15px] font-semibold text-white">{t.name}</span>
                <span className="text-[12.5px] tabular-nums text-[#D5E2DE]">{t.aspectRatio}</span>
              </span>
              {on && (
                <span className="absolute end-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#22C55E] text-white">
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <section className={`${GOLD_CARD} mt-3 px-4 py-3`} aria-label="Design suggestion">
        <h2 className="mb-1 flex items-center gap-2 text-[17px] font-bold text-white">
          <Wand2 className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> Suggest a design
        </h2>
        <p className="text-[14.5px] leading-snug text-[#D5E2DE]">Colours, font, frame and background picked for your surah. You can change any of it afterwards.</p>
        {note && <p className="mt-2 rounded-xl bg-white/5 px-3 py-2 text-[14.5px] leading-snug text-white">{note}</p>}
        <button type="button" disabled={suggesting} onClick={() => void suggest()} className={`mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-full border text-[15.5px] font-semibold text-white ${ON}`}>
          {suggesting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-5 w-5" aria-hidden="true" />} {note ? 'Suggest another' : 'Suggest'}
        </button>
      </section>
    </>
  );
}

function TextTab({ d, accessToken }: { d: D; accessToken: string }) {
  const typo = { ...TYPO_DEFAULT, ...(d.design.typography ?? {}) };
  const setTypo = (patch: Partial<typeof typo>) => d.change({ typography: { ...typo, ...patch } });
  // A font sample from the project's own first words (from our verified Quran text).
  const sample = d.ayahs[0]?.words.slice(0, 2).map((w) => w.tokenCanonical).join(' ') || 'أ ب ت';
  void accessToken;
  return (
    <>
      <Preview d={d} accessToken={accessToken} height="h-[330px]" />
      <Heading>Arabic Font</Heading>
      <div className="grid grid-cols-3 gap-2">
        {ARABIC_FONTS.map((f) => {
          const on = typo.arabicFontFamily === f.family;
          return (
            <button key={f.family} type="button" aria-pressed={on} onClick={() => setTypo({ arabicFontFamily: f.family })} className={`flex min-h-[76px] flex-col items-center justify-center gap-0.5 rounded-2xl border px-1 py-1.5 ${on ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
              <span dir="rtl" lang="ar" className="max-w-full truncate text-[21px] leading-snug text-white" style={{ fontFamily: `'${f.family}'` }}>
                {sample}
              </span>
              <span className="max-w-full truncate text-[12px] text-[#D5E2DE]">{f.label.replace(/ \(.*\)$/, '')}</span>
            </button>
          );
        })}
      </div>

      <Heading>Text Style</Heading>
      <div className="grid grid-cols-3 gap-2">
        {TEXT_STYLE_PRESETS.map((p) => {
          const on = (typo.arabicStylePreset ?? 'classic') === p.id;
          return (
            <button key={p.id} type="button" aria-pressed={on} onClick={() => setTypo({ arabicStylePreset: p.id, translationStylePreset: p.id })} className={`flex h-12 items-center justify-center rounded-xl border px-1 text-[13.5px] font-semibold text-white ${on ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
              {p.label}
            </button>
          );
        })}
      </div>

      <section className={`${GOLD_CARD} mt-4 px-4 py-1`} aria-label="Text settings">
        <Line label={`Arabic size ${typo.arabicFontSize}`}>
          <input type="range" min={14} max={60} value={typo.arabicFontSize} onChange={(e) => setTypo({ arabicFontSize: Number(e.target.value) })} aria-label="Arabic size" className="w-[48%] accent-[#22C55E]" />
        </Line>
        <Line label={`Translation size ${typo.translationFontSize}`}>
          <input type="range" min={8} max={30} value={typo.translationFontSize} onChange={(e) => setTypo({ translationFontSize: Number(e.target.value) })} aria-label="Translation size" className="w-[48%] accent-[#22C55E]" />
        </Line>
        <Line label="Show translation">
          <Toggle on={d.showTranslation} onChange={d.setShowTranslation} label="Show translation" />
        </Line>
        <Line label="Ayah number">
          <Toggle on={d.design.showAyahNumber} onChange={(v) => d.change({ showAyahNumber: v })} label="Ayah number" />
        </Line>
        <Line label="Word highlight">
          <Toggle on={d.design.autoWordHighlight} onChange={(v) => d.change({ autoWordHighlight: v })} label="Word highlight" />
        </Line>
      </section>

      <Heading>Arabic Colour</Heading>
      <Swatches value={typo.arabicColor} onChange={(c) => setTypo({ arabicColor: c })} label="Arabic colour" />
      <Heading>Highlight</Heading>
      <Pills label="Highlight effect" value={d.design.highlightEffect} onChange={(k) => d.change({ highlightEffect: k })} items={HIGHLIGHT_EFFECTS.map((h) => [h.id, h.label] as [ProjectDesignConfig['highlightEffect'], string])} />
      <Swatches value={typo.highlightColor} onChange={(c) => setTypo({ highlightColor: c })} label="Highlight colour" />
    </>
  );
}

function Swatches({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-8 gap-2">
      {SWATCHES.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={value.toLowerCase() === c.toLowerCase()} aria-label={c} onClick={() => onChange(c)} className={`aspect-square rounded-full border-2 ${value.toLowerCase() === c.toLowerCase() ? 'border-[#86EFAC] ring-2 ring-[#86EFAC]/50' : 'border-white/30'}`} style={{ background: c }} />
      ))}
    </div>
  );
}

function BackgroundTab({ d, accessToken }: { d: D; accessToken: string }) {
  const tplVideo = templateVideo(d.templates.find((t) => t.id === d.templateId) ?? null);
  const tplStill = templateImage(d.templates.find((t) => t.id === d.templateId) ?? null);
  const showsVideo = isVideoUrl(d.design.presetBackgroundUrl) || (!d.design.presetBackgroundUrl && !d.backgroundMediaId && Boolean(tplVideo));
  const [kind, setKindState] = useState<'images' | 'videos' | 'colours' | 'mine'>(showsVideo ? 'videos' : 'images');
  const setKind = (k: 'images' | 'videos' | 'colours' | 'mine') => {
    setKindState(k);
    // A video template: Pictures shows its still picture, Videos goes back to its own video.
    if (k === 'images' && showsVideo && tplVideo) d.change({ presetBackgroundUrl: tplStill });
    if (k === 'videos' && tplVideo && !isVideoUrl(d.design.presetBackgroundUrl) && !d.backgroundMediaId) d.change({ presetBackgroundUrl: null });
  };
  const [media, setMedia] = useState<MediaAssetItem[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadMedia = useCallback(() => {
    api
      .listMedia(accessToken)
      .then((r) => {
        const list = r.media.filter((m) => m.assetType !== 'audio' && m.status !== 'deleted');
        setMedia(list);
        for (const m of list.filter((x) => x.assetType === 'image').slice(0, 12)) {
          api
            .getMediaStreamUrl(accessToken, m.id)
            .then((s) => setThumbs((t) => ({ ...t, [m.id]: s.streamUrl })))
            .catch(() => undefined);
        }
      })
      .catch(() => setMedia([]));
  }, [accessToken]);
  useEffect(() => {
    if (kind === 'mine' && media === null) loadMedia();
  }, [kind, media, loadMedia]);

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const isVideo = file.type.startsWith('video/');
      const intent = await api.requestMediaUploadIntent(accessToken, { fileName: file.name, mimeType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'), sizeBytes: file.size, assetType: isVideo ? 'video' : 'image' });
      await api.uploadFileDirectToR2(intent.presignedPutUrl, file);
      await api.completeMediaUpload(accessToken, intent.mediaId);
      d.setBackgroundMediaId(intent.mediaId);
      setMedia(null);
      loadMedia();
    } catch (err) {
      setError(errText(err, 'The file could not be uploaded.'));
    } finally {
      setUploading(false);
    }
  }

  const pictures = [...CURATED_BACKGROUNDS.filter((b) => b.imageUrl), ...VIDEO_STILLS];
  const colours = CURATED_BACKGROUNDS.filter((b) => b.gradientCss);
  const pick = (value: string) => {
    d.setBackgroundMediaId(null);
    d.change({ presetBackgroundUrl: value });
  };
  const current = d.design.presetBackgroundUrl;

  return (
    <>
      <Tiles
        label="Background kind"
        cols={4}
        value={kind}
        onChange={setKind}
        items={[
          ['images', 'Pictures', ImageIcon],
          ['videos', 'Videos', Film],
          ['colours', 'Colours', Sparkles],
          ['mine', 'My Media', Upload],
        ]}
      />
      {kind === 'images' && (
        <div className="grid grid-cols-2 gap-2.5">
          {pictures.map((b) => {
            const on = !d.backgroundMediaId && current === b.imageUrl;
            return (
              <button key={b.id} type="button" aria-pressed={on} onClick={() => pick(b.imageUrl!)} className={`relative h-[140px] overflow-hidden rounded-2xl border-2 ${on ? 'border-[#86EFAC]' : 'border-[#B8923F]/60'}`}>
                <img src={b.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/85 to-transparent px-2 pb-1.5 pt-6 text-start text-[13.5px] font-semibold text-white">{b.name}</span>
                {on && <Check className="absolute end-2 top-2 h-7 w-7 rounded-full bg-[#22C55E] p-1 text-white" strokeWidth={3} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
      {kind === 'videos' && <BackgroundVideoPicker selected={d.backgroundMediaId ? null : current} onPick={pick} gridClass="grid grid-cols-2 gap-2.5" />}
      {kind === 'colours' && (
        <div className="grid grid-cols-3 gap-2.5">
          {colours.map((b) => {
            const on = !d.backgroundMediaId && current === b.gradientCss;
            return (
              <button key={b.id} type="button" aria-pressed={on} onClick={() => pick(b.gradientCss!)} className={`flex h-[96px] items-end overflow-hidden rounded-2xl border-2 p-1.5 ${on ? 'border-[#86EFAC]' : 'border-white/20'}`} style={{ background: b.gradientCss }}>
                <span className="w-full truncate rounded-md bg-black/45 px-1 text-[12px] text-white">{b.name}</span>
              </button>
            );
          })}
        </div>
      )}
      {kind === 'mine' && (
        <>
          <input ref={fileRef} type="file" accept="image/*,video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
          <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className={`mb-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border text-[15.5px] font-semibold text-white ${ON}`}>
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Upload className="h-5 w-5" aria-hidden="true" />} Upload Your Media
          </button>
          <ErrorNote>{error}</ErrorNote>
          {media === null ? (
            <Loading />
          ) : media.length === 0 ? (
            <p className="py-4 text-center text-[15px] text-[#C3D4CE]">Pictures and videos you upload appear here.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {media.map((m) => {
                const on = d.backgroundMediaId === m.id;
                return (
                  <button key={m.id} type="button" aria-pressed={on} onClick={() => d.setBackgroundMediaId(m.id)} className={`relative flex h-[96px] items-center justify-center overflow-hidden rounded-xl border-2 bg-black/30 ${on ? 'border-[#86EFAC]' : 'border-white/15'}`}>
                    {thumbs[m.id] ? <img src={thumbs[m.id]} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <Film className="h-7 w-7 text-[#FACC15]" aria-hidden="true" />}
                    <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 text-[11.5px] text-white">{m.fileName ?? m.assetType}</span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}

const ELEMENT_GROUPS: Array<[LibraryElement['category'], string]> = [
  ['ornament', 'Islamic Ornaments'],
  ['frame', 'Frames'],
  ['divider', 'Dividers'],
  ['sticker', 'Stickers'],
];

function ElementsTab({ d }: { d: D }) {
  const layout = { ...LAYOUT_DEFAULT, ...(d.design.layout ?? {}) };
  const els = d.design.elements ?? [];
  const add = (item: LibraryElement) => {
    const el = {
      id: `el-library-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      type: 'library' as const,
      assetKey: item.key,
      label: item.label,
      enabled: true,
      xPct: 50,
      yPct: item.category === 'divider' ? 62 : item.category === 'frame' ? 50 : 22,
      scale: 1,
      opacity: 1,
      color: '#D4AF6A',
    };
    d.change({ elements: [...els, el] });
  };
  return (
    <>
      <Heading>Video Frame</Heading>
      <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {FRAMES.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={layout.frameBorder === k} onClick={() => d.change({ layout: { ...layout, frameBorder: k } })} className={`flex h-11 shrink-0 items-center rounded-full border px-3.5 text-[14px] font-semibold text-white ${layout.frameBorder === k ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
            {label}
          </button>
        ))}
      </div>
      {ELEMENT_GROUPS.map(([cat, title]) => {
        const items = ELEMENT_LIBRARY.filter((e) => e.category === cat).slice(0, 12);
        if (!items.length) return null;
        return (
          <section key={cat} aria-label={title}>
            <Heading>{title}</Heading>
            <div className="grid grid-cols-4 gap-2">
              {items.map((e) => (
                <button key={e.key} type="button" onClick={() => add(e)} aria-label={`Add ${e.label}`} className={`${CARD} flex h-[74px] flex-col items-center justify-center gap-1 px-1 active:brightness-125`}>
                  <svg viewBox={`0 0 100 ${Math.max(8, Math.round(100 * e.aspect))}`} className="h-9 w-12 text-[#E9C46A]" aria-hidden="true" dangerouslySetInnerHTML={{ __html: e.svg }} />
                  <span className="max-w-full truncate text-[11.5px] text-[#D5E2DE]">{e.label}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {els.length > 0 && (
        <section className={`${GOLD_CARD} mt-4 px-4 py-1`} aria-label="Added to the video">
          <h2 className="border-b border-white/10 py-2.5 text-[17px] font-bold text-white">On the video ({els.length})</h2>
          {els.map((el) => {
            const name = getLibraryElement(el.assetKey)?.label ?? el.label.replace(/^AI:\s*/, '');
            return (
            <Line key={el.id} label={name}>
              <button type="button" onClick={() => d.change({ elements: els.filter((x) => x.id !== el.id) })} aria-label={`Remove ${name}`} className="flex h-10 w-10 items-center justify-center rounded-full text-[#FCA5A5] active:bg-white/10">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </button>
            </Line>
            );
          })}
        </section>
      )}
    </>
  );
}

function MotionTab({ d }: { d: D }) {
  const layout = { ...LAYOUT_DEFAULT, ...(d.design.layout ?? {}) };
  const grid = 'grid grid-cols-3 gap-2';
  const chip = (on: boolean) => `flex h-12 items-center justify-center rounded-xl border px-1 text-[13.5px] font-semibold text-white ${on ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`;
  return (
    <>
      <Heading>Text Animation</Heading>
      <div className={grid}>
        {ANIMATION_PRESETS.map((a) => (
          <button key={a.id} type="button" aria-pressed={(d.design.textAnimIn ?? 'fade') === a.id} onClick={() => d.change({ textAnimIn: a.id })} className={chip((d.design.textAnimIn ?? 'fade') === a.id)}>
            {a.label}
          </button>
        ))}
      </div>
      <Heading>Ayah Transitions</Heading>
      <div className={grid}>
        {TRANSITION_PRESETS.map((t) => (
          <button key={t.id} type="button" aria-pressed={(d.design.transition ?? 'crossfade') === t.id} onClick={() => d.change({ transition: t.id })} className={chip((d.design.transition ?? 'crossfade') === t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <Heading>Colour Look</Heading>
      <div className={grid}>
        {FILTER_PRESETS.map((f) => (
          <button key={f.id} type="button" aria-pressed={(d.design.filter ?? 'none') === f.id} onClick={() => d.change({ filter: f.id })} className={chip((d.design.filter ?? 'none') === f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <section className={`${GOLD_CARD} mt-4 px-4 py-1`} aria-label="Effects">
        <Line label="Slow zoom on background">
          <Toggle on={layout.kenBurnsZoom} onChange={(v) => d.change({ layout: { ...layout, kenBurnsZoom: v } })} label="Slow zoom on background" />
        </Line>
        <Line label="Floating light particles">
          <Toggle on={d.design.particlesEnabled === true} onChange={(v) => d.change({ particlesEnabled: v })} label="Floating light particles" />
        </Line>
        <Line label={`Dark edges ${layout.vignetteIntensity}%`}>
          <input type="range" min={0} max={100} value={layout.vignetteIntensity} onChange={(e) => d.change({ layout: { ...layout, vignetteIntensity: Number(e.target.value) } })} aria-label="Dark edges" className="w-[44%] accent-[#22C55E]" />
        </Line>
        <Line label={`Background blur ${layout.backgroundBlur}`}>
          <input type="range" min={0} max={20} value={layout.backgroundBlur} onChange={(e) => d.change({ layout: { ...layout, backgroundBlur: Number(e.target.value) } })} aria-label="Background blur" className="w-[44%] accent-[#22C55E]" />
        </Line>
      </section>
    </>
  );
}

/* ───────────── 99 · Video design studio (editor) ───────────── */

export function PhoneStudioEditor({ accessToken }: Props) {
  const navigate = useNavigate();
  const projectId = useProjectId();
  const d = useDesign(accessToken, projectId);

  useEffect(() => {
    if (!projectId) navigate('/app/studio/new', { replace: true });
  }, [navigate, projectId]);

  const pid = encodeURIComponent(projectId ?? '');
  const design = (tab: Tab) => `/app/studio/design?projectId=${pid}&tab=${tab}`;
  const tools: Array<[string, string, typeof Type]> = [
    [design('templates'), 'Template', LayoutTemplate],
    [design('text'), 'Text', Type],
    [design('background'), 'Background', ImageIcon],
    [design('elements'), 'Elements', Shapes],
    [design('motion'), 'Effects', Film],
    [`/app/studio/quran?projectId=${pid}`, 'Quran', BookOpen],
    [`/app/studio/audio?projectId=${pid}`, 'Reciter', Mic],
    [`/app/studio/sync?projectId=${pid}`, 'Sync', AudioLines],
  ];
  const s = d.project?.settings;

  return (
    <StudioScreen title={d.project?.title ?? 'Video Design Studio'} sub="Edit your Quran video" back="/app/studio" right={<SaveNote s={d.saving} />}>
      <ErrorNote>{d.error}</ErrorNote>
      {!d.ready ? (
        !d.error && <Loading />
      ) : (
        <>
          {s && (
            <p className="mb-2 flex items-center justify-center gap-3 text-[13.5px] tabular-nums text-[#D5E2DE]">
              <span>{s.aspectRatio}</span>·<span>{s.resolution}</span>·<span>{s.fps} FPS</span>
              {d.reciterName && (
                <>
                  ·<span className="truncate">{d.reciterName}</span>
                </>
              )}
            </p>
          )}
          <Preview d={d} accessToken={accessToken} />
          <div className="grid grid-cols-4 gap-2">
            {tools.map(([to, label, Icon]) => (
              <Link key={label} to={to} className={`${CARD} flex h-[70px] flex-col items-center justify-center gap-1 text-[13px] text-white active:brightness-125`}>
                <Icon className="h-6 w-6 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
                {label}
              </Link>
            ))}
          </div>
          <div className="mt-4">
            <Link to={`/app/studio/export?projectId=${pid}`} className={GOLD}>
              <Clapperboard className="h-5 w-5" aria-hidden="true" /> Render & Export <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
          <FullTool to={`/app/studio/editor?projectId=${projectId}`}>Timeline and layers: open the full editor</FullTool>
        </>
      )}
    </StudioScreen>
  );
}

export { Preview, useDesign };
