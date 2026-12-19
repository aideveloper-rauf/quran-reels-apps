/**
 * Tells an open tab that a newer version of the site was published (checks /version.json when the
 * tab comes back into view and every 5 minutes), so nobody keeps using old code after an update.
 */
import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export function UpdateNotice() {
  const [newer, setNewer] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let stop = false;
    const check = () => {
      if (stop || document.visibilityState !== 'visible') return;
      fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((v: { id?: string } | null) => {
          if (v?.id && v.id !== __BUILD_ID__) setNewer(true);
        })
        .catch(() => undefined);
    };
    const timer = window.setInterval(check, 5 * 60_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      stop = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  if (!newer) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-3 z-[100] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[#D4AF6A]/50 bg-[#0B1626]/95 px-4 py-3 text-[14px] text-white shadow-2xl backdrop-blur sm:bottom-5">
      <RefreshCw className="h-5 w-5 shrink-0 text-[#D4AF6A]" aria-hidden="true" />
      <span className="flex-1">Quran Studio has been updated. Refresh to use the latest version.</span>
      <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-3 py-1.5 text-[13px] font-bold text-[#07111F]">
        Refresh
      </button>
    </div>
  );
}
