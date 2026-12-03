import { useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Loader2, Pause, Play, Sparkles, Upload } from 'lucide-react';
import { api } from '../../../services/api.ts';
import { StudioSelect } from '../StudioSelect.tsx';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result ?? '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

interface SyncLiveTestPanelProps {
  accessToken: string;
  engine: string;
  matchingMode: string;
  targetUserId: string;
  onTargetUserChange: (userId: string) => void;
}

export function SyncLiveTestPanel({
  accessToken,
  engine,
  matchingMode,
  targetUserId,
  onTargetUserChange,
}: SyncLiveTestPanelProps) {
  const [surahs, setSurahs] = useState<Array<{ surahNumber: number; nameTransliteration: string; nameArabic: string; ayahCount: number }>>([]);
  const [recitations, setRecitations] = useState<Array<{ id: string; reciterName: string; surahNumber: number; ayahStart: number; ayahEnd: number; hasAudio: boolean }>>([]);
  const [users, setUsers] = useState<Array<{ id: string; email: string; displayName: string }>>([]);

  const [surahNumber, setSurahNumber] = useState(1);
  const [ayahNumber, setAyahNumber] = useState(0); // 0 = All Ayahs (Full Surah)
  const [recitationId, setRecitationId] = useState('');
  const [running, setRunning] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [importingFolder, setImportingFolder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    surahNumber: number;
    ayahNumber: number;
    ayahs?: Array<{ ayahNumber: number; textCanonical: string }>;
    arabicText: string;
    engine: string;
    matchingMode: string;
    alignmentMethod?: string;
    reciterName: string;
    durationMs: number;
    overallConfidencePct: number;
    latencyMs: number;
    audioUrl: string | null;
    words: Array<{
      wordId: number;
      ayahNumber?: number;
      position: number;
      token: string;
      startMs: number;
      endMs: number;
      confidencePct: number;
      status: string;
    }>;
  } | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const loadRecitations = async (selectId?: string) => {
    try {
      const r = await api.getAdminRecitations(accessToken);
      setRecitations(r.recitations);
      if (selectId) {
        setRecitationId(selectId);
      } else {
        const firstWithAudio = r.recitations.find((x) => x.hasAudio) ?? r.recitations[0];
        if (firstWithAudio) setRecitationId(firstWithAudio.id);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void Promise.all([
      api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => {}),
      loadRecitations(),
      api.getAdminUsers(accessToken).then((r) => setUsers(r.users)).catch(() => {}),
    ]);
  }, [accessToken]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  const selectedSurah = surahs.find((s) => s.surahNumber === surahNumber);
  const maxAyah = selectedSurah?.ayahCount ?? 7;

  const handleRunTest = async () => {
    setRunning(true);
    setError(null);
    setPlaying(false);
    setCurrentMs(0);
    if (timerRef.current) window.clearInterval(timerRef.current);
    try {
      const res = await api.runAdminLiveSyncTest(accessToken, {
        surahNumber,
        ayahNumber: Math.min(ayahNumber, maxAyah),
        recitationId: recitationId || undefined,
        userId: targetUserId !== 'all' ? targetUserId : undefined,
        engine,
        matchingMode,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Live synchronization test failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleQuickUploadAudio = async (file: File) => {
    setUploadingAudio(true);
    setError(null);
    try {
      const fileBase64 = await fileToBase64(file);
      const uploaded = await api.uploadAdminRecitation(accessToken, {
        qariName: file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Sandbox Test Qari',
        reading: 'hafs_an_asim',
        style: 'Murattal',
        surahNumber,
        ayahStart: ayahNumber,
        ayahEnd: ayahNumber,
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        fileBase64,
      });
      await loadRecitations(uploaded.recitationId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio upload failed.');
    } finally {
      setUploadingAudio(false);
    }
  };

  const updateWordTiming = (wordId: number, field: 'startMs' | 'endMs', value: number) => {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        words: prev.words.map((w) =>
          w.wordId === wordId ? { ...w, [field]: Math.max(0, value) } : w,
        ),
      };
    });
  };

  const shiftAllTimings = (deltaMs: number) => {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        words: prev.words.map((w) => ({
          ...w,
          startMs: Math.max(0, w.startMs + deltaMs),
          endMs: Math.max(10, w.endMs + deltaMs),
        })),
      };
    });
  };

  const togglePlayback = () => {
    if (!result) return;
    if (playing) {
      setPlaying(false);
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (audioRef.current) audioRef.current.pause();
      return;
    }

    setPlaying(true);
    setCurrentMs(0);
    if (result.audioUrl && audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch((err) => {
        setError(err instanceof Error ? `Audio playback failed: ${err.message}` : 'Browser blocked audio playback.');
      });
    }
    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const elapsed = audioRef.current && !audioRef.current.paused
        ? Math.round(audioRef.current.currentTime * 1000)
        : Date.now() - startedAt;
      if (elapsed >= result.durationMs) {
        setCurrentMs(result.durationMs);
        setPlaying(false);
        if (timerRef.current) window.clearInterval(timerRef.current);
      } else {
        setCurrentMs(elapsed);
      }
    }, 50);
  };

  return (
    <div className="rounded-xl border border-[#D4AF6A]/30 bg-[#0A1626] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#D4AF6A]" />
          <div>
            <h3 className="text-sm font-semibold text-[#F5F1E8]">Live Synchronization Testing Sandbox</h3>
            <p className="text-[11px] text-[#AAB5C3]">
              Select a user profile, Surah/Ayah, and recitation audio to run real-time word-level alignment diagnostics.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={importingFolder}
            onClick={() => {
              setImportingFolder(true);
              setError(null);
              void api
                .importLocalQuranAudioFolder(accessToken)
                .then(() => loadRecitations())
                .catch((err) => setError(err instanceof Error ? err.message : 'Folder import failed.'))
                .finally(() => setImportingFolder(false));
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF6A]/40 bg-[#07111F] px-3 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-50"
          >
            {importingFolder ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 text-[#D4AF6A]" />}
            {importingFolder ? 'Importing 114 Surahs...' : 'Import 114-Surah Audio'}
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#0D806A] bg-[#0D806A]/20 px-3 py-2 text-xs font-semibold text-[#F5F1E8] hover:bg-[#0D806A]/35">
            {uploadingAudio ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 text-[#D4AF6A]" />}
            {uploadingAudio ? 'Uploading...' : 'Upload Test Audio'}
            <input
              type="file"
              accept=".mp3,.wav,.m4a,audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleQuickUploadAudio(f);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunTest()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF6A] px-4 py-2 text-xs font-semibold text-[#07111F] hover:bg-[#e1be7c] disabled:opacity-50"
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {running ? 'Running Alignment...' : 'Run Live Sync Test'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] text-[#AAB5C3]">Target User Scope</label>
          <StudioSelect
            value={targetUserId}
            onChange={onTargetUserChange}
            options={[
              { value: 'all', label: 'All Users (Global Default)' },
              ...users.map((u) => ({ value: u.id, label: `${u.displayName} (${u.email})` })),
            ]}
            ariaLabel="Target User Scope"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-[#AAB5C3]">Test Surah</label>
          <StudioSelect
            value={String(surahNumber)}
            onChange={(v) => {
              const nextSurah = Number(v);
              setSurahNumber(nextSurah);
              setAyahNumber(0);
              const matchingRec = recitations.find((r) => r.surahNumber === nextSurah && r.hasAudio);
              if (matchingRec) setRecitationId(matchingRec.id);
            }}
            options={
              surahs.length > 0
                ? surahs.map((s) => ({
                    value: String(s.surahNumber),
                    label: `${s.surahNumber}. ${s.nameTransliteration} (${s.nameArabic})`,
                  }))
                : [{ value: '1', label: '1. Al-Fatihah' }]
            }
            ariaLabel="Test Surah"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-[#AAB5C3]">Test Ayah</label>
          <StudioSelect
            value={String(ayahNumber === 0 ? 0 : Math.min(ayahNumber, maxAyah))}
            onChange={(v) => setAyahNumber(Number(v))}
            options={[
              { value: '0', label: `All Ayahs (Full Surah 1–${maxAyah})` },
              ...Array.from({ length: maxAyah }, (_, i) => ({
                value: String(i + 1),
                label: `Ayah ${i + 1}`,
              })),
            ]}
            ariaLabel="Test Ayah"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-[#AAB5C3]">Recitation / Audio Source</label>
          <StudioSelect
            value={recitationId || 'none'}
            onChange={(v) => setRecitationId(v === 'none' ? '' : v)}
            options={[
              { value: 'none', label: 'Canonical Acoustic Estimator (No Audio)' },
              ...recitations.map((r) => ({
                value: r.id,
                label: `${r.reciterName} • S${r.surahNumber}:${r.ayahStart}-${r.ayahEnd} ${r.hasAudio ? '(Audio Ready)' : '(No Audio File)'}`,
              })),
            ]}
            ariaLabel="Recitation Audio Source"
          />
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-red-400/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-[#07111F] p-4">
          {result.audioUrl ? (
            <audio
              ref={audioRef}
              src={result.audioUrl}
              onEnded={() => setPlaying(false)}
              className="hidden"
            />
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              No audio file is attached to this source (running timing simulation only). Click &ldquo;Upload Test Audio&rdquo; above or select an &ldquo;(Audio Ready)&rdquo; source to hear real sound.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlayback}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D806A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f967c]"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'Pause' : 'Play Sync Preview'}
              </button>
              <span className="font-mono text-xs text-[#AAB5C3]">
                {(currentMs / 1000).toFixed(2)}s / {(result.durationMs / 1000).toFixed(2)}s
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => shiftAllTimings(-100)}
                className="rounded border border-white/15 bg-[#0A1626] px-2 py-1 font-mono text-[#AAB5C3] hover:text-[#F5F1E8]"
                title="Shift all word timestamps 100ms earlier"
              >
                -100ms
              </button>
              <button
                type="button"
                onClick={() => shiftAllTimings(100)}
                className="rounded border border-white/15 bg-[#0A1626] px-2 py-1 font-mono text-[#AAB5C3] hover:text-[#F5F1E8]"
                title="Shift all word timestamps 100ms later"
              >
                +100ms
              </button>
              {result.alignmentMethod && (
                <span className="rounded-full bg-[#D4AF6A]/15 px-2.5 py-0.5 font-mono text-[10px] text-[#D4AF6A]">
                  {result.alignmentMethod}
                </span>
              )}
              <span className="rounded-full bg-[#0D806A]/20 px-2.5 py-0.5 font-medium text-emerald-300">
                Confidence: {result.overallConfidencePct}%
              </span>
              <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-[#AAB5C3]">
                Latency: {result.latencyMs}ms
              </span>
            </div>
          </div>

          <div dir="rtl" className="max-h-64 overflow-y-auto flex flex-wrap gap-2 rounded-lg bg-[#0A1626] p-4 text-right font-serif text-2xl leading-loose">
            {result.words.map((w, idx) => {
              const active = playing && currentMs >= w.startMs && currentMs <= w.endMs;
              const prevAyah = idx > 0 ? result.words[idx - 1].ayahNumber : w.ayahNumber;
              const isNewAyah = idx > 0 && w.ayahNumber && prevAyah && w.ayahNumber !== prevAyah;
              return (
                <span key={w.wordId} className="inline-flex items-center gap-1.5">
                  {isNewAyah && (
                    <span className="mx-1 rounded-full border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 px-2 py-0.5 font-mono text-xs text-[#D4AF6A]">
                      ﴿{prevAyah}﴾
                    </span>
                  )}
                  <span
                    className={`rounded-md px-2 py-0.5 transition-all ${
                      active
                        ? 'bg-[#D4AF6A]/25 text-[#D4AF6A] ring-1 ring-[#D4AF6A]/60'
                        : 'text-[#F5F1E8]'
                    }`}
                  >
                    {w.token}
                  </span>
                </span>
              );
            })}
            {result.words.length > 0 && result.words[result.words.length - 1].ayahNumber && (
              <span className="mx-1 self-center rounded-full border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 px-2 py-0.5 font-mono text-xs text-[#D4AF6A]">
                ﴿{result.words[result.words.length - 1].ayahNumber}﴾
              </span>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto rounded-lg border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0A1626] text-[10px] uppercase text-[#AAB5C3]">
                <tr>
                  <th className="px-3 py-2">Ayah:#</th>
                  <th className="px-3 py-2">Arabic Word</th>
                  <th className="px-3 py-2">Start (s)</th>
                  <th className="px-3 py-2">End (s)</th>
                  <th className="px-3 py-2">Confidence</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {result.words.map((w) => (
                  <tr key={w.wordId} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-1.5 font-mono text-[#AAB5C3]">
                      {w.ayahNumber ? `${w.ayahNumber}:${w.position}` : w.position}
                    </td>
                    <td className="px-3 py-1.5 font-serif text-base text-[#F5F1E8]" dir="rtl">
                      {w.token}
                    </td>
                    <td className="px-3 py-1.5 font-mono text-[#AAB5C3]">
                      <input
                        type="number"
                        step="0.01"
                        value={Number((w.startMs / 1000).toFixed(2))}
                        onChange={(e) =>
                          updateWordTiming(w.wordId, 'startMs', Math.round((Number(e.target.value) || 0) * 1000))
                        }
                        className="w-20 rounded border border-white/15 bg-[#0A1626] px-2 py-1 text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/60"
                      />
                    </td>
                    <td className="px-3 py-1.5 font-mono text-[#AAB5C3]">
                      <input
                        type="number"
                        step="0.01"
                        value={Number((w.endMs / 1000).toFixed(2))}
                        onChange={(e) =>
                          updateWordTiming(w.wordId, 'endMs', Math.round((Number(e.target.value) || 0) * 1000))
                        }
                        className="w-20 rounded border border-white/15 bg-[#0A1626] px-2 py-1 text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/60"
                      />
                    </td>
                    <td className="px-3 py-1.5 font-mono text-emerald-300">{w.confidencePct}%</td>
                    <td className="px-3 py-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> {w.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
