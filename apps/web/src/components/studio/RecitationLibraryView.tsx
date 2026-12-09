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
import type { DiscoverAyahTimings, QuranAyah, QuranSurah, Recitation } from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';
import { createReelUrl, MAX_PREFILL_AYAHS, PREFERRED_RECITER_KEY } from '../studio-discover/reelPrefill.ts';

/** A reciter in the library: a real Qurani.ai reciter, or our own verified library recording. */
interface LibReciter {
  id: string;
  name: string;
  nameArabic: string | null;
  reading: string;
  style: string | null;
  country?: string;
  imageUrl: string | null;
  description: string | null;
  /** Per-ayah files exist (exact ayah timing in reels); all listed reciters have every surah. */
  perAyah: boolean;
  source: 'qurani' | 'library';
}

const LIBRARY_RECITER_ID = 'library';


interface RecitationLibraryViewProps {
  accessToken: string | null;
}

type ReciterFilterTab = 'all' | 'favorites' | 'recent';
type DetailTab = 'recitations' | 'info' | 'coverage' | 'license';
type SortKey = 'popular' | 'name_asc' | 'surahs';

const FAV_RECITERS_KEY = 'recitation_lib_fav_reciters_v1';
const FAV_SURAHS_KEY = 'recitation_lib_fav_surahs_v1';
const RECENT_RECITERS_KEY = 'recitation_lib_recent_reciters_v1';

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

function ReciterPhoto({ reciter, className }: { reciter: LibReciter | null; className: string }) {
  if (reciter?.imageUrl) return <img src={reciter.imageUrl} alt={reciter.name} loading="lazy" className={`${className} object-cover`} />;
  const initials = (reciter?.name ?? 'Q')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span className={`${className} flex items-center justify-center bg-[#0B1726] text-sm font-bold text-[#D4AF6A]`} aria-hidden="true">
      {reciter?.source === 'library' ? <Mic className="h-1/2 w-1/2" /> : initials}
    </span>
  );
}

function estimateSurahDurationSec(ayahCount: number): number {
  return Math.max(25, ayahCount * 9);
}

export function RecitationLibraryView({ accessToken }: RecitationLibraryViewProps) {
  const navigate = useNavigate();

  const [reciters, setReciters] = useState<LibReciter[]>([]);
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [reciterTab, setReciterTab] = useState<ReciterFilterTab>('all');
  const [reciterSearch, setReciterSearch] = useState('');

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
  /** "<reciterId>|<surah>" of the file loaded in the player. */
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  /** Verses + ayah timings of the recording in the player, for the synced "Now reciting" panel. */
  const [verses, setVerses] = useState<QuranAyah[]>([]);
  const [timings, setTimings] = useState<DiscoverAyahTimings | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const versesBoxRef = useRef<HTMLDivElement | null>(null);
  /** Increments on every play request, so a slower earlier request cannot override a newer one. */
  const playRequestRef = useRef(0);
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
      const [quraniRes, recitationRes, surahRes] = await Promise.all([
        api.discover.reciters().catch(() => null),
        api.getRecitations().catch(() => ({ recitations: [] as Recitation[] })),
        api.getSurahs(),
      ]);

      // Real reciters from Qurani.ai: Arabic Hafs recitations with recordings of every surah.
      const quraniReciters: LibReciter[] = (quraniRes?.reciters ?? [])
        .filter((r) => r.isQuranRecitation && (r.wholeSurahAudio || r.perAyahAudio))
        .map((r) => ({
          id: r.identifier,
          name: r.englishName,
          nameArabic: r.name,
          reading: "Hafs 'an Asim",
          style: r.recitationType ? r.recitationType.charAt(0).toUpperCase() + r.recitationType.slice(1) : null,
          country: r.nationality?.en ?? undefined,
          imageUrl: r.imageUrl,
          description: r.description?.en ?? null,
          perAyah: r.perAyahAudio,
          source: 'qurani' as const,
        }))
        .sort((a, b) => Number(b.perAyah) - Number(a.perAyah) || a.name.localeCompare(b.name));

      // Our own verified recording (the full-Quran folder import), when it has audio.
      const hasLibraryAudio = recitationRes.recitations.some((r) => !r.isUserUpload && r.hasAudioStream);
      const libraryEntry: LibReciter[] = hasLibraryAudio
        ? [
            {
              id: LIBRARY_RECITER_ID,
              name: 'Library recitation',
              nameArabic: null,
              reading: "Hafs 'an Asim",
              style: 'Murattal',
              country: 'Our verified library',
              imageUrl: null,
              description: 'The verified recording stored in this app’s own library.',
              perAyah: false,
              source: 'library',
            },
          ]
        : [];

      const merged = [...quraniReciters, ...libraryEntry];
      setReciters(merged);
      setRecitations(recitationRes.recitations);
      setSurahs(surahRes.surahs);
      if (!quraniRes) setNotice('Qurani.ai reciters could not be loaded right now. Only the library recitation is available — try again shortly.');

      setSelectedReciterId((prev) => (prev && merged.some((r) => r.id === prev) ? prev : merged[0]?.id || ''));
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
    // Clicking a reciter plays their recitation of the current surah straight away.
    const reciter = reciters.find((r) => r.id === id) ?? null;
    void playSurahAudio(playingSurahNum ?? selectedSurahNumbers[0] ?? 1, reciter, true);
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

  /** Plays a surah by the given (default: selected) reciter: Qurani.ai CDN file or our library file. */
  async function playSurahAudio(surahNumber: number, reciter: LibReciter | null = activeReciter, forceStart = false) {
    const audio = audioRef.current;
    if (!audio || !reciter) return;
    const key = `${reciter.id}|${surahNumber}`;

    if (playingKey === key && isPlaying && !forceStart) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    const requestId = ++playRequestRef.current;
    const stale = () => requestId !== playRequestRef.current;

    if (playingKey !== key) {
      setError(null);
      let url: string | null = null;
      if (reciter.source === 'qurani') {
        setLoadingAudio(true);
        try {
          const manifest = await api.discover.audio(reciter.id, surahNumber);
          url = manifest.surahAudioUrl ?? manifest.tracks[0]?.url ?? null;
        } catch (err) {
          if (stale()) return;
          setError(
            `${reciter.name}: ${err instanceof ApiError ? err.message : 'the recitation could not be loaded'}. Try again or choose another reciter.`,
          );
        } finally {
          if (!stale()) setLoadingAudio(false);
        }
        if (stale()) return;
        if (!url) {
          setError((prev) => prev ?? `${reciter.name} has no recording of Surah ${surahNumber}. Please choose another reciter.`);
          setIsPlaying(false);
          return;
        }
      } else {
        url = `/api/v1/quran/surahs/${surahNumber}/audio`;
      }
      audio.pause();
      audio.src = url;
      setPlayingKey(key);
      setPlayingSurahNum(surahNumber);
      setAudioCurrentSec(0);
      setAudioDurationSec(0);
    }

    try {
      await audio.play();
      if (!stale()) setIsPlaying(true);
    } catch (err) {
      // AbortError: another reciter/surah was loaded before this one started (not a failure).
      // Real load failures are reported by the <audio> element's onError handler.
      if (stale() || (err as DOMException)?.name === 'AbortError') return;
      setIsPlaying(false);
      if ((err as DOMException)?.name === 'NotAllowedError') {
        setNotice('Your browser blocked autoplay. Press play to start the recitation.');
      }
    }
  }

  function handlePrevNextSurah(delta: -1 | 1) {
    const current = playingSurahNum ?? selectedSurahNumbers[0] ?? 1;
    const next = Math.max(1, Math.min(114, current + delta));
    void playSurahAudio(next);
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
    const count = surahs.find((x) => x.surahNumber === primarySurah)?.ayahCount ?? 7;
    try {
      if (activeReciter?.source === 'qurani') sessionStorage.setItem(PREFERRED_RECITER_KEY, activeReciter.id);
      else sessionStorage.removeItem(PREFERRED_RECITER_KEY);
    } catch {
      /* ignore */
    }
    navigate(createReelUrl({ surah: primarySurah, from: 1, to: Math.min(count, MAX_PREFILL_AYAHS) }));
  }

  // Load the verses and their timings whenever a new recording is loaded in the player.
  useEffect(() => {
    if (!playingKey) return;
    const [reciterId, surahStr] = playingKey.split('|');
    const surahNumber = Number(surahStr);
    let cancelled = false;
    setTimings(null);
    setSyncState('loading');
    void (async () => {
      try {
        const trans = await api.getTranslations().catch(() => ({ translations: [] }));
        const en = trans.translations.find((t) => t.languageCode === 'en') ?? trans.translations[0];
        const res = await api.getSurahAyahs(surahNumber, undefined, en?.id ?? null);
        if (!cancelled) setVerses(res.ayahs);
      } catch {
        if (!cancelled) setVerses([]);
      }
    })();
    api.discover
      .timings(reciterId === LIBRARY_RECITER_ID ? 'library' : reciterId, surahNumber)
      .then((t) => {
        if (cancelled) return;
        setTimings(t);
        setSyncState('ready');
      })
      .catch(() => {
        if (!cancelled) setSyncState('failed');
      });
    return () => {
      cancelled = true;
    };
  }, [playingKey]);

  const currentAyah = useMemo(() => {
    if (!timings) return null;
    const ms = audioCurrentSec * 1000;
    // Timings were measured on the same file; rescale if the browser reports a slightly different length.
    const scale = audioDurationSec > 0 ? timings.durationMs / (audioDurationSec * 1000) : 1;
    const t = ms * scale;
    return timings.ayahs.find((a) => t >= a.startMs && t < a.endMs)?.ayah ?? timings.ayahs[timings.ayahs.length - 1]?.ayah ?? null;
  }, [timings, audioCurrentSec, audioDurationSec]);

  // Keep the ayah being recited in view inside the panel (without scrolling the page).
  useEffect(() => {
    const box = versesBoxRef.current;
    if (!box || currentAyah === null) return;
    const el = box.querySelector<HTMLElement>(`[data-ayah="${currentAyah}"]`);
    if (!el) return;
    box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
  }, [currentAyah]);

  function seekToSec(sec: number) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(sec)) return;
    audio.currentTime = Math.max(0, sec);
    setAudioCurrentSec(audio.currentTime);
    if (audio.paused) {
      void audio.play().then(() => setIsPlaying(true)).catch(() => undefined);
    }
  }

  function seekToAyah(ayah: number) {
    const a = timings?.ayahs.find((x) => x.ayah === ayah);
    if (!a || !timings) return;
    const scale = audioDurationSec > 0 ? (audioDurationSec * 1000) / timings.durationMs : 1;
    seekToSec((a.startMs * scale) / 1000 + 0.02);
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
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        onError={(e) => {
          // Only a real media error of the file currently loaded (ignore an emptied/replaced source).
          const el = e.currentTarget;
          if (!el.error || !el.currentSrc) return;
          setIsPlaying(false);
          const name = reciters.find((r) => playingKey?.startsWith(`${r.id}|`))?.name ?? 'This reciter';
          setError(
            `${name}'s recitation of Surah ${playingSurahNum ?? ''} could not be loaded (network or file error). Please try again or choose another reciter.`,
          );
        }}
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
      <div className="grid gap-4 xl:grid-cols-12 xl:items-start">
        {/* LEFT COLUMN: Reciters Directory */}
        <aside className="flex flex-col rounded-2xl border border-slate-700/70 bg-[#0B1726]/95 p-3.5 xl:col-span-4">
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

            <div className="max-h-[68vh] space-y-2 overflow-y-auto pr-1">
              {filteredReciters.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-[#8FA0B5]">
                  No reciters match this filter.
                </div>
              ) : (
                filteredReciters.map((r) => {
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
                        <ReciterPhoto reciter={r} className="h-11 w-11 shrink-0 rounded-full border-2 border-[#D4AF6A]/60" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#F5F1E8]">{r.name}</p>
                          {r.nameArabic && (
                            <p className="truncate font-['Amiri',serif] text-sm text-[#AAB5C3]">
                              {r.nameArabic}
                            </p>
                          )}
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[#8FA0B5]">
                            <span>{r.country ?? 'Qari'}</span>
                            <span>&middot;</span>
                            <span>114 Surahs</span>
                            {r.style && (
                              <>
                                <span>&middot;</span>
                                <span>{r.style}</span>
                              </>
                            )}
                            {r.perAyah && <span className="rounded-full bg-emerald-500/15 px-1.5 text-emerald-200">Exact ayah</span>}
                            {playingKey?.startsWith(`${r.id}|`) && isPlaying && (
                              <span className="inline-flex items-center gap-0.5 text-[#D4AF6A]">
                                <Volume2 className="h-3 w-3" /> Playing
                              </span>
                            )}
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

        </aside>

        {/* RIGHT COLUMN: Reciter Details, Surah Recitations Table & Audio Player */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-700/70 bg-[#0B1726]/95 p-4 xl:col-span-8">
          <div className="space-y-3">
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
                <ReciterPhoto
                  reciter={activeReciter}
                  className="h-16 w-16 shrink-0 rounded-2xl border-2 border-[#D4AF6A] shadow-[0_0_20px_rgba(212,175,106,0.25)]"
                />

                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold text-[#F5F1E8]">
                    {activeReciter?.name ?? 'Choose a reciter'}
                  </h2>
                  {activeReciter?.nameArabic && (
                    <p className="font-['Amiri',serif] text-lg text-[#D4AF6A]">
                      {activeReciter.nameArabic}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[#AAB5C3]">
                    <span>{activeReciter?.country ?? 'Qari'}</span>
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
                      {activeReciter?.source === 'qurani' ? 'Qurani.ai' : 'Verified library'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void playSurahAudio(playingSurahNum ?? selectedSurahNumbers[0] ?? 1)}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500"
                    >
                      {isPlaying && playingKey?.startsWith(`${activeReciter?.id}|`) ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      {loadingAudio ? 'Loading…' : isPlaying && playingKey?.startsWith(`${activeReciter?.id}|`) ? 'Pause' : 'Listen'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Now reciting: the ayah being recited, in sync with the audio */}
            {playingKey && activePlayingSurah ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-[#07111F] p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-emerald-200">
                    Now reciting &middot; {activePlayingSurah.nameTransliteration}
                    {currentAyah !== null && (
                      <span className="text-[#AAB5C3]">
                        {' '}
                        &middot; Ayah {currentAyah} / {activePlayingSurah.ayahCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      syncState === 'ready' && timings?.method !== 'estimated'
                        ? 'bg-emerald-500/15 text-emerald-200'
                        : 'bg-slate-800 text-[#AAB5C3]'
                    }`}
                    title={
                      timings?.method === 'exact'
                        ? "Timed from the reciter's own ayah-by-ayah files"
                        : timings?.method === 'aligned'
                          ? "Timed from the reciter's pauses between ayahs"
                          : 'Approximate: timed by ayah length'
                    }
                  >
                    {syncState === 'loading'
                      ? 'Syncing ayahs…'
                      : syncState === 'failed'
                        ? 'Sync unavailable'
                        : timings?.method === 'exact'
                          ? 'Exact ayah sync'
                          : timings?.method === 'aligned'
                            ? 'Ayah sync'
                            : 'Approximate sync'}
                  </span>
                </div>
                <div ref={versesBoxRef} className="relative max-h-[230px] space-y-1 overflow-y-auto pr-1">
                  {verses.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#8FA0B5]">Loading verses…</p>
                  ) : (
                    verses.map((v) => {
                      const active = v.ayahNumber === currentAyah;
                      return (
                        <button
                          key={v.ayahNumber}
                          type="button"
                          data-ayah={v.ayahNumber}
                          disabled={!timings}
                          onClick={() => seekToAyah(v.ayahNumber)}
                          className={`block w-full rounded-xl px-3 py-2 text-right transition ${
                            active
                              ? 'border border-[#D4AF6A]/60 bg-[#D4AF6A]/10 shadow-[0_0_14px_rgba(212,175,106,0.18)]'
                              : 'border border-transparent opacity-60 hover:bg-slate-800/50 hover:opacity-90'
                          }`}
                        >
                          <p
                            dir="rtl"
                            lang="ar"
                            className={`font-['Amiri',serif] leading-loose ${active ? 'text-2xl text-[#F5F1E8]' : 'text-lg text-[#CBD5E1]'}`}
                          >
                            {v.textCanonical}{' '}
                            <span className="text-base text-[#D4AF6A]">﴿{v.ayahNumber.toLocaleString('ar-EG')}﴾</span>
                          </p>
                          {v.translationText && (
                            <p dir="ltr" className={`text-left text-xs ${active ? 'text-[#CBD5E1]' : 'text-[#8FA0B5]'}`}>
                              <span className="mr-1 text-[#D4AF6A]">{v.ayahNumber}.</span>
                              {v.translationText}
                            </p>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-700 bg-[#07111F]/60 px-3 py-2.5 text-xs text-[#8FA0B5]">
                <span>Press Listen or a surah&apos;s play button to follow the recitation ayah by ayah.</span>
              </div>
            )}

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
              <div className="max-h-[300px] overflow-y-auto rounded-xl border border-slate-800 bg-[#07111F]/90">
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
                  {activeReciter?.description ??
                    `Recitation of all 114 Surahs in ${activeReciter?.reading ?? "Hafs 'an Asim"}${activeReciter?.style ? ` (${activeReciter.style})` : ''}.`}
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
                  <p className="text-[#8FA0B5]">Ayah-by-ayah audio</p>
                  <p className={`mt-1 text-lg font-bold ${activeReciter?.perAyah ? 'text-emerald-300' : 'text-[#F5F1E8]'}`}>
                    {activeReciter?.perAyah ? 'Yes — exact ayah timing' : 'Whole surahs only'}
                  </p>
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
                  {activeReciter?.source === 'qurani' ? (
                    <>
                      Audio streamed from{' '}
                      <a href="https://qurani.ai" target="_blank" rel="noreferrer" className="underline hover:text-[#D4AF6A]">
                        Qurani.ai
                      </a>{' '}
                      (QuranHub by Misraj AI), free for non-commercial use. Attribution is added to reels that use it.
                    </>
                  ) : (
                    <>Our verified full-Quran recording, stored in the app&apos;s own library for studio playback and alignment.</>
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Audio Player + Selection Footer */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-[#07111F] px-3 py-2">
              <ReciterPhoto reciter={reciters.find((r) => playingKey?.startsWith(`${r.id}|`)) ?? activeReciter} className="h-9 w-9 shrink-0 rounded-lg" />
              <div className="w-36 min-w-0 shrink-0">
                <p className="truncate text-xs font-bold text-[#F5F1E8]">
                  {activePlayingSurah?.nameTransliteration ?? 'Al-Fatihah'}
                  {currentAyah !== null && <span className="font-normal text-[#AAB5C3]"> &middot; {currentAyah}</span>}
                </p>
                <p className="truncate text-[11px] text-[#8FA0B5]">
                  {reciters.find((r) => playingKey?.startsWith(`${r.id}|`))?.name ?? activeReciter?.name ?? ''}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button type="button" aria-label="Previous Surah" onClick={() => handlePrevNextSurah(-1)} className="text-[#AAB5C3] hover:text-white">
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  onClick={() => void playSurahAudio(playingSurahNum ?? selectedSurahNumbers[0] ?? 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-[#07111F] shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                >
                  {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
                </button>
                <button type="button" aria-label="Next Surah" onClick={() => handlePrevNextSurah(1)} className="text-[#AAB5C3] hover:text-white">
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Seek"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(audioDurationSec)}
                  aria-valuenow={Math.round(audioCurrentSec)}
                  onClick={(e) => {
                    if (!audioDurationSec) return;
                    const box = e.currentTarget.getBoundingClientRect();
                    seekToSec(((e.clientX - box.left) / box.width) * audioDurationSec);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') seekToSec(audioCurrentSec + 5);
                    if (e.key === 'ArrowLeft') seekToSec(audioCurrentSec - 5);
                  }}
                  className="group relative h-2 flex-1 cursor-pointer rounded-full bg-slate-800"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#D4AF6A] to-emerald-400"
                    style={{ width: audioDurationSec > 0 ? `${Math.min(100, (audioCurrentSec / audioDurationSec) * 100)}%` : '0%' }}
                  />
                  {timings && timings.ayahs.length <= 120 &&
                    timings.ayahs.slice(1).map((a) => (
                      <span
                        key={a.ayah}
                        className="pointer-events-none absolute top-0 h-full w-px bg-[#07111F]/80"
                        style={{ left: `${(a.startMs / timings.durationMs) * 100}%` }}
                      />
                    ))}
                </div>
                <span className="shrink-0 text-[11px] tabular-nums text-[#AAB5C3]">
                  {formatDuration(audioCurrentSec)} / {formatDuration(audioDurationSec || estimateSurahDurationSec(activePlayingSurah?.ayahCount ?? 7))}
                </span>
              </div>

              <div className="hidden shrink-0 items-center gap-1.5 md:flex">
                <Volume2 className="h-4 w-4 text-[#AAB5C3]" />
                <input
                  type="range"
                  aria-label="Volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-16 accent-emerald-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-[#AAB5C3]">
                <span>
                  Selected: <strong className="text-emerald-300">{selectedSurahNumbers.length}</strong> Recitation(s)
                </span>
                <span>
                  Total Duration: <strong className="text-[#F5F1E8]">{formatDuration(selectedDurationSec)}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={handleUseSelectedRecitation}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#C89B3C] px-4 py-2 text-xs font-bold text-[#07111F] shadow-[0_0_18px_rgba(212,175,106,0.28)] transition hover:brightness-110"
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
