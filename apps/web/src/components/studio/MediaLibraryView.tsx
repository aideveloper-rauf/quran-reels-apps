import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Download,
  Film,
  FolderOpen,
  Heart,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Music,
  Pencil,
  Play,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MediaAssetItem } from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';

interface MediaLibraryViewProps {
  accessToken: string | null;
}

type MediaTab =
  | 'all'
  | 'images'
  | 'videos'
  | 'audio'
  | 'backgrounds'
  | 'overlays'
  | 'graphics'
  | 'uploads'
  | 'favorites';

type SortKey = 'newest' | 'name_asc' | 'size_desc';

interface UnifiedMediaItem {
  id: string;
  name: string;
  assetType: 'image' | 'video' | 'audio';
  usage: 'Background' | 'Overlay' | 'Graphic' | 'Recitation';
  format: string;
  resolution: string;
  sizeBytes: number;
  durationLabel?: string;
  source: 'Built-in Library' | 'My Uploads';
  license: string;
  uploadedAt: string;
  tags: string[];
  thumbUrl?: string;
  streamUrl?: string;
  isUploaded: boolean;
}

const FAV_MEDIA_KEY = 'quran_studio_fav_media_v1';

const BUILTIN_MEDIA: UnifiedMediaItem[] = [
  {
    id: 'builtin-mosque-sunset',
    name: 'mosque_sunset.jpg',
    assetType: 'image',
    usage: 'Background',
    format: 'JPG',
    resolution: '1920 × 1080 (16:9)',
    sizeBytes: 3_355_443,
    source: 'Built-in Library',
    license: 'Royalty Free',
    uploadedAt: '2026-11-20T10:24:00Z',
    tags: ['Mosque', 'Sunset', 'Islamic', 'Background'],
    thumbUrl: '/images/hero-mosque.jpg',
    streamUrl: '/images/hero-mosque.jpg',
    isUploaded: false,
  },
  {
    id: 'builtin-mosque-night',
    name: 'mosque_night.jpg',
    assetType: 'image',
    usage: 'Background',
    format: 'JPG',
    resolution: '1920 × 1080 (16:9)',
    sizeBytes: 2_936_012,
    source: 'Built-in Library',
    license: 'Royalty Free',
    uploadedAt: '2026-11-19T14:15:00Z',
    tags: ['Night', 'Crescent', 'Mosque'],
    thumbUrl: '/images/tpl-night-moon.jpg',
    streamUrl: '/images/tpl-night-moon.jpg',
    isUploaded: false,
  },
  {
    id: 'builtin-mountain-lake',
    name: 'mountain_lake.jpg',
    assetType: 'image',
    usage: 'Background',
    format: 'JPG',
    resolution: '1920 × 1080 (16:9)',
    sizeBytes: 4_299_161,
    source: 'Built-in Library',
    license: 'Royalty Free',
    uploadedAt: '2026-11-18T09:10:00Z',
    tags: ['Nature', 'Waterfall', 'Peace'],
    thumbUrl: '/images/tpl-waterfall.jpg',
    streamUrl: '/images/tpl-waterfall.jpg',
    isUploaded: false,
  },
  {
    id: 'builtin-desert-sunrise',
    name: 'desert_sunrise.jpg',
    assetType: 'image',
    usage: 'Background',
    format: 'JPG',
    resolution: '1920 × 1080 (16:9)',
    sizeBytes: 2_726_297,
    source: 'Built-in Library',
    license: 'Royalty Free',
    uploadedAt: '2026-11-17T08:30:00Z',
    tags: ['Desert', 'Sunrise', 'Spiritual'],
    thumbUrl: '/images/tpl-desert.jpg',
    streamUrl: '/images/tpl-desert.jpg',
    isUploaded: false,
  },
  {
    id: 'builtin-islamic-arch',
    name: 'islamic_arch.jpg',
    assetType: 'image',
    usage: 'Overlay',
    format: 'JPG',
    resolution: '1920 × 1080 (16:9)',
    sizeBytes: 4_089_446,
    source: 'Built-in Library',
    license: 'Royalty Free',
    uploadedAt: '2026-11-16T12:00:00Z',
    tags: ['Arch', 'Gold', 'Classic'],
    thumbUrl: '/images/hero-arch-mosque.jpg',
    streamUrl: '/images/hero-arch-mosque.jpg',
    isUploaded: false,
  },
  {
    id: 'builtin-kaaba-scene',
    name: 'holy_kaaba_makkah.jpg',
    assetType: 'image',
    usage: 'Background',
    format: 'JPG',
    resolution: '1080 × 1920 (9:16)',
    sizeBytes: 3_565_158,
    source: 'Built-in Library',
    license: 'Royalty Free',
    uploadedAt: '2026-11-15T16:45:00Z',
    tags: ['Kaaba', 'Makkah', 'Sanctuary'],
    thumbUrl: '/images/tpl-kaaba.jpg',
    streamUrl: '/images/tpl-kaaba.jpg',
    isUploaded: false,
  },
  {
    id: 'builtin-blossom-dawn',
    name: 'blossom_serenity.jpg',
    assetType: 'image',
    usage: 'Background',
    format: 'JPG',
    resolution: '1080 × 1920 (9:16)',
    sizeBytes: 2_516_582,
    source: 'Built-in Library',
    license: 'Royalty Free',
    uploadedAt: '2026-11-14T11:20:00Z',
    tags: ['Floral', 'Soft', 'Dawn'],
    thumbUrl: '/images/tpl-blossom.jpg',
    streamUrl: '/images/tpl-blossom.jpg',
    isUploaded: false,
  },
  {
    id: 'builtin-quran-rehal',
    name: 'quran_rehal_graphic.jpg',
    assetType: 'image',
    usage: 'Graphic',
    format: 'JPG',
    resolution: '1080 × 1080 (1:1)',
    sizeBytes: 1_887_436,
    source: 'Built-in Library',
    license: 'Royalty Free',
    uploadedAt: '2026-11-13T07:50:00Z',
    tags: ['Mushaf', 'Rehal', 'Graphic'],
    thumbUrl: '/images/quran-rehal.jpg',
    streamUrl: '/images/quran-rehal.jpg',
    isUploaded: false,
  },
  {
    id: 'builtin-al-fatihah-audio',
    name: 'al_fatihah_recitation.mp3',
    assetType: 'audio',
    usage: 'Recitation',
    format: 'MP3',
    resolution: 'Stereo · 44.1 kHz',
    sizeBytes: 422_350,
    durationLabel: '00:52',
    source: 'Built-in Library',
    license: 'Verified Quran Audio',
    uploadedAt: '2026-11-12T10:00:00Z',
    tags: ['Al-Fatihah', 'Recitation', 'MP3'],
    streamUrl: '/api/v1/quran/surahs/1/audio',
    isUploaded: false,
  },
  {
    id: 'builtin-al-ikhlas-audio',
    name: 'al_ikhlas_recitation.mp3',
    assetType: 'audio',
    usage: 'Recitation',
    format: 'MP3',
    resolution: 'Stereo · 44.1 kHz',
    sizeBytes: 340_000,
    durationLabel: '00:21',
    source: 'Built-in Library',
    license: 'Verified Quran Audio',
    uploadedAt: '2026-11-11T10:00:00Z',
    tags: ['Al-Ikhlas', 'Recitation', 'MP3'],
    streamUrl: '/api/v1/quran/surahs/112/audio',
    isUploaded: false,
  },
];

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function MediaLibraryView({ accessToken }: MediaLibraryViewProps) {
  const navigate = useNavigate();

  const [uploadedMedia, setUploadedMedia] = useState<MediaAssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<MediaTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [usageFilter, setUsageFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const [selectedId, setSelectedId] = useState<string>(BUILTIN_MEDIA[0].id);
  const [previewStreamUrl, setPreviewStreamUrl] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_MEDIA_KEY);
      return raw ? (JSON.parse(raw) as string[]) : ['builtin-mosque-sunset'];
    } catch {
      return ['builtin-mosque-sunset'];
    }
  });

  const loadMedia = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.listMedia(accessToken);
      setUploadedMedia(res.media);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load uploaded media.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const allItems = useMemo<UnifiedMediaItem[]>(() => {
    const mappedUploads: UnifiedMediaItem[] = uploadedMedia.map((m) => {
      const ext = m.mimeType.split('/')[1]?.toUpperCase() || m.assetType.toUpperCase();
      return {
        id: m.id,
        name: `${m.assetType}_${m.id.slice(0, 8)}.${ext.toLowerCase()}`,
        assetType: m.assetType,
        usage: m.assetType === 'audio' ? 'Recitation' : 'Background',
        format: ext,
        resolution: m.assetType === 'audio' ? 'Uploaded Audio' : 'Custom Upload',
        sizeBytes: m.sizeBytes,
        source: 'My Uploads',
        license: 'Private Upload',
        uploadedAt: m.createdAt,
        tags: [m.assetType, 'Upload', m.status],
        isUploaded: true,
      };
    });
    return [...mappedUploads, ...BUILTIN_MEDIA];
  }, [uploadedMedia]);

  const counts = useMemo(() => {
    return {
      all: allItems.length,
      images: allItems.filter((i) => i.assetType === 'image').length,
      videos: allItems.filter((i) => i.assetType === 'video').length,
      audio: allItems.filter((i) => i.assetType === 'audio').length,
      backgrounds: allItems.filter((i) => i.usage === 'Background').length,
      overlays: allItems.filter((i) => i.usage === 'Overlay').length,
      graphics: allItems.filter((i) => i.usage === 'Graphic').length,
      uploads: allItems.filter((i) => i.isUploaded).length,
      favorites: allItems.filter((i) => favorites.includes(i.id)).length,
    };
  }, [allItems, favorites]);

  const totalStorageBytes = useMemo(
    () => allItems.reduce((sum, i) => sum + i.sizeBytes, 0),
    [allItems],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allItems.filter((item) => {
      if (activeTab === 'images' && item.assetType !== 'image') return false;
      if (activeTab === 'videos' && item.assetType !== 'video') return false;
      if (activeTab === 'audio' && item.assetType !== 'audio') return false;
      if (activeTab === 'backgrounds' && item.usage !== 'Background') return false;
      if (activeTab === 'overlays' && item.usage !== 'Overlay') return false;
      if (activeTab === 'graphics' && item.usage !== 'Graphic') return false;
      if (activeTab === 'uploads' && !item.isUploaded) return false;
      if (activeTab === 'favorites' && !favorites.includes(item.id)) return false;

      if (typeFilter !== 'all' && item.assetType !== typeFilter) return false;
      if (usageFilter !== 'all' && item.usage !== usageFilter) return false;
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;

      if (q) {
        const hay = `${item.name} ${item.tags.join(' ')} ${item.format}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name_asc') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'size_desc') list.sort((a, b) => b.sizeBytes - a.sizeBytes);
    else list.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());

    return list;
  }, [
    allItems,
    activeTab,
    favorites,
    typeFilter,
    usageFilter,
    sourceFilter,
    searchQuery,
    sortBy,
  ]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, typeFilter, usageFilter, sourceFilter, searchQuery, sortBy, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedItem =
    allItems.find((i) => i.id === selectedId) ?? filteredItems[0] ?? allItems[0];

  useEffect(() => {
    if (!selectedItem) return;
    if (!selectedItem.isUploaded) {
      setPreviewStreamUrl(selectedItem.streamUrl ?? selectedItem.thumbUrl ?? null);
      return;
    }
    if (!accessToken) {
      setPreviewStreamUrl(null);
      return;
    }
    let cancelled = false;
    void api
      .getMediaStreamUrl(accessToken, selectedItem.id)
      .then((res) => {
        if (!cancelled) setPreviewStreamUrl(res.streamUrl);
      })
      .catch(() => {
        if (!cancelled) setPreviewStreamUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedItem, accessToken]);

  function toggleFavorite(id: string) {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev];
      try {
        localStorage.setItem(FAV_MEDIA_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function handleFileUpload(file: File) {
    if (!accessToken) {
      setError('Please sign in to upload media.');
      return;
    }
    setError(null);
    setUploadPct(0);
    const assetType = file.type.startsWith('image/')
      ? 'image'
      : file.type.startsWith('audio/')
        ? 'audio'
        : 'video';
    try {
      const intent = await api.requestMediaUploadIntent(accessToken, {
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        assetType,
      });
      await api.uploadFileDirectToR2(intent.presignedPutUrl, file, (pct) => setUploadPct(pct));
      await api.completeMediaUpload(accessToken, intent.mediaId);
      setUploadPct(null);
      setNotice(`Uploaded "${file.name}" to your Media Library.`);
      await loadMedia();
      setSelectedId(intent.mediaId);
    } catch (err) {
      setUploadPct(null);
      setError(err instanceof Error ? err.message : 'Media upload failed.');
    }
  }

  async function handleDeleteUpload(item: UnifiedMediaItem) {
    if (!accessToken || !item.isUploaded) return;
    setConfirmDeleteId(null);
    try {
      await api.deleteMedia(accessToken, item.id);
      setNotice(`Deleted "${item.name}".`);
      await loadMedia();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete media asset.');
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-[#07111F] px-5 py-4">
        <img
          src="/images/hero-mosque.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07111F]/95 via-[#07111F]/90 to-[#07111F]/70" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF6A]/50 bg-[#D4AF6A]/15 text-[#D4AF6A]">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#F5F1E8]">Media Library</h1>
              <p className="text-xs text-[#AAB5C3]">
                Manage your images, videos, audio, and background assets for your Quran videos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-[#0C192A]/90 px-3.5 py-2 text-xs">
              <Cloud className="h-4 w-4 text-emerald-400" />
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#8FA0B5]">Storage Usage</span>
                  <span className="font-semibold text-[#F5F1E8]">
                    {formatBytes(totalStorageBytes)} / 100 GB
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#D4AF6A]"
                    style={{
                      width: `${Math.min(100, Math.max(4, (totalStorageBytes / (1024 * 1024 * 500)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#C89B3C] px-4 py-2.5 text-xs font-bold text-[#07111F] shadow-[0_0_18px_rgba(212,175,106,0.28)] transition hover:brightness-110">
              <Upload className="h-4 w-4" />
              Upload Media
              <input
                type="file"
                className="hidden"
                accept="video/mp4,video/quicktime,image/jpeg,image/png,audio/mpeg,audio/wav,audio/mp4"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileUpload(f);
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Category Tile Tabs */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
        {[
          { key: 'all' as MediaTab, label: 'All Media', count: counts.all, icon: LayoutGrid },
          { key: 'images' as MediaTab, label: 'Images', count: counts.images, icon: ImageIcon },
          { key: 'videos' as MediaTab, label: 'Videos', count: counts.videos, icon: Film },
          { key: 'audio' as MediaTab, label: 'Audio', count: counts.audio, icon: Music },
          {
            key: 'backgrounds' as MediaTab,
            label: 'Backgrounds',
            count: counts.backgrounds,
            icon: Layers,
          },
          { key: 'overlays' as MediaTab, label: 'Overlays', count: counts.overlays, icon: Sparkles },
          { key: 'graphics' as MediaTab, label: 'Graphics', count: counts.graphics, icon: Star },
          { key: 'uploads' as MediaTab, label: 'My Uploads', count: counts.uploads, icon: Upload },
          { key: 'favorites' as MediaTab, label: 'Favorites', count: counts.favorites, icon: Heart },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition ${
                active
                  ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                  : 'border-slate-700/80 bg-[#0C192A] text-[#AAB5C3] hover:border-slate-500 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate text-[11px] font-semibold">{tab.label}</span>
              <span className="text-[10px] opacity-80">({tab.count})</span>
            </button>
          );
        })}
      </div>

      {uploadPct !== null && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2 text-xs text-emerald-200">
          Uploading media asset: {uploadPct}%
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2 text-xs text-emerald-200">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2-Column Main Workspace */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* LEFT COLUMN: Filter Bar + Media Grid + Pagination */}
        <div className="space-y-3.5 xl:col-span-8">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8FA0B5]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search media..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#0C192A] py-2 pl-8 pr-3 text-xs text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-emerald-400/60 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-2.5 py-2 text-xs text-[#F5F1E8] outline-none"
            >
              <option value="all">Type: All</option>
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="audio">Audio</option>
            </select>

            <select
              aria-label="Filter by Usage"
              value={usageFilter}
              onChange={(e) => setUsageFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-2.5 py-2 text-xs text-[#F5F1E8] outline-none"
            >
              <option value="all">Usage: All</option>
              <option value="Background">Background</option>
              <option value="Overlay">Overlay</option>
              <option value="Graphic">Graphic</option>
              <option value="Recitation">Recitation</option>
            </select>

            <select
              aria-label="Filter by Source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-2.5 py-2 text-xs text-[#F5F1E8] outline-none"
            >
              <option value="all">Source: All</option>
              <option value="Built-in Library">Built-in Library</option>
              <option value="My Uploads">My Uploads</option>
            </select>

            <select
              aria-label="Sort media"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-2.5 py-2 text-xs text-[#F5F1E8] outline-none"
            >
              <option value="newest">Sort by: Newest</option>
              <option value="name_asc">Sort by: Name</option>
              <option value="size_desc">Sort by: Size</option>
            </select>

            <div className="inline-flex rounded-xl border border-slate-700/80 bg-[#0C192A] p-0.5">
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

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div
                  key={i}
                  className="h-36 animate-pulse rounded-2xl border border-slate-800 bg-[#0C192A]/80"
                />
              ))}
            </div>
          ) : pagedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0C192A]/60 p-10 text-center text-xs text-[#8FA0B5]">
              No media items match your current filters.
            </div>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                  : 'space-y-2'
              }
            >
              {pagedItems.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const isFav = favorites.includes(item.id);

                return (
                  <article
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`group cursor-pointer overflow-hidden rounded-2xl border bg-[#0B1726] transition ${
                      isSelected
                        ? 'border-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.25)]'
                        : 'border-slate-700/70 hover:border-[#D4AF6A]/60'
                    } ${viewMode === 'list' ? 'flex items-center gap-3 p-2' : 'flex flex-col'}`}
                  >
                    <div
                      className={`relative overflow-hidden bg-[#07111F] ${
                        viewMode === 'list' ? 'h-16 w-24 shrink-0 rounded-xl' : 'h-28 w-full'
                      }`}
                    >
                      {item.thumbUrl ? (
                        <img
                          src={item.thumbUrl}
                          alt={item.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : item.assetType === 'audio' ? (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0F263C] via-[#131C31] to-[#07111F]">
                          <Music className="h-8 w-8 text-emerald-400/80" />
                        </div>
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#0D1C2E]">
                          <Film className="h-8 w-8 text-[#D4AF6A]/80" />
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[#07111F]">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}

                      <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-[#F5F1E8]">
                        {item.format}
                      </span>

                      {item.durationLabel && (
                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-[#F5F1E8]">
                          {item.durationLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 items-center justify-between gap-2 p-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#F5F1E8]">{item.name}</p>
                        <p className="truncate text-[10px] text-[#8FA0B5]">
                          {item.resolution} &middot; {formatBytes(item.sizeBytes)}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-label={`Favorite ${item.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(item.id);
                        }}
                        className="shrink-0 rounded p-1 hover:bg-slate-800"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            isFav ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-slate-500'
                          }`}
                        />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {filteredItems.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#AAB5C3]">
              <p>
                Showing {(safePage - 1) * pageSize + 1} &ndash;{' '}
                {Math.min(filteredItems.length, safePage * pageSize)} of {filteredItems.length}{' '}
                items
              </p>

              <div className="flex items-center gap-2">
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

                <select
                  aria-label="Items per page"
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="ml-2 rounded-lg border border-slate-700 bg-[#0C192A] px-2 py-1 text-xs text-[#F5F1E8]"
                >
                  <option value={8}>8 / page</option>
                  <option value={12}>12 / page</option>
                  <option value={24}>24 / page</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Media Preview & Inspector */}
        {selectedItem && (
          <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D4AF6A]/40 bg-[#0B1726]/95 p-4 xl:col-span-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <ImageIcon className="h-4 w-4 text-[#D4AF6A]" />
                <h2 className="text-sm font-bold text-[#F5F1E8]">Media Preview</h2>
              </div>

              {/* Media Preview Stage */}
              <div className="overflow-hidden rounded-xl border border-slate-700 bg-[#07111F]">
                {selectedItem.assetType === 'image' && previewStreamUrl ? (
                  <img
                    src={previewStreamUrl}
                    alt={selectedItem.name}
                    className="h-48 w-full object-cover"
                  />
                ) : selectedItem.assetType === 'video' && previewStreamUrl ? (
                  <video src={previewStreamUrl} controls className="h-48 w-full object-cover" />
                ) : selectedItem.assetType === 'audio' ? (
                  <div className="flex h-40 flex-col items-center justify-center gap-3 p-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/15 text-emerald-300">
                      <Play className="h-5 w-5 fill-current" />
                    </div>
                    {previewStreamUrl && (
                      <audio src={previewStreamUrl} controls className="w-full" />
                    )}
                  </div>
                ) : (
                  <div className="flex h-40 items-center justify-center text-xs text-[#8FA0B5]">
                    Preview loading...
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate text-sm font-bold text-[#F5F1E8]">
                    {selectedItem.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(selectedItem.id)}
                    className="rounded p-1 hover:bg-slate-800"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        favorites.includes(selectedItem.id)
                          ? 'fill-[#D4AF6A] text-[#D4AF6A]'
                          : 'text-slate-500'
                      }`}
                    />
                  </button>
                </div>
                <div className="mt-1.5 flex gap-1.5">
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-emerald-300">
                    {selectedItem.assetType}
                  </span>
                  <span className="rounded-full border border-slate-700 bg-[#07111F] px-2.5 py-0.5 text-[10px] text-[#AAB5C3]">
                    {selectedItem.usage}
                  </span>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
                {[
                  ['Resolution', selectedItem.resolution],
                  ['File Size', formatBytes(selectedItem.sizeBytes)],
                  ['Format', selectedItem.format],
                  ['Source', selectedItem.source],
                  ['License', selectedItem.license],
                  ['Uploaded', new Date(selectedItem.uploadedAt).toLocaleString()],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="text-[#8FA0B5]">{k}</span>
                    <span className="font-medium text-[#F5F1E8]">{v}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-3">
                <p className="text-[11px] font-semibold text-[#8FA0B5]">Tags</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedItem.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-slate-700 bg-[#07111F] px-2.5 py-0.5 text-[10px] text-[#CBD5E1]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/app/studio/new')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Use in Project
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/app/studio/new')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[#07111F] px-2.5 py-2 text-xs font-medium text-[#F5F1E8] hover:border-slate-500"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                {previewStreamUrl ? (
                  <a
                    href={previewStreamUrl}
                    download={selectedItem.name}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[#07111F] px-2.5 py-2 text-xs font-medium text-[#F5F1E8] hover:border-slate-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                ) : (
                  <span className="inline-flex items-center justify-center rounded-xl border border-slate-800 bg-[#07111F] px-2.5 py-2 text-xs text-slate-500">
                    Download
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => toggleFavorite(selectedItem.id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-xs font-medium text-[#F5F1E8] hover:border-[#D4AF6A]"
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      favorites.includes(selectedItem.id)
                        ? 'fill-[#D4AF6A] text-[#D4AF6A]'
                        : 'text-[#AAB5C3]'
                    }`}
                  />
                  {favorites.includes(selectedItem.id) ? 'Favorited' : 'Add to Favorites'}
                </button>

                {selectedItem.isUploaded ? (
                  confirmDeleteId === selectedItem.id ? (
                    <button
                      type="button"
                      onClick={() => void handleDeleteUpload(selectedItem)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedItem.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-[#07111F] px-3 py-2 text-xs text-slate-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Built-in
                  </button>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
