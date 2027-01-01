/** The tools of the phone editor. Every change shows at once in the video and can be undone. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDownToLine, ArrowUpToLine, Check, Copy, Film, Loader2, Pencil, Plus, RefreshCw, Scissors, SkipBack, SkipForward, Sparkles, Trash2 } from 'lucide-react';
import { ANIMATION_PRESETS, ARABIC_FONTS, ELEMENT_LIBRARY, FILTER_PRESETS, FONT_CATALOG, HIGHLIGHT_EFFECTS, LOOK_PRESETS, TEXT_STYLE_PRESETS, TRANSITION_PRESETS, TRANSLATION_FONTS, type LookPreset } from '@quran-reels/scene';
import type { DesignElementItem, EditorClip, MediaAssetItem, ProjectDesignConfig, ProjectSetupSettings, TranslationItem } from '@quran-reels/shared-types';
import { api } from '../../../services/api.ts';
import { deleteElement, duplicateElement, moveLayer } from '../../scene/designLayers.ts';
import { applyAiSuggestion, applyLayoutPreset, applyPalette, COLOR_PALETTES, LAYOUT_PRESETS } from '../../studio-design/designPresets.ts';
import { BACKGROUND_VIDEOS } from '../../studio-design/backgroundVideos.ts';
import { VideoCredit, VIDEO_STILLS } from '../../studio-design/BackgroundVideoPicker.tsx';
import { CURATED_BACKGROUNDS } from '../../studio-design/templateVisuals.ts';
import { templateDesign, templateThumb } from '../../studio-design/templateDefaults.ts';
import { catName, errText } from '../kit.tsx';
import { Chips, Colours, Slider, Switch, Tabs } from './controls.tsx';
import { AyahPicker, BTN, MAIN_BTN, ON_BTN, type Range } from './Pickers.tsx';
import { TypeSheet } from './stage.tsx';
import type { Player } from './player.ts';
import { addClip, endClips, setStage, startClips } from './clips.ts';
import { layoutOf, setLayout, setTypo, typoOf, type Layout } from './design.ts';
import { newId, type Uploaded } from './media.ts';
import { STICKERS } from './stickers.ts';
import { applyStyle, coverOf, STYLES, stylePatch } from './styles.ts';
import { LINK_LOOKS, MediaGrid, qrFields, StagePanel } from './ToolPanels.tsx';
import { moveWordEdge } from './Timeline.tsx';
import type { Editor } from './useEditor.ts';

const FRAMES: Array<[Layout['frameBorder'], string]> = [
  ['none', 'None'],
  ['gold-thin', 'Gold Thin'],
  ['islamic-arch', 'Islamic Arch'],
  ['mihrab-dome', 'Mihrab'],
  ['calligraphy-arch', 'Calligraphy Arch'],
  ['arabesque-gold', 'Arabesque'],
  ['ornate-corner', 'Ornate Corner'],
  ['double-line', 'Double Line'],
  ['royal-double', 'Royal Double'],
  ['octagon-star', 'Octagon Star'],
  ['crescent-crest', 'Crescent'],
  ['classic-frame', 'Classic'],
  ['emerald-glow', 'Emerald'],
  ['glass-bezel', 'Glass'],
  ['vintage-parchment', 'Parchment'],
  ['modern-minimal', 'Minimal'],
  ['neon-teal', 'Neon Teal'],
  ['sapphire-edge', 'Sapphire'],
  ['ruby-velvet', 'Ruby'],
  ['amethyst-royal', 'Amethyst'],
  ['dotted-gold', 'Dotted Gold'],
];

const Body = ({ children }: { children: ReactNode }) => <div className="h-full overflow-y-auto overscroll-contain pe-1">{children}</div>;
const Note = ({ children }: { children: ReactNode }) => <p className="px-1 py-1 text-[12.5px] leading-snug text-white/70">{children}</p>;

/* ── Quran ── */

export function QuranPanel({ range, busy, onApply }: { range: Range | null; busy: boolean; onApply: (r: Range) => void }) {
  const [r, setR] = useState<Range | null>(range);
  const same = Boolean(r && range && r.surah === range.surah && r.from === range.from && r.to === range.to);
  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5">
      <div className="min-h-0 flex-1">
        <AyahPicker value={r} onChange={setR} />
      </div>
      {!same && r && (
        <button type="button" disabled={busy} onClick={() => onApply(r)} className={`${MAIN_BTN} h-10 shrink-0 text-[14px]`}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Use these ayahs
        </button>
      )}
    </div>
  );
}

/* ── Templates and looks ── */

function lookPatch(d: ProjectDesignConfig, look: LookPreset): Partial<ProjectDesignConfig> {
  const style = TEXT_STYLE_PRESETS.find((p) => p.id === look.textStyle);
  return {
    lookPreset: look.id,
    transition: look.transition,
    filter: look.filter,
    highlightEffect: look.highlightEffect as ProjectDesignConfig['highlightEffect'],
    layout: { ...layoutOf(d), frameBorder: look.frameBorder as Layout['frameBorder'] },
    typography: { ...typoOf(d), arabicFontFamily: look.arabicFont, translationFontFamily: look.translationFont, highlightColor: look.highlightColor, ...stylePatch('arabic', style?.id ?? 'classic') },
  };
}
export function TemplatePanel({ ed }: { ed: Editor }) {
  const [cat, setCat] = useState('Styles');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const ratio = ed.project?.settings.aspectRatio;
  const list = ed.templates.filter((t) => t.aspectRatio === ratio);
  const all = list.length ? list : ed.templates;
  const cats = ['Styles', 'All', 'Looks', ...new Set(all.map((t) => t.category))];
  async function suggest() {
    setBusy(true);
    setNote(null);
    try {
      const { suggestion } = await api.suggestDesignWithAi(ed.token, ed.projectId, { backgrounds: CURATED_BACKGROUNDS.map((b) => ({ id: b.id, name: b.name, category: b.category })), variation: Math.floor(Math.random() * 1000) });
      ed.change((s) => ({
        design: {
          ...s.design,
          ...applyAiSuggestion(s.design, suggestion, (id) => {
            const bg = CURATED_BACKGROUNDS.find((b) => b.id === id);
            return bg ? (bg.imageUrl ?? bg.gradientCss ?? null) : null;
          }),
        },
        ...(suggestion.backgroundId ? { backgroundMediaId: null } : {}),
      }));
      setNote(suggestion.title);
    } catch (err) {
      setNote(errText(err, 'No suggestion could be made just now.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs
        value={cat}
        onChange={setCat}
        items={cats.map((c) => [c, catName(c)] as const)}
        right={
          <button type="button" disabled={busy} onClick={() => void suggest()} className={`${BTN} order-first h-9 shrink-0 border-[#F2C94C]/60 px-3 text-[13px] font-semibold`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4 text-[#F2C94C]" aria-hidden="true" />} Surprise me
          </button>
        }
      />
      {note && <Note>{note}</Note>}
      <Body>
        {cat === 'Styles' ? (
          <div className="grid grid-cols-4 gap-1.5">
            {STYLES.map((st) => {
              const on = ed.snap!.design.stylePreset === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${st.label}: ${st.text}`}
                  onClick={() => setNote(applyStyle(ed, st).needsTranslation ? 'This style shows the translation as captions. Choose a translation first, under Quran text.' : null)}
                  className={`relative h-[118px] overflow-hidden rounded-xl border-2 ${on ? 'border-[#F2C94C]' : 'border-white/10'}`}
                >
                  <span className="absolute inset-0 flex flex-col">
                    {st.covers.map((c) => (
                      <img key={c} src={coverOf(c)} alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
                    ))}
                  </span>
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-1.5 pb-1.5 pt-8 text-start">
                    <span className="block truncate text-[12px] font-bold">{st.label}</span>
                    <span className="line-clamp-2 text-[10px] leading-tight text-white/85">{st.text}</span>
                  </span>
                  {on && <Check className="absolute right-1 top-1 h-5 w-5 rounded-full bg-[#F2C94C] p-0.5 text-[#1A1405]" strokeWidth={3} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        ) : cat === 'Looks' ? (
          <div className="grid grid-cols-3 gap-1.5">
            {LOOK_PRESETS.map((l) => (
              <button key={l.id} type="button" aria-pressed={ed.snap!.design.lookPreset === l.id} onClick={() => ed.design((d) => lookPatch(d, l))} className={`${ed.snap!.design.lookPreset === l.id ? ON_BTN : BTN} h-14 flex-col !gap-0 px-1`}>
                <span dir="rtl" lang="ar" className="text-[18px] leading-tight" style={{ fontFamily: `'${l.arabicFont}'`, color: l.highlightColor }}>
                  {ed.ayahs[0]?.words[0]?.tokenCanonical ?? 'أ ب ت'}
                </span>
                <span className="max-w-full truncate text-[11.5px] text-white/85">{l.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {all
              .filter((t) => cat === 'All' || t.category === cat)
              .map((t) => {
                const on = t.id === ed.snap!.templateId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => ed.change((s) => ({ templateId: t.id, backgroundMediaId: null, design: { ...s.design, lookPreset: undefined, stylePreset: undefined, clips: null, ...templateDesign(t), presetBackgroundUrl: null } }))}
                    className={`relative h-[92px] overflow-hidden rounded-xl border-2 ${on ? 'border-[#F2C94C]' : 'border-white/10'}`}
                  >
                    <img src={templateThumb(t)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    {typeof t.spec?.videoUrl === 'string' && <Film className="absolute left-1 top-1 h-4 w-4 drop-shadow" aria-label="Moving background" />}
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/90 to-transparent px-1.5 pb-1 pt-5 text-start text-[11.5px] font-semibold">{t.name}</span>
                    {on && <Check className="absolute right-1 top-1 h-5 w-5 rounded-full bg-[#F2C94C] p-0.5 text-[#1A1405]" strokeWidth={3} aria-hidden="true" />}
                  </button>
                );
              })}
          </div>
        )}
      </Body>
    </div>
  );
}

/* ── Background ── */

export function BackgroundPanel({ ed, pane, setPane, replace, onReplaced }: { ed: Editor; pane: number; setPane: (n: number) => void; /** The clip whose picture is being changed. */ replace: string | null; onReplaced: () => void }) {
  const [kind, setKind] = useState<'videos' | 'images' | 'colours' | 'mine' | 'windows'>('videos');
  const [busy, setBusy] = useState(false);
  const s = ed.snap!;
  const clips = s.design.clips ?? null;
  const current = clips || s.backgroundMediaId ? null : s.design.presetBackgroundUrl;
  const used = new Map<string, number>();
  for (const c of clips?.items ?? []) used.set(c.mediaId ?? c.url ?? '', (used.get(c.mediaId ?? c.url ?? '') ?? 0) + 1);
  const put = (x: { url?: string; mediaId?: string; kind: 'image' | 'video'; label: string }) => {
    if (replace) {
      setStage(ed, (st) => ({ items: st.items.map((c) => (c.id === replace ? { ...c, url: undefined, mediaId: undefined, trimMs: 0, ...x } : c)) }));
      onReplaced();
    } else if (clips) addClip(ed, { ...x, pane });
    else ed.change((y) => ({ backgroundMediaId: x.mediaId ?? null, design: { ...y.design, ...(x.url ? { presetBackgroundUrl: x.url } : {}) } }));
  };
  const putMine = (u: Uploaded) => u.kind !== 'audio' && put({ mediaId: u.mediaId, kind: u.kind, label: u.name });
  const mark = (key: string) => (clips ? used.has(key) : current === key);
  const tile = (on: boolean) => `relative h-[82px] overflow-hidden rounded-xl border-2 ${on ? 'border-[#F2C94C]' : 'border-white/10'}`;
  const name = 'absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/90 to-transparent px-1.5 pb-1 pt-4 text-start text-[11px] font-semibold';
  const count = (key: string) => (used.get(key) ? <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F2C94C] px-1 text-[11px] font-bold text-[#1A1405]">{used.get(key)}</span> : null);
  const chosen = BACKGROUND_VIDEOS.find((v) => v.videoUrl === current);
  const tab = kind === 'windows' && !clips ? 'videos' : kind === 'colours' && clips ? 'videos' : kind;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs
        value={tab}
        onChange={setKind}
        items={[
          ['videos', 'Videos'],
          ['images', 'Pictures'],
          ['mine', 'From phone'],
          ...(clips ? ([['windows', 'Windows & change']] as const) : ([['colours', 'Colours']] as const)),
        ]}
      />
      {replace ? (
        <Note>Choose what should be there instead.</Note>
      ) : (
        <div className="shrink-0">
          <Switch
            label={clips ? `Several clips: tap to add (${clips.items.length} now)` : 'Several clips, one after another'}
            on={Boolean(clips)}
            onChange={(v) => {
              if (!v) return endClips(ed);
              setBusy(true);
              void startClips(ed).finally(() => setBusy(false));
            }}
          />
        </div>
      )}
      <Body>
        {busy && <Loader2 className="mx-auto h-5 w-5 animate-spin" aria-hidden="true" />}
        {tab === 'videos' && (
          <>
            {chosen && <VideoCredit url={chosen.videoUrl} credit={chosen.credit} />}
            <div className="grid grid-cols-4 gap-1.5">
              {BACKGROUND_VIDEOS.map((v) => (
                <button key={v.id} type="button" aria-pressed={mark(v.videoUrl)} onClick={() => put({ url: v.videoUrl, kind: 'video', label: v.name })} className={tile(mark(v.videoUrl))}>
                  <img src={v.poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  {count(v.videoUrl)}
                  <span className={name}>{v.name}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {tab === 'images' && (
          <div className="grid grid-cols-4 gap-1.5">
            {[...CURATED_BACKGROUNDS.filter((b) => b.imageUrl), { id: 'paper', name: 'Paper', imageUrl: '/studio/paper.webp' }, ...VIDEO_STILLS].map((b) => (
              <button key={b.id} type="button" aria-pressed={mark(b.imageUrl!)} onClick={() => put({ url: b.imageUrl!, kind: 'image', label: b.name })} className={tile(mark(b.imageUrl!))}>
                <img src={b.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                {count(b.imageUrl!)}
                <span className={name}>{b.name}</span>
              </button>
            ))}
          </div>
        )}
        {tab === 'colours' && (
          <div className="grid grid-cols-5 gap-1.5">
            {CURATED_BACKGROUNDS.filter((b) => b.gradientCss).map((b) => (
              <button key={b.id} type="button" aria-pressed={current === b.gradientCss} onClick={() => put({ url: b.gradientCss!, kind: 'image', label: b.name })} className={tile(current === b.gradientCss)} style={{ background: b.gradientCss }}>
                <span className={name}>{b.name}</span>
              </button>
            ))}
          </div>
        )}
        {tab === 'mine' && <MediaGrid ed={ed} show="visual" current={clips ? null : s.backgroundMediaId} onPick={putMine} />}
        {tab === 'windows' && <StagePanel ed={ed} pane={pane} setPane={setPane} />}
      </Body>
    </div>
  );
}

/* ── Quran text, translation, ayah number ── */

export type TextTab = 'arabic' | 'translation' | 'ayahBadge' | 'layout';
export function TextPanel({ ed, tab, setTab }: { ed: Editor; tab: TextTab; setTab: (t: TextTab) => void }) {
  const d = ed.snap!.design;
  const t = typoOf(d);
  const layout = layoutOf(d);
  const [langs, setLangs] = useState<TranslationItem[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api
      .getTranslations()
      .then((r) => setLangs(r.translations))
      .catch(() => undefined);
  }, []);
  async function language(id: string) {
    setBusy(true);
    try {
      await api.updateProject(ed.token, ed.projectId, { translationId: id });
      await ed.reload();
    } catch {
      /* the old translation stays */
    } finally {
      setBusy(false);
    }
  }
  const sample = ed.ayahs[0]?.words.slice(0, 2).map((w) => w.tokenCanonical).join(' ') || 'أ ب ت';
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          ['arabic', 'Quran text'],
          ['translation', 'Translation'],
          ['ayahBadge', 'Ayah number'],
          ['layout', 'Layout & colours'],
        ]}
      />
      <Body>
        {tab === 'arabic' && (
          <>
            <Chips
              label="Show"
              value={d.textMode ?? 'ayah'}
              items={[['ayah', 'Ayah by ayah'], ['phrase', 'A few words at a time'], ['page', 'All on one page']] as const}
              onChange={(m) => ed.design({ textMode: m })}
            />
            {d.textMode === 'phrase' && <Slider label="Words at a time" value={d.phraseWords ?? 4} min={1} max={12} onChange={(v) => ed.design({ phraseWords: v }, 'pw')} />}
            <Slider label="Size" value={t.arabicFontSize} min={12} max={70} onChange={(v) => setTypo(ed, { arabicFontSize: v }, 'as')} />
            <div className="mb-1.5 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]" role="radiogroup" aria-label="Font">
              {ARABIC_FONTS.map((f) => (
                <button key={f.family} type="button" role="radio" aria-checked={t.arabicFontFamily === f.family} onClick={() => setTypo(ed, { arabicFontFamily: f.family })} className={`${t.arabicFontFamily === f.family ? ON_BTN : BTN} h-[54px] w-[104px] shrink-0 flex-col !gap-0 px-1`}>
                  <span dir="rtl" lang="ar" className="max-w-full truncate text-[18px] leading-snug" style={{ fontFamily: `'${f.family}'` }}>
                    {sample}
                  </span>
                  <span className="max-w-full truncate text-[10.5px] text-white/75">{f.label.replace(/ \(.*\)$/, '')}</span>
                </button>
              ))}
            </div>
            <Chips label="Style" value={t.arabicStylePreset ?? 'classic'} items={TEXT_STYLE_PRESETS.map((p) => [p.id, p.label] as const)} onChange={(id) => setTypo(ed, stylePatch('arabic', id))} />
            <Colours label="Colour" value={t.arabicColor} onChange={(c) => setTypo(ed, { arabicColor: c, arabicGradient: null }, 'ac')} />
            <Slider label="Line spacing" value={t.arabicLineHeight} min={1.2} max={2.8} step={0.05} onChange={(v) => setTypo(ed, { arabicLineHeight: v }, 'al')} />
            <Slider label="Outline" value={t.arabicStrokeWidth} min={0} max={4} step={0.2} onChange={(v) => setTypo(ed, { arabicStrokeWidth: v }, 'ao')} />
            <Slider label="Glow" value={t.arabicGlow ?? 0} min={0} max={40} onChange={(v) => setTypo(ed, { arabicGlow: v, arabicGlowColor: t.arabicGlowColor ?? '#D4AF6A' }, 'ag')} />
            <Slider label="Text width" value={t.arabicWidthPct ?? ed.scene?.arabic.style.widthPct ?? 86} min={30} max={100} unit="%" onChange={(v) => setTypo(ed, { arabicWidthPct: v }, 'aw')} />
            <Switch label="Shadow" on={t.arabicShadow} onChange={(v) => setTypo(ed, { arabicShadow: v })} />
          </>
        )}
        {tab === 'translation' && (
          <>
            <Switch label="Show the translation" on={ed.snap!.showTranslation} onChange={(v) => ed.change(() => ({ showTranslation: v }))} />
            <Switch label="Ayah reference at the end, like (1:7)" on={d.showReference === true} onChange={(v) => ed.design({ showReference: v })} />
            {langs.length > 0 && <Chips label={busy ? 'Changing the translation…' : 'Translation'} value={ed.project?.translationId ?? null} items={langs.map((l) => [l.id, l.name] as const)} onChange={(id) => void language(id)} />}
            <Slider label="Size" value={t.translationFontSize} min={7} max={36} onChange={(v) => setTypo(ed, { translationFontSize: v }, 'ts')} />
            <Chips label="Font" value={t.translationFontFamily ?? 'Inter'} items={TRANSLATION_FONTS.map((f) => [f.family, f.label] as const)} onChange={(f) => setTypo(ed, { translationFontFamily: f })} />
            <Chips label="Style" value={t.translationStylePreset ?? 'classic'} items={TEXT_STYLE_PRESETS.map((p) => [p.id, p.label] as const)} onChange={(id) => setTypo(ed, stylePatch('translation', id))} />
            <Colours label="Colour" value={t.translationColor} onChange={(c) => setTypo(ed, { translationColor: c, translationGradient: null }, 'tc')} />
            <Slider label="Text width" value={t.translationWidthPct ?? ed.scene?.translation.style.widthPct ?? 80} min={30} max={100} unit="%" onChange={(v) => setTypo(ed, { translationWidthPct: v }, 'tw')} />
            <Switch label="Italic" on={t.translationItalic === true} onChange={(v) => setTypo(ed, { translationItalic: v })} />
          </>
        )}
        {tab === 'ayahBadge' && (
          <>
            <Switch label="Show the ayah number" on={d.showAyahNumber !== false} onChange={(v) => ed.design({ showAyahNumber: v })} />
            <Chips label="Where" value={d.ayahNumberStyle ?? 'inline'} items={[['inline', 'At the end of the ayah'], ['badge', 'Alone, as a large sign']] as const} onChange={(v) => ed.design({ ayahNumberStyle: v, showAyahNumber: true })} />
            {d.ayahNumberStyle === 'badge' && <Slider label="Size" value={layout.ayahBadgeScale ?? 1} min={0.4} max={3} step={0.05} onChange={(v) => setLayout(ed, { ayahBadgeScale: v }, 'bs')} />}
            <Colours label="Colour" value={t.ayahBadgeColor ?? t.highlightColor} onChange={(c) => setTypo(ed, { ayahBadgeColor: c, ayahBadgeTextColor: c }, 'bc')} />
          </>
        )}
        {tab === 'layout' && (
          <>
            <Switch
              label="Text and translation together in one card"
              on={layout.textBlock === 'card'}
              onChange={(v) => ed.design((x) => ({ layout: { ...layoutOf(x), textBlock: v ? 'card' : 'apart', ...(v ? { arabicY: 50 } : { arabicY: 46, translationY: 70 }) }, typography: { ...typoOf(x), arabicPanel: v ? { color: '#101418', opacity: 0.6, radius: 14, padding: 12 } : null } }))}
            />
            {(t.arabicPanel || layout.textBlock === 'card') && <Slider label="Card darkness" value={Math.round((t.arabicPanel?.opacity ?? 0) * 100)} min={0} max={100} unit="%" onChange={(v) => setTypo(ed, { arabicPanel: v ? { color: '#101418', radius: 14, padding: 12, ...(t.arabicPanel ?? {}), opacity: v / 100 } : null }, 'po')} />}
            <Chips label="Where the texts stand" value={null as string | null} items={LAYOUT_PRESETS.map((p) => [p.id, p.label] as const)} onChange={(id) => ed.design((x) => applyLayoutPreset({ ...x, layout: layoutOf(x), typography: typoOf(x) }, id!))} />
            <p className="mb-1 text-[12.5px] text-white/70">Colours together</p>
            <div className="grid grid-cols-4 gap-1.5">
              {COLOR_PALETTES.map((p) => (
                <button key={p.id} type="button" onClick={() => ed.design((x) => applyPalette({ ...x, layout: layoutOf(x), typography: typoOf(x) }, p.id))} className={`${BTN} h-12 flex-col !gap-1`}>
                  <span className="flex gap-1">
                    {[p.arabic, p.translation, p.highlight].map((c, i) => (
                      <span key={i} className="h-4 w-4 rounded-full border border-white/20" style={{ background: c }} />
                    ))}
                  </span>
                  <span className="max-w-full truncate px-1 text-[11px]">{p.label}</span>
                </button>
              ))}
            </div>
            <Switch label="Show safe area for Reels and TikTok" on={layout.safeZoneGuides} onChange={(v) => setLayout(ed, { safeZoneGuides: v })} />
          </>
        )}
      </Body>
    </div>
  );
}

/* ── Word highlight ── */

export function HighlightPanel({ ed }: { ed: Editor }) {
  const d = ed.snap!.design;
  const t = typoOf(d);
  return (
    <Body>
      <Switch label="Light up each word with the voice" on={d.autoWordHighlight !== false} onChange={(v) => ed.design({ autoWordHighlight: v })} />
      <Chips label="Effect" value={d.highlightEffect as string} items={HIGHLIGHT_EFFECTS.map((h) => [h.id as string, h.label] as const)} onChange={(id) => ed.design({ highlightEffect: id as ProjectDesignConfig['highlightEffect'], autoWordHighlight: true })} />
      <Colours label="Colour" value={t.highlightColor} onChange={(c) => setTypo(ed, { highlightColor: c }, 'hc')} />
      <Switch label="A hand points at each word" on={d.pointer === true} onChange={(v) => ed.design({ pointer: v })} />
      <Slider label="Timing" value={d.highlightOffsetMs ?? 0} min={-500} max={500} step={10} unit="ms" onChange={(v) => ed.design({ highlightOffsetMs: v }, 'ho')} />
      <Note>Timing moves the light of all words earlier (left) or later (right). Single words are corrected with Sync.</Note>
    </Body>
  );
}

/* ── Elements, frames, own texts ── */

const GROUPS = [
  ['ornament', 'Ornaments'],
  ['divider', 'Dividers'],
  ['frame', 'Frames'],
  ['sticker', 'Stickers'],
  ['shape', 'Shapes'],
  ['icon', 'Icons'],
] as const;
export function ElementsPanel({ ed, onSelect }: { ed: Editor; onSelect: (id: string) => void }) {
  const [tab, setTab] = useState<(typeof GROUPS)[number][0] | 'emoji' | 'info'>('emoji');
  const [typing, setTyping] = useState(false);
  const mark = ed.snap!.design.branding?.watermarkText ?? '';
  const add = (el: Omit<DesignElementItem, 'id' | 'enabled' | 'xPct' | 'scale' | 'opacity' | 'color'>) => {
    const id = newId('el');
    ed.design((d) => ({ elements: [...(d.elements ?? []), { id, enabled: true, xPct: 50, scale: 1, opacity: 1, color: '#D4AF6A', ...el }] }));
    onSelect(`el:${id}`);
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs value={tab} onChange={setTab} items={[['emoji', 'Emoji'], ['info', 'Names & info'], ...GROUPS] as Array<readonly [(typeof GROUPS)[number][0] | 'emoji' | 'info', string]>} />
      <Body>
        {tab === 'emoji' ? (
          <div className="grid grid-cols-7 gap-1.5">
            {STICKERS.map((x) => (
              <button key={x.id} type="button" aria-label={`Add ${x.label}`} onClick={() => add({ type: 'media', label: x.label, yPct: 26, url: x.url, mediaKind: 'image', aspect: 1, baseWidth: 46 })} className={`${BTN} h-[50px]`}>
                <img src={x.url} alt="" loading="lazy" className="h-8 w-8" />
              </button>
            ))}
          </div>
        ) : tab === 'info' ? (
          <>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['surah_header', 'Surah name', 12],
                ['bismillah_banner', 'Bismillah', 12],
                ['reciter_badge', 'Reciter name', 88],
                ['progress_bar', 'Progress line', 94],
                ['waveform_viz', 'Sound waves', 86],
                ['gold_divider', 'Gold divider', 60],
              ] as const
            ).map(([type, label, yPct]) => (
              <button key={type} type="button" onClick={() => add({ type, label, yPct })} className={`${BTN} h-12 text-[13px]`}>
                <Plus className="h-4 w-4 text-[#F2C94C]" aria-hidden="true" /> {label}
              </button>
            ))}
            <button type="button" onClick={() => add({ type: 'surah_header', variant: 'title', label: 'Title', yPct: 13 })} className={`${BTN} h-12 text-[13px]`}>
              <Plus className="h-4 w-4 text-[#F2C94C]" aria-hidden="true" /> Surah title
            </button>
          </div>
          <div className="flex h-12 items-center gap-2.5">
            <span className="min-w-0 flex-1 truncate text-[13px] text-white/85">Your name on the video</span>
            <button type="button" onClick={() => setTyping(true)} className={`${BTN} h-9 max-w-[60%] px-3 text-[13px]`}>
              <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className="truncate">{mark || 'Add'}</span>
            </button>
          </div>
          {typing && (
            <TypeSheet
              title="Your name or @channel"
              value={mark}
              maxLength={64}
              onClose={() => setTyping(false)}
              onDone={(v) => {
                ed.design((x) => ({ branding: { watermarkPosition: 'bottom-center', showChannelBadge: false, ...(x.branding ?? {}), watermarkText: v.trim() } }));
                setTyping(false);
              }}
            />
          )}
          </>
        ) : (
          <div className="grid grid-cols-6 gap-1.5">
            {ELEMENT_LIBRARY.filter((e) => e.category === tab).map((e) => (
              <button key={e.key} type="button" aria-label={`Add ${e.label}`} onClick={() => add({ type: 'library', assetKey: e.key, label: e.label.slice(0, 80), yPct: tab === 'divider' ? 60 : tab === 'frame' ? 50 : 24 })} className={`${BTN} h-[58px]`}>
                <svg viewBox={`0 0 100 ${Math.max(8, Math.round(100 * e.aspect))}`} className="h-9 w-11 text-[#E9C46A]" aria-hidden="true" dangerouslySetInnerHTML={{ __html: e.svg }} />
              </button>
            ))}
          </div>
        )}
      </Body>
    </div>
  );
}

export function FramePanel({ ed }: { ed: Editor }) {
  const layout = layoutOf(ed.snap!.design);
  const on = layout.frameBorder !== 'none';
  return (
    <Body>
      <Switch label="Border line around the video" on={on} onChange={(v) => setLayout(ed, { frameBorder: v ? 'gold-thin' : 'none' })} />
      {on ? (
        <>
          <div className="mb-1.5 grid grid-cols-4 gap-1.5">
            {FRAMES.filter(([k]) => k !== 'none').map(([k, label]) => (
              <button key={k} type="button" aria-pressed={layout.frameBorder === k} onClick={() => setLayout(ed, { frameBorder: k })} className={`${layout.frameBorder === k ? ON_BTN : BTN} h-10 px-1 text-[12px]`}>
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
          <Colours label="Colour" value={layout.frameColor ?? '#D4AF6A'} onChange={(c) => setLayout(ed, { frameColor: c }, 'fc')} />
          <Slider label="Distance" value={layout.frameInset ?? 9} min={0} max={40} onChange={(v) => setLayout(ed, { frameInset: v }, 'fi')} />
        </>
      ) : (
        <Note>The video has no border line.</Note>
      )}
    </Body>
  );
}

export function addText(ed: Editor, text: string, player: Player): string | null {
  const track = ed.tracks.find((t) => t.trackType === 'decorative_elements') ?? ed.tracks[0];
  if (!track) return null;
  const id = crypto.randomUUID();
  const startMs = Math.round(Math.max(0, Math.min(ed.durationMs - 1000, player.time())));
  const endMs = Math.round(Math.min(ed.durationMs, startMs + 5000));
  const clip: EditorClip = { id, projectId: ed.projectId, trackId: track.id, label: text.slice(0, 60), assetId: null, startMs, endMs, sourceStartMs: 0, sourceEndMs: endMs - startMs, properties: { customText: text, xPct: 50, yPct: 84, fontSize: 18, fontFamily: 'Inter', fontWeight: 700, color: '#FFFFFF', shadow: true, animIn: 'fade', animOut: 'fade' } };
  ed.change((s) => ({ clips: [...s.clips, clip] }));
  return `clip:${id}`;
}

/** The selected text or element: look, time, order, copy, delete. */
export function LayerPanel({ ed, id, onSelect, onCut }: { ed: Editor; id: string; onSelect: (id: string | null) => void; onCut: (elementId: string) => void }) {
  const [typing, setTyping] = useState(false);
  const isClip = id.startsWith('clip:');
  const clip = isClip ? ed.textClips.find((c) => `clip:${c.id}` === id) : undefined;
  const el = isClip ? undefined : (ed.snap!.design.elements ?? []).find((e) => `el:${e.id}` === id);
  if (!clip && !el) return null;
  const p = clip?.properties ?? {};
  const setClip = (patch: Record<string, unknown>, key = '') => ed.change((s) => ({ clips: s.clips.map((c) => (c.id === clip!.id ? { ...c, label: typeof patch.customText === 'string' ? patch.customText.slice(0, 60) : c.label, properties: { ...c.properties, ...patch } } : c)) }), key);
  const setEl = (patch: Partial<DesignElementItem>, key = '') => ed.design((d) => ({ elements: (d.elements ?? []).map((e) => (e.id === el!.id ? { ...e, ...patch } : e)) }), key);
  const clipIds = ed.textClips.map((c) => c.id);
  const num = (k: string, or: number) => (typeof p[k] === 'number' ? (p[k] as number) : or);
  const remove = () => {
    onSelect(null);
    if (clip) ed.change((s) => ({ clips: s.clips.filter((c) => c.id !== clip.id) }));
    else ed.design((d) => deleteElement(d, id));
  };
  const copy = () => {
    if (clip) {
      const c = { ...clip, id: crypto.randomUUID(), properties: { ...clip.properties, yPct: Math.min(110, num('yPct', 84) - 8) } };
      ed.change((s) => ({ clips: [...s.clips, c] }));
      onSelect(`clip:${c.id}`);
    } else {
      const r = duplicateElement(ed.snap!.design, id);
      ed.design(r.patch);
      if (r.newId) onSelect(r.newId);
    }
  };
  const timed = el ? el.startMs != null || el.endMs != null : true;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-1.5 flex shrink-0 gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {(clip || el?.type === 'link') && (
          <button type="button" onClick={() => setTyping(true)} className={`${BTN} h-9 shrink-0 px-3 text-[13px] font-semibold`}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> {clip ? 'Edit text' : 'Change'}
          </button>
        )}
        {el?.type === 'media' && el.mediaKind === 'image' && el.mediaId && (
          <button type="button" onClick={() => onCut(el.id)} className={`${BTN} h-9 shrink-0 px-3 text-[13px] font-semibold`}>
            <Scissors className="h-4 w-4" aria-hidden="true" /> Cut out
          </button>
        )}
        {(
          [
            [copy, Copy, 'Copy'],
            [() => ed.design((d) => moveLayer(d, clipIds, id, 'forward')), ArrowUpToLine, 'Forward'],
            [() => ed.design((d) => moveLayer(d, clipIds, id, 'backward')), ArrowDownToLine, 'Back'],
            [remove, Trash2, 'Delete'],
          ] as const
        ).map(([fn, Icon, label]) => (
          <button key={label} type="button" onClick={fn} className={`${BTN} h-9 shrink-0 px-3 text-[13px] font-semibold ${label === 'Delete' ? '!text-[#FCA5A5]' : ''}`}>
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      <Body>
        {clip ? (
          <>
            <Slider label="Size" value={num('fontSize', 16)} min={6} max={80} onChange={(v) => setClip({ fontSize: v }, 'cs')} />
            <Chips label="Font" value={String(p.fontFamily ?? 'Inter')} items={FONT_CATALOG.map((f) => [f.family, f.label] as const)} onChange={(f) => setClip({ fontFamily: f })} />
            <Chips
              label="Style"
              value={String(p.stylePreset ?? '')}
              items={TEXT_STYLE_PRESETS.map((x) => [x.id, x.label] as const)}
              onChange={(sid) => {
                const x = TEXT_STYLE_PRESETS.find((y) => y.id === sid)!;
                setClip({ stylePreset: sid, ...(x.color ? { color: x.color } : {}), strokeWidth: x.strokeWidth ?? 0, strokeColor: x.strokeColor, shadow: x.shadow ?? true, glow: x.glow ?? 0, glowColor: x.glowColor, gradient: x.gradient ?? null, panel: x.panel ?? null });
              }}
            />
            <Colours label="Colour" value={String(p.color ?? '#F5F1E8')} onChange={(c) => setClip({ color: c, gradient: null }, 'cc')} />
            <Chips label="Comes in with" value={String(p.animIn ?? 'fade')} items={ANIMATION_PRESETS.map((a) => [a.id as string, a.label] as const)} onChange={(a) => setClip({ animIn: a })} />
            <Chips label="Goes out with" value={String(p.animOut ?? 'fade')} items={ANIMATION_PRESETS.map((a) => [a.id as string, a.label] as const)} onChange={(a) => setClip({ animOut: a })} />
          </>
        ) : (
          el && (
            <>
              <Slider label="Size" value={el.scale} min={0.1} max={6} step={0.05} onChange={(v) => setEl({ scale: v }, 'es')} />
              {el.type === 'link' && <Chips label="Look" value={el.variant ?? 'pill'} items={LINK_LOOKS} onChange={(v) => setEl({ variant: v })} />}
              {el.type === 'media' ? (
                el.mediaId && (
                  <>
                    <Chips label="Shape" value={el.shape ?? 'none'} items={[['none', 'As it is'], ['rounded', 'Round corners'], ['circle', 'Circle']] as const} onChange={(v) => setEl({ shape: v })} />
                    {el.mediaKind === 'image' && el.shape && el.shape !== 'none' && <Switch label="Line around it" on={Boolean(el.outline)} onChange={(v) => setEl({ outline: v ? '#FFFFFF' : null })} />}
                    {el.mediaKind === 'image' && el.outline && <Colours label="Line colour" value={el.outline} onChange={(c) => setEl({ outline: c }, 'eol')} />}
                    {el.mediaKind === 'video' && <Slider label="Starts at" value={(el.trimMs ?? 0) / 1000} min={0} max={60} step={0.5} unit="s" onChange={(v) => setEl({ trimMs: v * 1000 }, 'et')} />}
                    {el.mediaKind === 'video' && <Note>A video always lies under pictures, stickers and texts. Its own sound is not used.</Note>}
                  </>
                )
              ) : (
                el.type !== 'doodle' && el.variant !== 'qr' && <Colours label="Colour" value={el.color} onChange={(c) => setEl({ color: c }, 'ec')} />
              )}
              <Slider label="See-through" value={Math.round(el.opacity * 100)} min={5} max={100} unit="%" onChange={(v) => setEl({ opacity: v / 100 }, 'eo')} />
              <Slider label="Turn" value={el.rotation ?? 0} min={-180} max={180} unit="°" onChange={(v) => setEl({ rotation: v }, 'er')} />
              <Switch label="Mirror" on={el.flipX === true} onChange={(v) => setEl({ flipX: v })} />
              <Switch label="Show during the whole video" on={!timed} onChange={(v) => setEl(v ? { startMs: null, endMs: null } : { startMs: 0, endMs: Math.round(Math.min(ed.durationMs, Math.max(3000, ed.durationMs / 2))) })} />
              <Chips label="Comes in with" value={el.animIn ?? 'none'} items={ANIMATION_PRESETS.map((a) => [a.id as string, a.label] as const)} onChange={(a) => setEl({ animIn: a })} />
              <Chips label="Goes out with" value={el.animOut ?? 'none'} items={ANIMATION_PRESETS.map((a) => [a.id as string, a.label] as const)} onChange={(a) => setEl({ animOut: a })} />
            </>
          )
        )}
        <Note>{timed ? 'Drag the yellow ends in the timeline to choose when it shows.' : 'Move it with one finger. Two fingers change its size and turn it.'}</Note>
      </Body>
      {typing && el && (
        <TypeSheet link
          title="Link, @name or phone number"
          maxLength={200}
          value={el.text ?? ''}
          onClose={() => setTyping(false)}
          onDone={(v) => {
            setTyping(false);
            const text = v.trim();
            if (text) void qrFields(text).then((q) => setEl({ text, label: text.slice(0, 80), ...q }), () => undefined);
          }}
        />
      )}
      {typing && clip && (
        <TypeSheet
          title="Your text"
          multiline
          maxLength={300}
          value={String(p.customText ?? '')}
          onClose={() => setTyping(false)}
          onDone={(v) => {
            setTyping(false);
            if (v.trim()) setClip({ customText: v.trim() });
            else remove();
          }}
        />
      )}
    </div>
  );
}

/* ── Word sync ── */

export function SyncPanel({ ed, player, word, onWord, onResync, busy }: { ed: Editor; player: Player; word: number | null; onWord: (i: number) => void; onResync: () => void; busy: boolean }) {
  const w = word === null ? null : ed.words[word];
  const [confirm, setConfirm] = useState(false);
  if (!ed.synced)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <p className="text-[14px] text-white/85">The words are not matched to the voice yet.</p>
        <button type="button" disabled={busy} onClick={onResync} className={`${MAIN_BTN} h-11 px-6 text-[14.5px]`}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />} Match the words
        </button>
      </div>
    );
  const shift = (ms: number) => {
    if (word === null || !w) return;
    const a = ms < 0 ? moveWordEdge(ed.words, word, 'start', w.startMs + ms, ed.durationMs) : moveWordEdge(ed.words, word, 'end', w.endMs + ms, ed.durationMs);
    ed.setWords(ms < 0 ? moveWordEdge(a, word, 'end', w.endMs + ms, ed.durationMs) : moveWordEdge(a, word, 'start', w.startMs + ms, ed.durationMs));
  };
  const jump = (i: number) => {
    const n = Math.max(0, Math.min(ed.words.length - 1, i));
    onWord(n);
    player.seek(ed.words[n].startMs);
  };
  return (
    <Body>
      <div className="mb-2 flex items-center gap-2">
        <button type="button" aria-label="Word before" disabled={word === null || word === 0} onClick={() => jump((word ?? 0) - 1)} className={`${BTN} h-12 w-12 shrink-0`}>
          <SkipBack className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1 rounded-xl bg-black/30 px-3 py-1 text-center">
          <p dir="rtl" lang="ar" className="truncate text-[24px] leading-[1.7]" style={{ fontFamily: "'Amiri'" }}>
            {w ? w.tokenCanonical : '…'}
          </p>
          <p className="text-[12px] tabular-nums text-white/70">{w ? `Ayah ${w.ayahNumber}, word ${w.wordPosition} · ${(w.startMs / 1000).toFixed(2)}–${(w.endMs / 1000).toFixed(2)} s` : 'Tap a word in the timeline'}</p>
        </div>
        <button type="button" aria-label="Next word" disabled={word === null || word >= ed.words.length - 1} onClick={() => jump((word ?? -1) + 1)} className={`${BTN} h-12 w-12 shrink-0`}>
          <SkipForward className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="mb-1.5 grid grid-cols-4 gap-1.5">
        {[-100, -20, 20, 100].map((ms) => (
          <button key={ms} type="button" disabled={!w} onClick={() => shift(ms)} className={`${BTN} h-10 text-[13px] tabular-nums`}>
            {ms > 0 ? `+${ms}` : `−${-ms}`} ms
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" disabled={word === null} onClick={() => word !== null && ed.setWords(moveWordEdge(ed.words, word, 'start', player.time(), ed.durationMs))} className={`${BTN} h-10 text-[13px]`}>
          Starts at the white line
        </button>
        <button type="button" disabled={busy} onClick={() => (confirm ? (setConfirm(false), onResync()) : setConfirm(true))} className={`${BTN} h-10 text-[13px]`}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />} {confirm ? 'Tap again: undo my changes' : 'Match all again'}
        </button>
      </div>
      <Note>To correct a word, tap it in the timeline and drag its yellow ends.</Note>
    </Body>
  );
}

/* ── Format ── */

export function FormatPanel({ ed }: { ed: Editor }) {
  const s = ed.project!.settings;
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<ProjectSetupSettings>) => {
    setError(null);
    ed.setSettings(patch).catch((err) => setError(errText(err, 'This could not be saved.')));
  };
  return (
    <Body>
      {error && <p role="alert" className="mb-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-[13px] text-amber-100">{error}</p>}
      <div className="mb-2 grid grid-cols-3 gap-1.5">
        {(
          [
            ['9:16', 'Reels, TikTok, Shorts', 'h-9 w-5'],
            ['1:1', 'Instagram post', 'h-7 w-7'],
            ['16:9', 'YouTube', 'h-5 w-9'],
          ] as const
        ).map(([r, label, box]) => (
          <button key={r} type="button" aria-pressed={s.aspectRatio === r} onClick={() => set({ aspectRatio: r })} className={`${s.aspectRatio === r ? ON_BTN : BTN} h-[84px] flex-col !gap-1`}>
            <span className={`${box} rounded border-2 border-[#F2C94C]`} />
            <span className="text-[13.5px] font-bold tabular-nums">{r}</span>
            <span className="text-[11px] text-white/70">{label}</span>
          </button>
        ))}
      </div>
      <Chips label="Pictures per second" value={s.fps as number} items={[[24, '24'], [30, '30'], [60, '60']]} onChange={(f) => set({ fps: f as 24 | 30 | 60 })} />
    </Body>
  );
}
