import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Crown,
  Gem,
  Heart,
  Landmark,
  Layers,
  LayoutTemplate,
  Leaf,
  Monitor,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Star,
  Wand2,
} from 'lucide-react';
import type { ProjectDesignConfig, TemplateItem } from '@quran-reels/shared-types';
import { buildScene } from '@quran-reels/scene';
import { api, ApiError } from '../../../services/api.ts';
import { getTemplatePreviewImage } from '../../studio-design/templateVisuals.ts';
import { SceneCanvas } from '../../scene/SceneCanvas.tsx';
import { CategoryTiles, Chip, DetailRow, FilterSelect, LibraryHeader, Pager, ViewToggle, useLocalFavorites, type CategoryTile } from './LibraryUi.tsx';

interface CustomTemplate {
  id: string;
  name: string;
  aspectRatio: string;
  design: ProjectDesignConfig;
  createdAt: string;
}

const CATEGORY_META: Record<string, { label: string; icon: typeof Star }> = {
  cinematic_nature: { label: 'Nature', icon: Leaf },
  dark_luxury: { label: 'Night', icon: Moon },
  minimal_arabic: { label: 'Minimal', icon: Monitor },
  mosque_architecture: { label: 'Masjid', icon: Landmark },
  reflection_inspiration: { label: 'Reflection', icon: Sparkles },
  classic: { label: 'Classic', icon: Crown },
  modern: { label: 'Modern', icon: Gem },
};
const catLabel = (c: string) => CATEGORY_META[c]?.label ?? c.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

const SAMPLE_WORDS = ['بِسْمِ', 'ٱللَّهِ', 'ٱلرَّحْمَٰنِ', 'ٱلرَّحِيمِ'].map((token, i) => ({
  wordId: i + 1,
  ayahNumber: 1,
  token,
  startMs: 600 + i * 1100,
  endMs: 600 + (i + 1) * 1100,
}));
const SAMPLE_TRANSLATION = 'In the name of Allah, the Most Gracious, the Most Merciful.';
const PREVIEW_MS = 6000;
const PAGE_SIZE = 10;

function readCustomTemplates(): CustomTemplate[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem('quran_reels_custom_templates') ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw as CustomTemplate[]).filter((t) => t && typeof t.id === 'string') : [];
  } catch {
    return [];
  }
}

/** Design defaults derived from a template's spec, for the live preview. */
function designFromSpec(t: TemplateItem): Record<string, unknown> {
  const spec = t.spec ?? {};
  return {
    themeColor: 'gold',
    highlightEffect: 'glow',
    typography: {
      arabicFontFamily: typeof spec.arabicFont === 'string' ? spec.arabicFont : 'Amiri',
      arabicColor: typeof spec.arabicColor === 'string' ? spec.arabicColor : '#F5F1E8',
      highlightColor: typeof spec.highlightColor === 'string' ? spec.highlightColor : '#D4AF6A',
      arabicFontSize: 30,
      translationFontSize: 12,
    },
    layout: { ayahBadgeY: 22, arabicY: 46, translationY: 64, frameBorder: 'gold-thin', vignetteIntensity: 40 },
  };
}

export function TemplateLibraryView() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [custom] = useState<CustomTemplate[]>(readCustomTemplates);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [aspect, setAspect] = useState<'all' | '9:16' | '1:1' | '16:9'>('all');
  const [sort, setSort] = useState<'popular' | 'name' | 'favorites'>('popular');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [favorites, toggleFavorite] = useLocalFavorites('qr.templates.favorites');

  useEffect(() => {
    let alive = true;
    api
      .getTemplates()
      .then((r) => {
        if (!alive) return;
        setTemplates(r.templates);
        setSelectedId((cur) => cur ?? r.templates[0]?.id ?? null);
      })
      .catch((err) => alive && setError(err instanceof ApiError ? err.message : 'Could not load templates.'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const tiles: CategoryTile[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of templates) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
    return [
      { id: 'all', label: 'All', count: templates.length, icon: LayoutTemplate },
      ...[...counts.entries()].map(([id, count]) => ({ id, label: catLabel(id), count, icon: CATEGORY_META[id]?.icon ?? Star })),
      { id: 'favorites', label: 'Favorites', count: templates.filter((t) => favorites.has(t.id)).length, icon: Heart },
      { id: 'custom', label: 'Custom', count: custom.length, icon: Wand2 },
    ];
  }, [templates, favorites, custom.length]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = templates.filter(
      (t) =>
        (category === 'all' || category === 'custom' || (category === 'favorites' ? favorites.has(t.id) : t.category === category)) &&
        (aspect === 'all' || t.aspectRatio === aspect) &&
        (!q || t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)),
    );
    if (category === 'custom') list = [];
    if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'favorites') list = [...list].sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
    return list;
  }, [templates, category, aspect, query, sort, favorites]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selected = templates.find((t) => t.id === selectedId) ?? null;

  function startWithTemplate(t: TemplateItem) {
    navigate(`/app/studio/new?method=template&template=${encodeURIComponent(t.id)}`);
  }

  function startWithCustom(c: CustomTemplate) {
    try {
      window.sessionStorage.setItem('qr.pendingDesign', JSON.stringify({ design: c.design, aspectRatio: c.aspectRatio }));
    } catch {
      // storage unavailable: the project simply starts from the default design
    }
    navigate(`/app/studio/new?method=template${templates[0] ? `&template=${encodeURIComponent(templates[0].id)}` : ''}`);
  }

  return (
    <div className="space-y-3.5">
      <LibraryHeader
        icon={LayoutTemplate}
        title="Template Library"
        subtitle="Choose a beautiful template and customize it for your Quran video."
        actions={
          <>
            <button type="button" onClick={() => setCategory('custom')} className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F] px-3 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]">
              <Bookmark className="h-3.5 w-3.5 text-[#D4AF6A]" /> My Templates
            </button>
            <button type="button" onClick={() => setCategory('favorites')} className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F] px-3 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]">
              <Heart className="h-3.5 w-3.5 text-rose-300" /> Favorites ({favorites.size})
            </button>
            <button type="button" onClick={() => navigate('/app/studio/new?method=scratch')} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-4 py-2 text-xs font-bold text-[#07111F] hover:brightness-105">
              <Plus className="h-3.5 w-3.5" /> Create Custom Template
            </button>
          </>
        }
      />

      <div className="grid gap-3.5 xl:grid-cols-12">
        <div className="min-w-0 space-y-3 xl:col-span-9">
          <CategoryTiles
            tiles={tiles}
            active={category}
            onChange={(id) => {
              setCategory(id);
              setPage(1);
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#AAB5C3]" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search templates by name or theme…"
                className="w-full rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] py-2 pl-8 pr-3 text-xs text-[#F5F1E8] placeholder-[#AAB5C3]/60 focus:border-[#D4AF6A] focus:outline-none"
              />
            </label>
            <FilterSelect label="Aspect Ratio" value={aspect} onChange={(v) => { setAspect(v); setPage(1); }} options={[['all', 'All'], ['9:16', '9:16 Reels'], ['1:1', '1:1 Square'], ['16:9', '16:9 Landscape']]} />
            <FilterSelect label="Sort by" value={sort} onChange={setSort} options={[['popular', 'Popular'], ['name', 'Name'], ['favorites', 'Favorites first']]} />
            <ViewToggle value={view} onChange={setView} />
          </div>

          {error && <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{error}</div>}

          {category === 'custom' ? (
            custom.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4AF6A]/25 p-8 text-center text-sm text-[#AAB5C3]">
                No custom templates yet. In the Design step, click <strong className="text-[#F5F1E8]">Save as Template</strong> to keep a design you like.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {custom.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3">
                    <p className="truncate text-sm font-semibold text-[#F5F1E8]">{c.name}</p>
                    <p className="mt-0.5 text-[11px] text-[#AAB5C3]">
                      {c.aspectRatio} · saved {new Date(c.createdAt).toLocaleDateString()}
                    </p>
                    <button type="button" onClick={() => startWithCustom(c)} className="mt-3 w-full rounded-xl bg-[#0D806A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0f9179]">
                      Use in a new video
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="h-[250px] animate-pulse rounded-2xl bg-[#101C2C]" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4AF6A]/25 p-8 text-center text-sm text-[#AAB5C3]">No templates match these filters.</div>
          ) : view === 'grid' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {pageItems.map((t) => {
                const on = t.id === selectedId;
                const fav = favorites.has(t.id);
                return (
                  <div
                    key={t.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(t.id)}
                    onKeyDown={(e) => e.key === 'Enter' && setSelectedId(t.id)}
                    onDoubleClick={() => startWithTemplate(t)}
                    className={`group overflow-hidden rounded-2xl border bg-[#101C2C] text-left transition ${on ? 'border-[#34D399] shadow-[0_0_20px_rgba(52,211,153,0.35)]' : 'border-[#D4AF6A]/20 hover:border-[#D4AF6A]/60'}`}
                  >
                    <div className="relative aspect-[4/5] overflow-hidden">
                      <img src={getTemplatePreviewImage(t.id, t.category)} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#07111F]/80 via-transparent to-transparent" />
                      <button
                        type="button"
                        aria-label={fav ? `Remove ${t.name} from favorites` : `Add ${t.name} to favorites`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(t.id);
                        }}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 backdrop-blur"
                      >
                        <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
                      </button>
                      {on && <CheckCircle2 className="absolute left-2 top-2 h-6 w-6 fill-[#0D806A] text-white" />}
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <Play className="h-2.5 w-2.5 fill-current" /> {t.aspectRatio}
                      </span>
                    </div>
                    <div className="space-y-1.5 p-2.5">
                      <p className="truncate text-sm font-semibold text-[#F5F1E8]">{t.name}</p>
                      <div className="flex flex-wrap gap-1">
                        <Chip>{catLabel(t.category)}</Chip>
                        <Chip tone="green">Free</Chip>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#D4AF6A]/20">
              {pageItems.map((t) => (
                <div
                  key={t.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(t.id)}
                  onKeyDown={(e) => e.key === 'Enter' && setSelectedId(t.id)}
                  className={`flex items-center gap-3 border-b border-white/5 px-3 py-2 last:border-0 ${t.id === selectedId ? 'bg-[#0D806A]/15' : 'bg-[#101C2C] hover:bg-[#13233a]'}`}
                >
                  <img src={getTemplatePreviewImage(t.id, t.category)} alt="" className="h-12 w-9 rounded-md object-cover" />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#F5F1E8]">{t.name}</span>
                  <Chip>{catLabel(t.category)}</Chip>
                  <Chip>{t.aspectRatio}</Chip>
                  <Chip tone="green">Free</Chip>
                  <button
                    type="button"
                    aria-label="Toggle favorite"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(t.id);
                    }}
                  >
                    <Heart className={`h-4 w-4 ${favorites.has(t.id) ? 'fill-rose-500 text-rose-500' : 'text-[#AAB5C3]'}`} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {category !== 'custom' && filtered.length > 0 && (
            <Pager
              page={safePage}
              totalPages={totalPages}
              onPage={setPage}
              summary={`Showing ${(safePage - 1) * PAGE_SIZE + 1} – ${Math.min(filtered.length, safePage * PAGE_SIZE)} of ${filtered.length} templates`}
            />
          )}
        </div>

        <aside className="xl:col-span-3">
          {selected ? <TemplatePreviewCard template={selected} favorite={favorites.has(selected.id)} onFavorite={() => toggleFavorite(selected.id)} onUse={() => startWithTemplate(selected)} /> : null}
        </aside>
      </div>
    </div>
  );
}

function TemplatePreviewCard({ template, favorite, onFavorite, onUse }: { template: TemplateItem; favorite: boolean; onFavorite: () => void; onUse: () => void }) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const raf = useRef<number | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 220, h: 391 });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setT(0);
  }, [template.id]);

  useEffect(() => {
    if (!playing) return;
    const start = performance.now() - t;
    const tick = () => {
      setT((performance.now() - start) % PREVIEW_MS);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
    // restart the loop only when play state / template changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, template.id]);

  const scene = useMemo(
    () =>
      buildScene({
        design: designFromSpec(template),
        words: SAMPLE_WORDS,
        translations: { 1: SAMPLE_TRANSLATION },
        durationMs: PREVIEW_MS,
        meta: { surahName: 'Al-Fatihah', surahNumber: 1 },
      }),
    [template],
  );
  const ratioClass = template.aspectRatio === '1:1' ? 'aspect-square' : template.aspectRatio === '16:9' ? 'aspect-video' : 'aspect-[9/16]';

  return (
    <div className="space-y-3 rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3 xl:sticky xl:top-0">
      <div className="rounded-xl bg-[#07111F] p-2">
        <div ref={boxRef} className={`relative mx-auto w-full max-w-[260px] overflow-hidden rounded-xl ring-1 ring-[#D4AF6A]/60 ${ratioClass}`}>
          <SceneCanvas
            scene={scene}
            timeMs={t}
            width={size.w}
            height={size.h}
            interactive={false}
            selectedId={null}
            onSelect={() => undefined}
            onTransform={() => undefined}
            background={<img src={getTemplatePreviewImage(template.id, template.category)} alt="" className="h-full w-full object-cover" />}
          />
        </div>
        <div className="mt-2 flex items-center gap-2 px-1">
          <button type="button" aria-label={playing ? 'Pause preview' : 'Play preview'} onClick={() => setPlaying((p) => !p)} className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F1E8] text-[#07111F]">
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          </button>
          <input type="range" aria-label="Preview position" min={0} max={PREVIEW_MS} value={Math.round(t)} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} className="h-1 flex-1 accent-[#0D806A]" />
        </div>
      </div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-[#F5F1E8]">{template.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1">
            <Chip tone="green">{catLabel(template.category)}</Chip>
            <Chip>Free</Chip>
          </div>
        </div>
        <button type="button" aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'} onClick={onFavorite} className="p-1">
          <Heart className={`h-6 w-6 ${favorite ? 'fill-rose-500 text-rose-500' : 'text-[#AAB5C3]'}`} />
        </button>
      </div>
      <div>
        <DetailRow icon={Monitor} label="Aspect Ratio" value={`${template.aspectRatio} (changeable)`} />
        <DetailRow icon={Gem} label="Resolution" value="720p – 4K" />
        <DetailRow icon={Clock} label="Duration" value="Up to 3 minutes" />
        <DetailRow icon={Layers} label="Layers" value="Quran Text, Translation, Ayah, Background" />
        <DetailRow icon={Sparkles} label="Animation" value="Fade, Glow, Word highlight" />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onUse} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0D806A] to-[#0f9a80] px-3 py-2.5 text-sm font-bold text-white hover:brightness-110">
          <LayoutTemplate className="h-4 w-4" /> Use This Template
        </button>
        <button type="button" onClick={onUse} title="Start a video with this template, then customise it in the Design step" className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/35 px-3 py-2.5 text-sm font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]">
          <Pencil className="h-4 w-4" /> Customize
        </button>
      </div>
    </div>
  );
}
