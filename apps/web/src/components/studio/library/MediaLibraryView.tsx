import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CloudUpload,
  Download,
  FileAudio,
  FileImage,
  FileType,
  FileVideo,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Images,
  Loader2,
  Music,
  Pencil,
  Search,
  ShieldCheck,
  Star,
  Tag,
  Timer,
  Trash2,
  Video,
} from 'lucide-react';
import type { MediaAssetItem, ProjectSummary } from '@quran-reels/shared-types';
import { api, ApiError } from '../../../services/api.ts';
import { CURATED_BACKGROUNDS } from '../../studio-design/templateVisuals.ts';
import { CategoryTiles, Chip, DetailRow, FilterSelect, LibraryHeader, Pager, ViewToggle, formatBytes, formatDuration, type CategoryTile } from './LibraryUi.tsx';

/** Upload types accepted by the API (see UploadIntentRequestSchema). */
const ACCEPT = 'image/jpeg,image/png,video/mp4,video/quicktime,audio/mpeg,audio/wav,audio/mp4';
const MAX_BYTES = 250 * 1024 * 1024;
const PAGE_SIZES = [12, 24, 48];

/** A row in the library: an uploaded asset or one of the built-in backgrounds. */
interface LibraryItem {
  key: string;
  source: 'upload' | 'builtin';
  kind: 'image' | 'video' | 'audio';
  name: string;
  sizeBytes: number | null;
  mimeType: string;
  durationMs: number | null;
  createdAt: string | null;
  expiresAt: string | null;
  favorite: boolean;
  /** Built-in backgrounds have a static URL; uploads resolve a signed URL on demand. */
  staticUrl: string | null;
  gradient: string | null;
  upload?: MediaAssetItem;
}

function extOf(mime: string, name: string): string {
  const m = /\.([a-z0-9]{2,5})$/i.exec(name);
  if (m) return m[1].toUpperCase();
  return (mime.split('/')[1] ?? 'FILE').replace('quicktime', 'MOV').replace('mpeg', 'MP3').toUpperCase();
}

function assetTypeOf(file: File): 'image' | 'video' | 'audio' | null {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  return null;
}

export function MediaLibraryView({ accessToken }: { accessToken: string }) {
  const [media, setMedia] = useState<MediaAssetItem[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'largest' | 'name'>('newest');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [uploads, setUploads] = useState<Array<{ name: string; pct: number; error?: string }>>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const reload = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([api.listMedia(accessToken), api.listProjects(accessToken, 1, 50)]);
      setMedia(m.media.filter((x) => x.status !== 'pending_upload'));
      setProjects(p.projects);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your media.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const items: LibraryItem[] = useMemo(() => {
    const uploaded: LibraryItem[] = media.map((m) => ({
      key: `u:${m.id}`,
      source: 'upload',
      kind: m.assetType,
      name: m.fileName || `${m.assetType}-${m.id.slice(0, 6)}.${extOf(m.mimeType, '').toLowerCase()}`,
      sizeBytes: m.sizeBytes,
      mimeType: m.mimeType,
      durationMs: m.durationMs ?? null,
      createdAt: m.createdAt,
      expiresAt: m.expiresAt,
      favorite: Boolean(m.isFavorite),
      staticUrl: null,
      gradient: null,
      upload: m,
    }));
    const builtin: LibraryItem[] = CURATED_BACKGROUNDS.map((b) => ({
      key: `b:${b.id}`,
      source: 'builtin',
      kind: 'image',
      name: b.name,
      sizeBytes: null,
      mimeType: b.gradientCss ? 'gradient' : 'image/jpeg',
      durationMs: null,
      createdAt: null,
      expiresAt: null,
      favorite: false,
      staticUrl: b.imageUrl ?? null,
      gradient: b.gradientCss ?? null,
    }));
    return [...uploaded, ...builtin];
  }, [media]);

  const tiles: CategoryTile[] = [
    { id: 'all', label: 'All Media', count: items.length, icon: Images },
    { id: 'image', label: 'Images', count: items.filter((i) => i.kind === 'image' && i.source === 'upload').length, icon: ImageIcon },
    { id: 'video', label: 'Videos', count: items.filter((i) => i.kind === 'video').length, icon: Video },
    { id: 'audio', label: 'Audio', count: items.filter((i) => i.kind === 'audio').length, icon: Music },
    { id: 'backgrounds', label: 'Backgrounds', count: items.filter((i) => i.source === 'builtin').length, icon: Folder },
    { id: 'uploads', label: 'My Uploads', count: media.length, icon: CloudUpload },
    { id: 'favorites', label: 'Favorites', count: items.filter((i) => i.favorite).length, icon: Star },
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((i) => {
      if (category === 'image' && !(i.kind === 'image' && i.source === 'upload')) return false;
      if ((category === 'video' || category === 'audio') && i.kind !== category) return false;
      if (category === 'backgrounds' && i.source !== 'builtin') return false;
      if (category === 'uploads' && i.source !== 'upload') return false;
      if (category === 'favorites' && !i.favorite) return false;
      return !q || i.name.toLowerCase().includes(q);
    });
    const time = (i: LibraryItem) => (i.createdAt ? Date.parse(i.createdAt) : 0);
    return [...list].sort((a, b) =>
      sort === 'oldest' ? time(a) - time(b) : sort === 'largest' ? (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0) : sort === 'name' ? a.name.localeCompare(b.name) : time(b) - time(a),
    );
  }, [items, category, query, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const selected = items.find((i) => i.key === selectedKey) ?? pageItems[0] ?? null;

  // Signed preview URLs for the uploads that are on screen (and the selected one).
  const requestedRef = useRef(new Set<string>());
  useEffect(() => {
    const need = [...pageItems, ...(selected ? [selected] : [])].filter((i) => i.upload && !urls[i.key] && !requestedRef.current.has(i.key));
    if (need.length === 0) return;
    for (const i of need) requestedRef.current.add(i.key);
    let alive = true;
    void Promise.all(
      need.map((i) =>
        api
          .getMediaStreamUrl(accessToken, i.upload!.id)
          .then((r) => [i.key, r.streamUrl] as const)
          .catch(() => null),
      ),
    ).then((pairs) => {
      if (!alive) return;
      setUrls((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const p of pairs) {
          if (p) {
            next[p[0]] = p[1];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
    return () => {
      alive = false;
    };
  }, [pageItems, selected, accessToken, urls]);

  const usedBytes = media.reduce((sum, m) => sum + m.sizeBytes, 0);

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    for (const file of Array.from(files)) {
      const assetType = assetTypeOf(file);
      if (!assetType || !ACCEPT.split(',').includes(file.type)) {
        setUploads((u) => [...u, { name: file.name, pct: 0, error: 'Unsupported file type (JPG, PNG, MP4, MOV, MP3, WAV, M4A).' }]);
        continue;
      }
      if (file.size > MAX_BYTES) {
        setUploads((u) => [...u, { name: file.name, pct: 0, error: 'File is larger than 250 MB.' }]);
        continue;
      }
      setUploads((u) => [...u, { name: file.name, pct: 0 }]);
      const setPct = (pct: number, err?: string) => setUploads((u) => u.map((x) => (x.name === file.name ? { ...x, pct, error: err } : x)));
      try {
        const intent = await api.requestMediaUploadIntent(accessToken, { fileName: file.name, mimeType: file.type, sizeBytes: file.size, assetType });
        await api.uploadFileDirectToR2(intent.presignedPutUrl, file, (p) => setPct(p));
        await api.completeMediaUpload(accessToken, intent.mediaId);
        setPct(100);
        setSelectedKey(`u:${intent.mediaId}`);
      } catch (err) {
        setPct(0, err instanceof ApiError ? err.message : 'Upload failed.');
      }
    }
    await reload();
    window.setTimeout(() => setUploads((u) => u.filter((x) => x.error)), 2500);
  }

  async function toggleFavorite(item: LibraryItem) {
    if (!item.upload) return;
    const next = !item.favorite;
    setMedia((prev) => prev.map((m) => (m.id === item.upload!.id ? { ...m, isFavorite: next } : m)));
    try {
      await api.updateMedia(accessToken, item.upload.id, { isFavorite: next });
    } catch {
      setMedia((prev) => prev.map((m) => (m.id === item.upload!.id ? { ...m, isFavorite: !next } : m)));
    }
  }

  async function rename(item: LibraryItem) {
    if (!item.upload) return;
    const name = window.prompt('Rename file', item.name)?.trim();
    if (!name || name === item.name) return;
    try {
      await api.updateMedia(accessToken, item.upload.id, { fileName: name });
      setMedia((prev) => prev.map((m) => (m.id === item.upload!.id ? { ...m, fileName: name } : m)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Rename failed.');
    }
  }

  async function remove(item: LibraryItem) {
    if (!item.upload) return;
    if (!window.confirm(`Delete “${item.name}”? Projects using it will fall back to their template background.`)) return;
    try {
      await api.deleteMedia(accessToken, item.upload.id);
      setSelectedKey(null);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Delete failed.');
    }
  }

  async function useInProject(item: LibraryItem, projectId: string) {
    setError(null);
    try {
      if (item.upload) {
        if (item.kind === 'audio') {
          setError('Audio files are used as recitations: open the project’s Audio step and upload or pick it there.');
          return;
        }
        await api.updateProject(accessToken, projectId, { backgroundMediaId: item.upload.id });
      } else {
        const { project } = await api.getProject(accessToken, projectId);
        const settings = (project.settings ?? {}) as Record<string, unknown>;
        const design = (settings.design && typeof settings.design === 'object' ? settings.design : {}) as Record<string, unknown>;
        await api.updateProject(accessToken, projectId, {
          backgroundMediaId: null,
          settings: { design: { ...design, presetBackgroundUrl: item.gradient ?? item.staticUrl } } as never,
        });
      }
      const title = projects.find((p) => p.id === projectId)?.title ?? 'project';
      setNotice(`Set as the background of “${title}”.`);
      window.setTimeout(() => setNotice(null), 3500);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the project.');
    }
  }

  return (
    <div className="space-y-3.5">
      <LibraryHeader
        icon={Folder}
        title="Media Library"
        subtitle="Manage your images, videos, audio, and background assets for your Quran videos."
        actions={
          <>
            <div className="flex items-center gap-2 rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2">
              <HardDrive className="h-4 w-4 text-[#D4AF6A]" />
              <div className="text-[11px] leading-tight">
                <p className="font-semibold text-[#F5F1E8]">Storage used: {formatBytes(usedBytes)}</p>
                <p className="text-[#AAB5C3]">{media.length} uploaded file{media.length === 1 ? '' : 's'}</p>
              </div>
            </div>
            <input ref={fileRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => { void uploadFiles(e.target.files); e.target.value = ''; }} />
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-4 py-2.5 text-sm font-bold text-[#07111F] hover:brightness-105">
              <CloudUpload className="h-4 w-4" /> Upload Media
            </button>
          </>
        }
      />

      {uploads.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-[#D4AF6A]/20 bg-[#101C2C] p-3">
          {uploads.map((u) => (
            <div key={u.name} className="flex items-center gap-3 text-xs">
              {u.error ? <Trash2 className="h-3.5 w-3.5 text-rose-300" /> : u.pct >= 100 ? <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" /> : <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4AF6A]" />}
              <span className="w-56 truncate text-[#F5F1E8]">{u.name}</span>
              {u.error ? (
                <span className="text-rose-300">{u.error}</span>
              ) : (
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <span className="block h-full bg-[#0D806A] transition-all" style={{ width: `${u.pct}%` }} />
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {error && <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-[#34D399]/40 bg-[#0D806A]/20 p-3 text-xs text-[#6ee7b7]">{notice}</div>}

      <div className="grid gap-3.5 xl:grid-cols-12">
        <div className="min-w-0 space-y-3 xl:col-span-9">
          <CategoryTiles tiles={tiles} active={category} onChange={(id) => { setCategory(id); setPage(1); }} />
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#AAB5C3]" />
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search media…" className="w-full rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] py-2 pl-8 pr-3 text-xs text-[#F5F1E8] placeholder-[#AAB5C3]/60 focus:border-[#D4AF6A] focus:outline-none" />
            </label>
            <FilterSelect label="Sort by" value={sort} onChange={setSort} options={[['newest', 'Newest'], ['oldest', 'Oldest'], ['largest', 'Largest'], ['name', 'Name']]} />
            <ViewToggle value={view} onChange={setView} />
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void uploadFiles(e.dataTransfer.files);
            }}
          >
            {loading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="h-[180px] animate-pulse rounded-2xl bg-[#101C2C]" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-[#D4AF6A]/30 p-10 text-sm text-[#AAB5C3] hover:border-[#D4AF6A]">
                <CloudUpload className="h-8 w-8 text-[#D4AF6A]" />
                Nothing here yet. Click or drop files to upload (JPG, PNG, MP4, MOV, MP3, WAV, M4A · up to 250 MB).
              </button>
            ) : view === 'grid' ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {pageItems.map((i) => (
                  <MediaCard key={i.key} item={i} url={i.staticUrl ?? urls[i.key] ?? null} selected={selected?.key === i.key} onSelect={() => setSelectedKey(i.key)} onFavorite={() => void toggleFavorite(i)} />
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#D4AF6A]/20">
                {pageItems.map((i) => (
                  <button key={i.key} type="button" onClick={() => setSelectedKey(i.key)} className={`flex w-full items-center gap-3 border-b border-white/5 px-3 py-2 text-left last:border-0 ${selected?.key === i.key ? 'bg-[#0D806A]/15' : 'bg-[#101C2C] hover:bg-[#13233a]'}`}>
                    <KindIcon kind={i.kind} />
                    <span className="min-w-0 flex-1 truncate text-sm text-[#F5F1E8]">{i.name}</span>
                    <Chip>{i.source === 'builtin' ? 'Built-in' : extOf(i.mimeType, i.name)}</Chip>
                    <span className="w-20 text-right text-xs text-[#AAB5C3]">{formatBytes(i.sizeBytes)}</span>
                    <span className="w-24 text-right text-xs text-[#AAB5C3]">{i.createdAt ? new Date(i.createdAt).toLocaleDateString() : '—'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {filtered.length > 0 && (
            <Pager
              page={safePage}
              totalPages={totalPages}
              onPage={setPage}
              summary={`Showing ${(safePage - 1) * pageSize + 1} – ${Math.min(filtered.length, safePage * pageSize)} of ${filtered.length} items`}
              right={
                <label className="flex items-center gap-1.5 text-xs text-[#AAB5C3]">
                  Items per page:
                  <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="rounded-lg border border-[#D4AF6A]/20 bg-[#07111F] px-1.5 py-1 text-[#F5F1E8]">
                    {PAGE_SIZES.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
              }
            />
          )}
        </div>

        <aside className="xl:col-span-3">
          {selected && (
            <div className="space-y-3 rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3 xl:sticky xl:top-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[#F5F1E8]">
                <ImageIcon className="h-4 w-4 text-[#D4AF6A]" /> Media Preview
              </p>
              <div className="overflow-hidden rounded-xl bg-black">
                <MediaPreview item={selected} url={selected.staticUrl ?? urls[selected.key] ?? null} />
              </div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="min-w-0 break-words text-base font-bold text-[#F5F1E8]">{selected.name}</h3>
                {selected.upload && (
                  <button type="button" aria-label={selected.favorite ? 'Remove from favorites' : 'Add to favorites'} onClick={() => void toggleFavorite(selected)}>
                    <Star className={`h-5 w-5 ${selected.favorite ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-[#AAB5C3]'}`} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                <Chip tone="green">{selected.kind[0].toUpperCase() + selected.kind.slice(1)}</Chip>
                <Chip>{selected.source === 'builtin' ? 'Background' : 'My Upload'}</Chip>
              </div>
              <div>
                <DetailRow icon={FileType} label="Format" value={selected.gradient ? 'Gradient' : extOf(selected.mimeType, selected.name)} />
                <DetailRow icon={HardDrive} label="File Size" value={formatBytes(selected.sizeBytes)} />
                {selected.kind !== 'image' && <DetailRow icon={Timer} label="Duration" value={formatDuration(selected.durationMs)} />}
                <DetailRow icon={ShieldCheck} label="Source" value={selected.source === 'builtin' ? 'Built-in Library' : 'Your upload'} />
                <DetailRow icon={Calendar} label="Uploaded" value={selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '—'} />
                {selected.expiresAt && <DetailRow icon={Tag} label="Kept until" value={new Date(selected.expiresAt).toLocaleString()} />}
              </div>

              <UseInProject projects={projects} disabled={selected.kind === 'audio'} onUse={(pid) => void useInProject(selected, pid)} />

              <div className="grid grid-cols-2 gap-2">
                {selected.upload && (
                  <button type="button" onClick={() => void rename(selected)} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF6A]/30 px-2 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]">
                    <Pencil className="h-3.5 w-3.5" /> Rename
                  </button>
                )}
                {(selected.staticUrl || urls[selected.key]) && (
                  <a href={selected.staticUrl ?? urls[selected.key]} download={selected.name} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF6A]/30 px-2 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]">
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                )}
                {selected.upload && (
                  <button type="button" onClick={() => void remove(selected)} className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/10 px-2 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20">
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
              {selected.upload && (
                <p className="text-[10px] leading-snug text-[#AAB5C3]/80">Uploads are private to your account and are removed automatically after the retention period.</p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function KindIcon({ kind }: { kind: LibraryItem['kind'] }) {
  const Icon = kind === 'video' ? FileVideo : kind === 'audio' ? FileAudio : FileImage;
  return <Icon className="h-4 w-4 shrink-0 text-[#D4AF6A]" />;
}

function Waveform({ seed }: { seed: string }) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bars = Array.from({ length: 36 }, (_, i) => 0.25 + (((h >> (i % 24)) ^ (i * 2654435761)) % 75) / 100);
  return (
    <div className="flex h-full w-full items-center justify-center gap-[2px] bg-gradient-to-br from-[#2b1650] via-[#14203a] to-[#0b2a2a] px-3">
      {bars.map((b, i) => (
        <span key={i} className="w-[3px] rounded-full bg-gradient-to-t from-fuchsia-400 to-cyan-300" style={{ height: `${Math.min(95, b * 80)}%` }} />
      ))}
    </div>
  );
}

function MediaCard({ item, url, selected, onSelect, onFavorite }: { item: LibraryItem; url: string | null; selected: boolean; onSelect: () => void; onFavorite: () => void }) {
  return (
    <div role="button" tabIndex={0} onClick={onSelect} onKeyDown={(e) => e.key === 'Enter' && onSelect()} className={`group overflow-hidden rounded-2xl border bg-[#101C2C] transition ${selected ? 'border-[#34D399] shadow-[0_0_18px_rgba(52,211,153,0.35)]' : 'border-[#D4AF6A]/20 hover:border-[#D4AF6A]/60'}`}>
      <div className="relative aspect-video overflow-hidden bg-black">
        {item.kind === 'audio' ? (
          <Waveform seed={item.key} />
        ) : item.gradient ? (
          <div className="h-full w-full" style={{ background: item.gradient }} />
        ) : url ? (
          item.kind === 'video' ? <video src={url} muted preload="metadata" className="h-full w-full object-cover" /> : <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-[#AAB5C3]" /></div>
        )}
        <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
          <KindIcon kind={item.kind} /> {item.gradient ? 'GRADIENT' : extOf(item.mimeType, item.name)}
        </span>
        {item.durationMs ? <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">{formatDuration(item.durationMs)}</span> : null}
        {selected && <CheckCircle2 className="absolute right-1.5 top-1.5 h-5 w-5 fill-[#0D806A] text-white" />}
      </div>
      <div className="flex items-start justify-between gap-1 p-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[#F5F1E8]">{item.name}</p>
          <p className="text-[10px] text-[#AAB5C3]">{item.source === 'builtin' ? 'Built-in background' : formatBytes(item.sizeBytes)}</p>
        </div>
        {item.source === 'upload' && (
          <button type="button" aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'} onClick={(e) => { e.stopPropagation(); onFavorite(); }}>
            <Star className={`h-4 w-4 ${item.favorite ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-[#AAB5C3] group-hover:text-[#F5F1E8]'}`} />
          </button>
        )}
      </div>
    </div>
  );
}

function MediaPreview({ item, url }: { item: LibraryItem; url: string | null }) {
  if (item.gradient) return <div className="aspect-video w-full" style={{ background: item.gradient }} />;
  if (!url) return <div className="flex aspect-video items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-[#AAB5C3]" /></div>;
  if (item.kind === 'video') return <video src={url} controls className="aspect-video w-full bg-black" />;
  if (item.kind === 'audio')
    return (
      <div>
        <div className="aspect-video"><Waveform seed={item.key} /></div>
        <audio src={url} controls className="w-full" />
      </div>
    );
  return <img src={url} alt={item.name} className="aspect-video w-full object-cover" />;
}

function UseInProject({ projects, disabled, onUse }: { projects: ProjectSummary[]; disabled: boolean; onUse: (projectId: string) => void }) {
  const [pid, setPid] = useState('');
  useEffect(() => {
    if (!pid && projects[0]) setPid(projects[0].id);
  }, [projects, pid]);
  if (projects.length === 0) return <p className="text-[11px] text-[#AAB5C3]">Create a project to use this media.</p>;
  return (
    <div className="flex gap-1.5">
      <select aria-label="Project" value={pid} onChange={(e) => setPid(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-2 py-2 text-xs text-[#F5F1E8]">
        {projects.map((p) => (
          <option key={p.id} value={p.id}>{p.title}</option>
        ))}
      </select>
      <button
        type="button"
        disabled={disabled || !pid}
        title={disabled ? 'Audio is added as a recitation in the project’s Audio step' : 'Use as this project’s background'}
        onClick={() => onUse(pid)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0D806A] px-3 py-2 text-xs font-bold text-white hover:bg-[#0f9179] disabled:opacity-40"
      >
        <CheckCircle2 className="h-3.5 w-3.5" /> Use in Project
      </button>
    </div>
  );
}
