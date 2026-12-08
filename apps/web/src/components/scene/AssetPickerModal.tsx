import { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  BookOpen,
  Check,
  Frame,
  Gem,
  Image as ImageIcon,
  Loader2,
  Minus,
  Search,
  Shapes,
  Smile,
  Sparkles,
  Star,
  Type,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { DesignElementItem, QuranWord } from '@quran-reels/shared-types';
import { ELEMENT_LIBRARY, TEXT_STYLE_PRESETS, type LibraryElement } from '@quran-reels/scene';
import { api } from '../../services/api.ts';
import { LibraryPreview, TEXT_PRESETS } from './CreativeAssetSections.tsx';

/**
 * CapCut / Canva-style asset chooser for Quick Actions. Every tab adds a real, editable layer
 * (drawn by the same scene engine as the MP4) on top of the stack.
 */

export type PickerTab = 'shapes' | 'ornaments' | 'frames' | 'dividers' | 'stickers' | 'icons' | 'text' | 'dua' | 'timer' | 'image' | 'video';

export interface PickerBackground {
  id: string;
  name: string;
  kind: 'image' | 'video' | 'gradient';
  thumb?: string;
  gradient?: string;
  selected?: boolean;
}

interface Props {
  open: boolean;
  initialTab: PickerTab;
  accent: string;
  onClose: () => void;
  /** Adds an element (id / z are assigned by the caller). */
  onAdd: (el: Omit<DesignElementItem, 'id'>) => void;
  /** Background images / videos (curated + uploads) for the Media tab. */
  backgrounds?: PickerBackground[];
  onPickBackground?: (bg: PickerBackground) => void;
  onUploadBackground?: (file: File) => void;
  uploading?: boolean;
  editionId?: string;
}

const TABS: Array<{ id: PickerTab; label: string; Icon: typeof Shapes }> = [
  { id: 'shapes', label: 'Shapes', Icon: Shapes },
  { id: 'ornaments', label: 'Islamic', Icon: Star },
  { id: 'frames', label: 'Frames', Icon: Frame },
  { id: 'dividers', label: 'Dividers', Icon: Minus },
  { id: 'stickers', label: 'Stickers', Icon: Smile },
  { id: 'icons', label: 'Icons', Icon: Gem },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'dua', label: 'Du’a', Icon: BookOpen },
  { id: 'timer', label: 'Timer', Icon: AlarmClock },
  { id: 'image', label: 'Images', Icon: ImageIcon },
  { id: 'video', label: 'Videos', Icon: Video },
];

const CATEGORY_FOR_TAB: Partial<Record<PickerTab, LibraryElement['category']>> = {
  shapes: 'shape',
  ornaments: 'ornament',
  frames: 'frame',
  dividers: 'divider',
  stickers: 'sticker',
  icons: 'icon',
};

/** Qur'anic du'as by reference: the exact canonical words are loaded from the Quran database. */
const QURAN_DUAS: Array<{ s: number; a: number; from: number; to: number; title: string; meaning: string }> = [
  { s: 2, a: 201, from: 4, to: 14, title: 'Good in both worlds', meaning: 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.' },
  { s: 2, a: 127, from: 8, to: 14, title: 'Accept from us', meaning: 'Our Lord, accept [this] from us. Indeed You are the All-Hearing, the All-Knowing.' },
  { s: 2, a: 286, from: 13, to: 19, title: 'Do not hold us accountable', meaning: 'Our Lord, do not impose blame upon us if we forget or make a mistake.' },
  { s: 2, a: 250, from: 6, to: 15, title: 'Patience & firmness', meaning: 'Our Lord, pour upon us patience and plant firmly our feet and give us victory.' },
  { s: 3, a: 8, from: 1, to: 15, title: 'Steadfast hearts', meaning: 'Our Lord, let not our hearts deviate after You have guided us and grant us mercy from Yourself.' },
  { s: 3, a: 147, from: 7, to: 19, title: 'Forgive our excesses', meaning: 'Our Lord, forgive us our sins and the excess in our affairs and plant firmly our feet.' },
  { s: 3, a: 193, from: 11, to: 20, title: 'Die among the righteous', meaning: 'Our Lord, forgive us our sins, remove from us our misdeeds and cause us to die with the righteous.' },
  { s: 7, a: 23, from: 2, to: 12, title: 'Du’a of Adam', meaning: 'Our Lord, we have wronged ourselves; if You do not forgive us and have mercy upon us, we will surely be among the losers.' },
  { s: 14, a: 40, from: 1, to: 9, title: 'Establishers of prayer', meaning: 'My Lord, make me an establisher of prayer, and [many] from my descendants. Our Lord, and accept my supplication.' },
  { s: 14, a: 41, from: 1, to: 8, title: 'Forgive my parents', meaning: 'Our Lord, forgive me and my parents and the believers the Day the account is established.' },
  { s: 17, a: 24, from: 8, to: 12, title: 'Mercy for parents', meaning: 'My Lord, have mercy upon them as they brought me up [when I was] small.' },
  { s: 18, a: 10, from: 7, to: 16, title: 'Du’a of the Cave', meaning: 'Our Lord, grant us from Yourself mercy and prepare for us from our affair right guidance.' },
  { s: 20, a: 25, from: 2, to: 5, title: 'Expand my chest', meaning: 'My Lord, expand for me my breast [with assurance].' },
  { s: 20, a: 114, from: 15, to: 17, title: 'Increase me in knowledge', meaning: 'My Lord, increase me in knowledge.' },
  { s: 21, a: 87, from: 15, to: 23, title: 'Du’a of Yunus', meaning: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.' },
  { s: 23, a: 118, from: 2, to: 7, title: 'Forgive and have mercy', meaning: 'My Lord, forgive and have mercy, and You are the best of the merciful.' },
  { s: 25, a: 74, from: 3, to: 13, title: 'Comfort of our eyes', meaning: 'Our Lord, grant us from among our wives and offspring comfort to our eyes and make us an example for the righteous.' },
  { s: 28, a: 24, from: 8, to: 15, title: 'In need of Your good', meaning: 'My Lord, indeed I am, for whatever good You would send down to me, in need.' },
  { s: 59, a: 10, from: 6, to: 23, title: 'For our brothers', meaning: 'Our Lord, forgive us and our brothers who preceded us in faith and put not in our hearts resentment toward those who have believed.' },
  { s: 66, a: 8, from: 35, to: 45, title: 'Perfect our light', meaning: 'Our Lord, perfect for us our light and forgive us. Indeed, You are over all things competent.' },
];

const SURAH_NAMES: Record<number, string> = { 2: 'Al-Baqarah', 3: 'Al Imran', 7: 'Al-A’raf', 14: 'Ibrahim', 17: 'Al-Isra', 18: 'Al-Kahf', 20: 'Ta-Ha', 21: 'Al-Anbiya', 23: 'Al-Mu’minun', 25: 'Al-Furqan', 28: 'Al-Qasas', 59: 'Al-Hashr', 66: 'At-Tahrim' };

/** Short, well-known phrases of remembrance (not Qur'anic quotations). */
const DHIKR = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'ما شاء الله', 'سبحان الله وبحمده', 'بارك الله فيك', 'جزاك الله خيرا'];

const TIMERS: Array<{ variant: string; label: string; desc: string; y: number }> = [
  { variant: 'elapsed', label: 'Elapsed time', desc: '0:12 / 1:00', y: 92 },
  { variant: 'remaining', label: 'Countdown', desc: '-0:48', y: 92 },
  { variant: 'ring', label: 'Progress ring', desc: 'Circle that fills up', y: 88 },
  { variant: 'bar', label: 'Progress bar', desc: 'Thin line that grows', y: 95 },
  { variant: 'ayah-counter', label: 'Ayah counter', desc: 'Ayah 2 / 7', y: 10 },
];

function textEl(text: string, style: Record<string, unknown>, y: number, label: string): Omit<DesignElementItem, 'id'> {
  return { type: 'text', label: label.slice(0, 80), enabled: true, xPct: 50, yPct: y, scale: 1, opacity: 1, color: '#F5F1E8', text, textStyle: style };
}

export function AssetPickerModal({ open, initialTab, accent, onClose, onAdd, backgrounds = [], onPickBackground, onUploadBackground, uploading, editionId = 'tanzil-uthmani-v1' }: Props) {
  const [tab, setTab] = useState<PickerTab>(initialTab);
  const [query, setQuery] = useState('');
  const [color, setColor] = useState(accent);
  const [added, setAdded] = useState<string | null>(null);
  const [duaText, setDuaText] = useState<Record<string, string>>({});
  const [duaLoading, setDuaLoading] = useState(false);
  const [withMeaning, setWithMeaning] = useState(true);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setQuery('');
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Load the canonical words for the Qur'anic du'as (one request per Surah, cached).
  useEffect(() => {
    if (!open || tab !== 'dua' || Object.keys(duaText).length > 0) return;
    let alive = true;
    setDuaLoading(true);
    const surahs = [...new Set(QURAN_DUAS.map((d) => d.s))];
    void Promise.all(surahs.map((s) => api.getSurahAyahs(s, editionId).then((r) => r.ayahs).catch(() => [])))
      .then((lists) => {
        if (!alive) return;
        const words = new Map<string, QuranWord[]>();
        for (const list of lists) for (const a of list) words.set(`${a.surahNumber}:${a.ayahNumber}`, a.words);
        const out: Record<string, string> = {};
        for (const d of QURAN_DUAS) {
          const ws = (words.get(`${d.s}:${d.a}`) ?? []).filter((w) => w.wordPosition >= d.from && w.wordPosition <= d.to).sort((x, y) => x.wordPosition - y.wordPosition);
          if (ws.length === d.to - d.from + 1) out[`${d.s}:${d.a}`] = ws.map((w) => w.tokenCanonical).join(' ');
        }
        setDuaText(out);
      })
      .finally(() => alive && setDuaLoading(false));
    return () => {
      alive = false;
    };
  }, [open, tab, duaText, editionId]);

  const libraryItems = useMemo(() => {
    const cat = CATEGORY_FOR_TAB[tab];
    if (!cat) return [];
    const q = query.trim().toLowerCase();
    return ELEMENT_LIBRARY.filter((e) => e.category === cat && (!q || e.label.toLowerCase().includes(q) || (e.group ?? '').toLowerCase().includes(q)));
  }, [tab, query]);

  if (!open) return null;

  function flash(key: string) {
    setAdded(key);
    window.setTimeout(() => setAdded((k) => (k === key ? null : k)), 1200);
  }

  function addLibrary(item: LibraryElement) {
    const isFrame = item.category === 'frame';
    onAdd({ type: 'library', assetKey: item.key, label: item.label, enabled: true, xPct: 50, yPct: isFrame ? 50 : item.category === 'divider' ? 62 : 50, scale: 1, opacity: 1, color });
    flash(item.key);
  }

  const groups = tab === 'icons' ? [...new Set(libraryItems.map((i) => i.group ?? 'Icons'))] : [''];

  return (
    <div role="dialog" aria-modal="true" aria-label="Add element" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex h-[min(720px,92vh)] w-[min(1080px,96vw)] flex-col overflow-hidden rounded-2xl border border-[#D4AF6A]/30 bg-[#0B1626] shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-[#D4AF6A]/20 px-4 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#F5F1E8]"><Sparkles className="h-4 w-4 text-[#D4AF6A]" /> Add to your reel</h2>
            <p className="text-[11px] text-[#AAB5C3]">Click an item to add it on top of the canvas. Everything is recolourable, resizable and animatable.</p>
          </div>
          <div className="flex items-center gap-2">
            {CATEGORY_FOR_TAB[tab] && (
              <label className="flex items-center gap-1.5 text-[11px] text-[#AAB5C3]">
                Colour
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-7 w-9 cursor-pointer rounded border border-white/15 bg-transparent" aria-label="Element colour" />
              </label>
            )}
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-[#AAB5C3] hover:bg-white/10 hover:text-[#F5F1E8]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <nav aria-label="Asset categories" className="w-40 shrink-0 space-y-1 overflow-y-auto border-r border-[#D4AF6A]/15 p-2">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setQuery('');
                }}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold ${tab === id ? 'bg-[#0D806A] text-white' : 'text-[#D5DCE6] hover:bg-[#101C2C]'}`}
              >
                <Icon className="h-4 w-4" /> {label}
                {CATEGORY_FOR_TAB[id] && <span className="ml-auto text-[10px] opacity-70">{ELEMENT_LIBRARY.filter((e) => e.category === CATEGORY_FOR_TAB[id]).length}</span>}
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {CATEGORY_FOR_TAB[tab] && (
              <>
                <label className="relative mb-3 block">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#AAB5C3]" />
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${TABS.find((t) => t.id === tab)?.label.toLowerCase()}…`} className="w-full rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] py-2 pl-8 pr-3 text-xs text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none" autoFocus />
                </label>
                {groups.map((g) => (
                  <div key={g || 'all'} className="mb-4">
                    {g && <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A]">{g}</p>}
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
                      {libraryItems
                        .filter((i) => !g || (i.group ?? 'Icons') === g)
                        .map((item) => (
                          <button key={item.key} type="button" onClick={() => addLibrary(item)} title={`Add ${item.label}`} className="group relative flex flex-col items-center gap-1.5 rounded-xl border border-[#D4AF6A]/15 bg-[#07111F] p-2.5 text-[#F5F1E8] transition hover:border-[#D4AF6A]/70 hover:bg-[#101C2C]">
                            <div className="flex h-12 w-full items-center justify-center">
                              <LibraryPreview el={item} color={color} />
                            </div>
                            <span className="w-full truncate text-center text-[10px] text-[#D5DCE6]">{item.label}</span>
                            {added === item.key && <Check className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-[#0D806A] p-0.5 text-white" />}
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
                {libraryItems.length === 0 && <p className="text-xs text-[#AAB5C3]">Nothing matches “{query}”.</p>}
              </>
            )}

            {tab === 'text' && (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A]">Text presets</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {TEXT_PRESETS.map((p) => {
                      const st = TEXT_STYLE_PRESETS.find((x) => x.id === p.stylePreset);
                      return (
                        <button key={p.id} type="button" onClick={() => { onAdd(textEl(p.text, { fontFamily: p.fontFamily, fontSize: p.fontSize, fontWeight: p.fontWeight ?? 400, stylePreset: p.stylePreset }, p.yPct, p.label)); flash(p.id); }} className="relative rounded-xl border border-[#D4AF6A]/15 bg-[#07111F] p-3 text-left hover:border-[#D4AF6A]/70">
                          <p dir="auto" className="truncate text-base" style={{ fontFamily: `'${p.fontFamily}'`, fontWeight: p.fontWeight ?? 400, color: st?.color ?? '#F5F1E8' }}>{p.text}</p>
                          <p className="mt-1 text-[10px] text-[#AAB5C3]">{p.label}</p>
                          {added === p.id && <Check className="absolute right-2 top-2 h-4 w-4 rounded-full bg-[#0D806A] p-0.5 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A]">Text styles</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {TEXT_STYLE_PRESETS.map((st) => (
                      <button key={st.id} type="button" onClick={() => { onAdd(textEl('Your text', { fontFamily: 'Poppins', fontSize: 18, fontWeight: 700, stylePreset: st.id }, 82, `${st.label} text`)); flash(st.id); }} className="relative rounded-xl border border-[#D4AF6A]/15 bg-[#07111F] p-2.5 text-center hover:border-[#D4AF6A]/70">
                        <p className="text-sm font-bold" style={{ color: st.color ?? '#F5F1E8', textShadow: st.glow ? `0 0 8px ${st.glowColor}` : undefined }}>Aa</p>
                        <p className="mt-1 truncate text-[10px] text-[#AAB5C3]">{st.label}</p>
                        {added === st.id && <Check className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-[#0D806A] p-0.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'dua' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-[#AAB5C3]">Qur’anic du’as use the exact canonical text from the Quran database, with the reference.</p>
                  <label className="flex items-center gap-1.5 text-[11px] text-[#D5DCE6]">
                    <input type="checkbox" checked={withMeaning} onChange={(e) => setWithMeaning(e.target.checked)} className="accent-[#0D806A]" /> Also add the English meaning
                  </label>
                </div>
                {duaLoading && <p className="flex items-center gap-2 text-xs text-[#AAB5C3]"><Loader2 className="h-4 w-4 animate-spin" /> Loading the canonical text…</p>}
                <div className="grid gap-2 md:grid-cols-2">
                  {QURAN_DUAS.map((d) => {
                    const key = `${d.s}:${d.a}`;
                    const arabic = duaText[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!arabic}
                        onClick={() => {
                          if (!arabic) return;
                          onAdd(textEl(`${arabic}\n﴿${SURAH_NAMES[d.s] ?? `Surah ${d.s}`} ${key}﴾`, { fontFamily: 'Amiri Quran', fontSize: 15, stylePreset: 'parchment', widthPct: 84, lineHeight: 1.7 }, 80, `Du’a ${key}`));
                          if (withMeaning) onAdd(textEl(d.meaning, { fontFamily: 'Lora', fontSize: 9, italic: true, color: '#E7DCC3', widthPct: 80 }, 92, `Meaning ${key}`));
                          flash(key);
                        }}
                        className="relative rounded-xl border border-[#D4AF6A]/15 bg-[#07111F] p-3 text-left hover:border-[#D4AF6A]/70 disabled:opacity-50"
                      >
                        <p className="flex items-center justify-between text-[11px] font-semibold text-[#D4AF6A]">
                          {d.title}
                          <span className="font-normal text-[#AAB5C3]">{SURAH_NAMES[d.s]} {key}</span>
                        </p>
                        <p dir="rtl" lang="ar" className="mt-1.5 text-lg leading-relaxed text-[#F5F1E8]" style={{ fontFamily: "'Amiri Quran', 'Amiri', serif" }}>{arabic ?? '…'}</p>
                        <p className="mt-1 text-[11px] text-[#AAB5C3]">{d.meaning}</p>
                        {added === key && <Check className="absolute right-2 top-2 h-4 w-4 rounded-full bg-[#0D806A] p-0.5 text-white" />}
                      </button>
                    );
                  })}
                </div>
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A]">Dhikr phrases</p>
                  <div className="flex flex-wrap gap-2">
                    {DHIKR.map((t) => (
                      <button key={t} type="button" onClick={() => { onAdd(textEl(t, { fontFamily: 'Aref Ruqaa', fontSize: 22, stylePreset: 'gold-glow' }, 14, t)); flash(t); }} className="relative rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] px-3 py-2 text-lg text-[#F5F1E8] hover:border-[#D4AF6A]" style={{ fontFamily: "'Aref Ruqaa', serif" }} dir="rtl">
                        {t}
                        {added === t && <Check className="absolute -right-1.5 -top-1.5 h-4 w-4 rounded-full bg-[#0D806A] p-0.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'timer' && (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {TIMERS.map((t) => (
                  <button key={t.variant} type="button" onClick={() => { onAdd({ type: 'timer', variant: t.variant, label: t.label, enabled: true, xPct: 50, yPct: t.y, scale: 1, opacity: 1, color }); flash(t.variant); }} className="relative rounded-xl border border-[#D4AF6A]/15 bg-[#07111F] p-4 text-left hover:border-[#D4AF6A]/70">
                    <AlarmClock className="h-5 w-5 text-[#D4AF6A]" />
                    <p className="mt-2 text-sm font-semibold text-[#F5F1E8]">{t.label}</p>
                    <p className="text-[11px] text-[#AAB5C3]">{t.desc}</p>
                    {added === t.variant && <Check className="absolute right-2 top-2 h-4 w-4 rounded-full bg-[#0D806A] p-0.5 text-white" />}
                  </button>
                ))}
              </div>
            )}

            {(tab === 'image' || tab === 'video') && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-[#AAB5C3]">
                    {tab === 'image'
                      ? 'Pick a background image or gradient, or upload your own (JPG / PNG).'
                      : 'Pick one of your videos as a moving background, or upload one (MP4 / MOV, up to 250 MB).'}
                  </p>
                  {onUploadBackground && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0D806A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0f9179]">
                      {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload {tab === 'image' ? 'image' : 'video'}
                      <input type="file" accept={tab === 'image' ? 'image/jpeg,image/png' : 'video/mp4,video/quicktime'} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onUploadBackground(f); e.target.value = ''; }} />
                    </label>
                  )}
                </div>
                {(() => {
                  const list = backgrounds.filter((b) => (tab === 'video' ? b.kind === 'video' : b.kind !== 'video'));
                  if (list.length === 0)
                    return (
                      <div className="rounded-xl border border-dashed border-[#D4AF6A]/25 p-8 text-center text-xs text-[#AAB5C3]">
                        {tab === 'video' ? 'No videos yet. Upload an MP4 to use it as a moving background.' : 'No images yet.'}
                      </div>
                    );
                  return (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {list.map((b) => (
                        <button key={b.id} type="button" onClick={() => { onPickBackground?.(b); flash(b.id); }} className={`relative overflow-hidden rounded-xl border text-left ${b.selected ? 'border-[#34D399] ring-2 ring-[#34D399]/40' : 'border-[#D4AF6A]/15 hover:border-[#D4AF6A]/70'}`}>
                          <div className="aspect-video bg-black">
                            {b.gradient ? <div className="h-full w-full" style={{ background: b.gradient }} /> : b.thumb ? (b.kind === 'video' ? <video src={b.thumb} muted preload="metadata" className="h-full w-full object-cover" /> : <img src={b.thumb} alt="" className="h-full w-full object-cover" />) : <div className="flex h-full items-center justify-center">{b.kind === 'video' ? <Video className="h-6 w-6 text-[#AAB5C3]" /> : <ImageIcon className="h-6 w-6 text-[#AAB5C3]" />}</div>}
                          </div>
                          <p className="truncate px-2 py-1.5 text-[10px] text-[#D5DCE6]">{b.name}</p>
                          {(b.selected || added === b.id) && <Check className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-[#0D806A] p-0.5 text-white" />}
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
        <footer className="flex items-center justify-between border-t border-[#D4AF6A]/15 px-4 py-2.5 text-[11px] text-[#AAB5C3]">
          <span>Tip: after adding, drag on the canvas to place it; use the corner handles to resize.</span>
          <button type="button" onClick={onClose} className="rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-4 py-1.5 text-xs font-bold text-[#07111F]">Done</button>
        </footer>
      </div>
    </div>
  );
}
