import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface StudioSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface StudioSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  options: StudioSelectOption[];
  placeholder?: string;
  onChange: (value: string) => void;
  className?: string;
  compact?: boolean;
}

export function StudioSelect({
  id,
  ariaLabel,
  value,
  options,
  placeholder = 'Select...',
  onChange,
  className = '',
  compact = false,
}: StudioSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-[#07111F] text-left text-[#F5F1E8] transition focus:outline-none ${
          open
            ? 'border-[#D4AF6A] ring-1 ring-[#D4AF6A]/40'
            : 'border-[#D4AF6A]/25 hover:border-[#D4AF6A]/55'
        } ${compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'}`}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#D4AF6A] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[#D4AF6A]/45 bg-[#0a1628] p-1 shadow-[0_14px_34px_rgba(0,0,0,0.65)] backdrop-blur-md"
        >
          {options.map((opt) => {
            const isActive = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isActive}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isActive
                      ? 'bg-[#0D806A]/25 font-semibold text-[#F5F1E8]'
                      : 'text-[#AAB5C3] hover:bg-[#101C2C] hover:text-[#F5F1E8]'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block truncate">{opt.label}</span>
                    {opt.sublabel && (
                      <span className="block truncate text-[10px] text-[#AAB5C3]/80">
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                  {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-[#D4AF6A]" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
