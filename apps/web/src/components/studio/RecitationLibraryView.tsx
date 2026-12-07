import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  AudioLines,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Headphones,
  Heart,
  Info,
  LayoutGrid,
  List,
  Mic,
  Pause,
  Play,
  Plus,
  Search,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Star,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { QuranSurah, Recitation, Reciter } from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';

interface RecitationLibraryViewProps {
  accessToken: string | null;
}

type ReciterFilterTab = 'all' | 'favorites' | 'recent';
type DetailTab = 'recitations' | 'info' | 'coverage' | 'license';
type SortKey = 'popular' | 'name_asc' | 'surahs';

const FAV_RECITERS_KEY = 'recitation_lib_fav_reciters_v1';
const FAV_SURAHS_KEY = 'recitation_lib_fav_surahs_v1';
const RECENT_RECITERS_KEY = 'recitation_lib_recent_reciters_v1';

const FALLBACK_RECITERS: Array<Reciter & { country?: string }> = [
  {
    id: 'mishary-alafasy',
    name: 'Mishary Rashid Alafasy',
    nameArabic: 'مشاري راشد العفاسي',
    reading: "Hafs 'an Asim",
    style: 'Murattal',
    country: 'Kuwait',
  },
  {
    id: 'abdul-rahman-al-sudais',
    name: 'Abdul Rahman Al-Sudais',
    nameArabic: 'عبد الرحمن السديس',
    reading: "Hafs 'an Asim",
    style: 'Murattal',
    country: 'Saudi Arabia',
  },
  {
    id: 'saad-al-ghamdi',
    name: 'Saad Al-Ghamdi',
    nameArabic: 'سعد الغامدي',
    reading: "Hafs 'an Asim",
    style: 'Murattal',
    country: 'Saudi Arabia',
  },
  {
    id: 'yasser-al-dosari',
    name: 'Yasser Al-Dosari',
    nameArabic: 'ياسر الدوسري',
    reading: "Hafs 'an Asim",
    style: 'Mujawwad',
    country: 'Saudi Arabia',
  },
  {
    id: 'maher-al-muaiqly',
    name: 'Maher Al-Muaiqly',
    nameArabic: 'ماهر المعيقلي',
    reading: "Hafs 'an Asim",
    style: 'Murattal',
    country: 'Saudi Arabia',
  },
  {
    id: 'ali-jaber',
    name: 'Ali Jaber',
    nameArabic: 'علي جابر',
    reading: "Hafs 'an Asim",
    style: 'Murattal',
    country: 'Saudi Arabia',
  },
];

function formatDuration(sec: number): string {
  const sTotal = Math.max(0, Math.round(sec));
  const hrs = Math.floor(sTotal / 3600);
  const mins = Math.floor((sTotal % 3600) / 60);
  const secs = sTotal % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getQariPhotoUrl(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('sudais')) return '/images/qaris/qari-sudais.svg';
  if (n.includes('ghamdi')) return '/images/qaris/qari-ghamdi.svg';
  if (n.includes('dosari')) return '/images/qaris/qari-dosari.svg';
  if (n.includes('muaiqly')) return '/images/qaris/qari-muaiqly.svg';
  if (n.includes('jaber')) return '/images/qaris/qari-jaber.svg';
  return '/images/qaris/qari-alafasy.svg';
}

function estimateSurahDurationSec(ayahCount: number): number {
  return Math.max(25, ayahCount * 9);
}

export function RecitationLibraryView({ accessToken }: RecitationLibraryViewProps) {
  const navigate = useNavigate();

  const [reciters, setReciters] = useState<Array<Reciter & { country?: string }>>([]);
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [reciterTab, setReciterTab] = useState<ReciterFilterTab>('all');
  const [reciterSearch, setReciterSearch] = useState('');
  const [reciterPage, setReciterPage] = useState(1);

  const [surahFilter, setSurahFilter] = useState<string>('all');
  const [readingFilter, setReadingFilter] = useState<string>('all');
  const [styleFilter, setStyleFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showMyRecitationsOnly, setShowMyRecitationsOnly] = useState(false);

  const [selectedReciterId, setSelectedReciterId] = useState<string>('');
  const [detailTab, setDetailTab] = useState<DetailTab>('recitations');
  const [selectedSurahNumbers, setSelectedSurahNumbers] = useState<number[]>([1]);

  const [favReciters, setFavReciters] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_RECITERS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [favSurahs, setFavSurahs] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_SURAHS_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [1];
    } catch {
      return [1];
    }
  });
  const [recentReciters, setRecentReciters] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_RECITERS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingSurahNum, setPlayingSurahNum] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioCurrentSec, setAudioCurrentSec] = useState(0);
  const [audioDurationSec, setAudioDurationSec] = useState(0);
  const [volume, setVolume] = useState(0.85);

  // Upload Recitation modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadSurah, setUploadSurah] = useState(1);
  const [uploadAyahStart, setUploadAyahStart] = useState(1);
  const [uploadAyahEnd, setUploadAyahEnd] = useState(7);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reciterRes, recitationRes, surahRes] = await Promise.all([
        api.getReciters().catch(() => ({ reciters: [] as Reciter[] })),
        api.getRecitations().catch(() => ({ recitations: [] as Recitation[] })),
        api.getSurahs(),
      ]);

      const mergedReciters: Array<Reciter & { country?: string }> =
        reciterRes.reciters.length > 0
          ? reciterRes.reciters.map((r) => ({
              ...r,
              country: r.name.toLowerCase().includes('afasy') ? 'Kuwait' : 'Saudi Arabia',
            }))
          : FALLBACK_RECITERS;

      setReciters(mergedReciters);
      setRecitations(recitationRes.recitations);
      setSurahs(surahRes.surahs);

      setSelectedReciterId((prev) => prev || mergedReciters[0]?.id || '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load Recitation Library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  const readings = useMemo(
    () => Array.from(new Set(reciters.map((r) => r.reading).filter(Boolean))),
    [reciters],
  );
  const styles = useMemo(
    () => Array.from(new Set(reciters.map((r) => r.style).filter((s): s is string => Boolean(s)))),
    [reciters],
  );

  const filteredReciters = useMemo(() => {
    const q = reciterSearch.trim().toLowerCase();
    const list = reciters.filter((r) => {
      if (reciterTab === 'favorites' && !favReciters.includes(r.id)) return false;
      if (reciterTab === 'recent' && !recentReciters.includes(r.id)) return false;
      if (readingFilter !== 'all' && r.reading !== readingFilter) return false;
      if (styleFilter !== 'all' && (r.style ?? '') !== styleFilter) return false;
      if (q) {
        const hay = `${r.name} ${r.nameArabic ?? ''} ${r.country ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [reciters, reciterTab, favReciters, recentReciters, readingFilter, styleFilter, reciterSearch, sortBy]);

  const recitersPerPage = 6;
  const totalReciterPages = Math.max(1, Math.ceil(filteredReciters.length / recitersPerPage));
  const safeReciterPage = Math.min(reciterPage, totalReciterPages);
  const pagedReciters = filteredReciters.slice(
    (safeReciterPage - 1) * recitersPerPage,
    safeReciterPage * recitersPerPage,
  );

  const activeReciter =
    reciters.find((r) => r.id === selectedReciterId) ?? filteredReciters[0] ?? reciters[0] ?? null;

  const displayedSurahs = useMemo(() => {
    return surahs.filter((s) => {
      if (surahFilter !== 'all' && String(s.surahNumber) !== surahFilter) return false;
      if (showMyRecitationsOnly) {
        return recitations.some((rec) => rec.surahNumber === s.surahNumber);
      }
      return true;
    });
  }, [surahs, surahFilter, showMyRecitationsOnly, recitations]);

  function selectReciter(id: string) {
    setSelectedReciterId(id);
    setRecentReciters((prev) => {
      const next = [id, ...prev.filter((item) => item !== id)].slice(0, 12);
      try {
        localStorage.setItem(RECENT_RECITERS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function toggleFavReciter(id: string) {
    setFavReciters((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev];
      try {
        localStorage.setItem(FAV_RECITERS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function toggleFavSurah(surahNumber: number) {
    setFavSurahs((prev) => {
      const next = prev.includes(surahNumber)
        ? prev.filter((item) => item !== surahNumber)
        : [surahNumber, ...prev];
      try {
        localStorage.setItem(FAV_SURAHS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function toggleSurahCheckbox(surahNumber: number) {
    setSelectedSurahNumbers((prev) =>
      prev.includes(surahNumber)
        ? prev.filter((n) => n !== surahNumber)
        : [...prev, surahNumber].sort((a, b) => a - b),
    );
  }

  function playSurahAudio(surahNumber: number) {
    const audio = audioRef.current;
    if (!audio) return;

    if (playingSurahNum === surahNumber && isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    if (playingSurahNum !== surahNumber) {
      setPlayingSurahNum(surahNumber);
      setAudioCurrentSec(0);
      setAudioDurationSec(0);
      audio.src = `/api/v1/quran/surahs/${surahNumber}/audio`;
    }

    void audio
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        setError(`Unable to play audio for Surah ${surahNumber}.`);
      });
  }

  function handlePrevNextSurah(delta: -1 | 1) {
    const current = playingSurahNum ?? selectedSurahNumbers[0] ?? 1;
    const next = Math.max(1, Math.min(114, current + delta));
    playSurahAudio(next);
  }

  async function handleUploadRecitation(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !uploadFile) return;
    setUploading(true);
    setUploadPct(0);
    setError(null);
    try {
      const intent = await api.requestRecitationUploadIntent(accessToken, {
        fileName: uploadFile.name,
        mimeType: uploadFile.type || 'audio/mpeg',
        sizeBytes: uploadFile.size,
        surahNumber: uploadSurah,
        ayahStart: uploadAyahStart,
        ayahEnd: uploadAyahEnd,
        reading: activeReciter?.reading,
      });
      await api.uploadFileDirectToR2(intent.presignedPutUrl, uploadFile, (pct) =>
        setUploadPct(pct),
      );
      await api.completeRecitationUpload(accessToken, intent.recitationId);
      setShowUploadModal(false);
      setUploadFile(null);
      setUploadPct(null);
      setNotice(`Uploaded recitation for Surah ${uploadSurah} successfully.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to upload recitation.');
    } finally {
      setUploading(false);
    }
  }

  function handleUseSelectedRecitation() {
    const primarySurah = selectedSurahNumbers[0] ?? playingSurahNum ?? 1;
    navigate(
      `/app/studio/new?method=recitation&surah=${primarySurah}&reciter=${encodeURIComponent(
        activeReciter?.id ?? '',
      )}`,
    );
  }

  const activePlayingSurah = surahs.find(
    (s) => s.surahNumber === (playingSurahNum ?? selectedSurahNumbers[0] ?? 1),
  );

  const selectedDurationSec = useMemo(() => {
    return selectedSurahNumbers.reduce((acc, num) => {
      const s = surahs.find((item) => item.surahNumber === num);
      return acc + estimateSurahDurationSec(s?.ayahCount ?? 7);
    }, 0);
  }, [selectedSurahNumbers, surahs]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl border border-slate-800 bg-[#0C192A]/80" />
        <div className="grid gap-4 xl:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-[#0C192A]/80 xl:col-span-4" />
          <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-[#0C192A]/80 xl:col-span-8" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <audio
        ref={audioRef}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setAudioDurationSec(d);
        }}
        onTimeUpdate={(e) => setAudioCurrentSec(e.currentTarget.currentTime)}
        onEnded={() => setIsPlaying(false)}
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 text-[#D4AF6A]">
            <Mic className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F1E8]">
              Recitation Library
            </h1>
            <p className="text-xs text-[#AAB5C3]">
              Browse and select authentic Quran recitations from world-renowned reciters.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowMyRecitationsOnly((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              showMyRecitationsOnly
                ? 'border-[#D4AF6A] bg-[#D4AF6A]/15 text-[#D4AF6A]'
                : 'border-slate-700 bg-[#0C192A] text-[#F5F1E8] hover:border-slate-500'
            }`}
          >
            <Headphones className="h-3.5 w-3.5" />
            My Recitations ({recitations.length})
          </button>

          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-gradient-to-r from-emerald-700/80 to-emerald-600/80 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(16,185,129,0.22)] transition hover:from-emerald-600 hover:to-emerald-500"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Recitation
          </button>
        </div>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Reciters', value: `${reciters.length}`, icon: Mic, cls: 'text-[#D4AF6A]' },
          {
            label: 'Total Recitations',
            value: `${reciters.length * 114 + recitations.length}`,
            icon: Headphones,
            cls: 'text-emerald-400',
          },
          {
            label: 'Surahs Coverage',
            value: `${surahs.length || 114} (Complete)`,
            icon: BookOpen,
            cls: 'text-[#D4AF6A]',
          },
          {
            label: "Readings / Qira'at",
            value: `${Math.max(1, readings.length)}`,
            icon: AudioLines,
            cls: 'text-sky-400',
          },
          {
            label: 'Verified & Licensed',
            value: '100%',
            icon: BadgeCheck,
            cls: 'text-emerald-400',
          },
          {
            label: 'Favorites',
            value: `${favReciters.length + favSurahs.length}`,
            icon: Heart,
            cls: 'text-rose-400',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="flex items-center gap-3 rounded-2xl border border-slate-700/70 bg-[#0C192A]/90 px-3.5 py-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/5 bg-[#07111F]">
                <Icon className={`h-4 w-4 ${kpi.cls}`} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-medium text-[#8FA0B5]">{kpi.label}</p>
                <p className="truncate text-sm font-bold text-[#F5F1E8]">{kpi.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by Surah"
            value={surahFilter}
            onChange={(e) => setSurahFilter(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-1.5 text-xs text-[#F5F1E8] outline-none"
          >
            <option value="all" className="bg-[#0B1726]">
              All Surahs ({surahs.length || 114})
            </option>
            {surahs.map((s) => (
              <option key={s.surahNumber} value={String(s.surahNumber)} className="bg-[#0B1726]">
                {s.surahNumber}. {s.nameTransliteration}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Reading"
            value={readingFilter}
            onChange={(e) => setReadingFilter(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-1.5 text-xs text-[#F5F1E8] outline-none"
          >
            <option value="all" className="bg-[#0B1726]">
              Reading: All
            </option>
            {readings.map((r) => (
              <option key={r} value={r} className="bg-[#0B1726]">
                Reading: {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Style"
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-1.5 text-xs text-[#F5F1E8] outline-none"
          >
            <option value="all" className="bg-[#0B1726]">
              Style: All
            </option>
            {styles.map((st) => (
              <option key={st} value={st} className="bg-[#0B1726]">
                Style: {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Sort reciters"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-1.5 text-xs text-[#F5F1E8] outline-none"
          >
            <option value="popular" className="bg-[#0B1726]">
              Sort by: Popular
            </option>
            <option value="name_asc" className="bg-[#0B1726]">
              Sort by: Name (A–Z)
            </option>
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
      </div>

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
        {/* LEFT COLUMN: Reciters Directory */}
        <aside className="flex flex-col justify-between rounded-2xl border border-slate-700/70 bg-[#0B1726]/95 p-3.5 xl:col-span-4">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all' as ReciterFilterTab, label: `All Reciters (${reciters.length})` },
                { key: 'favorites' as ReciterFilterTab, label: `Favorites (${favReciters.length})` },
                { key: 'recent' as ReciterFilterTab, label: `Recent (${recentReciters.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setReciterTab(t.key)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    reciterTab === t.key
                      ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700/80 bg-[#07111F] text-[#AAB5C3] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8FA0B5]" />
              <input
                type="text"
                value={reciterSearch}
                onChange={(e) => setReciterSearch(e.target.value)}
                placeholder="Search reciter..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#07111F] py-2 pl-8 pr-3 text-xs text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-emerald-400/60 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              {pagedReciters.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-[#8FA0B5]">
                  No reciters match this filter.
                </div>
              ) : (
                pagedReciters.map((r) => {
                  const isSelected = activeReciter?.id === r.id;
                  const isFav = favReciters.includes(r.id);
                  return (
                    <div
                      key={r.id}
                      onClick={() => selectReciter(r.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') selectReciter(r.id);
                      }}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition ${
                        isSelected
                          ? 'border-emerald-400/80 bg-emerald-500/15 shadow-[0_0_16px_rgba(16,185,129,0.16)]'
                          : 'border-slate-800 bg-[#07111F]/80 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={getQariPhotoUrl(r.name)}
                          alt={r.name}
                          className="h-11 w-11 shrink-0 rounded-full border-2 border-[#D4AF6A]/60 bg-[#07111F] object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#F5F1E8]">{r.name}</p>
                          {r.nameArabic && (
                            <p className="truncate font-['Amiri',serif] text-sm text-[#AAB5C3]">
                              {r.nameArabic}
                            </p>
                          )}
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[#8FA0B5]">
                            <span>{r.country ?? 'Verified Qari'}</span>
                            <span>&middot;</span>
                            <span>114 Surahs</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-label={isFav ? 'Remove reciter favorite' : 'Favorite reciter'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavReciter(r.id);
                        }}
                        className="rounded-lg p-1.5 text-[#AAB5C3] hover:bg-slate-800"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            isFav ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-slate-500'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {totalReciterPages > 1 && (
            <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2.5 text-xs">
              <button
                type="button"
                disabled={safeReciterPage <= 1}
                onClick={() => setReciterPage((p) => Math.max(1, p - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-[#07111F] text-[#AAB5C3] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="text-[11px] text-[#AAB5C3]">
                Page {safeReciterPage} of {totalReciterPages}
              </span>
              <button
                type="button"
                disabled={safeReciterPage >= totalReciterPages}
                onClick={() => setReciterPage((p) => Math.min(totalReciterPages, p + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-[#07111F] text-[#AAB5C3] disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </aside>

        {/* RIGHT COLUMN: Reciter Details, Surah Recitations Table & Audio Player */}
        <section className="flex flex-col justify-between gap-3.5 rounded-2xl border border-slate-700/70 bg-[#0B1726]/95 p-4 xl:col-span-8">
          <div className="space-y-3.5">
            {/* Reciter Hero Banner */}
            <div className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/45 bg-[#07111F] p-4">
              <img
                src="/images/hero-mosque.jpg"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07111F]/95 via-[#07111F]/80 to-[#07111F]/90" />

              <div className="relative flex flex-wrap items-center gap-4">
                <img
                  src={getQariPhotoUrl(activeReciter?.name ?? 'Mishary Rashid Alafasy')}
                  alt={activeReciter?.name ?? 'Qari'}
                  className="h-16 w-16 shrink-0 rounded-2xl border-2 border-[#D4AF6A] bg-[#0B1726] object-cover shadow-[0_0_20px_rgba(212,175,106,0.25)]"
                />

                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold text-[#F5F1E8]">
                    {activeReciter?.name ?? 'Mishary Rashid Alafasy'}
                  </h2>
                  {activeReciter?.nameArabic && (
                    <p className="font-['Amiri',serif] text-lg text-[#D4AF6A]">
                      {activeReciter.nameArabic}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[#AAB5C3]">
                    <span>{activeReciter?.country ?? 'Verified Qari'}</span>
                    <span className="inline-flex items-center gap-1">
                      <Mic className="h-3 w-3 text-[#D4AF6A]" />
                      Qari / Reciter
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <AudioLines className="h-3 w-3 text-emerald-400" />
                      Reading: {activeReciter?.reading ?? "Hafs 'an Asim"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Sub-Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'recitations' as DetailTab, label: `Recitations (${displayedSurahs.length})` },
                { key: 'info' as DetailTab, label: 'Reciter Info' },
                { key: 'coverage' as DetailTab, label: 'Coverage' },
                { key: 'license' as DetailTab, label: 'License' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setDetailTab(t.key)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    detailTab === t.key
                      ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700/80 bg-[#07111F] text-[#AAB5C3] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'recitations' && (
              <div className="max-h-[340px] overflow-y-auto rounded-xl border border-slate-800 bg-[#07111F]/90">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-slate-800 bg-[#0B1726] text-[11px] text-[#8FA0B5]">
                    <tr>
                      <th className="w-8 px-3 py-2.5" />
                      <th className="w-10 px-2 py-2.5">#</th>
                      <th className="px-3 py-2.5">Surah (Arabic &ndash; English)</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Duration</th>
                      <th className="px-3 py-2.5">Quality</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {displayedSurahs.map((s) => {
                      const isChecked = selectedSurahNumbers.includes(s.surahNumber);
                      const isRowPlaying = playingSurahNum === s.surahNumber && isPlaying;
                      const isFav = favSurahs.includes(s.surahNumber);
                      const estSec = estimateSurahDurationSec(s.ayahCount);

                      return (
                        <tr
                          key={s.surahNumber}
                          className={`transition ${
                            isRowPlaying
                              ? 'bg-[#D4AF6A]/10'
                              : isChecked
                                ? 'bg-emerald-950/25'
                                : 'hover:bg-[#0D1C2E]/70'
                          }`}
                        >
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              aria-label={`Select Surah ${s.surahNumber}`}
                              onClick={() => toggleSurahCheckbox(s.surahNumber)}
                              className={`flex h-4 w-4 items-center justify-center rounded border ${
                                isChecked
                                  ? 'border-emerald-400 bg-emerald-500 text-[#07111F]'
                                  : 'border-slate-600 bg-[#0B1726] text-transparent'
                              }`}
                            >
                              <Check className="h-3 w-3 stroke-[3]" />
                            </button>
                          </td>
                          <td className="px-2 py-2 font-semibold text-[#AAB5C3]">
                            {s.surahNumber}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2.5">
                              <span className="font-['Amiri',serif] text-base text-[#F5F1E8]">
                                {s.nameArabic}
                              </span>
                              <span className="text-[#CBD5E1]">
                                {s.nameTransliteration}{' '}
                                <span className="text-[#8FA0B5]">({s.nameEnglish})</span>
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              Complete
                            </span>
                          </td>
                          <td className="px-3 py-2 text-[#CBD5E1]">{formatDuration(estSec)}</td>
                          <td className="px-3 py-2 text-[#8FA0B5]">MP3 320 kbps</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                aria-label={isRowPlaying ? 'Pause' : `Play ${s.nameTransliteration}`}
                                onClick={() => playSurahAudio(s.surahNumber)}
                                className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                                  isRowPlaying
                                    ? 'border-[#D4AF6A] bg-[#D4AF6A] text-[#07111F]'
                                    : 'border-slate-600 bg-[#0B1726] text-[#F5F1E8] hover:border-emerald-400'
                                }`}
                              >
                                {isRowPlaying ? (
                                  <Pause className="h-3 w-3 fill-current" />
                                ) : (
                                  <Play className="h-3 w-3 fill-current" />
                                )}
                              </button>

                              <a
                                href={`/api/v1/quran/surahs/${s.surahNumber}/audio`}
                                download={`${String(s.surahNumber).padStart(3, '0')}-${s.nameTransliteration}.mp3`}
                                aria-label={`Download ${s.nameTransliteration}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-[#0B1726] text-[#AAB5C3] hover:border-slate-500 hover:text-white"
                              >
                                <Download className="h-3 w-3" />
                              </a>

                              <button
                                type="button"
                                aria-label="Favorite Surah"
                                onClick={() => toggleFavSurah(s.surahNumber)}
                                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-[#0B1726] hover:border-[#D4AF6A]"
                              >
                                <Star
                                  className={`h-3 w-3 ${
                                    isFav ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-slate-500'
                                  }`}
                                />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {detailTab === 'info' && (
              <div className="rounded-xl border border-slate-800 bg-[#07111F] p-4 text-xs text-[#CBD5E1]">
                <div className="flex items-center gap-2 font-bold text-[#F5F1E8]">
                  <Info className="h-4 w-4 text-[#D4AF6A]" />
                  Reciter Profile &mdash; {activeReciter?.name}
                </div>
                <p className="mt-2 leading-relaxed text-[#8FA0B5]">
                  Verified Qari recitation catalog covering all 114 Surahs in{' '}
                  {activeReciter?.reading ?? "Hafs 'an Asim"} ({activeReciter?.style ?? 'Murattal'})
                  style, ready for word-level synchronization and Studio video rendering.
                </p>
              </div>
            )}

            {detailTab === 'coverage' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-[#07111F] p-3.5 text-xs">
                  <p className="text-[#8FA0B5]">Surahs Covered</p>
                  <p className="mt-1 text-lg font-bold text-emerald-300">114 / 114 (100%)</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#07111F] p-3.5 text-xs">
                  <p className="text-[#8FA0B5]">Audio Format</p>
                  <p className="mt-1 text-lg font-bold text-[#F5F1E8]">MP3 / Stereo</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#07111F] p-3.5 text-xs">
                  <p className="text-[#8FA0B5]">User Uploads</p>
                  <p className="mt-1 text-lg font-bold text-[#D4AF6A]">{recitations.length}</p>
                </div>
              </div>
            )}

            {detailTab === 'license' && (
              <div className="rounded-xl border border-slate-800 bg-[#07111F] p-4 text-xs text-[#CBD5E1]">
                <div className="flex items-center gap-2 font-bold text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  Verified &amp; Licensed Recitation Audio
                </div>
                <p className="mt-2 text-[#8FA0B5]">
                  All bundled full-Quran recitations are stored locally in the verified bucket
                  (`quran/full-quran/001.mp3–114.mp3`) for fast studio playback and alignment.
                </p>
              </div>
            )}
          </div>

          {/* Audio Player + Selection Footer */}
          <div className="space-y-3 border-t border-slate-800 pt-3">
            {/* Player Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-700/80 bg-[#07111F] px-3.5 py-2.5">
              <div className="flex items-center gap-3">
                <img
                  src="/images/hero-mosque.jpg"
                  alt=""
                  className="h-10 w-10 rounded-lg object-cover"
                />
                <div>
                  <p className="text-xs font-bold text-[#F5F1E8]">
                    {activePlayingSurah?.nameTransliteration ?? 'Al-Fatihah'} (
                    {activePlayingSurah?.surahNumber ?? 1}:1 &ndash;{' '}
                    {activePlayingSurah?.ayahCount ?? 7})
                  </p>
                  <p className="text-[11px] text-[#8FA0B5]">
                    {activeReciter?.name ?? 'Mishary Rashid Alafasy'}
                  </p>
                </div>
              </div>

              <div className="flex flex-1 items-center gap-3 max-w-md">
                <button
                  type="button"
                  aria-label="Previous Surah"
                  onClick={() => handlePrevNextSurah(-1)}
                  className="text-[#AAB5C3] hover:text-white"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  onClick={() =>
                    playSurahAudio(playingSurahNum ?? selectedSurahNumbers[0] ?? 1)
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-[#07111F] shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Next Surah"
                  onClick={() => handlePrevNextSurah(1)}
                  className="text-[#AAB5C3] hover:text-white"
                >
                  <SkipForward className="h-4 w-4" />
                </button>

                <div className="flex flex-1 items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D4AF6A] to-emerald-400"
                      style={{
                        width:
                          audioDurationSec > 0
                            ? `${Math.min(100, (audioCurrentSec / audioDurationSec) * 100)}%`
                            : '0%',
                      }}
                    />
                  </div>
                  <span className="text-[11px] text-[#AAB5C3]">
                    {formatDuration(audioCurrentSec)} /{' '}
                    {formatDuration(
                      audioDurationSec ||
                        estimateSurahDurationSec(activePlayingSurah?.ayahCount ?? 7),
                    )}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-[#AAB5C3]" />
                <input
                  type="range"
                  aria-label="Volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-20 accent-emerald-400"
                />
              </div>
            </div>

            {/* Selection Summary Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-[#AAB5C3]">
                <span>
                  Selected:{' '}
                  <strong className="text-emerald-300">{selectedSurahNumbers.length}</strong>{' '}
                  Recitation(s)
                </span>
                <span>
                  Total Duration:{' '}
                  <strong className="text-[#F5F1E8]">
                    {formatDuration(selectedDurationSec)}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={handleUseSelectedRecitation}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#C89B3C] px-4 py-2.5 text-xs font-bold text-[#07111F] shadow-[0_0_18px_rgba(212,175,106,0.28)] transition hover:brightness-110"
              >
                <Check className="h-4 w-4" />
                Use Selected Recitation
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Upload Recitation Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => void handleUploadRecitation(e)}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#D4AF6A]/45 bg-[#0B1726] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-[#F5F1E8]">Upload Custom Recitation</h3>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="rounded-lg p-1 text-[#AAB5C3] hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!accessToken ? (
              <p className="text-xs text-amber-200">Please sign in to upload your own recitation.</p>
            ) : (
              <>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="mb-1 block text-[#AAB5C3]">Surah</label>
                    <select
                      value={uploadSurah}
                      onChange={(e) => setUploadSurah(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                    >
                      {surahs.map((s) => (
                        <option key={s.surahNumber} value={s.surahNumber}>
                          {s.surahNumber}. {s.nameTransliteration}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[#AAB5C3]">Ayah Start</label>
                      <input
                        type="number"
                        min={1}
                        value={uploadAyahStart}
                        onChange={(e) => setUploadAyahStart(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[#AAB5C3]">Ayah End</label>
                      <input
                        type="number"
                        min={1}
                        value={uploadAyahEnd}
                        onChange={(e) => setUploadAyahEnd(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[#AAB5C3]">Audio File (MP3 / WAV / M4A)</label>
                    <input
                      type="file"
                      accept="audio/mpeg,audio/wav,audio/mp4"
                      onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-[#CBD5E1]"
                    />
                  </div>
                  {uploadPct !== null && (
                    <p className="text-emerald-300">Uploading: {uploadPct}%</p>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-[#F5F1E8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading || !uploadFile}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {uploading ? 'Uploading...' : 'Upload'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
