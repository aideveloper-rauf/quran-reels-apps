/**
 * "Install the app" for the whole site (PWA). Chrome/Edge/Samsung Internet send a
 * beforeinstallprompt event, which can arrive on any page, so it is captured once at start-up
 * (initInstallCapture in main.tsx). iPhone/iPad Safari never send it: there we show the
 * Share → "Add to Home Screen" steps instead. Nothing is shown when already installed.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo.tsx';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function initInstallCapture(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    emit();
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function useInstallApp() {
  const canPrompt = useSyncExternalStore(subscribe, () => deferred !== null, () => false);
  const done = useSyncExternalStore(subscribe, () => installed, () => false);
  const [env] = useState(() => (typeof window === 'undefined' ? { standalone: true, ios: false } : { standalone: isStandalone(), ios: isIos() }));
  const [iosHelp, setIosHelp] = useState(false);
  const available = !env.standalone && !done && (canPrompt || env.ios);
  const install = async () => {
    if (deferred) {
      const e = deferred;
      deferred = null;
      emit();
      await e.prompt().catch(() => undefined);
    } else if (env.ios) setIosHelp(true);
  };
  return { available, install, iosHelp, closeIosHelp: () => setIosHelp(false) };
}

/** Step-by-step "Add to Home Screen" for iPhone and iPad. */
export function IosInstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Install Quran Studio" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl border border-[#10B981]/30 bg-gradient-to-b from-[#0C2226] to-[#07141A] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <BrandLogo variant="mark" className="h-12 w-12" />
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-[#CBD5E1] hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 text-lg font-bold text-[#F5F1E8]">Install Quran Studio on your iPhone</p>
        <p className="mt-1 text-sm text-[#AAB5C3]">It opens full screen like an app, right from your Home Screen.</p>
        <ol className="mt-5 space-y-3 text-sm text-[#E2E8F0]">
          <li className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#60A5FA]"><Share className="h-5 w-5" /></span>
            <span>1. Tap the <b>Share</b> button in Safari&rsquo;s toolbar.</span>
          </li>
          <li className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white"><PlusSquare className="h-5 w-5" /></span>
            <span>2. Scroll down and tap <b>Add to Home Screen</b>.</span>
          </li>
          <li className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#34D399]"><Smartphone className="h-5 w-5" /></span>
            <span>3. Tap <b>Add</b> — Quran Studio appears on your Home Screen.</span>
          </li>
        </ol>
      </div>
    </div>
  );
}

/** Button for navigation bars and menus. Renders nothing when installing isn't possible. */
export function InstallAppButton({ className, label = 'Install App' }: { className?: string; label?: string }) {
  const { available, install, iosHelp, closeIosHelp } = useInstallApp();
  if (!available && !iosHelp) return null;
  return (
    <>
      {available && (
        <button
          type="button"
          onClick={() => void install()}
          className={
            className ??
            'inline-flex items-center gap-2 rounded-xl border border-[#10B981]/50 bg-[#0D806A]/20 px-3.5 py-2 text-sm font-semibold text-[#A7F3D0] transition hover:bg-[#0D806A]/35'
          }
        >
          <Download className="h-4 w-4" /> {label}
        </button>
      )}
      <IosInstallSheet open={iosHelp} onClose={closeIosHelp} />
    </>
  );
}

const BANNER_KEY = 'qs.installBanner.dismissed';

/** Small bottom banner on phones (home page), until installed or dismissed. */
export function InstallBanner() {
  const { available, install, iosHelp, closeIosHelp } = useInstallApp();
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(BANNER_KEY) === '1');
    } catch {
      setDismissed(false);
    }
  }, []);
  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(BANNER_KEY, '1');
    } catch {
      // private mode
    }
  };
  return (
    <>
      {available && !dismissed && (
        <div className="fixed inset-x-3 bottom-[88px] z-50 flex items-center gap-3 rounded-2xl border border-[#10B981]/40 bg-[#081A1F]/95 p-3 shadow-[0_16px_40px_rgba(0,0,0,0.55)] backdrop-blur md:hidden" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
          <BrandLogo variant="mark" className="h-11 w-11 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#F5F1E8]">Get the Quran Studio app</p>
            <p className="truncate text-xs text-[#AAB5C3]">Free · opens like an app · no app store needed</p>
          </div>
          <button type="button" onClick={() => void install()} className="shrink-0 rounded-xl bg-gradient-to-b from-[#F5D27A] to-[#D4AF6A] px-3.5 py-2 text-sm font-bold text-[#07111F]">
            Install
          </button>
          <button type="button" onClick={dismiss} aria-label="Not now" className="shrink-0 rounded-full p-1 text-[#8FA0B5] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <IosInstallSheet open={iosHelp} onClose={closeIosHelp} />
    </>
  );
}
