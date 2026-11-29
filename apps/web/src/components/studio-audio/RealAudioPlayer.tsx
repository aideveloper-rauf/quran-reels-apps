import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Pause, Play, Volume2 } from 'lucide-react';

interface RealAudioPlayerProps {
  streamUrl: string | null;
  loading: boolean;
  error: string | null;
  fallbackDurationMs: number;
  autoPlaySeq?: number;
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function RealAudioPlayer({
  streamUrl,
  loading,
  error,
  fallbackDurationMs,
  autoPlaySeq = 0,
}: RealAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(fallbackDurationMs);
  const [volume, setVolume] = useState(0.9);
  const [speed, setSpeed] = useState(1);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [decodeError, setDecodeError] = useState<string | null>(null);

  useEffect(() => {
    setPlaying(false);
    setCurrentTimeMs(0);
    setDurationMs(fallbackDurationMs);
    setPeaks([]);
    setDecodeError(null);

    if (!streamUrl) return;

    let cancelled = false;
    async function decodeRealWaveform(url: string) {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const arrayBuf = await res.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const audioBuf = await ctx.decodeAudioData(arrayBuf);
        const channel = audioBuf.getChannelData(0);
        const barCount = 44;
        const blockSize = Math.max(1, Math.floor(channel.length / barCount));
        const computed: number[] = [];
        for (let i = 0; i < barCount; i++) {
          let sum = 0;
          const start = i * blockSize;
          for (let j = 0; j < blockSize && start + j < channel.length; j++) {
            sum += Math.abs(channel[start + j]);
          }
          const avg = sum / blockSize;
          computed.push(Math.min(100, Math.max(12, Math.round(avg * 320))));
        }
        if (!cancelled) {
          setPeaks(computed);
          setDurationMs(Math.round(audioBuf.duration * 1000));
        }
        await ctx.close();
      } catch {
        if (!cancelled) {
          setDecodeError('Waveform preview unavailable for this audio stream.');
        }
      }
    }
    void decodeRealWaveform(streamUrl);
    return () => {
      cancelled = true;
    };
  }, [fallbackDurationMs, streamUrl]);

  useEffect(() => {
    if (autoPlaySeq > 0 && streamUrl && audioRef.current) {
      void audioRef.current
        .play()
        .then(() => setPlaying(true))
        .catch(() => undefined);
    }
  }, [autoPlaySeq, streamUrl]);

  function togglePlay() {
    if (!audioRef.current || !streamUrl) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      void audioRef.current.play().then(() => setPlaying(true)).catch(() => undefined);
    }
  }

  function handleSeek(ratio: number) {
    if (!audioRef.current || !durationMs) return;
    const targetSec = (ratio * durationMs) / 1000;
    audioRef.current.currentTime = targetSec;
    setCurrentTimeMs(Math.round(targetSec * 1000));
  }

  if (loading) {
    return (
      <div className="h-24 animate-pulse rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 p-3" />
    );
  }

  if (error || !streamUrl) {
    return (
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#07111F]/80 p-3 text-xs text-[#AAB5C3]">
        <p className="flex items-center gap-1.5 font-medium text-[#D4AF6A]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Audio Stream Unavailable
        </p>
        <p className="mt-1">
          {error ?? 'No playable audio file is attached to this dev sample metadata record. Upload an MP3/WAV/M4A in My Uploads to test real waveform playback.'}
        </p>
      </div>
    );
  }

  const progressRatio = durationMs > 0 ? currentTimeMs / durationMs : 0;

  return (
    <div className="space-y-2.5 rounded-xl border border-[#D4AF6A]/30 bg-[#07111F]/90 p-3">
      <audio
        ref={audioRef}
        src={streamUrl}
        onTimeUpdate={(e) => setCurrentTimeMs(Math.round(e.currentTarget.currentTime * 1000))}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDurationMs(Math.round(e.currentTarget.duration * 1000));
          }
        }}
      />

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-label={playing ? 'Pause recitation' : 'Play recitation'}
          onClick={togglePlay}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0D806A] text-[#F5F1E8] hover:bg-[#0f967d]"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        {/* Real Decoded Audio Waveform or Honest Seek Bar */}
        <div
          role="slider"
          aria-label="Audio playback position"
          aria-valuemin={0}
          aria-valuemax={durationMs}
          aria-valuenow={currentTimeMs}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            handleSeek(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
          }}
          className="flex h-9 flex-1 cursor-pointer items-center gap-0.5"
        >
          {peaks.length > 0 ? (
            peaks.map((pk, idx) => {
              const filled = idx / peaks.length <= progressRatio;
              return (
                <span
                  key={idx}
                  className={`flex-1 rounded-full transition-colors ${
                    filled ? 'bg-[#D4AF6A]' : 'bg-[#AAB5C3]/35'
                  }`}
                  style={{ height: `${pk}%` }}
                />
              );
            })
          ) : (
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#101C2C]">
              <div
                className="h-full bg-[#D4AF6A]"
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>
          )}
        </div>

        <span className="shrink-0 text-[10px] tabular-nums text-[#AAB5C3]">
          {formatMs(currentTimeMs)} / {formatMs(durationMs)}
        </span>
      </div>

      {decodeError && <p className="text-[10px] text-[#AAB5C3]">{decodeError}</p>}

      <div className="flex items-center justify-between gap-2 text-[11px] text-[#AAB5C3]">
        <label className="flex items-center gap-1.5">
          <Volume2 className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            aria-label="Volume"
            onChange={(e) => {
              const v = Number(e.target.value);
              setVolume(v);
              if (audioRef.current) audioRef.current.volume = v;
            }}
            className="w-20 accent-[#D4AF6A]"
          />
        </label>

        <div className="flex items-center gap-1">
          {[0.75, 1, 1.25, 1.5].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => {
                setSpeed(spd);
                if (audioRef.current) audioRef.current.playbackRate = spd;
              }}
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                speed === spd
                  ? 'bg-[#D4AF6A] text-[#07111F]'
                  : 'bg-[#101C2C] text-[#AAB5C3] hover:text-[#F5F1E8]'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
