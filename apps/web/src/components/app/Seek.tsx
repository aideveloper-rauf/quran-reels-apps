/** The line that shows and moves the place in the recitation. */
import { formatClock } from '../listen/listenData.ts';
import { useClockValue, type ListenPlayer } from '../listen/useListenPlayer.ts';

export function Seek({ player, label }: { player: ListenPlayer; label: string }) {
  const time = useClockValue(player, (s) => Math.floor(s.time));
  const duration = useClockValue(player, (s) => s.duration);
  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  return (
    <div dir="ltr" className="mt-3">
      <input
        type="range"
        min={0}
        max={Math.max(1, Math.floor(duration))}
        value={Math.min(time, duration || 0)}
        onChange={(e) => player.seek(Number(e.target.value))}
        aria-label={label}
        aria-valuetext={formatClock(time)}
        style={{ background: `linear-gradient(to right, var(--ap-on) ${pct}%, rgba(255,255,255,0.18) 0)` }}
        className="h-2 w-full cursor-pointer appearance-none rounded-full outline-none [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-[var(--ap-on)] [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--ap-on)] [&::-webkit-slider-thumb]:shadow-[0_0_12px_rgba(34,227,91,0.8)]"
      />
      <div className="mt-1.5 flex justify-between text-[14px] tabular-nums text-[#E3ECE9]">
        <span>{formatClock(time)}</span>
        <span>{formatClock(Math.floor(duration))}</span>
      </div>
    </div>
  );
}
