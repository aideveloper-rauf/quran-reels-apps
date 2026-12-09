import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Film,
  FolderUp,
  Headphones,
  Loader2,
  Mic,
  Play,
  RefreshCw,
  Search,
  Star,
  Trash2,
  UploadCloud,
  Volume2,
} from 'lucide-react';
import type { Recitation } from '@quran-reels/shared-types';
import { StudioSelect } from '../studio/StudioSelect.tsx';

export type AudioLibraryTab = 'library' | 'uploads' | 'extract_video' | 'favorites' | 'recent';

interface RecitationListPanelProps {
  activeTab: AudioLibraryTab;
  onChangeTab: (tab: AudioLibraryTab) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  sortBy: 'name' | 'duration';
  onSortChange: (val: 'name' | 'duration') => void;
  recitations: Recitation[];
  loading: boolean;
  selectedRecitationId: string | null;
  favoriteIds: Set<string>;
  onSelectRecitation: (rec: Recitation) => void;
  onPlayRecitation: (rec: Recitation) => void;
  onToggleFavorite: (recId: string) => void;
  onDeleteUpload: (recId: string) => void;
  onUploadFile: (file: File) => void;
  onExtractFromVideo: (file: File, format: 'mp3' | 'wav') => void;
  uploadState: {
    uploading: boolean;
    progress: number;
    fileName: string | null;
    error: string | null;
  };
  onRetryUpload: () => void;
  /** The project's selected verses, used to show whether each recording covers them. */
  projectVerses?: Array<{ surahNumber: number; ayahNumber: number }>;
}

export type RecitationCoverage = 'full' | 'partial' | 'none' | 'no_audio';

export function getRecitationCoverage(
  rec: Recitation,
  verses: Array<{ surahNumber: number; ayahNumber: number }>,
): RecitationCoverage {
  if (!rec.hasAudioStream) return 'no_audio';
  if (verses.length === 0) return 'full';
  const covered = verses.filter(
    (v) => v.surahNumber === rec.surahNumber && v.ayahNumber >= rec.ayahStart && v.ayahNumber <= rec.ayahEnd,
  ).length;
  if (covered === verses.length) return 'full';
  return covered > 0 ? 'partial' : 'none';
}

const COVERAGE_BADGE: Record<RecitationCoverage, { label: string; className: string }> = {
  full: { label: 'Covers your verses', className: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300' },
  partial: { label: 'Partial coverage', className: 'border-amber-400/45 bg-amber-500/15 text-amber-200' },
  none: { label: 'Different verses', className: 'border-slate-500/40 bg-slate-500/10 text-slate-300' },
  no_audio: { label: 'No audio file', className: 'border-rose-500/40 bg-rose-500/10 text-rose-200' },
};

function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return '--:--';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatReading(reading: string): string {
  if (reading === 'hafs_an_asim') return "Hafs 'an Asim";
  if (reading === 'warsh_an_nafi') return "Warsh 'an Nafi";
  return reading;
}

export function RecitationListPanel({
  activeTab,
  onChangeTab,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  recitations,
  loading,
  selectedRecitationId,
  favoriteIds,
  onSelectRecitation,
  onPlayRecitation,
  onToggleFavorite,
  onDeleteUpload,
  onUploadFile,
  onExtractFromVideo,
  uploadState,
  onRetryUpload,
  projectVerses = [],
}: RecitationListPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [extractFormat, setExtractFormat] = useState<'mp3' | 'wav'>('mp3');
  const [dragOver, setDragOver] = useState(false);

  const tabs: Array<{ id: AudioLibraryTab; label: string }> = [
    { id: 'library', label: 'Recitation Library' },
    { id: 'uploads', label: 'My Uploads' },
    { id: 'extract_video', label: 'Extract from Video' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'recent', label: 'Recent' },
  ];

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    onUploadFile(files[0]);
  }

  return (
    <section
      aria-label="Recitation Library"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 lg:h-[540px]"
    >
      {/* Tabs */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5 border-b border-[#D4AF6A]/20 pb-2.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                  : 'border border-transparent text-[#AAB5C3] hover:bg-[#07111F]/60 hover:text-[#F5F1E8]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search & Sort */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#AAB5C3]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search reciter, Arabic name, Surah..."
            aria-label="Search recitations"
            className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] py-1.5 pl-8 pr-3 text-xs text-[#F5F1E8] placeholder-[#AAB5C3]/50 focus:border-[#D4AF6A] focus:outline-none"
          />
        </div>
        <StudioSelect
          ariaLabel="Sort recitations"
          compact
          className="w-40 shrink-0"
          value={sortBy}
          onChange={(val) => onSortChange(val as 'name' | 'duration')}
          options={[
            { value: 'name', label: 'Sort: Name (A–Z)' },
            { value: 'duration', label: 'Sort: Duration' },
          ]}
        />
      </div>

      {/* Extract Audio from Video Zone */}
      {activeTab === 'extract_video' && (
        <div className="mb-3 rounded-xl border border-dashed border-[#D4AF6A]/40 bg-[#07111F]/75 p-3">
          <input
            ref={videoInputRef}
            type="file"
            accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onExtractFromVideo(f, extractFormat);
              e.target.value = '';
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF6A]/35 bg-[#101C2C] text-[#D4AF6A]">
                <Film className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#F5F1E8]">
                  Extract MP3 / WAV Audio from Video
                </p>
                <p className="text-[11px] text-[#AAB5C3]">
                  Upload MP4, MOV, or WEBM; FFmpeg extracts clean audio directly for your Reels.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-lg border border-[#D4AF6A]/30 bg-[#101C2C] p-0.5 text-[10px]">
                {(['mp3', 'wav'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setExtractFormat(fmt)}
                    className={`rounded px-2 py-1 font-bold uppercase ${
                      extractFormat === fmt
                        ? 'bg-[#0D806A] text-[#F5F1E8]'
                        : 'text-[#AAB5C3]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={uploadState.uploading}
                onClick={() => videoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF6A]/45 bg-[#D4AF6A]/15 px-3 py-1.5 text-xs font-semibold text-[#D4AF6A] hover:bg-[#D4AF6A]/25 disabled:opacity-50"
              >
                {uploadState.uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FolderUp className="h-3.5 w-3.5" />}
                {uploadState.uploading ? `Extracting (${uploadState.progress}%)` : 'Select Video'}
              </button>
            </div>
          </div>
          {uploadState.error && (
            <p className="mt-2 rounded-lg border border-red-400/30 bg-red-950/30 px-2.5 py-1.5 text-[11px] text-red-200">
              {uploadState.error}
            </p>
          )}
        </div>
      )}

      {/* My Uploads Drag-and-Drop Zone */}
      {activeTab === 'uploads' && (
        <div className="mb-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`rounded-xl border border-dashed p-3 text-center transition-colors ${
              dragOver
                ? 'border-[#D4AF6A] bg-[#D4AF6A]/10'
                : 'border-[#D4AF6A]/35 bg-[#07111F]/70'
            }`}
          >
            {uploadState.uploading ? (
              <div className="space-y-2 py-1">
                <div className="flex items-center justify-center gap-2 text-xs text-[#F5F1E8]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF6A]" />
                  <span>
                    Uploading <strong className="text-[#D4AF6A]">{uploadState.fileName}</strong> ({uploadState.progress}%)
                  </span>
                </div>
                <div className="mx-auto h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[#101C2C]">
                  <div
                    className="h-full bg-[#0D806A] transition-all"
                    style={{ width: `${uploadState.progress}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:justify-between sm:text-left">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF6A]/30 bg-[#101C2C] text-[#D4AF6A]">
                    <UploadCloud className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#F5F1E8]">
                      Upload Your Quran Recitation
                    </p>
                    <p className="text-[11px] text-[#AAB5C3]">
                      Drag &amp; drop MP3, WAV, or M4A (max 50MB). Automatically linked to your selected Surah/Ayahs.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#D4AF6A]/45 bg-[#D4AF6A]/15 px-3 py-1.5 text-xs font-semibold text-[#D4AF6A] hover:bg-[#D4AF6A]/25"
                >
                  <FolderUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Browse File
                </button>
              </div>
            )}

            {uploadState.error && (
              <div className="mt-2 flex items-center justify-between rounded-lg border border-red-400/30 bg-red-950/30 px-2.5 py-1.5 text-left text-[11px] text-red-200">
                <span>{uploadState.error}</span>
                <button
                  type="button"
                  onClick={onRetryUpload}
                  className="ml-2 inline-flex shrink-0 items-center gap-1 rounded border border-red-300/40 px-2 py-0.5 font-medium text-red-100 hover:bg-red-900/40"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* List */}
      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {loading ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 text-xs text-[#AAB5C3]">
            <Loader2 className="h-5 w-5 animate-spin text-[#D4AF6A]" />
            Loading recitations...
          </div>
        ) : recitations.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF6A]/20 bg-[#07111F]/40 p-6 text-center">
            <Headphones className="h-7 w-7 text-[#D4AF6A]/60" aria-hidden="true" />
            <p className="text-xs font-medium text-[#F5F1E8]">
              {activeTab === 'uploads'
                ? 'No uploaded recitations yet'
                : activeTab === 'favorites'
                  ? 'No favorite recitations yet'
                  : activeTab === 'recent'
                    ? 'No recently previewed recitations'
                    : 'No recitations match your current filters'}
            </p>
            <p className="text-[11px] text-[#AAB5C3]">
              {activeTab === 'uploads'
                ? 'Upload an MP3, WAV, or M4A recitation above to use your own audio.'
                : 'Try clearing search or resetting filters.'}
            </p>
          </div>
        ) : (
          recitations.map((rec) => {
            const isSelected = rec.id === selectedRecitationId;
            const isFav = favoriteIds.has(rec.id);
            const coverage = getRecitationCoverage(rec, projectVerses);
            const displayName = rec.reciterName ?? 'User Recitation';
            const initials = displayName
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('');

            return (
              <div
                key={rec.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectRecitation(rec)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRecitation(rec);
                  }
                }}
                className={`group flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-2.5 transition-all ${
                  isSelected
                    ? 'border-[#0D806A] bg-[#0D806A]/15 shadow-[0_0_0_1px_rgba(13,128,106,0.35)]'
                    : 'border-[#D4AF6A]/15 bg-[#07111F]/70 hover:border-[#D4AF6A]/40 hover:bg-[#07111F]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {/* Real reciter photo (Qurani.ai), otherwise initials / mic avatar */}
                  {rec.reciterImageUrl ? (
                    <img
                      src={rec.reciterImageUrl}
                      alt=""
                      loading="lazy"
                      className="h-10 w-10 shrink-0 rounded-xl border border-[#D4AF6A]/30 object-cover"
                    />
                  ) : (
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-xs font-bold ${
                      rec.isUserUpload
                        ? 'border-[#D4AF6A]/40 bg-[#D4AF6A]/15 text-[#D4AF6A]'
                        : 'border-[#0D806A]/40 bg-[#0D806A]/20 text-[#F5F1E8]'
                    }`}
                  >
                    {rec.isUserUpload ? (
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      initials || <Volume2 className="h-4 w-4" />
                    )}
                  </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-[#F5F1E8]">
                        {displayName}
                      </p>
                      {rec.reciterNameArabic && (
                        <span
                          dir="rtl"
                          className="font-arabic text-xs text-[#D4AF6A]"
                        >
                          {rec.reciterNameArabic}
                        </span>
                      )}
                      {rec.quraniReciter ? (
                        rec.exactAyahTiming ? (
                          <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-200">
                            Exact ayah timing
                          </span>
                        ) : (
                          <span className="rounded-full border border-sky-400/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-200">
                            Whole surah
                          </span>
                        )
                      ) : !rec.isUserUpload ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-[#0D806A]/45 bg-[#0D806A]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#7ee8d2]">
                          <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                          Verified
                        </span>
                      ) : (
                        <span className="rounded-full border border-[#D4AF6A]/40 bg-[#D4AF6A]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#D4AF6A]">
                          My Upload
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#AAB5C3]">
                      <span>{formatReading(rec.reading)}</span>
                      {rec.style && (
                        <>
                          <span>•</span>
                          <span className="capitalize">{rec.style}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>
                        Surah {rec.surahNumber} ({rec.ayahStart}–{rec.ayahEnd})
                      </span>
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${COVERAGE_BADGE[coverage].className}`}
                      >
                        {COVERAGE_BADGE[coverage].label}
                      </span>
                      {rec.reciterCountry && (
                        <>
                          <span>•</span>
                          <span>{rec.reciterCountry}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>{rec.quraniReciter ? 'Qurani.ai' : rec.licenseType}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="hidden items-center gap-1 rounded-md border border-[#D4AF6A]/20 bg-[#101C2C] px-2 py-0.5 text-[11px] text-[#AAB5C3] sm:inline-flex">
                    <Clock className="h-3 w-3 text-[#D4AF6A]" aria-hidden="true" />
                    {rec.durationMs > 0 ? formatDuration(rec.durationMs) : '—'}
                  </span>

                  <button
                    type="button"
                    aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(rec.id);
                    }}
                    className={`rounded-lg p-1.5 transition-colors ${
                      isFav
                        ? 'text-[#D4AF6A] hover:bg-[#D4AF6A]/15'
                        : 'text-[#AAB5C3]/60 hover:bg-[#101C2C] hover:text-[#D4AF6A]'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-[#D4AF6A]' : ''}`} />
                  </button>

                  {rec.isUserUpload && (
                    <button
                      type="button"
                      aria-label="Delete uploaded recitation"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteUpload(rec.id);
                      }}
                      className="rounded-lg p-1.5 text-[#AAB5C3]/70 hover:bg-red-950/40 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label={`Play ${displayName}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayRecitation(rec);
                    }}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                      isSelected
                        ? 'border-[#0D806A] bg-[#0D806A] text-[#F5F1E8]'
                        : 'border-[#D4AF6A]/35 bg-[#101C2C] text-[#D4AF6A] hover:border-[#D4AF6A]'
                    }`}
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
