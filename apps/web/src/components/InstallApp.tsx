/**
 * "Install the app" for the whole site (PWA). Chrome, Edge, Samsung Internet and the like send a
 * beforeinstallprompt event, which can arrive on any page, so it is captured once at start-up
 * (initInstallCapture in main.tsx); one press then opens the browser's own install window.
 * Apple lets no website open such a window: on iPhone, iPad and Safari on a Mac the press shows
 * where Apple's own button is. Nothing is shown when the app is already installed.
 */
import { useState, useSyncExternalStore } from 'react';
import { Download, Menu, PlusSquare, Share, Smartphone, X, type LucideIcon } from 'lucide-react';
import { useLang } from '../site/lang.ts';
import { createPortal } from 'react-dom';
import { BrandLogo } from './BrandLogo.tsx';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const INSTALLED_KEY = 'qs.installed';
const remember = (yes: boolean) => {
  try {
    if (yes) localStorage.setItem(INSTALLED_KEY, '1');
    else localStorage.removeItem(INSTALLED_KEY);
  } catch {
    // private mode
  }
};
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function initInstallCapture(): void {
  if (typeof window === 'undefined') return;
  try {
    installed = localStorage.getItem(INSTALLED_KEY) === '1';
  } catch {
    // private mode
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    // The browser only offers this while the app is not installed (it may have been removed again).
    installed = false;
    remember(false);
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    remember(true);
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

type Way = 'ios' | 'mac' | 'other';
function helpWay(): Way {
  if (isIos()) return 'ios';
  const ua = navigator.userAgent;
  return ua.includes('Macintosh') && /Version\/[\d.]+.*Safari/.test(ua) ? 'mac' : 'other';
}

/** The install event can follow a moment after the first press on the page: wait for it while the press still counts. */
const promptSoon = () =>
  new Promise<boolean>((done) => {
    const stop = (ok: boolean) => {
      window.clearTimeout(timer);
      listeners.delete(check);
      done(ok);
    };
    const check = () => deferred && stop(true);
    const timer = window.setTimeout(() => stop(false), 1500);
    listeners.add(check);
  });

export function useInstallApp() {
  const done = useSyncExternalStore(subscribe, () => installed, () => false);
  const [standalone] = useState(() => typeof window === 'undefined' || isStandalone());
  const [iosHelp, setIosHelp] = useState(false);
  const install = async () => {
    const canAsk = 'onbeforeinstallprompt' in window;
    if (deferred || (canAsk && (await promptSoon()))) {
      const e = deferred!;
      deferred = null;
      emit();
      const shown = await e.prompt().then(() => true, () => false);
      if (shown) return;
    }
    setIosHelp(true);
  };
  return { available: !standalone && !done, install, iosHelp, closeIosHelp: () => setIosHelp(false) };
}

type Step = [LucideIcon, string, string];
const WAYS: Record<Way, { title: [string, string]; steps: Step[] }> = {
  ios: {
    title: ['Add Quran Studio to your iPhone', 'أضف Quran Studio إلى جهاز iPhone'],
    steps: [
      [Share, 'Tap the Share button of your browser (in newer iPhones it is behind the ••• button).', 'اضغط زر المشاركة في المتصفح (في الأجهزة الأحدث تجده خلف زر •••).'],
      [PlusSquare, 'Choose “Add to Home Screen”.', 'اختر «إضافة إلى الشاشة الرئيسية».'],
      [Smartphone, 'Tap “Add”. Quran Studio is now on your Home Screen.', 'اضغط «إضافة»، فيظهر Quran Studio على شاشتك الرئيسية.'],
    ],
  },
  mac: {
    title: ['Add Quran Studio to your Mac', 'أضف Quran Studio إلى جهاز Mac'],
    steps: [
      [Share, 'In Safari, open the File menu (or the Share button).', 'في Safari افتح قائمة «ملف» (أو زر المشاركة).'],
      [PlusSquare, 'Choose “Add to Dock”, then “Add”.', 'اختر «إضافة إلى Dock» ثم «إضافة».'],
    ],
  },
  other: {
    title: ['Install Quran Studio', 'ثبّت Quran Studio'],
    steps: [
      [Menu, 'Open your browser’s menu.', 'افتح قائمة المتصفح.'],
      [Download, 'Choose “Install app” or “Add to Home screen”. If you do not see it, the app may already be installed, or open quranstudio.org in Chrome or Edge.', 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». إن لم تجدها فقد يكون التطبيق مثبّتًا، أو افتح quranstudio.org في Chrome أو Edge.'],
    ],
  },
};

/** Only where the browser has no install window of its own (iPhone, iPad, Safari, Firefox). */
export function IosInstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = useLang();
  if (!open) return null;
  const ar = lang === 'ar' ? 1 : 0;
  const way = WAYS[helpWay()];
  return createPortal(
    <div data-no-translate className="fixed inset-0 z-[90] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label={way.title[ar]} onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl border border-[#10B981]/30 bg-gradient-to-b from-[#0C2226] to-[#07141A] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <BrandLogo variant="mark" className="h-12 w-12" />
          <button type="button" onClick={onClose} aria-label={ar ? 'إغلاق' : 'Close'} className="rounded-full p-1.5 text-[#CBD5E1] hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 text-lg font-bold text-[#F5F1E8]">{way.title[ar]}</p>
        <p className="mt-1 text-sm text-[#AAB5C3]">{ar ? 'يفتح بملء الشاشة مثل أي تطبيق. مجانًا.' : 'It opens full screen like any app. Free.'}</p>
        <ol className="mt-5 space-y-3 text-sm text-[#E2E8F0]">
          {way.steps.map(([Icon, en, arabic], i) => (
            <li key={en} className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#34D399]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <span>{ar ? ['١', '٢', '٣'][i] : i + 1}. {ar ? arabic : en}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>,
    document.body,
  );
}

/** Button for navigation bars and menus. Nothing once the app is installed. */
export function InstallAppButton({ className, label = 'Install App', labelClass }: { className?: string; label?: string; labelClass?: string }) {
  const { available, install, iosHelp, closeIosHelp } = useInstallApp();
  if (!available && !iosHelp) return null;
  return (
    <>
      {available && (
        <button
          type="button"
          onClick={() => void install()}
          aria-label={label}
          title={label}
          className={
            className ??
            'inline-flex items-center gap-2 rounded-xl border border-[#10B981]/50 bg-[#0D806A]/20 px-3.5 py-2 text-sm font-semibold text-[#A7F3D0] transition hover:bg-[#0D806A]/35'
          }
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className={labelClass}>{label}</span>
        </button>
      )}
      <IosInstallSheet open={iosHelp} onClose={closeIosHelp} />
    </>
  );
}
