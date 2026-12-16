import type { ReactNode } from 'react';

export function IconBtn({ label, onClick, children, on }: { label: string; onClick: () => void; children: ReactNode; on?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${on ? 'border-[#E9C46A] bg-[#E9C46A]/15 text-[#F5D27A]' : 'border-white/15 bg-white/5 text-[#E3E8EE] hover:border-[#D4AF6A]/60'}`}>
      {children}
    </button>
  );
}
