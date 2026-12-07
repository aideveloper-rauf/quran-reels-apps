import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Heart,
  Image as ImageIcon,
  Landmark,
  Layers,
  LayoutGrid,
  List,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Play,
  Pause,
  Plus,
  Search,
  Sparkles,
  Trees,
  Type,
  User,
  Volume2,
  X,
} from 'lucide-react';
import type { TemplateItem } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';

interface TemplateLibraryViewProps {
  accessToken: string | null;
}

type CategoryKey =
  | 'all'
  | 'classic'
  | 'modern'
  | 'nature'
  | 'masjid'
  | 'minimal'
  | 'night'
  | 'ramadan'
  | 'seasonal'
  | 'mine';

type SortKey = 'popular' | 'name_asc' | 'newest';

interface RichTemplate {
  id: string;
  templateId: string;
  name: string;
  description: string;
  category: Exclude<CategoryKey, 'all'>;
  tags: [string, string];
  badge?: string;
  aspectRatio: '9:16' | '1:1' | '16:9';
  resolution: string;
  durationRange: string;
  style: string;
  colorTheme: 'Gold' | 'Emerald' | 'Blue' | 'Dark' | 'Rose';
  accentHex: string;
  textStyle: string;
  highlight: string;
  animation: string;
  layers: string;
  license: string;
  imageUrl: string;
  popularScore: number;
  isCustom?: boolean;
}

const FAV_TEMPLATES_KEY = 'quran_studio_fav_templates_v1';
const CUSTOM_TEMPLATES_KEY = 'quran_studio_custom_templates_v1';

const BASE_TEMPLATES: RichTemplate[] = [
  {
    id: 'islamic-night',
    templateId: 'peaceful-night-v1',
    name: 'Islamic Night',
    description: 'A premium mosque night theme with elegant lighting.',
    category: 'night',
    tags: ['Masjid', 'Night'],
    badge: 'Popular',
    aspectRatio: '9:16',
    resolution: '720p, 1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Festive',
    colorTheme: 'Gold',
    accentHex: '#D4AF6A',
    textStyle: 'Uthmani (Arabic)',
    highlight: 'Glow (Default)',
    animation: 'Smooth Fade',
    layers: 'Quran, Translation, Ayah No., Overlay',
    license: 'Free (with attribution)',
    imageUrl: '/images/tpl-night-moon.jpg',
    popularScore: 100,
  },
  {
    id: 'nature-serenity',
    templateId: 'nature-waterfall-v1',
    name: 'Nature Serenity',
    description: 'Calming forest waterfall backdrop with emerald glow.',
    category: 'nature',
    tags: ['Nature', 'Relaxing'],
    badge: 'New',
    aspectRatio: '9:16',
    resolution: '720p, 1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Relaxing',
    colorTheme: 'Emerald',
    accentHex: '#34D399',
    textStyle: 'Amiri (Calligraphy)',
    highlight: 'Emerald Fill',
    animation: 'Gentle Zoom',
    layers: 'Quran, Translation, Watermark',
    license: 'Free (with attribution)',
    imageUrl: '/images/tpl-waterfall.jpg',
    popularScore: 95,
  },
  {
    id: 'classic-islamic',
    templateId: 'mosque-sunset-v1',
    name: 'Classic Islamic',
    description: 'Warm golden lantern arch framed for classic recitation.',
    category: 'classic',
    tags: ['Classic', 'Arabesque'],
    aspectRatio: '9:16',
    resolution: '720p, 1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Arabesque',
    colorTheme: 'Gold',
    accentHex: '#FBBF24',
    textStyle: 'Uthmani (Arabic)',
    highlight: 'Gold Glow',
    animation: 'Reveal',
    layers: 'Quran, Translation, Arch Frame',
    license: 'Free (with attribution)',
    imageUrl: '/images/hero-arch-mosque.jpg',
    popularScore: 92,
  },
  {
    id: 'holy-kaaba',
    templateId: 'makkah-madinah-v1',
    name: 'Holy Kaaba',
    description: 'Reverent Makkah sanctuary scene with crisp white contrast.',
    category: 'masjid',
    tags: ['Masjid', 'Premium'],
    aspectRatio: '9:16',
    resolution: '720p, 1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Spiritual',
    colorTheme: 'Gold',
    accentHex: '#D4AF6A',
    textStyle: 'Scheherazade New',
    highlight: 'Gold Outline',
    animation: 'Smooth Fade',
    layers: 'Quran, Translation, Ayah Badge',
    license: 'Free (with attribution)',
    imageUrl: '/images/tpl-kaaba.jpg',
    popularScore: 94,
  },
  {
    id: 'ramadan-kareem',
    templateId: 'mosque-sunset-v1',
    name: 'Ramadan Kareem',
    description: 'Lanterns and crescent moon crafted for Ramadan reels.',
    category: 'ramadan',
    tags: ['Ramadan', 'Festive'],
    badge: 'Ramadan',
    aspectRatio: '9:16',
    resolution: '720p, 1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Festive',
    colorTheme: 'Gold',
    accentHex: '#F59E0B',
    textStyle: 'Aref Ruqaa',
    highlight: 'Warm Glow',
    animation: 'Slide Up',
    layers: 'Quran, Translation, Lantern Overlay',
    license: 'Free (with attribution)',
    imageUrl: '/images/hero-mosque.jpg',
    popularScore: 98,
  },
  {
    id: 'desert-reflection',
    templateId: 'starry-sky-v1',
    name: 'Desert Reflection',
    description: 'Golden dunes at dawn for contemplative verses.',
    category: 'nature',
    tags: ['Nature', 'Spiritual'],
    aspectRatio: '9:16',
    resolution: '720p, 1080p',
    durationRange: '30 – 180s',
    style: 'Spiritual',
    colorTheme: 'Gold',
    accentHex: '#FBBF24',
    textStyle: 'Amiri (Uthmani)',
    highlight: 'Glow (Default)',
    animation: 'Slow Pan',
    layers: 'Quran, Translation, Vignette',
    license: 'Free (with attribution)',
    imageUrl: '/images/tpl-desert.jpg',
    popularScore: 86,
  },
  {
    id: 'quran-elegance',
    templateId: 'dark-luxury-v1',
    name: 'Quran Elegance',
    description: 'Minimalist dark sapphire arch with refined typography.',
    category: 'minimal',
    tags: ['Classic', 'Minimal'],
    aspectRatio: '9:16',
    resolution: '1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Minimal',
    colorTheme: 'Blue',
    accentHex: '#60A5FA',
    textStyle: 'Noto Naskh Arabic',
    highlight: 'Subtle Underline',
    animation: 'Kinetic Fade',
    layers: 'Quran, Translation, Minimal Frame',
    license: 'Free (with attribution)',
    imageUrl: '/images/quran-rehal.jpg',
    popularScore: 88,
  },
  {
    id: 'mountain-peace',
    templateId: 'cinematic-nature-v1',
    name: 'Mountain Peace',
    description: 'Crisp alpine lake reflection for tranquil Ayah reminders.',
    category: 'nature',
    tags: ['Nature', 'HD'],
    aspectRatio: '16:9',
    resolution: '1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Clean',
    colorTheme: 'Blue',
    accentHex: '#38BDF8',
    textStyle: 'Amiri (Uthmani)',
    highlight: 'Sky Glow',
    animation: 'Smooth Fade',
    layers: 'Quran, Translation, Cinematic LUT',
    license: 'Free (with attribution)',
    imageUrl: '/images/tpl-waterfall.jpg',
    popularScore: 82,
  },
  {
    id: 'modern-islamic',
    templateId: 'mosque-sunset-v1',
    name: 'Modern Islamic',
    description: 'Clean contemporary mosque silhouette with balanced spacing.',
    category: 'modern',
    tags: ['Modern', 'Clean'],
    aspectRatio: '1:1',
    resolution: '1080p',
    durationRange: '30 – 180s',
    style: 'Clean',
    colorTheme: 'Emerald',
    accentHex: '#10B981',
    textStyle: 'Reem Kufi',
    highlight: 'Emerald Glow',
    animation: 'Slide Up',
    layers: 'Quran, Translation, Safe Zone',
    license: 'Free (with attribution)',
    imageUrl: '/images/phone-sunrise.jpg',
    popularScore: 85,
  },
  {
    id: 'moonlight-reflection',
    templateId: 'peaceful-night-v1',
    name: 'Moonlight Reflection',
    description: 'Deep twilight crescent scene ideal for Tahajjud & Dua.',
    category: 'night',
    tags: ['Night', 'Calm'],
    aspectRatio: '9:16',
    resolution: '720p, 1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Calm',
    colorTheme: 'Dark',
    accentHex: '#93C5FD',
    textStyle: 'Lateef',
    highlight: 'Moonlight Glow',
    animation: 'Smooth Fade',
    layers: 'Quran, Translation, Starlight',
    license: 'Free (with attribution)',
    imageUrl: '/images/tpl-night-moon.jpg',
    popularScore: 84,
  },
  {
    id: 'spring-blossom-dua',
    templateId: 'floral-serenity-v1',
    name: 'Spring Blossom Dua',
    description: 'Soft floral dawn aesthetic for hopeful Quranic verses.',
    category: 'seasonal',
    tags: ['Seasonal', 'Soft'],
    badge: 'New',
    aspectRatio: '9:16',
    resolution: '1080p',
    durationRange: '30 – 180s',
    style: 'Relaxing',
    colorTheme: 'Rose',
    accentHex: '#F9A8D4',
    textStyle: 'Amiri',
    highlight: 'Soft Glow',
    animation: 'Gentle Zoom',
    layers: 'Quran, Translation, Floral Border',
    license: 'Free (with attribution)',
    imageUrl: '/images/tpl-blossom.jpg',
    popularScore: 80,
  },
  {
    id: 'masjid-nabawi-gold',
    templateId: 'makkah-madinah-v1',
    name: 'Masjid Courtyard Gold',
    description: 'Sacred courtyard light with ornate golden border.',
    category: 'masjid',
    tags: ['Masjid', 'Gold'],
    aspectRatio: '9:16',
    resolution: '1080p, 4K',
    durationRange: '30 – 180s',
    style: 'Arabesque',
    colorTheme: 'Gold',
    accentHex: '#D4AF6A',
    textStyle: 'Amiri (Uthmani)',
    highlight: 'Gold Glow',
    animation: 'Smooth Fade',
    layers: 'Quran, Translation, Ornate Frame',
    license: 'Free (with attribution)',
    imageUrl: '/images/hero-arch-mosque.jpg',
    popularScore: 89,
  },
];

const THEME_SWATCHES = ['#D4AF6A', '#3B82F6', '#0F2942', '#10B981', '#F5F1E8'];

export function TemplateLibraryView({ accessToken }: TemplateLibraryViewProps) {
  const navigate = useNavigate();

  const [apiTemplates, setApiTemplates] = useState<TemplateItem[]>([]);
  const [customTemplates, setCustomTemplates] = useState<RichTemplate[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
      return raw ? (JSON.parse(raw) as RichTemplate[]) : [];
    } catch {
      return [];
    }
  });
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_TEMPLATES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [category, setCategory] = useState<CategoryKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [aspectFilter, setAspectFilter] = useState<string>('all');
  const [resolutionFilter, setResolutionFilter] = useState<string>('all');
  const [styleFilter, setStyleFilter] = useState<string>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string>('islamic-night');
  const [previewColor, setPreviewColor] = useState<string>('#D4AF6A');
  const [previewFontIdx, setPreviewFontIdx] = useState(0);
  const [previewHighlightIdx, setPreviewHighlightIdx] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTplName, setNewTplName] = useState('');
  const [newTplCategory, setNewTplCategory] = useState<Exclude<CategoryKey, 'all' | 'mine'>>('classic');
  const [newTplAspect, setNewTplAspect] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [newTplImage, setNewTplImage] = useState('/images/hero-mosque.jpg');
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  useEffect(() => {
    void api
      .getTemplates()
      .then((res) => setApiTemplates(res.templates))
      .catch(() => {
        // Use curated templates seamlessly if offline
      });
  }, []);

  const allTemplates = useMemo<RichTemplate[]>(() => {
    const merged = [...customTemplates, ...BASE_TEMPLATES];
    for (const apiTpl of apiTemplates) {
      if (!merged.some((m) => m.templateId === apiTpl.id)) {
        merged.push({
          id: apiTpl.id,
          templateId: apiTpl.id,
          name: apiTpl.name,
          description: `${apiTpl.category} Quran video template.`,
          category: 'classic',
          tags: [apiTpl.category, apiTpl.aspectRatio],
          aspectRatio: (apiTpl.aspectRatio as '9:16' | '1:1' | '16:9') || '9:16',
          resolution: '1080p',
          durationRange: '30 – 180s',
          style: 'Clean',
          colorTheme: 'Gold',
          accentHex: '#D4AF6A',
          textStyle: 'Uthmani (Arabic)',
          highlight: 'Glow (Default)',
          animation: 'Smooth Fade',
          layers: 'Quran, Translation, Overlay',
          license: 'Free (with attribution)',
          imageUrl: '/images/hero-mosque.jpg',
          popularScore: 75,
        });
      }
    }
    return merged;
  }, [apiTemplates, customTemplates]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryKey, number> = {
      all: allTemplates.length,
      classic: 0,
      modern: 0,
      nature: 0,
      masjid: 0,
      minimal: 0,
      night: 0,
      ramadan: 0,
      seasonal: 0,
      mine: customTemplates.length,
    };
    for (const t of allTemplates) {
      if (t.category in counts) counts[t.category] += 1;
    }
    return counts;
  }, [allTemplates, customTemplates.length]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allTemplates.filter((t) => {
      if (category === 'mine' && !t.isCustom) return false;
      if (category !== 'all' && category !== 'mine' && t.category !== category) return false;
      if (aspectFilter !== 'all' && t.aspectRatio !== aspectFilter) return false;
      if (resolutionFilter !== 'all' && !t.resolution.includes(resolutionFilter)) return false;
      if (styleFilter !== 'all' && t.style !== styleFilter) return false;
      if (colorFilter !== 'all' && t.colorTheme !== colorFilter) return false;
      if (q) {
        const hay = `${t.name} ${t.description} ${t.tags.join(' ')} ${t.style}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'newest') {
      list.sort((a, b) => Number(Boolean(b.isCustom)) - Number(Boolean(a.isCustom)));
    } else {
      list.sort((a, b) => b.popularScore - a.popularScore);
    }
    return list;
  }, [
    allTemplates,
    category,
    aspectFilter,
    resolutionFilter,
    styleFilter,
    colorFilter,
    searchQuery,
    sortBy,
  ]);

  useEffect(() => {
    setPage(1);
  }, [category, aspectFilter, resolutionFilter, styleFilter, colorFilter, searchQuery, sortBy]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredTemplates.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedTemplates = filteredTemplates.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedTemplate =
    allTemplates.find((t) => t.id === selectedId) ?? filteredTemplates[0] ?? allTemplates[0];

  const isSelectedFavorite = selectedTemplate ? favorites.includes(selectedTemplate.id) : false;

  function toggleFavorite(id: string) {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev];
      try {
        localStorage.setItem(FAV_TEMPLATES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function handleCreateCustomTemplate(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = newTplName.trim();
    if (!cleanName) return;
    const created: RichTemplate = {
      id: `custom-${Date.now()}`,
      templateId: 'mosque-sunset-v1',
      name: cleanName,
      description: 'Custom user-created Quran video template.',
      category: newTplCategory,
      tags: ['Custom', newTplAspect],
      badge: 'Custom',
      aspectRatio: newTplAspect,
      resolution: '1080p',
      durationRange: '30 – 180s',
      style: 'Clean',
      colorTheme: 'Gold',
      accentHex: previewColor,
      textStyle: 'Amiri (Uthmani)',
      highlight: 'Glow (Default)',
      animation: 'Smooth Fade',
      layers: 'Quran, Translation, Custom Branding',
      license: 'Private / Custom',
      imageUrl: newTplImage,
      popularScore: 99,
      isCustom: true,
    };
    const next = [created, ...customTemplates];
    setCustomTemplates(next);
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setSelectedId(created.id);
    setCategory('mine');
    setNewTplName('');
    setShowCreateModal(false);
  }

  function handleUseTemplate(tpl: RichTemplate) {
    const route = accessToken
      ? `/app/studio/new?method=template&template=${encodeURIComponent(tpl.templateId)}`
      : '/app/studio/new';
    navigate(route);
  }

  const previewFonts = ['Amiri', 'Scheherazade New', 'Noto Naskh Arabic', 'Aref Ruqaa'];
  const previewHighlights = ['Glow', 'Outline', 'Underline'];

  return (
    <div className="space-y-4">
      {/* Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-[#07111F] px-5 py-4">
        <img
          src="/images/hero-mosque.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07111F]/95 via-[#07111F]/85 to-[#07111F]/60" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF6A]/50 bg-[#D4AF6A]/15 text-[#D4AF6A]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#F5F1E8]">
                Template Library
              </h1>
              <p className="text-xs text-[#AAB5C3]">
                Choose a professional template and customize it for your Quran video.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-gradient-to-r from-emerald-700/85 to-emerald-600/85 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_18px_rgba(16,185,129,0.25)] transition hover:from-emerald-600 hover:to-emerald-500"
          >
            <Plus className="h-4 w-4" />
            Create Custom Template
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'all' as CategoryKey, label: 'All Templates', icon: LayoutGrid },
          { key: 'classic' as CategoryKey, label: 'Classic', icon: Landmark },
          { key: 'modern' as CategoryKey, label: 'Modern', icon: Layers },
          { key: 'nature' as CategoryKey, label: 'Nature', icon: Trees },
          { key: 'masjid' as CategoryKey, label: 'Masjid', icon: Landmark },
          { key: 'minimal' as CategoryKey, label: 'Minimal', icon: Monitor },
          { key: 'night' as CategoryKey, label: 'Night', icon: Moon },
          { key: 'ramadan' as CategoryKey, label: 'Ramadan', icon: Sparkles },
          { key: 'seasonal' as CategoryKey, label: 'Seasonal', icon: Calendar },
          { key: 'mine' as CategoryKey, label: 'My Templates', icon: User },
        ].map((cat) => {
          const Icon = cat.icon;
          const active = category === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategory(cat.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.2)]'
                  : 'border-slate-700/80 bg-[#0C192A] text-[#AAB5C3] hover:border-slate-500 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{cat.label}</span>
              <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px]">
                {categoryCounts[cat.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* LEFT COLUMN: Filter Bar + 5-column Template Cards + Pagination */}
        <div className="space-y-3.5 xl:col-span-8">
          <div className="grid gap-2 sm:grid-cols-6">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8FA0B5]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#0C192A] py-2 pl-8 pr-3 text-xs text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-emerald-400/60 focus:outline-none"
              />
            </div>

            <select
              aria-label="Aspect Ratio"
              value={aspectFilter}
              onChange={(e) => setAspectFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-2.5 py-2 text-xs text-[#F5F1E8] outline-none"
            >
              <option value="all" className="bg-[#0B1726]">
                Aspect Ratio: All
              </option>
              <option value="9:16" className="bg-[#0B1726]">
                9:16 Reels
              </option>
              <option value="1:1" className="bg-[#0B1726]">
                1:1 Square
              </option>
              <option value="16:9" className="bg-[#0B1726]">
                16:9 Wide
              </option>
            </select>

            <select
              aria-label="Resolution"
              value={resolutionFilter}
              onChange={(e) => setResolutionFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-2.5 py-2 text-xs text-[#F5F1E8] outline-none"
            >
              <option value="all" className="bg-[#0B1726]">
                Resolution: All
              </option>
              <option value="720p" className="bg-[#0B1726]">
                720p
              </option>
              <option value="1080p" className="bg-[#0B1726]">
                1080p
              </option>
              <option value="4K" className="bg-[#0B1726]">
                4K
              </option>
            </select>

            <select
              aria-label="Style"
              value={styleFilter}
              onChange={(e) => setStyleFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-2.5 py-2 text-xs text-[#F5F1E8] outline-none"
            >
              <option value="all" className="bg-[#0B1726]">
                Style: All
              </option>
              <option value="Festive" className="bg-[#0B1726]">
                Festive
              </option>
              <option value="Relaxing" className="bg-[#0B1726]">
                Relaxing
              </option>
              <option value="Arabesque" className="bg-[#0B1726]">
                Arabesque
              </option>
              <option value="Minimal" className="bg-[#0B1726]">
                Minimal
              </option>
              <option value="Spiritual" className="bg-[#0B1726]">
                Spiritual
              </option>
              <option value="Clean" className="bg-[#0B1726]">
                Clean
              </option>
            </select>

            <select
              aria-label="Color"
              value={colorFilter}
              onChange={(e) => setColorFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-2.5 py-2 text-xs text-[#F5F1E8] outline-none"
            >
              <option value="all" className="bg-[#0B1726]">
                Color: All
              </option>
              <option value="Gold" className="bg-[#0B1726]">
                Gold
              </option>
              <option value="Emerald" className="bg-[#0B1726]">
                Emerald
              </option>
              <option value="Blue" className="bg-[#0B1726]">
                Blue
              </option>
              <option value="Dark" className="bg-[#0B1726]">
                Dark
              </option>
              <option value="Rose" className="bg-[#0B1726]">
                Rose
              </option>
            </select>
          </div>

          {pagedTemplates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0C192A]/60 p-10 text-center text-xs text-[#8FA0B5]">
              No templates match your current filters.
            </div>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5'
                  : 'space-y-2.5'
              }
            >
              {pagedTemplates.map((tpl) => {
                const isSelected = selectedTemplate?.id === tpl.id;
                const isFav = favorites.includes(tpl.id);
                return (
                  <article
                    key={tpl.id}
                    onClick={() => {
                      setSelectedId(tpl.id);
                      setPreviewColor(tpl.accentHex);
                    }}
                    className={`group cursor-pointer overflow-hidden rounded-2xl border bg-[#0B1726] transition ${
                      isSelected
                        ? 'border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.25)]'
                        : 'border-slate-700/70 hover:border-[#D4AF6A]/60'
                    } ${viewMode === 'list' ? 'flex items-center gap-3 p-2.5' : 'flex flex-col'}`}
                  >
                    <div
                      className={`relative overflow-hidden bg-[#07111F] ${
                        viewMode === 'list' ? 'h-24 w-20 shrink-0 rounded-xl' : 'h-40 w-full'
                      }`}
                    >
                      <img
                        src={tpl.imageUrl}
                        alt={tpl.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[#07111F] shadow">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}

                      {tpl.badge && (
                        <span className="absolute bottom-2 left-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-[#07111F]">
                          {tpl.badge}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                      <div>
                        <h3 className="truncate text-xs font-bold text-[#F5F1E8]">{tpl.name}</h3>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {tpl.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded border border-slate-700 bg-[#07111F] px-1.5 py-0.5 text-[10px] text-[#AAB5C3]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-[#8FA0B5]">
                        <span>{tpl.aspectRatio}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-2.5 w-2.5" />
                          {tpl.durationRange}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-1 border-t border-slate-800/80 pt-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(tpl.id);
                            setShowPreviewModal(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#07111F] px-2 py-1 text-[10px] font-medium text-[#F5F1E8] hover:border-emerald-400/60"
                        >
                          <Eye className="h-3 w-3" />
                          Preview
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Customize ${tpl.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUseTemplate(tpl);
                            }}
                            className="rounded-lg border border-slate-700 bg-[#07111F] p-1 text-[#AAB5C3] hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Favorite ${tpl.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(tpl.id);
                            }}
                            className="rounded-lg border border-slate-700 bg-[#07111F] p-1 hover:border-[#D4AF6A]"
                          >
                            <Heart
                              className={`h-3 w-3 ${
                                isFav ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-slate-500'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {filteredTemplates.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#AAB5C3]">
              <p>
                Showing {(safePage - 1) * pageSize + 1} &ndash;{' '}
                {Math.min(filteredTemplates.length, safePage * pageSize)} of{' '}
                {filteredTemplates.length} templates
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-[#0C192A] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    className={`flex h-7 min-w-[28px] items-center justify-center rounded-lg border px-2 font-semibold ${
                      n === safePage
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                        : 'border-slate-700 bg-[#0C192A]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-[#0C192A] disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Selected Template Inspector & Quick Customization */}
        {selectedTemplate && (
          <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D4AF6A]/40 bg-[#0B1726]/95 p-4 xl:col-span-4">
            <div className="space-y-4">
              {/* Top Sort & View Toggle */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <select
                  aria-label="Sort templates"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="rounded-xl border border-slate-700 bg-[#07111F] px-3 py-1.5 text-xs text-[#F5F1E8] outline-none"
                >
                  <option value="popular">Sort by: Popular</option>
                  <option value="name_asc">Sort by: Name (A–Z)</option>
                  <option value="newest">Sort by: Custom First</option>
                </select>

                <div className="inline-flex rounded-xl border border-slate-700 bg-[#07111F] p-0.5">
                  <button
                    type="button"
                    aria-label="Grid view"
                    onClick={() => setViewMode('grid')}
                    className={`rounded-lg p-1.5 ${
                      viewMode === 'grid' ? 'bg-emerald-500/25 text-emerald-300' : 'text-[#AAB5C3]'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="List view"
                    onClick={() => setViewMode('list')}
                    className={`rounded-lg p-1.5 ${
                      viewMode === 'list' ? 'bg-emerald-500/25 text-emerald-300' : 'text-[#AAB5C3]'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Template Title */}
              <div className="flex items-start gap-2.5">
                <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF6A]" />
                <div>
                  <h2 className="text-base font-bold text-[#F5F1E8]">{selectedTemplate.name}</h2>
                  <p className="text-[11px] text-[#8FA0B5]">{selectedTemplate.description}</p>
                </div>
              </div>

              {/* Live Phone Preview + Specs Grid */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div
                  className="relative flex h-64 flex-col items-center justify-between overflow-hidden rounded-2xl border-2 bg-[#07111F] p-3 text-center"
                  style={{ borderColor: previewColor }}
                >
                  <img
                    src={selectedTemplate.imageUrl}
                    alt={selectedTemplate.name}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/35 to-black/75" />

                  <div className="relative z-10 mt-8 space-y-2">
                    <p
                      dir="rtl"
                      className="text-lg leading-relaxed text-white"
                      style={{
                        fontFamily: `'${previewFonts[previewFontIdx]}', serif`,
                        textShadow:
                          previewHighlights[previewHighlightIdx] === 'Glow'
                            ? `0 0 14px ${previewColor}`
                            : undefined,
                        textDecoration:
                          previewHighlights[previewHighlightIdx] === 'Underline'
                            ? `underline ${previewColor}`
                            : undefined,
                      }}
                    >
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                    </p>
                    <p className="text-[10px] leading-snug text-slate-200">
                      In the name of Allah, the Most Gracious, the Most Merciful.
                    </p>
                  </div>

                  <div className="relative z-10 flex w-full items-center justify-between rounded-lg bg-black/60 px-2 py-1 text-[10px] text-white">
                    <button
                      type="button"
                      onClick={() => setPreviewPlaying((p) => !p)}
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#07111F]"
                    >
                      {previewPlaying ? (
                        <Pause className="h-2.5 w-2.5 fill-current" />
                      ) : (
                        <Play className="h-2.5 w-2.5 fill-current" />
                      )}
                    </button>
                    <span>00:00 / 00:30</span>
                    <Volume2 className="h-3 w-3 text-slate-300" />
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  {[
                    ['Category', selectedTemplate.tags.join(', ')],
                    ['Aspect Ratio', `${selectedTemplate.aspectRatio} (Reels)`],
                    ['Resolution', selectedTemplate.resolution],
                    ['Duration', selectedTemplate.durationRange],
                    ['Text Style', previewFonts[previewFontIdx]],
                    ['Highlight', previewHighlights[previewHighlightIdx]],
                    ['Animation', selectedTemplate.animation],
                    ['Layers', selectedTemplate.layers],
                    ['License', selectedTemplate.license],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-start justify-between gap-2">
                      <span className="text-[#8FA0B5]">{k}</span>
                      <span className="text-right font-medium text-[#F5F1E8]">{v}</span>
                    </div>
                  ))}

                  <div className="pt-2">
                    <p className="mb-1.5 text-[#8FA0B5]">Theme Colors</p>
                    <div className="flex items-center gap-2">
                      {THEME_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Select theme color ${hex}`}
                          onClick={() => setPreviewColor(hex)}
                          className={`h-6 w-6 rounded-full border-2 transition ${
                            previewColor === hex ? 'scale-110 border-white' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Customization */}
              <div className="space-y-2 border-t border-slate-800 pt-3">
                <p className="text-xs font-bold text-[#F5F1E8]">
                  Quick Customization <span className="font-normal text-[#8FA0B5]">(Preview)</span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      label: 'Text Style',
                      icon: Type,
                      onClick: () => setPreviewFontIdx((i) => (i + 1) % previewFonts.length),
                    },
                    {
                      label: 'Colors',
                      icon: Palette,
                      onClick: () =>
                        setPreviewColor(
                          THEME_SWATCHES[
                            (THEME_SWATCHES.indexOf(previewColor) + 1) % THEME_SWATCHES.length
                          ],
                        ),
                    },
                    {
                      label: 'Background',
                      icon: ImageIcon,
                      onClick: () => setShowPreviewModal(true),
                    },
                    {
                      label: 'Highlight',
                      icon: Sparkles,
                      onClick: () =>
                        setPreviewHighlightIdx((i) => (i + 1) % previewHighlights.length),
                    },
                    {
                      label: 'Animation',
                      icon: Play,
                      onClick: () => setPreviewPlaying((p) => !p),
                    },
                    {
                      label: 'Layouts',
                      icon: LayoutGrid,
                      onClick: () => handleUseTemplate(selectedTemplate),
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.onClick}
                        className="flex flex-col items-center gap-1 rounded-xl border border-slate-700/80 bg-[#07111F] px-2 py-2 text-[10px] font-medium text-[#CBD5E1] transition hover:border-[#D4AF6A]/60 hover:text-white"
                      >
                        <Icon className="h-3.5 w-3.5 text-[#D4AF6A]" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="grid grid-cols-2 gap-2.5 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => toggleFavorite(selectedTemplate.id)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2.5 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]/60"
              >
                <Heart
                  className={`h-4 w-4 ${
                    isSelectedFavorite ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-[#AAB5C3]'
                  }`}
                />
                {isSelectedFavorite ? 'Favorited' : 'Add to Favorites'}
              </button>

              <button
                type="button"
                onClick={() => handleUseTemplate(selectedTemplate)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#C89B3C] px-3 py-2.5 text-xs font-bold text-[#07111F] shadow-[0_0_16px_rgba(212,175,106,0.28)] transition hover:brightness-110"
              >
                <Check className="h-4 w-4" />
                Use This Template
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Create Custom Template Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateCustomTemplate}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#D4AF6A]/45 bg-[#0B1726] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-[#F5F1E8]">Create Custom Template</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-[#AAB5C3] hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-[#AAB5C3]">Template Name</label>
                <input
                  type="text"
                  required
                  value={newTplName}
                  onChange={(e) => setNewTplName(e.target.value)}
                  placeholder="e.g., Golden Surah Al-Kahf"
                  className="w-full rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[#AAB5C3]">Category</label>
                  <select
                    value={newTplCategory}
                    onChange={(e) =>
                      setNewTplCategory(e.target.value as Exclude<CategoryKey, 'all' | 'mine'>)
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                  >
                    <option value="classic">Classic</option>
                    <option value="modern">Modern</option>
                    <option value="nature">Nature</option>
                    <option value="masjid">Masjid</option>
                    <option value="minimal">Minimal</option>
                    <option value="night">Night</option>
                    <option value="ramadan">Ramadan</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[#AAB5C3]">Aspect Ratio</label>
                  <select
                    value={newTplAspect}
                    onChange={(e) => setNewTplAspect(e.target.value as '9:16' | '1:1' | '16:9')}
                    className="w-full rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                  >
                    <option value="9:16">9:16 Reels</option>
                    <option value="1:1">1:1 Square</option>
                    <option value="16:9">16:9 Wide</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[#AAB5C3]">Background Scene</label>
                <select
                  value={newTplImage}
                  onChange={(e) => setNewTplImage(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                >
                  <option value="/images/hero-mosque.jpg">Sunset Mosque</option>
                  <option value="/images/tpl-night-moon.jpg">Crescent Night</option>
                  <option value="/images/tpl-waterfall.jpg">Forest Waterfall</option>
                  <option value="/images/tpl-kaaba.jpg">Holy Kaaba</option>
                  <option value="/images/hero-arch-mosque.jpg">Golden Arch Mosque</option>
                  <option value="/images/tpl-desert.jpg">Desert Dawn</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-[#F5F1E8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Save Template
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Preview Modal */}
      {showPreviewModal && selectedTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-[#D4AF6A]/50 bg-[#0B1726] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F5F1E8]">{selectedTemplate.name}</h3>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="rounded-lg p-1 text-[#AAB5C3] hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div
              className="relative flex h-96 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 p-4 text-center"
              style={{ borderColor: previewColor }}
            >
              <img
                src={selectedTemplate.imageUrl}
                alt={selectedTemplate.name}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-black/45" />
              <div className="relative z-10 space-y-3">
                <p
                  dir="rtl"
                  className="text-2xl text-white"
                  style={{
                    fontFamily: `'${previewFonts[previewFontIdx]}', serif`,
                    textShadow: `0 0 16px ${previewColor}`,
                  }}
                >
                  بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                </p>
                <p className="text-xs text-slate-200">
                  In the name of Allah, the Most Gracious, the Most Merciful.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPreviewModal(false);
                handleUseTemplate(selectedTemplate);
              }}
              className="w-full rounded-xl bg-[#D4AF6A] py-2.5 text-xs font-bold text-[#07111F]"
            >
              Use This Template
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
