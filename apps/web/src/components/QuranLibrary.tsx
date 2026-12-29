import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  Film,
  Info,
  Layers,
  Pause,
  Play,
  Search,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import type {
  DiscoverAudioManifest,
  DiscoverEdition,
  DiscoverReciter,
  QuranAyah,
  QuranEdition,
  QuranSurah,
  TranslationItem,
} from '@quran-reels/shared-types';
import { api, ApiError, isMachineTafsir } from '../services/api.ts';
import { DEFAULT_RECITER, LIBRARY_AVAILABLE } from './listen/listenData.ts';
import { ReciterPickerButton, ReciterPickerModal } from './quran-explorer/ReciterPicker.tsx';

// Qurani.ai-backed views load on demand so the Studio's first load stays small.
const DiscoverSearchTab = lazy(() => import('./studio-discover/DiscoverSearchTab.tsx').then((m) => ({ default: m.DiscoverSearchTab })));
const DiscoverBrowseTab = lazy(() => import('./studio-discover/DiscoverBrowseTab.tsx').then((m) => ({ default: m.DiscoverBrowseTab })));
const AyahDetailPanel = lazy(() => import('./studio-discover/AyahDetailPanel.tsx').then((m) => ({ default: m.AyahDetailPanel })));

/** Translations offered from Qurani.ai are stored in the translation menu as "qurani:<edition>". */
const QURANI_TRANSLATION_PREFIX = 'qurani:';
const LAZY_FALLBACK = <div className="h-32 animate-pulse rounded-xl bg-slate-800/40" />;

interface QuranLibraryProps {
  accessToken?: string | null;
}

type ExplorerMode = 'browse' | 'search' | 'juz' | 'theme' | 'bookmarks' | 'recent';
type CenterTab = 'ayahs' | 'info' | 'translation' | 'tafsir';
type RevelationFilter = 'all' | 'makkah' | 'madinah';

interface BookmarkItem {
  surahNumber: number;
  surahName: string;
  ayahStart: number;
  ayahEnd: number;
  savedAt: string;
}

const BOOKMARKS_KEY = 'quran_explorer_bookmarks_v1';
const RECENT_KEY = 'quran_explorer_recent_v1';

const JUZ_START_SURAH: Array<{ juz: number; surah: number; label: string }> = [
  { juz: 1, surah: 1, label: 'Al-Fatihah 1' },
  { juz: 2, surah: 2, label: 'Al-Baqarah 142' },
  { juz: 3, surah: 2, label: 'Al-Baqarah 253' },
  { juz: 4, surah: 3, label: 'Aal-Imran 93' },
  { juz: 5, surah: 4, label: 'An-Nisa 24' },
  { juz: 6, surah: 4, label: 'An-Nisa 148' },
  { juz: 7, surah: 5, label: 'Al-Maidah 82' },
  { juz: 8, surah: 6, label: 'Al-Anam 111' },
  { juz: 9, surah: 7, label: 'Al-Araf 88' },
  { juz: 10, surah: 8, label: 'Al-Anfal 41' },
  { juz: 11, surah: 9, label: 'At-Tawbah 93' },
  { juz: 12, surah: 11, label: 'Hud 6' },
  { juz: 13, surah: 12, label: 'Yusuf 53' },
  { juz: 14, surah: 15, label: 'Al-Hijr 1' },
  { juz: 15, surah: 17, label: 'Al-Isra 1' },
  { juz: 16, surah: 18, label: 'Al-Kahf 75' },
  { juz: 17, surah: 21, label: 'Al-Anbiya 1' },
  { juz: 18, surah: 23, label: 'Al-Muminun 1' },
  { juz: 19, surah: 25, label: 'Al-Furqan 21' },
  { juz: 20, surah: 27, label: 'An-Naml 56' },
  { juz: 21, surah: 29, label: 'Al-Ankabut 46' },
  { juz: 22, surah: 33, label: 'Al-Ahzab 31' },
  { juz: 23, surah: 36, label: 'Ya-Sin 28' },
  { juz: 24, surah: 39, label: 'Az-Zumar 32' },
  { juz: 25, surah: 41, label: 'Fussilat 47' },
  { juz: 26, surah: 46, label: 'Al-Ahqaf 1' },
  { juz: 27, surah: 51, label: 'Adh-Dhariyat 31' },
  { juz: 28, surah: 58, label: 'Al-Mujadila 1' },
  { juz: 29, surah: 67, label: 'Al-Mulk 1' },
  { juz: 30, surah: 78, label: 'An-Naba 1' },
];

const CURATED_THEMES = [
  {
    id: 'tawhid',
    title: 'Tawhid & Sincerity',
    desc: 'Oneness of Allah, pure monotheism, and divine attributes.',
    surahNumber: 112,
    refLabel: 'Al-Ikhlas (112:1–4)',
  },
  {
    id: 'opening',
    title: 'The Opening & Guidance',
    desc: 'Praise, mercy, and asking Allah for the Straight Path.',
    surahNumber: 1,
    refLabel: 'Al-Fatihah (1:1–7)',
  },
  {
    id: 'mercy',
    title: 'Mercy & Hope',
    desc: 'Never despairing of the mercy of Allah.',
    surahNumber: 39,
    refLabel: 'Az-Zumar (39:53)',
  },
  {
    id: 'patience',
    title: 'Patience & Ease',
    desc: 'With hardship comes ease; steadfastness in trials.',
    surahNumber: 94,
    refLabel: 'Ash-Sharh (94:5–6)',
  },
  {
    id: 'gratitude',
    title: 'Blessings & Gratitude',
    desc: 'Recognizing the favors of the Most Merciful.',
    surahNumber: 55,
    refLabel: 'Ar-Rahman (55:1–13)',
  },
  {
    id: 'remembrance',
    title: 'Protection & Remembrance',
    desc: 'Seeking refuge and peace through Dhikr.',
    surahNumber: 113,
    refLabel: 'Al-Falaq (113:1–5)',
  },
];

function getIstiadhaTranslation(languageCode?: string): string {
  switch ((languageCode ?? 'en').toLowerCase()) {
    case 'ta':
      return 'விரட்டப்பட்ட ஷைத்தானின் (தீங்கிலிருந்து) அல்லாஹ்விடம் நான் காவல் தேடுகிறேன்.';
    case 'ur':
      return 'میں اللہ کی پناہ مانگتا ہوں شیطان مردود سے۔';
    case 'id':
      return 'Aku berlindung kepada Allah dari godaan setan yang terkutuk.';
    case 'ms':
      return 'Aku berlindung kepada Allah daripada syaitan yang direjam.';
    case 'fr':
      return "Je cherche protection auprès d'Allah contre Satan le banni.";
    case 'tr':
      return "Kovulmuş şeytandan Allah'a sığınırım.";
    default:
      return 'I seek refuge in Allah from the accursed Shaytan (Satan).';
  }
}

function getBismillahTranslation(languageCode?: string): string {
  switch ((languageCode ?? 'en').toLowerCase()) {
    case 'ta':
      return 'அளவற்ற அருளாளனும், நிகரற்ற அன்புடையோனுமாகிய அல்லாஹ்வின் திருப்பெயரால் (துவங்குகிறேன்).';
    case 'ur':
      return 'شروع اللہ کے نام سے جو بڑا مہربان نہایت رحم والا ہے۔';
    case 'id':
      return 'Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang.';
    case 'ms':
      return 'Dengan nama Allah, Yang Maha Pemurah, lagi Maha Mengasihani.';
    case 'fr':
      return 'Au nom d’Allah, le Tout Miséricordieux, le Très Miséricordieux.';
    case 'tr':
      return 'Rahmân ve Rahîm olan Allah’ın adıyla.';
    default:
      return 'In the name of Allah, the Entirely Merciful, the Especially Merciful.';
  }
}

function stripArabicMarks(s: string): string {
  return s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[ٱأإآ]/g, 'ا');
}

function splitLeadingBismillah(
  textCanonical: string,
  surahNumber: number,
  ayahNumber: number,
): { bismillahText: string; remainingText: string } | null {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) return null;
  const tokens = textCanonical.trim().split(/\s+/);
  if (tokens.length <= 4) return null;
  const firstFour = tokens.slice(0, 4).map(stripArabicMarks).join(' ');
  if (firstFour !== 'بسم الله الرحمن الرحيم') return null;
  return {
    bismillahText: tokens.slice(0, 4).join(' '),
    remainingText: tokens.slice(4).join(' '),
  };
}

function estimateAyahDurationSec(ayah: QuranAyah): number {
  const words = ayah.words?.length || ayah.textCanonical.split(/\s+/).length;
  return Math.max(3, Math.round(words * 0.75));
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatRangeSummary(selectedNums: number[]): string {
  if (selectedNums.length === 0) return 'None selected';
  const sorted = [...selectedNums].sort((a, b) => a - b);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const isContiguous = last - first + 1 === sorted.length;
  if (sorted.length === 1) return `${first} (1 Ayah)`;
  if (isContiguous) return `${first} – ${last} (${sorted.length} Ayahs)`;
  return `${sorted.length} Ayahs selected`;
}

export function QuranLibrary({ accessToken }: QuranLibraryProps) {
  const navigate = useNavigate();

  const [editions, setEditions] = useState<QuranEdition[]>([]);
  const [selectedEditionId, setSelectedEditionId] = useState<string>('');
  const [selectedReading, setSelectedReading] = useState<string>('all');
  const [translations, setTranslations] = useState<TranslationItem[]>([]);
  const [selectedTranslationId, setSelectedTranslationId] = useState<string>('');
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);

  const [mode, setMode] = useState<ExplorerMode>('browse');
  const [centerTab, setCenterTab] = useState<CenterTab>('ayahs');
  const [revFilter, setRevFilter] = useState<RevelationFilter>('all');
  const [surahSearch, setSurahSearch] = useState('');
  const [surahPage, setSurahPage] = useState(1);

  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [ayahs, setAyahs] = useState<QuranAyah[]>([]);
  const [selectedAyahNumbers, setSelectedAyahNumbers] = useState<number[]>([1, 2, 3, 4]);
  const [playingAyahNum, setPlayingAyahNum] = useState<number | null>(null);
  const [playingSurah, setPlayingSurah] = useState(false);
  const [audioDurationSec, setAudioDurationSec] = useState<number>(0);
  const [audioCurrentSec, setAudioCurrentSec] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Listening: our library recitation (default) or any Qurani.ai Hafs reciter. A Qurani.ai
  // reciter plays ayah by ayah from per-ayah files, so the highlighted ayah is always exact.
  const [quraniTranslations, setQuraniTranslations] = useState<DiscoverEdition[]>([]);
  const [tafsirEditions, setTafsirEditions] = useState<DiscoverEdition[]>([]);
  const [tafsirId, setTafsirId] = useState(() => {
    const saved = localStorage.getItem('quran-library-tafsir');
    return saved && !isMachineTafsir(saved) ? saved : 'en.mukhtasar';
  });
  const [tafsirByAyah, setTafsirByAyah] = useState<{ key: string; map: Map<number, string> } | null>(null);
  const [tafsirError, setTafsirError] = useState<string | null>(null);
  const [searchScope, setSearchScope] = useState<'verified' | 'any'>('verified');
  const [detailRef, setDetailRef] = useState<string | null>(null);
  const [reciterPickerOpen, setReciterPickerOpen] = useState(false);
  const pendingAyahRef = useRef<number | null>(null);
  const [quraniReciters, setQuraniReciters] = useState<DiscoverReciter[]>([]);
  const [reciterId, setReciterId] = useState<string>(() => localStorage.getItem('quran-library-reciter') || (LIBRARY_AVAILABLE ? '' : DEFAULT_RECITER));
  const [reciterManifest, setReciterManifest] = useState<DiscoverAudioManifest | null>(null);
  const [reciterNotice, setReciterNotice] = useState<string | null>(null);
  const [trackIndex, setTrackIndex] = useState(0);
  const ayahStopSecRef = useRef<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{
      ayahId: number;
      surahNumber: number;
      ayahNumber: number;
      surahNameArabic: string;
      surahNameTransliteration: string;
      textCanonical: string;
    }>
  >([]);
  const [searching, setSearching] = useState(false);

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      return raw ? (JSON.parse(raw) as BookmarkItem[]) : [];
    } catch {
      return [];
    }
  });
  const [recentSurahs, setRecentSurahs] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [1, 112];
    } catch {
      return [1, 112];
    }
  });

  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [creatingProject, setCreatingProject] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingAyahs, setLoadingAyahs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        const [edRes, surahRes, transRes] = await Promise.all([
          api.getEditions(),
          api.getSurahs(),
          api.getTranslations().catch(() => ({ translations: [] as TranslationItem[] })),
        ]);
        setEditions(edRes.editions);
        setSurahs(surahRes.surahs);
        setTranslations(transRes.translations);
        if (edRes.editions[0]) {
          setSelectedEditionId(edRes.editions[0].id);
        }
        if (transRes.translations[0]) {
          setSelectedTranslationId(transRes.translations[0].id);
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? `${err.message} (Ensure MySQL is configured and seeded)`
            : 'Failed to load Quran library.',
        );
      } finally {
        setLoading(false);
      }
    }
    void loadInitial();
  }, []);

  useEffect(() => {
    if (!selectedEditionId) return;
    let cancelled = false;
    async function loadAyahs() {
      setLoadingAyahs(true);
      try {
        const ourTranslation =
          selectedTranslationId && !selectedTranslationId.startsWith(QURANI_TRANSLATION_PREFIX) ? selectedTranslationId : null;
        const res = await api.getSurahAyahs(selectedSurah, selectedEditionId, ourTranslation);
        let list = res.ayahs;
        if (selectedTranslationId.startsWith(QURANI_TRANSLATION_PREFIX)) {
          // A Qurani.ai translation: shown beside our verified Arabic, matched by ayah number.
          try {
            const passage = await api.discover.passage('surah', selectedSurah, selectedTranslationId.slice(QURANI_TRANSLATION_PREFIX.length));
            const byAyah = new Map(passage.ayahs.map((a) => [a.numberInSurah, a.text]));
            list = list.map((a) => ({ ...a, translationText: byAyah.get(a.ayahNumber) ?? null }));
          } catch {
            /* translation unavailable: Arabic still shows */
          }
        }
        if (!cancelled) {
          setAyahs(list);
          const target = pendingAyahRef.current;
          setSelectedAyahNumbers(
            target && list.some((a) => a.ayahNumber === target) ? [target] : list.slice(0, 4).map((a) => a.ayahNumber),
          );
          setPlayingAyahNum(null);
          setPlayingSurah(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Failed to load Ayahs.');
        }
      } finally {
        if (!cancelled) setLoadingAyahs(false);
      }
    }
    void loadAyahs();
    return () => {
      cancelled = true;
    };
  }, [selectedSurah, selectedEditionId, selectedTranslationId]);

  useEffect(() => {
    setSurahPage(1);
  }, [revFilter, surahSearch]);

  const surahAudioUrl = `/api/v1/quran/surahs/${selectedSurah}/audio`;

  const leadingBismillah = useMemo(() => {
    const first = ayahs.find((a) => a.ayahNumber === 1);
    if (!first) return null;
    return splitLeadingBismillah(first.textCanonical, selectedSurah, first.ayahNumber);
  }, [ayahs, selectedSurah]);

  const ayahTimeRanges = useMemo(() => {
    if (ayahs.length === 0 || audioDurationSec <= 0) return [];
    const hasIstiadha = selectedSurah === 1;
    const istiadhaSec = hasIstiadha ? Math.min(6.15, audioDurationSec * 0.25) : 0;
    const remainingSec = Math.max(0.1, audioDurationSec - istiadhaSec);

    const segments: Array<{ ayahNumber: number; weight: number }> = [];
    if (leadingBismillah) {
      segments.push({ ayahNumber: -1, weight: 4 });
    }
    for (const a of ayahs) {
      let w = Math.max(1, a.words?.length || a.textCanonical.split(/\s+/).length);
      if (a.ayahNumber === 1 && leadingBismillah) {
        w = Math.max(1, w - 4);
      }
      segments.push({ ayahNumber: a.ayahNumber, weight: w });
    }

    const totalWeight = segments.reduce((sum, s) => sum + s.weight, 0);

    const ranges: Array<{ ayahNumber: number; startSec: number; endSec: number }> = [];
    if (hasIstiadha) {
      ranges.push({ ayahNumber: 0, startSec: 0, endSec: istiadhaSec });
    }

    let cursor = 0;
    for (const s of segments) {
      const startSec = istiadhaSec + (cursor / totalWeight) * remainingSec;
      cursor += s.weight;
      const endSec = istiadhaSec + (cursor / totalWeight) * remainingSec;
      ranges.push({ ayahNumber: s.ayahNumber, startSec, endSec });
    }

    return ranges;
  }, [ayahs, audioDurationSec, selectedSurah, leadingBismillah]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    ayahStopSecRef.current = null;
    setAudioCurrentSec(0);
    setAudioDurationSec(0);
    setPlayingSurah(false);
    setPlayingAyahNum(null);
  }, [selectedSurah]);

  useEffect(() => {
    setTrackIndex(0);
  }, [selectedSurah]);

  useEffect(() => {
    let cancelled = false;
    const priority = ['en', 'ur', 'bn', 'id', 'tr', 'fr', 'ms', 'es', 'de', 'ru', 'fa', 'hi'];
    const rank = (l: string) => (priority.indexOf(l) < 0 ? 99 : priority.indexOf(l));
    api.discover
      .editions({ type: 'translation' })
      .then((r) => {
        if (!cancelled)
          setQuraniTranslations(
            r.editions.slice().sort((a, b) => rank(a.language) - rank(b.language) || a.language.localeCompare(b.language) || a.englishName.localeCompare(b.englishName)),
          );
      })
      .catch(() => undefined);
    api.discover
      .editions({ type: 'tafsir' })
      .then((r) => !cancelled && setTafsirEditions(r.editions))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (centerTab !== 'tafsir' || !tafsirId) return;
    const key = `${selectedSurah}|${tafsirId}`;
    if (tafsirByAyah?.key === key) return;
    let cancelled = false;
    setTafsirError(null);
    localStorage.setItem('quran-library-tafsir', tafsirId);
    api.discover
      .passage('surah', selectedSurah, tafsirId)
      .then((p) => !cancelled && setTafsirByAyah({ key, map: new Map(p.ayahs.map((a) => [a.numberInSurah, a.text])) }))
      .catch((err) => !cancelled && setTafsirError(err instanceof ApiError ? err.message : 'Tafsir could not be loaded.'));
    return () => {
      cancelled = true;
    };
  }, [centerTab, selectedSurah, tafsirId, tafsirByAyah?.key]);

  useEffect(() => {
    let cancelled = false;
    api.discover
      .reciters()
      .then((r) => {
        if (!cancelled) setQuraniReciters(r.reciters.filter((x) => x.isQuranRecitation && (x.perAyahAudio || x.wholeSurahAudio)));
      })
      .catch(() => {
        /* Qurani.ai unavailable: the library recitation still plays */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('quran-library-reciter', reciterId);
    setReciterManifest(null);
    setReciterNotice(null);
    if (!reciterId) return;
    let cancelled = false;
    api.discover
      .audio(reciterId, selectedSurah)
      .then((m) => {
        if (cancelled) return;
        if (m.numberingNotice || (m.tracks.length === 0 && !m.surahAudioUrl)) {
          setReciterNotice(m.numberingNotice ?? 'No recording of this surah is available from this reciter. Playing the library recitation instead.');
          return;
        }
        setReciterManifest(m);
      })
      .catch((err) => {
        if (!cancelled) {
          setReciterNotice(
            `${err instanceof ApiError ? err.message : 'Qurani.ai is not responding.'} Playing the library recitation instead — choose another reciter or try again later.`,
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reciterId, selectedSurah]);

  const reciterTracks = reciterManifest?.surahNumber === selectedSurah ? reciterManifest.tracks : [];
  const usingQuraniReciter = reciterTracks.length > 0;
  /** Whole-surah reciters: their surah file plays with estimated highlighting, like our library audio. */
  const quraniSurahUrl =
    !usingQuraniReciter && reciterManifest?.surahNumber === selectedSurah ? reciterManifest.surahAudioUrl : null;

  /** Opens a reference such as "2:255" (from search or juz browsing) in the reader. */
  function goToAyah(ref: string) {
    const [sNum, aNum] = ref.split(':').map(Number);
    if (!sNum || !aNum) return;
    pendingAyahRef.current = aNum;
    if (sNum === selectedSurah) {
      setSelectedAyahNumbers([aNum]);
    }
    selectSurah(sNum);
    setTimeout(scrollToPendingAyah, 150);
  }

  function scrollToPendingAyah() {
    const n = pendingAyahRef.current;
    if (!n) return;
    const el = document.getElementById(`lib-ayah-${n}`);
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      pendingAyahRef.current = null;
    }
  }
  const activeQuraniReciter = quraniReciters.find((r) => r.identifier === reciterId) ?? null;

  /** Plays Qurani.ai track i (one ayah) and highlights exactly that ayah. */
  function playTrack(i: number) {
    const audio = audioRef.current;
    const track = reciterTracks[i];
    if (!audio || !track) return;
    setTrackIndex(i);
    if (audio.src !== track.url) audio.src = track.url; // same ayah: resume where it was paused
    setPlayingSurah(true);
    setPlayingAyahNum(track.ayahNumber);
    void audio.play().catch(() => {
      setPlayingSurah(false);
      setPlayingAyahNum(null);
      setReciterNotice(`${activeQuraniReciter?.englishName ?? 'This reciter'}'s audio could not be played. Choose another reciter or use the library recitation.`);
    });
  }

  function handlePlaySurahToggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (usingQuraniReciter) {
      if (playingSurah) {
        audio.pause();
        setPlayingSurah(false);
        setPlayingAyahNum(null);
      } else {
        playTrack(audio.ended ? 0 : trackIndex);
      }
      return;
    }
    if (playingSurah) {
      audio.pause();
      setPlayingSurah(false);
      setPlayingAyahNum(null);
      ayahStopSecRef.current = null;
      return;
    }
    ayahStopSecRef.current = null;
    if (audio.ended || audio.currentTime >= (audio.duration || 0) - 0.25) {
      audio.currentTime = 0;
    }
    void audio.play().then(() => {
      setPlayingSurah(true);
    }).catch(() => {
      setError('Unable to play Surah audio.');
    });
  }

  function handlePlayAyahToggle(ayahNumber: number) {
    const audio = audioRef.current;
    if (!audio) return;
    if (usingQuraniReciter) {
      if (playingAyahNum === ayahNumber && playingSurah) {
        audio.pause();
        setPlayingSurah(false);
        setPlayingAyahNum(null);
        return;
      }
      const i = reciterTracks.findIndex((t) => t.ayahNumber === ayahNumber);
      if (i >= 0) playTrack(i);
      return;
    }
    if (playingAyahNum === ayahNumber && playingSurah) {
      audio.pause();
      setPlayingSurah(false);
      setPlayingAyahNum(null);
      ayahStopSecRef.current = null;
      return;
    }
    const range = ayahTimeRanges.find((r) => r.ayahNumber === ayahNumber);
    if (range) {
      audio.currentTime = range.startSec;
    }
    // Auto-play next Ayahs continuously from the selected Ayah
    ayahStopSecRef.current = null;
    setPlayingSurah(true);
    setPlayingAyahNum(ayahNumber);
    void audio.play().catch(() => {
      setError('Unable to play Ayah audio.');
    });
  }

  function selectSurah(surahNumber: number) {
    setSelectedSurah(surahNumber);
    setMode('browse');
    setCenterTab('ayahs');
    setRecentSurahs((prev) => {
      const next = [surahNumber, ...prev.filter((n) => n !== surahNumber)].slice(0, 12);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  async function handleSearch() {
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setError(null);
    try {
      const res = await api.searchQuran(searchQuery);
      setSearchResults(res.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed.');
    } finally {
      setSearching(false);
    }
  }

  function toggleAyahSelection(ayahNumber: number) {
    setSelectedAyahNumbers((prev) =>
      prev.includes(ayahNumber)
        ? prev.filter((n) => n !== ayahNumber)
        : [...prev, ayahNumber].sort((a, b) => a - b),
    );
  }

  function toggleBookmarkCurrent() {
    const surahObj = surahs.find((s) => s.surahNumber === selectedSurah);
    if (!surahObj) return;
    const sorted = [...selectedAyahNumbers].sort((a, b) => a - b);
    const ayahStart = sorted[0] ?? 1;
    const ayahEnd = sorted[sorted.length - 1] ?? Math.min(4, surahObj.ayahCount);

    setBookmarks((prev) => {
      const exists = prev.some((b) => b.surahNumber === selectedSurah);
      const next = exists
        ? prev.filter((b) => b.surahNumber !== selectedSurah)
        : [
            {
              surahNumber: selectedSurah,
              surahName: surahObj.nameTransliteration,
              ayahStart,
              ayahEnd,
              savedAt: new Date().toISOString(),
            },
            ...prev,
          ];
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      setNotice(exists ? `Removed ${surahObj.nameTransliteration} from bookmarks.` : `Bookmarked ${surahObj.nameTransliteration}.`);
      return next;
    });
  }

  async function handleCopyReference() {
    const surahObj = surahs.find((s) => s.surahNumber === selectedSurah);
    const chosen = ayahs.filter((a) => selectedAyahNumbers.includes(a.ayahNumber));
    const lines = chosen.map(
      (a) =>
        `${a.textCanonical} (${surahObj?.nameTransliteration ?? `Surah ${selectedSurah}`} ${selectedSurah}:${a.ayahNumber})${
          a.translationText ? `\n"${a.translationText}"` : ''
        }`,
    );
    const text =
      lines.join('\n\n') ||
      `${surahObj?.nameTransliteration ?? `Surah ${selectedSurah}`} (${selectedSurah})`;
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Copied selected Ayah reference to clipboard.');
    } catch {
      setNotice('Clipboard unavailable in this browser context.');
    }
  }

  async function handleUseInNewProject() {
    const surahObj = surahs.find((s) => s.surahNumber === selectedSurah);
    const chosenNums =
      selectedAyahNumbers.length > 0
        ? [...selectedAyahNumbers].sort((a, b) => a - b)
        : ayahs.slice(0, 4).map((a) => a.ayahNumber);

    if (!accessToken || chosenNums.length === 0 || !selectedEditionId) {
      navigate('/app/studio/new?method=quran');
      return;
    }

    setCreatingProject(true);
    setError(null);
    try {
      const title = surahObj
        ? `${surahObj.nameTransliteration} (${selectedSurah}:${chosenNums[0]}${
            chosenNums.length > 1 ? `–${chosenNums[chosenNums.length - 1]}` : ''
          })`
        : `Surah ${selectedSurah} Reel`;
      const created = await api.createProject(accessToken, {
        title,
        editionId: selectedEditionId,
        translationId: selectedTranslationId && !selectedTranslationId.startsWith(QURANI_TRANSLATION_PREFIX) ? selectedTranslationId : null,
        targetDurationSec: Math.max(
          15,
          ayahs
            .filter((a) => chosenNums.includes(a.ayahNumber))
            .reduce((acc, a) => acc + estimateAyahDurationSec(a), 0),
        ),
        settings: {
          creationMethod: 'quran',
          showTranslation: Boolean(selectedTranslationId) && !selectedTranslationId.startsWith(QURANI_TRANSLATION_PREFIX),
        },
        verses: chosenNums.map((ayahNumber) => ({
          surahNumber: selectedSurah,
          ayahNumber,
        })),
      });
      navigate(`/app/studio/audio?projectId=${encodeURIComponent(created.id)}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create project from selection.');
    } finally {
      setCreatingProject(false);
    }
  }

  const readings = useMemo(
    () => Array.from(new Set(editions.map((e) => e.reading))),
    [editions],
  );

  const activeEdition = editions.find((e) => e.id === selectedEditionId);
  const activeTranslation = translations.find((t) => t.id === selectedTranslationId);
  const currentSurah = surahs.find((s) => s.surahNumber === selectedSurah);
  // Keep the highlighted ayah in view while listening; land on a "go to ayah" target once loaded.
  useEffect(() => {
    if (playingAyahNum === null || playingAyahNum < 1 || centerTab !== 'ayahs') return;
    document.getElementById(`lib-ayah-${playingAyahNum}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [playingAyahNum, centerTab]);
  useEffect(() => {
    if (!loadingAyahs && ayahs.length > 0) scrollToPendingAyah();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingAyahs, ayahs]);

  const makkiCount = useMemo(
    () => surahs.filter((s) => s.revelationPlace === 'makkah').length,
    [surahs],
  );
  const madaniCount = useMemo(
    () => surahs.filter((s) => s.revelationPlace === 'madinah').length,
    [surahs],
  );

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    return surahs.filter((s) => {
      if (revFilter !== 'all' && s.revelationPlace !== revFilter) return false;
      if (!q) return true;
      return (
        s.nameTransliteration.toLowerCase().includes(q) ||
        s.nameEnglish.toLowerCase().includes(q) ||
        s.nameArabic.includes(surahSearch.trim()) ||
        String(s.surahNumber) === q
      );
    });
  }, [surahs, revFilter, surahSearch]);

  const surahsPerPage = 8;
  const totalSurahPages = Math.max(1, Math.ceil(filteredSurahs.length / surahsPerPage));
  const safeSurahPage = Math.min(surahPage, totalSurahPages);
  const pagedSurahs = filteredSurahs.slice(
    (safeSurahPage - 1) * surahsPerPage,
    safeSurahPage * surahsPerPage,
  );

  const totalSurahDurationSec = useMemo(
    () => ayahs.reduce((sum, a) => sum + estimateAyahDurationSec(a), 0),
    [ayahs],
  );

  const isBookmarked = bookmarks.some((b) => b.surahNumber === selectedSurah);
  const selectedAyahObjects = useMemo(
    () => ayahs.filter((a) => selectedAyahNumbers.includes(a.ayahNumber)),
    [ayahs, selectedAyahNumbers],
  );

  if (loading) {
    return (
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-[#0C192A]/80 xl:col-span-3" />
        <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-[#0C192A]/80 xl:col-span-6" />
        <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-[#0C192A]/80 xl:col-span-3" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 text-[#D4AF6A]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F1E8]">Quran Explorer</h1>
            <p className="text-xs text-[#AAB5C3]">
              Browse all {surahs.length || 114} Surahs, read Quran, select Ayahs and use them in your
              video projects.
            </p>
          </div>
        </div>

        {/* Quran Edition & Reading/Qira'at Selectors */}
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-[#8FA0B5]">
              Quran Edition
            </p>
            <select
              aria-label="Quran Edition"
              value={selectedEditionId}
              onChange={(e) => setSelectedEditionId(e.target.value)}
              className="rounded-xl border border-[#D4AF6A]/35 bg-[#0C192A] px-3 py-2 text-xs font-medium text-[#F5F1E8] outline-none focus:border-[#D4AF6A]"
            >
              {editions
                .filter((ed) => selectedReading === 'all' || ed.reading === selectedReading)
                .map((ed) => (
                  <option key={ed.id} value={ed.id} className="bg-[#0B1726]">
                    {ed.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-[#8FA0B5]">
              Reading / Qira&apos;at
            </p>
            <select
              aria-label="Reading or Qira'at"
              value={selectedReading}
              onChange={(e) => {
                const nextReading = e.target.value;
                setSelectedReading(nextReading);
                if (nextReading !== 'all') {
                  const firstMatch = editions.find((ed) => ed.reading === nextReading);
                  if (firstMatch) setSelectedEditionId(firstMatch.id);
                }
              }}
              className="rounded-xl border border-slate-700/80 bg-[#0C192A] px-3 py-2 text-xs font-medium text-[#F5F1E8] outline-none focus:border-emerald-400/60"
            >
              <option value="all" className="bg-[#0B1726]">
                {activeEdition?.reading ?? "Hafs 'an Asim"}
              </option>
              {readings.map((r) => (
                <option key={r} value={r} className="bg-[#0B1726]">
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'browse' as ExplorerMode, label: 'Browse Quran', icon: BookOpen },
          { key: 'search' as ExplorerMode, label: 'Search Quran', icon: Search },
          { key: 'juz' as ExplorerMode, label: "Juz' · Hizb · Page", icon: Layers },
          { key: 'theme' as ExplorerMode, label: 'By Theme', icon: Sparkles },
          {
            key: 'bookmarks' as ExplorerMode,
            label: `Bookmarks${bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}`,
            icon: Bookmark,
          },
          { key: 'recent' as ExplorerMode, label: 'Recently Used', icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMode(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                  : 'border-slate-700/80 bg-[#0C192A] text-[#AAB5C3] hover:border-slate-600 hover:text-[#F5F1E8]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeEdition?.isDemoSample && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 px-4 py-2.5 text-xs text-amber-200">
          <strong>Development Sample Edition Active:</strong> {activeEdition.name} (Source:{' '}
          {activeEdition.sourceName} &middot; License: {activeEdition.licenseName}). Sample Surahs
          (1 &amp; 112) are seeded with full canonical word tokens; all 114 Surah headers are
          browsable.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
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

      {/* Main 3-Column Explorer */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* LEFT COLUMN: Surah List */}
        <aside className="flex flex-col justify-between rounded-2xl border border-slate-700/70 bg-[#0B1726]/95 p-3.5 xl:col-span-3">
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8FA0B5]" />
              <input
                type="text"
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                placeholder="Search Surah..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#07111F] py-2 pl-8 pr-3 text-xs text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-emerald-400/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { key: 'all' as RevelationFilter, label: `All (${surahs.length})` },
                { key: 'makkah' as RevelationFilter, label: `Makki (${makkiCount})` },
                { key: 'madinah' as RevelationFilter, label: `Madani (${madaniCount})` },
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setRevFilter(pill.key)}
                  className={`rounded-full border px-2 py-1 text-[11px] font-semibold transition ${
                    revFilter === pill.key
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700/80 bg-[#07111F] text-[#AAB5C3] hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="max-h-[72vh] space-y-1.5 overflow-y-auto pr-1">
              {filteredSurahs.map((s) => {
                const isSelected = s.surahNumber === selectedSurah;
                const surahBookmarked = bookmarks.some((b) => b.surahNumber === s.surahNumber);
                return (
                  <button
                    key={s.surahNumber}
                    type="button"
                    onClick={() => selectSurah(s.surahNumber)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-emerald-400/80 bg-emerald-500/15 shadow-[0_0_14px_rgba(16,185,129,0.16)]'
                        : 'border-slate-800 bg-[#07111F]/80 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          isSelected
                            ? 'border-emerald-400 bg-emerald-500 text-[#07111F]'
                            : 'border-slate-700 bg-[#0C192A] text-[#AAB5C3]'
                        }`}
                      >
                        {s.surahNumber}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#F5F1E8]">
                          {s.nameTransliteration}
                        </p>
                        <p className="truncate text-[10px] text-[#8FA0B5]">{s.nameEnglish}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right">
                        <p className="font-['Amiri',serif] text-sm leading-tight text-[#F5F1E8]">
                          {s.nameArabic}
                        </p>
                        <p className="text-[10px] text-[#8FA0B5]">{s.ayahCount} Ayahs</p>
                      </div>
                      <Star
                        className={`h-3.5 w-3.5 ${
                          surahBookmarked ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-slate-600'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

        </aside>

        {/* CENTER COLUMN: Surah Reader / Search / Juz / Theme / Bookmarks / Recent */}
        <section className="space-y-3.5 rounded-2xl border border-slate-700/70 bg-[#0B1726]/95 p-4 xl:col-span-6">
          {mode === 'search' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'verified' as const, label: 'Arabic — verified text' },
                  { key: 'any' as const, label: 'Any language — 160+ translations' },
                ].map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => setSearchScope(o.key)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      searchScope === o.key
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                        : 'border-slate-700/80 bg-[#07111F] text-[#AAB5C3] hover:text-white'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {searchScope === 'any' ? (
                <Suspense fallback={LAZY_FALLBACK}>
                  <DiscoverSearchTab surahs={surahs} translations={quraniTranslations} onOpenAyah={goToAyah} />
                </Suspense>
              ) : (
              <>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8FA0B5]" />
                  <input
                    type="text"
                    dir="rtl"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSearch();
                    }}
                    placeholder="ابحث في القرآن الكريم (مثال: الله، الرحمن، أحد)..."
                    className="w-full rounded-xl border border-slate-700 bg-[#07111F] py-2.5 pl-9 pr-3 text-sm text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:border-emerald-400/60 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleSearch()}
                  disabled={searching || searchQuery.trim().length < 2}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {searching ? 'Searching...' : 'Search'}
                </button>
              </div>

              {searchResults.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-[#07111F]/60 p-8 text-center text-xs text-[#8FA0B5]">
                  Enter at least 2 Arabic characters to search canonical Quran Ayahs.
                </div>
              ) : (
                <div className="space-y-2">
                  {searchResults.map((r) => (
                    <button
                      key={r.ayahId}
                      type="button"
                      onClick={() => {
                        selectSurah(r.surahNumber);
                        setSelectedAyahNumbers([r.ayahNumber]);
                      }}
                      className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#07111F] p-3 text-left transition hover:border-emerald-400/60"
                    >
                      <span className="shrink-0 rounded-lg border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 px-2.5 py-1 text-xs font-semibold text-[#D4AF6A]">
                        {r.surahNameTransliteration} {r.surahNumber}:{r.ayahNumber}
                      </span>
                      <p dir="rtl" className="font-['Amiri',serif] text-lg text-[#F5F1E8]">
                        {r.textCanonical}
                      </p>
                    </button>
                  ))}
                </div>
              )}
              </>
              )}
            </div>
          )}

          {mode === 'juz' && (
            <Suspense fallback={LAZY_FALLBACK}>
              <DiscoverBrowseTab surahs={surahs} translations={quraniTranslations} onOpenAyah={goToAyah} />
            </Suspense>
          )}

          {mode === 'theme' && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#F5F1E8]">Explore by Quranic Theme</h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {CURATED_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => selectSurah(theme.surahNumber)}
                    className="rounded-xl border border-slate-800 bg-[#07111F] p-3.5 text-left transition hover:border-emerald-400/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#F5F1E8]">{theme.title}</span>
                      <span className="rounded-full border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 px-2 py-0.5 text-[10px] font-semibold text-[#D4AF6A]">
                        {theme.refLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#8FA0B5]">{theme.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'bookmarks' && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#F5F1E8]">Bookmarked Surahs &amp; Ayahs</h2>
              {bookmarks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-[#07111F]/60 p-8 text-center text-xs text-[#8FA0B5]">
                  No bookmarks saved yet. Click &ldquo;Add to Bookmarks&rdquo; in the Selection
                  Summary panel to save a Surah.
                </div>
              ) : (
                <div className="space-y-2">
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.surahNumber}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#07111F] p-3"
                    >
                      <button
                        type="button"
                        onClick={() => selectSurah(bm.surahNumber)}
                        className="text-left"
                      >
                        <p className="text-sm font-bold text-[#F5F1E8]">
                          {bm.surahNumber}. {bm.surahName}
                        </p>
                        <p className="text-[11px] text-[#8FA0B5]">
                          Saved Ayahs {bm.ayahStart} – {bm.ayahEnd}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSurah(bm.surahNumber)}
                        className="rounded-lg bg-emerald-600/20 px-3 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30"
                      >
                        Open
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {mode === 'recent' && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#F5F1E8]">Recently Explored Surahs</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {recentSurahs.map((num) => {
                  const s = surahs.find((item) => item.surahNumber === num);
                  if (!s) return null;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => selectSurah(num)}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#07111F] p-3 text-left transition hover:border-emerald-400/60"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#F5F1E8]">
                          {s.surahNumber}. {s.nameTransliteration}
                        </p>
                        <p className="text-[11px] text-[#8FA0B5]">{s.nameEnglish}</p>
                      </div>
                      <span className="font-['Amiri',serif] text-base text-[#D4AF6A]">
                        {s.nameArabic}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'browse' && (
            <>
              {/* Hero Surah Banner */}
              <div className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/45 bg-[#07111F] p-4">
                <img
                  src="/images/hero-mosque.jpg"
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07111F]/95 via-[#07111F]/80 to-[#07111F]/90" />

                <div className="relative flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 rotate-45 items-center justify-center rounded-xl border-2 border-[#D4AF6A] bg-[#0B1726]/90 shadow-[0_0_16px_rgba(212,175,106,0.3)]">
                      <span className="-rotate-45 text-base font-bold text-[#D4AF6A]">
                        {selectedSurah}
                      </span>
                    </div>
                    <div>
                      <p className="font-['Amiri',serif] text-2xl font-bold leading-tight text-[#F5F1E8]">
                        {currentSurah?.nameArabic ?? `سورة ${selectedSurah}`}
                      </p>
                      <p className="text-sm font-bold text-[#F5F1E8]">
                        Surah {currentSurah?.nameTransliteration ?? selectedSurah}
                      </p>
                      <p className="text-xs text-[#AAB5C3]">{currentSurah?.nameEnglish ?? ''}</p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <audio
                      key={usingQuraniReciter ? `qurani-${reciterId}-${selectedSurah}` : (quraniSurahUrl ?? 'library')}
                      ref={audioRef}
                      src={usingQuraniReciter ? undefined : (quraniSurahUrl ?? surahAudioUrl)}
                      preload="metadata"
                      onLoadedMetadata={(e) => {
                        if (usingQuraniReciter) return; // per-ayah files: ayahs are timed exactly, not estimated
                        const dur = e.currentTarget.duration;
                        if (Number.isFinite(dur) && dur > 0) setAudioDurationSec(dur);
                      }}
                      onTimeUpdate={(e) => {
                        const t = e.currentTarget.currentTime;
                        setAudioCurrentSec(t);
                        if (ayahStopSecRef.current !== null && t >= ayahStopSecRef.current) {
                          e.currentTarget.pause();
                          ayahStopSecRef.current = null;
                          setPlayingAyahNum(null);
                          return;
                        }
                        if (usingQuraniReciter) return;
                        if (playingSurah && ayahTimeRanges.length > 0) {
                          const active = ayahTimeRanges.find((r) => t >= r.startSec && t < r.endSec);
                          if (active) setPlayingAyahNum(active.ayahNumber);
                        }
                      }}
                      onEnded={() => {
                        if (usingQuraniReciter && playingSurah && trackIndex < reciterTracks.length - 1) {
                          playTrack(trackIndex + 1);
                          return;
                        }
                        setPlayingSurah(false);
                        setPlayingAyahNum(null);
                        ayahStopSecRef.current = null;
                      }}
                    />
                    <ReciterPickerButton reciter={activeQuraniReciter} onClick={() => setReciterPickerOpen(true)} />
                    <button
                      type="button"
                      onClick={handlePlaySurahToggle}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(16,185,129,0.28)] transition hover:bg-emerald-500"
                    >
                      {playingSurah ? (
                        <>
                          <Pause className="h-3.5 w-3.5 fill-current" />
                          Stop Surah
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Play Surah
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-[#AAB5C3]">
                        {usingQuraniReciter ? (
                          `Ayah ${reciterTracks[trackIndex]?.ayahNumber ?? 1} / ${reciterTracks.length}`
                        ) : (
                          <>
                            {playingSurah || audioCurrentSec > 0 ? `${formatSec(Math.floor(audioCurrentSec))} / ` : ''}
                            {formatSec(Math.round(audioDurationSec || totalSurahDurationSec))}
                          </>
                        )}
                      </span>
                      <span className="rounded-full border border-slate-600 bg-[#0B1726]/90 px-2.5 py-0.5 text-[#F5F1E8]">
                        {currentSurah?.ayahCount ?? ayahs.length} Ayahs
                      </span>
                      <span className="rounded-full border border-[#D4AF6A]/45 bg-[#D4AF6A]/15 px-2.5 py-0.5 capitalize text-[#D4AF6A]">
                        {currentSurah?.revelationPlace === 'madinah' ? 'Madani' : 'Makki'}
                      </span>
                    </div>
                  </div>
                </div>
                {audioDurationSec > 0 && (
                  <div className="relative mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D4AF6A] to-emerald-400 transition-all"
                      style={{
                        width: `${Math.min(100, (audioCurrentSec / audioDurationSec) * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              {reciterNotice && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <div className="flex-1">
                    <p className="font-semibold">{activeQuraniReciter?.englishName ?? 'Reciter'} can’t follow this surah ayah by ayah</p>
                    <p className="text-amber-100/80">{reciterNotice}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReciterId(quraniReciters.some((r) => r.identifier === 'ar.alafasy.hafs') && reciterId !== 'ar.alafasy.hafs' ? 'ar.alafasy.hafs' : '')}
                    className="shrink-0 rounded-lg border border-amber-400/50 px-2 py-1 text-[11px] font-semibold hover:bg-amber-500/20"
                  >
                    {reciterId !== 'ar.alafasy.hafs' && quraniReciters.some((r) => r.identifier === 'ar.alafasy.hafs') ? 'Switch to Alafasy' : 'Use library recitation'}
                  </button>
                </div>
              )}
              {(usingQuraniReciter || quraniSurahUrl) && activeQuraniReciter && (
                <p className="text-[10px] text-[#8FA0B5]">
                  Recitation: {activeQuraniReciter.englishName} · audio via{' '}
                  <a href="https://qurani.ai" target="_blank" rel="noreferrer" className="underline hover:text-[#D4AF6A]">
                    Qurani.ai
                  </a>
                </p>
              )}

              {/* Center Sub-Tabs & Select All/None */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: 'ayahs' as CenterTab, label: `Ayahs (${ayahs.length})` },
                    { key: 'info' as CenterTab, label: 'Surah Info' },
                    { key: 'translation' as CenterTab, label: 'Translation' },
                    { key: 'tafsir' as CenterTab, label: 'Tafsir' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setCenterTab(t.key)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        centerTab === t.key
                          ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700/80 bg-[#07111F] text-[#AAB5C3] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {centerTab === 'ayahs' && ayahs.length > 0 && (
                  <div className="flex items-center gap-2 text-xs text-[#AAB5C3]">
                    <span>Select:</span>
                    <button
                      type="button"
                      onClick={() => setSelectedAyahNumbers(ayahs.map((a) => a.ayahNumber))}
                      className="font-semibold text-emerald-300 hover:underline"
                    >
                      All
                    </button>
                    <span>|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedAyahNumbers([])}
                      className="font-semibold text-[#AAB5C3] hover:text-white hover:underline"
                    >
                      None
                    </button>
                  </div>
                )}
              </div>

              {/* Center Tab Content */}
              {loadingAyahs ? (
                <div className="space-y-2">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-16 animate-pulse rounded-xl border border-slate-800 bg-[#07111F]/70"
                    />
                  ))}
                </div>
              ) : ayahs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D4AF6A]/35 bg-[#07111F]/70 p-8 text-center">
                  <Info className="mx-auto h-7 w-7 text-[#D4AF6A]" />
                  <p className="mt-2 text-sm font-semibold text-[#F5F1E8]">
                    Surah {currentSurah?.nameTransliteration ?? selectedSurah} is not seeded in the
                    dev sample edition
                  </p>
                  <p className="mt-1 text-xs text-[#8FA0B5]">
                    Try Surah 1 (Al-Fatihah) or Surah 112 (Al-Ikhlas) in the sample edition, or
                    import a full approved Quran edition via Admin.
                  </p>
                </div>
              ) : centerTab === 'ayahs' ? (
                <div className="space-y-2">
                  {selectedSurah === 1 && (
                    <div
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition ${
                        playingAyahNum === 0
                          ? 'border-[#D4AF6A] bg-[#D4AF6A]/10'
                          : 'border-[#D4AF6A]/30 bg-[#07111F]/90 hover:border-[#D4AF6A]/60'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="shrink-0 rounded-full border border-[#D4AF6A]/45 bg-[#D4AF6A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D4AF6A]">
                          Isti&apos;adha
                        </span>
                        <div className="min-w-0 flex-1">
                          {selectedTranslationId && (
                            <p className="text-xs font-medium text-[#CBD5E1]">
                              {getIstiadhaTranslation(activeTranslation?.languageCode)}
                            </p>
                          )}
                          <p className="text-[10px] text-[#8FA0B5]">
                            A&apos;udhu Billahi Min ash-Shaytan ir-Rajim
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <p
                          dir="rtl"
                          className="max-w-[260px] text-right font-['Amiri',serif] text-xl leading-loose text-[#F5F1E8] sm:max-w-[320px]"
                        >
                          أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={playingAyahNum === 0 ? "Pause Isti'adha" : "Play Isti'adha"}
                            onClick={() => handlePlayAyahToggle(0)}
                            className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                              playingAyahNum === 0
                                ? 'border-[#D4AF6A] bg-[#D4AF6A] text-[#07111F]'
                                : 'border-slate-600 bg-[#0B1726] text-[#F5F1E8] hover:border-emerald-400'
                            }`}
                          >
                            {playingAyahNum === 0 ? (
                              <Pause className="h-3 w-3 fill-current" />
                            ) : (
                              <Play className="h-3 w-3 fill-current" />
                            )}
                          </button>
                          <span className="w-9 text-right text-[11px] text-[#8FA0B5]">
                            {(() => {
                              const r = ayahTimeRanges.find((item) => item.ayahNumber === 0);
                              return formatSec(r ? Math.max(1, Math.round(r.endSec - r.startSec)) : 6);
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                  {leadingBismillah && (
                    <div
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition ${
                        playingAyahNum === -1
                          ? 'border-[#D4AF6A] bg-[#D4AF6A]/10'
                          : 'border-[#D4AF6A]/30 bg-[#07111F]/90 hover:border-[#D4AF6A]/60'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="shrink-0 rounded-full border border-[#D4AF6A]/45 bg-[#D4AF6A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D4AF6A]">
                          Bismillah
                        </span>
                        <div className="min-w-0 flex-1">
                          {selectedTranslationId && (
                            <p className="text-xs font-medium text-[#CBD5E1]">
                              {getBismillahTranslation(activeTranslation?.languageCode)}
                            </p>
                          )}
                          <p className="text-[10px] text-[#8FA0B5]">
                            Bismillah ir-Rahman ir-Rahim
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <p
                          dir="rtl"
                          className="max-w-[260px] text-right font-['Amiri',serif] text-xl leading-loose text-[#F5F1E8] sm:max-w-[320px]"
                        >
                          {leadingBismillah.bismillahText}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={playingAyahNum === -1 ? 'Pause Bismillah' : 'Play Bismillah'}
                            onClick={() => handlePlayAyahToggle(-1)}
                            className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                              playingAyahNum === -1
                                ? 'border-[#D4AF6A] bg-[#D4AF6A] text-[#07111F]'
                                : 'border-slate-600 bg-[#0B1726] text-[#F5F1E8] hover:border-emerald-400'
                            }`}
                          >
                            {playingAyahNum === -1 ? (
                              <Pause className="h-3 w-3 fill-current" />
                            ) : (
                              <Play className="h-3 w-3 fill-current" />
                            )}
                          </button>
                          <span className="w-9 text-right text-[11px] text-[#8FA0B5]">
                            {(() => {
                              const r = ayahTimeRanges.find((item) => item.ayahNumber === -1);
                              return formatSec(r ? Math.max(1, Math.round(r.endSec - r.startSec)) : 4);
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                  {ayahs.map((ayah) => {
                    const isChecked = selectedAyahNumbers.includes(ayah.ayahNumber);
                    const isPlaying = playingAyahNum === ayah.ayahNumber;
                    const mappedRange = ayahTimeRanges.find(
                      (item) => item.ayahNumber === ayah.ayahNumber,
                    );
                    const displaySec = mappedRange
                      ? Math.max(1, Math.round(mappedRange.endSec - mappedRange.startSec))
                      : estimateAyahDurationSec(ayah);
                    const displayArabic =
                      ayah.ayahNumber === 1 && leadingBismillah
                        ? leadingBismillah.remainingText
                        : ayah.textCanonical;
                    return (
                      <div
                        key={ayah.id}
                        id={`lib-ayah-${ayah.ayahNumber}`}
                        className={`flex scroll-mt-24 items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition ${
                          isPlaying
                            ? 'border-[#D4AF6A] bg-[#D4AF6A]/10'
                            : isChecked
                              ? 'border-emerald-500/60 bg-emerald-950/20'
                              : 'border-slate-800 bg-[#07111F]/80 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <button
                            type="button"
                            aria-label={`Select Ayah ${ayah.ayahNumber}`}
                            onClick={() => toggleAyahSelection(ayah.ayahNumber)}
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                              isChecked
                                ? 'border-emerald-400 bg-emerald-500 text-[#07111F]'
                                : 'border-slate-600 bg-[#0B1726] text-transparent hover:border-slate-400'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </button>

                          <span className="flex h-6 w-6 shrink-0 rotate-45 items-center justify-center rounded border border-[#D4AF6A]/60 bg-[#0B1726] text-[10px] font-bold text-[#D4AF6A]">
                            <span className="-rotate-45">{ayah.ayahNumber}</span>
                          </span>

                          <p className="min-w-0 flex-1 text-xs leading-relaxed text-[#CBD5E1]">
                            {ayah.translationText ?? (
                              <span className="italic text-[#7E8EA1]">
                                Select a translation in the right panel to view English meaning.
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <p
                            dir="rtl"
                            className="max-w-[260px] text-right font-['Amiri',serif] text-xl leading-loose text-[#F5F1E8] sm:max-w-[320px]"
                          >
                            {displayArabic}
                          </p>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={isPlaying ? 'Pause Ayah' : 'Preview Ayah'}
                              onClick={() => handlePlayAyahToggle(ayah.ayahNumber)}
                              className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                                isPlaying
                                  ? 'border-[#D4AF6A] bg-[#D4AF6A] text-[#07111F]'
                                  : 'border-slate-600 bg-[#0B1726] text-[#F5F1E8] hover:border-emerald-400'
                              }`}
                            >
                              {isPlaying ? (
                                <Pause className="h-3 w-3 fill-current" />
                              ) : (
                                <Play className="h-3 w-3 fill-current" />
                              )}
                            </button>
                            <span className="w-9 text-right text-[11px] text-[#8FA0B5]">
                              {formatSec(displaySec)}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tafsir, tajweed and translations for ayah ${ayah.ayahNumber}`}
                              title="Tafsir · Tajweed · Translations"
                              onClick={() => setDetailRef(`${selectedSurah}:${ayah.ayahNumber}`)}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-600 bg-[#0B1726] text-[#D4AF6A] transition hover:border-[#D4AF6A]"
                            >
                              <Info className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : centerTab === 'info' ? (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-[#07111F] p-4 text-xs">
                  <h3 className="text-sm font-bold text-[#F5F1E8]">
                    Surah {currentSurah?.nameTransliteration} ({currentSurah?.nameEnglish})
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-800 bg-[#0B1726] p-3">
                      <p className="text-[#8FA0B5]">Revelation Place</p>
                      <p className="mt-0.5 font-semibold capitalize text-[#F5F1E8]">
                        {currentSurah?.revelationPlace ?? 'Makkah'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#0B1726] p-3">
                      <p className="text-[#8FA0B5]">Total Ayahs</p>
                      <p className="mt-0.5 font-semibold text-[#F5F1E8]">
                        {currentSurah?.ayahCount ?? ayahs.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#0B1726] p-3">
                      <p className="text-[#8FA0B5]">Canonical Edition</p>
                      <p className="mt-0.5 font-semibold text-[#D4AF6A]">
                        {activeEdition?.name ?? 'Uthmani'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#0B1726] p-3">
                      <p className="text-[#8FA0B5]">Source &amp; License</p>
                      <p className="mt-0.5 font-semibold text-[#F5F1E8]">
                        {activeEdition?.sourceName} ({activeEdition?.licenseName})
                      </p>
                    </div>
                  </div>
                </div>
              ) : centerTab === 'translation' ? (
                <div className="space-y-2.5">
                  {ayahs.map((ayah) => (
                    <div
                      key={ayah.id}
                      className="rounded-xl border border-slate-800 bg-[#07111F] p-3.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#D4AF6A]">
                        <span>
                          {currentSurah?.nameTransliteration} {selectedSurah}:{ayah.ayahNumber}
                        </span>
                        <span>{activeTranslation?.translatorName ?? 'Translation'}</span>
                      </div>
                      <p dir="rtl" className="mt-2 font-['Amiri',serif] text-xl text-[#F5F1E8]">
                        {ayah.textCanonical}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                        {ayah.translationText ?? 'No translation loaded for this Ayah.'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#07111F] p-3 text-xs">
                    <BookOpen className="h-4 w-4 text-[#D4AF6A]" />
                    <span className="font-semibold text-[#F5F1E8]">Tafsir</span>
                    <select
                      aria-label="Tafsir"
                      value={tafsirId}
                      onChange={(e) => setTafsirId(e.target.value)}
                      className="ml-auto max-w-[260px] rounded-lg border border-slate-700 bg-[#0B1726] px-2 py-1.5 text-xs text-[#F5F1E8]"
                    >
                      {(tafsirEditions.length ? tafsirEditions : [{ identifier: tafsirId, englishName: tafsirId, language: '' } as DiscoverEdition]).map((t) => (
                        <option key={t.identifier} value={t.identifier}>
                          {t.language ? `${t.language.toUpperCase()} · ` : ''}
                          {t.englishName}
                        </option>
                      ))}
                    </select>
                  </div>
                  {tafsirError && <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-200">{tafsirError}</p>}
                  {!tafsirError && tafsirByAyah?.key !== `${selectedSurah}|${tafsirId}` && (
                    <div className="h-24 animate-pulse rounded-xl border border-slate-800 bg-[#07111F]/70" />
                  )}
                  {tafsirByAyah?.key === `${selectedSurah}|${tafsirId}` &&
                    ayahs.map((ayah) => (
                      <div key={ayah.id} className="rounded-xl border border-slate-800 bg-[#07111F] p-3.5">
                        <p className="text-[11px] font-semibold text-[#D4AF6A]">
                          {currentSurah?.nameTransliteration} {selectedSurah}:{ayah.ayahNumber}
                        </p>
                        <p dir="rtl" className="mt-1 font-['Amiri',serif] text-xl leading-loose text-[#F5F1E8]">
                          {ayah.textCanonical}
                        </p>
                        <p
                          dir={tafsirEditions.find((t) => t.identifier === tafsirId)?.direction ?? 'auto'}
                          className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#CBD5E1]"
                        >
                          {tafsirByAyah.map.get(ayah.ayahNumber) ?? 'No tafsir for this ayah in this edition.'}
                        </p>
                      </div>
                    ))}
                  <p className="text-[10px] text-[#8FA0B5]">Tafsir via Qurani.ai (QuranHub by Misraj AI).</p>
                </div>
              )}
            </>
          )}
        </section>

        {/* RIGHT COLUMN: Selection Summary */}
        <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D4AF6A]/35 bg-[#0B1726]/95 p-4 xl:col-span-3">
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-emerald-400/60 bg-emerald-500/20 text-emerald-300">
                <Check className="h-3.5 w-3.5" />
              </span>
              <h2 className="text-sm font-bold text-[#F5F1E8]">Selection Summary</h2>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[#8FA0B5]">Surah</span>
                <div className="text-right">
                  <p className="font-semibold text-[#F5F1E8]">
                    {currentSurah?.nameTransliteration ?? `Surah ${selectedSurah}`} ({selectedSurah})
                  </p>
                  <p className="text-[10px] text-[#8FA0B5]">{currentSurah?.nameEnglish}</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8FA0B5]">Selected Ayahs</span>
                <span className="font-semibold text-emerald-300">
                  {formatRangeSummary(selectedAyahNumbers)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8FA0B5]">Quran Edition</span>
                <span className="truncate font-medium text-[#F5F1E8]">
                  {activeEdition?.name ?? 'Uthmani'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8FA0B5]">Reading / Qira&apos;at</span>
                <span className="font-medium text-[#F5F1E8]">
                  {activeEdition?.reading ?? "Hafs 'an Asim"}
                </span>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F5F1E8]">
                <BookOpen className="h-3.5 w-3.5 text-[#D4AF6A]" />
                Translation
              </div>
              <select
                aria-label="Translation language"
                value={selectedTranslationId}
                onChange={(e) => setSelectedTranslationId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] outline-none focus:border-emerald-400/60"
              >
                <option value="" className="bg-[#0B1726]">
                  No Translation
                </option>
                {translations.length > 0 && (
                  <optgroup label="Verified library translations">
                    {translations.map((tr) => (
                      <option key={tr.id} value={tr.id} className="bg-[#0B1726]">
                        {tr.languageCode.toUpperCase()} — {tr.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {quraniTranslations.length > 0 && (
                  <optgroup label={`More translations (${quraniTranslations.length}, Qurani.ai)`}>
                    {quraniTranslations.map((tr) => (
                      <option key={tr.identifier} value={`${QURANI_TRANSLATION_PREFIX}${tr.identifier}`} className="bg-[#0B1726]">
                        {tr.language.toUpperCase()} — {tr.englishName}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              {selectedTranslationId.startsWith(QURANI_TRANSLATION_PREFIX) && (
                <p className="text-[11px] text-[#8FA0B5]">
                  {quraniTranslations.find((t) => `${QURANI_TRANSLATION_PREFIX}${t.identifier}` === selectedTranslationId)?.englishName} · via Qurani.ai
                  (for reading; reels use your verified library translations).
                </p>
              )}
              {activeTranslation && (
                <div className="space-y-0.5 text-[11px] text-[#8FA0B5]">
                  <p>Translator: {activeTranslation.translatorName}</p>
                  <p>License: {activeTranslation.licenseName}</p>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F5F1E8]">
                <BookOpen className="h-3.5 w-3.5 text-[#D4AF6A]" />
                Actions
              </div>

              <button
                type="button"
                disabled={selectedAyahObjects.length === 0}
                onClick={() => setShowPreviewModal(true)}
                className="flex w-full items-center gap-2.5 rounded-xl border border-slate-700/80 bg-[#07111F] px-3 py-2 text-xs font-medium text-[#F5F1E8] transition hover:border-slate-500 disabled:opacity-40"
              >
                <Eye className="h-3.5 w-3.5 text-[#AAB5C3]" />
                Preview Selection
              </button>

              <button
                type="button"
                onClick={toggleBookmarkCurrent}
                className="flex w-full items-center gap-2.5 rounded-xl border border-slate-700/80 bg-[#07111F] px-3 py-2 text-xs font-medium text-[#F5F1E8] transition hover:border-[#D4AF6A]/60"
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${
                    isBookmarked ? 'fill-[#D4AF6A] text-[#D4AF6A]' : 'text-[#AAB5C3]'
                  }`}
                />
                {isBookmarked ? 'Remove Bookmark' : 'Add to Bookmarks'}
              </button>

              <button
                type="button"
                onClick={() => void handleCopyReference()}
                className="flex w-full items-center gap-2.5 rounded-xl border border-slate-700/80 bg-[#07111F] px-3 py-2 text-xs font-medium text-[#F5F1E8] transition hover:border-slate-500"
              >
                <Copy className="h-3.5 w-3.5 text-[#AAB5C3]" />
                Copy Ayah Reference
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={creatingProject}
            onClick={() => void handleUseInNewProject()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#C89B3C] px-4 py-3 text-xs font-bold text-[#07111F] shadow-[0_0_20px_rgba(212,175,106,0.3)] transition hover:brightness-110 disabled:opacity-50"
          >
            <Film className="h-4 w-4" />
            <span className="text-center">
              {creatingProject ? 'Creating Project...' : 'Use Selected Ayahs in New Project'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </aside>
      </div>

      {reciterPickerOpen && (
        <ReciterPickerModal
          reciters={quraniReciters}
          selectedId={reciterId}
          onClose={() => setReciterPickerOpen(false)}
          onSelect={(id) => {
            audioRef.current?.pause();
            setPlayingSurah(false);
            setPlayingAyahNum(null);
            setTrackIndex(0);
            setAudioDurationSec(0);
            setAudioCurrentSec(0);
            setReciterId(id);
          }}
        />
      )}

      {detailRef && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={() => setDetailRef(null)} role="dialog" aria-modal="true">
          <div className="h-full w-full max-w-md overflow-y-auto bg-[#0B1726] p-4 pt-[calc(16px+env(safe-area-inset-top))] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <Suspense fallback={LAZY_FALLBACK}>
              <AyahDetailPanel reference={detailRef} translations={quraniTranslations} onClose={() => setDetailRef(null)} />
            </Suspense>
          </div>
        </div>
      )}

      {/* Preview Selection Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#D4AF6A]/50 bg-[#0B1726] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#F5F1E8]">
                  Selection Preview &mdash; {currentSurah?.nameTransliteration} ({selectedSurah})
                </h3>
                <p className="text-xs text-[#8FA0B5]">{formatRangeSummary(selectedAyahNumbers)}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="rounded-lg p-1.5 text-[#AAB5C3] hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {selectedAyahObjects.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-800 bg-[#07111F] p-4 text-center"
                >
                  <p dir="rtl" className="font-['Amiri',serif] text-2xl leading-loose text-[#F5F1E8]">
                    {a.textCanonical}{' '}
                    <span className="text-sm text-[#D4AF6A]">({a.ayahNumber})</span>
                  </p>
                  {a.translationText && (
                    <p className="mt-2 text-xs text-[#CBD5E1]">{a.translationText}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-[#F5F1E8]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPreviewModal(false);
                  void handleUseInNewProject();
                }}
                className="rounded-xl bg-[#D4AF6A] px-4 py-2 text-xs font-bold text-[#07111F]"
              >
                Use in New Project &rarr;
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
