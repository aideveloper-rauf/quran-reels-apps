/**
 * Public Quran Listen & Read (no account needed): read the verified Arabic text, listen to
 * verified reciters with word-by-word / ayah-by-ayah synchronization, translations, tafsir,
 * tajweed, repeat, memorization, playlists, bookmarks and reading progress.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { List, X } from 'lucide-react';
import type { DiscoverEdition, DiscoverReciter, QuranAyah, QuranSurah } from '@quran-reels/shared-types';
import { api, ApiError } from '../services/api.ts';
import { setPageSeo } from '../seo.ts';
import { ShareSheet } from '../components/listen/ShareSheet.tsx';
import { ReciterPickerModal } from '../components/quran-explorer/ReciterPicker.tsx';
import { createReelUrl } from '../components/studio-discover/reelPrefill.ts';
import { ListenHeader, ListenHero, ListenPlayerBar } from '../components/listen/ListenChrome.tsx';
import { SurahSidebar } from '../components/listen/SurahSidebar.tsx';
import { ReaderPanel } from '../components/listen/ReaderPanel.tsx';
import { ListenSettingsPanel } from '../components/listen/ListenSettingsPanel.tsx';
import { LibraryDrawer, MoreMenu, PlaylistsDrawer, SearchOverlay } from '../components/listen/ListenDrawers.tsx';
import { LANGUAGE_PRESETS, listenStorage, type Bookmark, type ListenPrefs, type Playlist, type ReadingProgress, type RepeatMode } from '../components/listen/listenData.ts';
import { LIBRARY_RECITER, useCurrentAyah, useListenPlayer, type ListenPlayer } from '../components/listen/useListenPlayer.ts';

type Overlay = null | 'search' | 'reciters' | 'playlists' | 'library' | 'more' | 'surahs';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

const REPEAT_CYCLE: RepeatMode[] = ['none', 'ayah', 'surah'];

export function QuranListenPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const params = useParams();
  const [search, setSearch] = useSearchParams();
  const navigate = useNavigate();
  const surahNumber = Math.min(114, Math.max(1, Number(params.surah) || 1));
  const linkAyah = Number(search.get('ayah')) || null;

  const [prefs, setPrefsState] = useState<ListenPrefs>(() => listenStorage.prefs());
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => listenStorage.bookmarks());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => listenStorage.playlists());
  const [progress, setProgress] = useState<ReadingProgress>(() => listenStorage.progress());
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [focusedAyah, setFocusedAyah] = useState<number | null>(linkAyah);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [activePlaylist, setActivePlaylist] = useState<{ id: string; index: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const installPrompt = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstall, setCanInstall] = useState(false);

  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [verses, setVerses] = useState<{ surah: number; ayahs: QuranAyah[] } | null>(null);
  const [versesError, setVersesError] = useState<string | null>(null);
  const [bismillah, setBismillah] = useState<string | null>(null);
  const [reciters, setReciters] = useState<DiscoverReciter[]>([]);
  const [translationEditions, setTranslationEditions] = useState<DiscoverEdition[]>([]);
  const [tafsirEditions, setTafsirEditions] = useState<DiscoverEdition[]>([]);

  const setPrefs = useCallback((patch: Partial<ListenPrefs>) => {
    setPrefsState((p) => {
      const next = { ...p, ...patch };
      listenStorage.savePrefs(next);
      return next;
    });
  }, []);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  }, []);

  /* ---------------- data ---------------- */

  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
    // The Bismillah line is Al-Fatihah 1:1 in our verified edition.
    api.getSurahAyahs(1).then((r) => setBismillah(r.ayahs[0]?.textCanonical ?? null)).catch(() => undefined);
    api.discover
      .reciters()
      .then((r) => setReciters(r.reciters.filter((x) => x.isQuranRecitation && x.wholeSurahAudio)))
      .catch(() => undefined);
    api.discover.editions({ format: 'text', type: 'translation' }).then((r) => setTranslationEditions(r.editions)).catch(() => undefined);
    api.discover.editions({ format: 'text', type: 'tafsir' }).then((r) => setTafsirEditions(r.editions)).catch(() => undefined);
  }, []);

  useEffect(() => {
    let alive = true;
    setVersesError(null);
    setRevealed(new Set());
    api
      .getSurahAyahs(surahNumber)
      .then((r) => alive && setVerses({ surah: surahNumber, ayahs: r.ayahs }))
      .catch((err) => alive && setVersesError(err instanceof ApiError ? err.message : 'The verses could not be loaded. Please refresh the page.'));
    return () => {
      alive = false;
    };
  }, [surahNumber]);

  const meta = surahs[surahNumber - 1] ?? null;
  const currentVerses = verses?.surah === surahNumber ? verses.ayahs : [];
  const reciter = reciters.find((r) => r.identifier === prefs.reciter) ?? null;
  const reciterName = useCallback((id: string) => (id === LIBRARY_RECITER ? 'Library recording' : (reciters.find((r) => r.identifier === id)?.englishName ?? id)), [reciters]);
  const reciterLabel = reciterName(prefs.reciter);

  /* ---------------- navigation & playback ---------------- */

  const pendingPlay = useRef<{ surah: number; ayah: number | null; autoplay: boolean } | null>(linkAyah ? { surah: surahNumber, ayah: linkAyah, autoplay: false } : null);
  const playerRef = useRef<ListenPlayer | null>(null);

  const goTo = useCallback(
    (surah: number, ayah?: number | null, opts: { autoplay?: boolean; keepPlaylist?: boolean } = {}) => {
      if (!opts.keepPlaylist) setActivePlaylist(null);
      setFocusedAyah(ayah ?? null);
      pendingPlay.current = { surah, ayah: ayah ?? null, autoplay: Boolean(opts.autoplay) };
      navigate(`/quran/${surah}${ayah ? `?ayah=${ayah}` : ''}`, { replace: surah === surahNumber });
      const pl = playerRef.current;
      if (pl && surah === surahNumber && pl.surah === surah && pl.reciter === prefs.reciter) {
        pendingPlay.current = null;
        if (ayah) pl.seekToAyah(ayah, opts.autoplay || pl.isPlaying);
        else if (opts.autoplay) {
          pl.seek(0);
          pl.play();
        }
      }
    },
    [navigate, surahNumber, prefs.reciter],
  );

  const playlistStep = useCallback(
    (dir: 1 | -1) => {
      if (!activePlaylist) return false;
      const pl = playlists.find((p) => p.id === activePlaylist.id);
      const index = activePlaylist.index + dir;
      if (!pl || index < 0 || index >= pl.items.length) {
        setActivePlaylist(null);
        return dir === 1 ? 'end' : false;
      }
      const item = pl.items[index];
      setActivePlaylist({ id: pl.id, index });
      if (item.reciter !== prefs.reciter) setPrefs({ reciter: item.reciter });
      goTo(item.surah, null, { autoplay: true, keepPlaylist: true });
      return true;
    },
    [activePlaylist, playlists, prefs.reciter, setPrefs, goTo],
  );

  const nextSurah = useCallback(
    (autoplay: boolean) => {
      const step = playlistStep(1);
      if (step === true) return;
      if (step === 'end') return;
      const next = prefs.shuffle ? 1 + Math.floor(Math.random() * 114) : surahNumber + 1;
      if (next <= 114) goTo(next, null, { autoplay });
    },
    [playlistStep, prefs.shuffle, surahNumber, goTo],
  );
  const prevSurah = useCallback(
    (autoplay: boolean) => {
      if (playlistStep(-1) === true) return;
      if (surahNumber > 1) goTo(surahNumber - 1, null, { autoplay });
    },
    [playlistStep, surahNumber, goTo],
  );

  const latest = useRef({ prefs, nextSurah, prevSurah });
  latest.current = { prefs, nextSurah, prevSurah };

  const player = useListenPlayer({
    prefs,
    onSurahEnd: () => {
      const p = latest.current.prefs;
      if (activePlaylistRef.current || p.autoNext || p.shuffle) latest.current.nextSurah(true);
    },
    onNextTrack: () => latest.current.nextSurah(true),
    onPrevTrack: () => latest.current.prevSurah(true),
  });
  playerRef.current = player;
  const activePlaylistRef = useRef(activePlaylist);
  activePlaylistRef.current = activePlaylist;

  // Load the recording whenever the surah or the reciter changes.
  useEffect(() => {
    if (player.surah === surahNumber && player.reciter === prefs.reciter) return;
    const pending = pendingPlay.current?.surah === surahNumber ? pendingPlay.current : null;
    pendingPlay.current = null;
    const wasPlaying = player.isPlaying;
    void player.load(surahNumber, prefs.reciter, {
      autoplay: pending ? pending.autoplay : wasPlaying,
      ayah: pending?.ayah ?? undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber, prefs.reciter]);

  // The ayah in the link follows the user around (shareable, survives refresh).
  const currentAyah = useCurrentAyah(player);
  const hereAyah = (player.isPlaying && currentAyah) || focusedAyah || currentAyah || 1;

  useEffect(() => {
    if (!player.isPlaying || !currentAyah) return;
    setFocusedAyah(currentAyah);
    setProgress((prev) => {
      const key = String(surahNumber);
      const next: ReadingProgress = {
        last: { surah: surahNumber, ayah: currentAyah, at: new Date().toISOString() },
        furthest: { ...prev.furthest, [key]: Math.max(prev.furthest[key] ?? 0, currentAyah) },
      };
      listenStorage.saveProgress(next);
      return next;
    });
  }, [currentAyah, player.isPlaying, surahNumber]);

  useEffect(() => {
    const want = focusedAyah && focusedAyah > 1 ? String(focusedAyah) : null;
    if ((search.get('ayah') ?? null) === want) return;
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(search);
      if (want) next.set('ayah', want);
      else next.delete('ayah');
      setSearch(next, { replace: true });
    }, 800);
    return () => window.clearTimeout(t);
  }, [focusedAyah, search, setSearch]);

  // Title, description and canonical URL for this surah (same wording as the built pages).
  useEffect(() => {
    if (!meta) return;
    setPageSeo({
      title: `Surah ${meta.nameTransliteration} (${meta.nameArabic}) — ${meta.nameEnglish} | Read & Listen with Audio`,
      description: `Read and listen to Surah ${meta.nameTransliteration} (${meta.nameEnglish}), surah ${meta.surahNumber} of the Quran — ${meta.ayahCount} ayahs, ${meta.revelationPlace === 'makkah' ? 'Makki' : 'Madani'}. Verified Arabic text with word-by-word recitation, translation, tafsir and MP3 download. Free on Quran Studio.`,
      path: `/quran/${meta.surahNumber}`,
    });
  }, [meta]);

  // Lock-screen info.
  useEffect(() => {
    if (!meta) return;
    player.setMediaMeta({ title: `Surah ${meta.nameTransliteration} (${meta.surahNumber})${currentAyah ? ` · Ayah ${currentAyah}` : ''}`, artist: reciterLabel, artwork: reciter?.imageUrl });
  }, [meta, reciterLabel, reciter?.imageUrl, currentAyah, player]);

  // Reading without playing also counts as progress.
  useEffect(() => {
    if (player.isPlaying || !focusedAyah) return;
    setProgress((prev) => {
      const next: ReadingProgress = { ...prev, last: { surah: surahNumber, ayah: focusedAyah, at: new Date().toISOString() } };
      listenStorage.saveProgress(next);
      return next;
    });
  }, [focusedAyah, surahNumber, player.isPlaying]);

  /* ---------------- PWA install, fullscreen, keyboard ---------------- */

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      installPrompt.current = e as BeforeInstallPromptEvent;
      setCanInstall(true);
    };
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('beforeinstallprompt', onPrompt);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (overlay || (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.isContentEditable))) return;
      if (e.code === 'Space') {
        e.preventDefault();
        player.toggle();
      } else if (e.key === 'ArrowRight' && e.shiftKey) nextSurah(player.isPlaying);
      else if (e.key === 'ArrowLeft' && e.shiftKey) prevSurah(player.isPlaying);
      else if (e.key === '/') {
        e.preventDefault();
        setOverlay('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlay, player, nextSurah, prevSurah]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => flash('Full screen is not available in this browser.'));
  };

  /* ---------------- actions ---------------- */

  const bookmarked = bookmarks.some((b) => b.surah === surahNumber && b.ayah === hereAyah);
  const toggleBookmark = () => {
    const next = bookmarked
      ? bookmarks.filter((b) => !(b.surah === surahNumber && b.ayah === hereAyah))
      : [{ surah: surahNumber, ayah: hereAyah, surahName: meta?.nameTransliteration ?? `Surah ${surahNumber}`, addedAt: new Date().toISOString() }, ...bookmarks];
    setBookmarks(next);
    listenStorage.saveBookmarks(next);
    flash(bookmarked ? 'Bookmark removed' : `Bookmarked ${meta?.nameTransliteration ?? ''} ${surahNumber}:${hereAyah}`);
  };

  const [shareOpen, setShareOpen] = useState(false);
  const share = () => setShareOpen(true);

  const savePlaylists = (p: Playlist[]) => {
    setPlaylists(p);
    listenStorage.savePlaylists(p);
  };

  const language = LANGUAGE_PRESETS.find((l) => l.edition === prefs.translations[0])?.code ?? prefs.translations[0]?.split('.')[0] ?? 'en';
  const videosHref = createReelUrl({ surah: surahNumber, from: hereAyah, to: Math.min(meta?.ayahCount ?? hereAyah, hereAyah + 4) });

  const sidebar = (
    <SurahSidebar
      surahs={surahs}
      current={surahNumber}
      progress={progress}
      bookmarks={bookmarks}
      onSelectSurah={(s) => {
        goTo(s, null, { autoplay: player.isPlaying });
        setOverlay(null);
      }}
      onSelectAyah={(s, a) => {
        goTo(s, a, { autoplay: player.isPlaying });
        setOverlay(null);
      }}
      onClose={overlay === 'surahs' ? () => setOverlay(null) : undefined}
    />
  );

  return (
    <div className="min-h-screen bg-[#050D18] pb-24 text-[#F5F1E8]" style={{ backgroundImage: 'radial-gradient(1200px 500px at 70% -10%, rgba(13,128,106,0.18), transparent), radial-gradient(800px 400px at 0% 100%, rgba(212,175,106,0.06), transparent)' }}>
      <ListenHeader
        active={prefs.memorize ? 'learn' : 'quran'}
        isAuthenticated={isAuthenticated}
        language={language}
        onLanguage={(code) => {
          const preset = LANGUAGE_PRESETS.find((l) => l.code === code);
          if (preset) setPrefs({ translations: [preset.edition], showTranslation: true });
        }}
        onSearch={() => setOverlay('search')}
        onReciters={() => setOverlay('reciters')}
        onPlaylists={() => setOverlay('playlists')}
        onLearn={() => {
          setPrefs({ memorize: !prefs.memorize, mode: prefs.mode === 'audio' ? 'word' : prefs.mode });
          flash(prefs.memorize ? 'Memorization mode off' : `Memorization mode on: each ayah repeats ${prefs.memorizeRepeats}×`);
        }}
        videosHref={videosHref}
      />
      <ListenHero onBookmark={toggleBookmark} bookmarked={bookmarked} onShare={share} onMore={() => setOverlay('more')} />

      <main className="mx-auto grid max-w-[1680px] grid-cols-1 gap-3 px-3 sm:px-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:h-[calc(100dvh-235px)] xl:min-h-[640px] xl:grid-cols-[310px_minmax(0,1fr)_330px]">
        <div className="hidden min-h-0 lg:block lg:h-[calc(100dvh-235px)] lg:min-h-[640px] xl:h-auto xl:min-h-0">{sidebar}</div>
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          <button type="button" onClick={() => setOverlay('surahs')} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#0A1624] py-2 text-sm text-[#CBD5E1] lg:hidden">
            <List className="h-4 w-4" /> Surah {surahNumber} of 114 · Browse surahs &amp; Juz&apos;
          </button>
          <div className="flex h-[78dvh] min-h-[480px] flex-1 flex-col lg:h-[calc(100dvh-280px)] lg:min-h-[600px] xl:h-auto xl:min-h-0">
            <ReaderPanel
              meta={meta}
              verses={currentVerses}
              versesError={versesError}
              bismillahText={bismillah}
              player={player}
              prefs={prefs}
              focusedAyah={focusedAyah}
              revealed={revealed}
              reciter={reciter}
              reciterLabel={reciterLabel}
              translationEditions={translationEditions}
              tafsirEditions={tafsirEditions}
              onFocusAyah={setFocusedAyah}
              onToggleReveal={(a) =>
                setRevealed((prev) => {
                  const next = new Set(prev);
                  if (next.has(a)) next.delete(a);
                  else next.add(a);
                  return next;
                })
              }
              onPrevSurah={() => prevSurah(player.isPlaying)}
              onNextSurah={() => nextSurah(player.isPlaying)}
              onOpenList={() => setOverlay('surahs')}
              onPrefs={setPrefs}
            />
          </div>
        </div>
        <div className="min-h-0 min-w-0 lg:col-span-2 xl:col-span-1">
          <ListenSettingsPanel
            prefs={prefs}
            player={player}
            reciter={reciter}
            reciterLabel={reciterLabel}
            translationEditions={translationEditions}
            surahAyahCount={meta?.ayahCount ?? 7}
            onPrefs={setPrefs}
            onPickReciter={() => setOverlay('reciters')}
          />
        </div>
      </main>

      {player.error && (
        <div role="alert" className="fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-xl items-start gap-3 rounded-xl border border-rose-400/40 bg-[#2A0F16]/95 px-4 py-3 text-sm text-rose-100 shadow-2xl">
          <span className="flex-1">{player.error}</span>
          <button type="button" aria-label="Dismiss" onClick={player.clearError}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={`${window.location.origin}/quran/${surahNumber}${hereAyah > 1 ? `?ayah=${hereAyah}` : ''}`}
        title="Quran Studio"
        text={`Surah ${meta?.nameTransliteration ?? surahNumber} ${surahNumber}:${hereAyah} — read & listen`}
      />
      {toast && !player.error && (
        <div role="status" className="fixed inset-x-0 bottom-24 z-40 mx-auto w-fit rounded-full border border-[#D4AF6A]/40 bg-[#0B1726] px-4 py-2 text-sm text-[#F5F1E8] shadow-2xl">
          {toast}
        </div>
      )}

      <ListenPlayerBar
        player={player}
        reciter={reciter}
        reciterLabel={reciterLabel}
        surah={surahNumber}
        repeat={prefs.repeat}
        shuffle={prefs.shuffle}
        volume={prefs.volume}
        fullscreen={fullscreen}
        onReciter={() => setOverlay('reciters')}
        onPrev={() => prevSurah(player.isPlaying)}
        onNext={() => nextSurah(player.isPlaying)}
        onRepeat={() => {
          const i = REPEAT_CYCLE.indexOf(prefs.repeat);
          const r = REPEAT_CYCLE[(i + 1) % REPEAT_CYCLE.length];
          setPrefs({ repeat: r });
          flash(r === 'none' ? 'Repeat off' : r === 'ayah' ? 'Repeating the current ayah' : 'Repeating the surah');
        }}
        onShuffle={() => {
          setPrefs({ shuffle: !prefs.shuffle });
          flash(prefs.shuffle ? 'Shuffle off' : 'Shuffle on: a random surah plays next');
        }}
        onVolume={(v) => setPrefs({ volume: v })}
        onFullscreen={toggleFullscreen}
      />

      {overlay === 'surahs' && (
        <div className="fixed inset-0 z-50 bg-black/60 p-3 backdrop-blur-sm" onClick={() => setOverlay(null)} role="presentation">
          <div className="mx-auto h-full max-w-md" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </div>
        </div>
      )}
      {overlay === 'search' && (
        <SearchOverlay
          surahs={surahs}
          language={language}
          onGo={(s, a) => {
            goTo(s, a);
            setOverlay(null);
          }}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'reciters' && (
        <ReciterPickerModal
          reciters={reciters}
          selectedId={prefs.reciter}
          onSelect={(id) => {
            setActivePlaylist(null);
            pendingPlay.current = { surah: surahNumber, ayah: player.isPlaying ? currentAyah : null, autoplay: true };
            setPrefs({ reciter: id });
          }}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'playlists' && (
        <PlaylistsDrawer
          playlists={playlists}
          surahs={surahs}
          currentSurah={surahNumber}
          currentReciter={prefs.reciter}
          reciterName={reciterName}
          activePlaylist={activePlaylist}
          onChange={savePlaylists}
          onPlay={(id, index) => {
            const pl = playlists.find((p) => p.id === id);
            const item = pl?.items[index];
            if (!item) return;
            setActivePlaylist({ id, index });
            if (item.reciter !== prefs.reciter) setPrefs({ reciter: item.reciter });
            goTo(item.surah, null, { autoplay: true, keepPlaylist: true });
            setOverlay(null);
          }}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'library' && (
        <LibraryDrawer
          bookmarks={bookmarks}
          progress={progress}
          surahs={surahs}
          onGo={(s, a) => {
            goTo(s, a);
            setOverlay(null);
          }}
          onRemoveBookmark={(b) => {
            const next = bookmarks.filter((x) => !(x.surah === b.surah && x.ayah === b.ayah));
            setBookmarks(next);
            listenStorage.saveBookmarks(next);
          }}
          onClearProgress={() => {
            const next: ReadingProgress = { last: null, furthest: {} };
            setProgress(next);
            listenStorage.saveProgress(next);
          }}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'more' && (
        <MoreMenu
          sleepEndsAt={player.sleepEndsAt}
          onSleep={(m) => {
            player.setSleep(m);
            flash(m === null ? 'Sleep timer off' : m === 'surah' ? 'Playback stops at the end of this surah' : `Playback stops in ${m} minutes`);
          }}
          onLibrary={() => setOverlay('library')}
          onPlaylists={() => setOverlay('playlists')}
          playlists={playlists}
          onAddToPlaylist={(id) => {
            savePlaylists(playlists.map((p) => (p.id === id ? { ...p, items: [...p.items, { surah: surahNumber, reciter: prefs.reciter }] } : p)));
            flash('Added to playlist');
          }}
          canInstall={canInstall}
          onInstall={() => {
            void installPrompt.current?.prompt();
            setCanInstall(false);
          }}
          onClose={() => setOverlay(null)}
        />
      )}
    </div>
  );
}
