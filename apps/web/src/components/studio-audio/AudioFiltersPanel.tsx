import { Filter } from 'lucide-react';

interface AudioFiltersPanelProps {
  reading: string;
  style: string;
  onlyMatchingSurah: boolean;
  onChangeReading: (val: string) => void;
  onChangeStyle: (val: string) => void;
  onToggleMatchingSurah: (val: boolean) => void;
  onReset: () => void;
}

export function AudioFiltersPanel({
  reading,
  style,
  onlyMatchingSurah,
  onChangeReading,
  onChangeStyle,
  onToggleMatchingSurah,
  onReset,
}: AudioFiltersPanelProps) {
  return (
    <aside
      aria-label="Audio Filters"
      className="flex flex-col justify-between rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 lg:h-[540px]"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#D4AF6A]/20 pb-2.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
            <Filter className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
            Filters
          </h2>
          <button
            type="button"
            onClick={onReset}
            className="text-[11px] font-medium text-[#D4AF6A] hover:underline"
          >
            Reset
          </button>
        </div>

        {/* Qira'at (Reading) */}
        <div>
          <label htmlFor="filter-reading" className="mb-1.5 block text-xs font-medium text-[#AAB5C3]">
            Qira&apos;at (Reading)
          </label>
          <select
            id="filter-reading"
            value={reading}
            onChange={(e) => onChangeReading(e.target.value)}
            className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none"
          >
            <option value="">All Qira&apos;at</option>
            <option value="hafs_an_asim">Hafs &apos;an Asim</option>
            <option value="warsh_an_nafi">Warsh &apos;an Nafi</option>
          </select>
        </div>

        {/* Recitation Style */}
        <div>
          <span className="mb-1.5 block text-xs font-medium text-[#AAB5C3]">Recitation Style</span>
          <div className="space-y-1.5 text-xs">
            {[
              { value: '', label: 'All Styles' },
              { value: 'Murattal', label: 'Murattal (Clear & Measured)' },
              { value: 'Mujawwad', label: 'Mujawwad (Melodic)' },
              { value: 'Hadr', label: 'Hadr (Fast)' },
            ].map((opt) => (
              <label
                key={opt.value || 'all'}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-[#F5F1E8] hover:bg-[#07111F]/60"
              >
                <input
                  type="radio"
                  name="recitation-style"
                  checked={style === opt.value}
                  onChange={() => onChangeStyle(opt.value)}
                  className="accent-[#0D806A]"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Availability / Coverage */}
        <div>
          <span className="mb-1.5 block text-xs font-medium text-[#AAB5C3]">Coverage</span>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs text-[#F5F1E8] hover:bg-[#07111F]/60">
            <input
              type="checkbox"
              checked={onlyMatchingSurah}
              onChange={(e) => onToggleMatchingSurah(e.target.checked)}
              className="accent-[#0D806A]"
            />
            <span>Matches Project Surah</span>
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 p-3 text-[11px] text-[#AAB5C3]">
        Backend compatibility checks verify Qira&apos;at, Surah/Ayah coverage, and licensing before
        Audio Synchronization.
      </div>
    </aside>
  );
}
