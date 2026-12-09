import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  FolderKanban,
  Headphones,
  Home,
  Image as ImageIcon,
  Layers,
  Mic,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo.tsx';

export type StudioSectionKey =
  | 'home'
  | 'projects'
  | 'quran'
  | 'recitations'
  | 'templates'
  | 'media'
  | 'exports'
  | 'settings'
  | 'admin';

interface StudioSidebarProps {
  activeSection: StudioSectionKey;
  onSelectSection: (section: StudioSectionKey) => void;
  onCreateNewVideo: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  /** Shows the Admin Panel entry. Server-side RBAC still guards every admin API. */
  isAdmin?: boolean;
}

const NAV_ITEMS: Array<{
  key: StudioSectionKey;
  label: string;
  icon: typeof Home;
}> = [
  { key: 'home', label: 'Studio Home', icon: Home },
  { key: 'projects', label: 'My Projects', icon: FolderKanban },
  { key: 'quran', label: 'Quran Explorer', icon: BookOpen },
  { key: 'recitations', label: 'Recitation Library', icon: Mic },
  { key: 'templates', label: 'Templates', icon: Layers },
  { key: 'media', label: 'Media Library', icon: ImageIcon },
  { key: 'exports', label: 'My Exports', icon: Download },
  { key: 'settings', label: 'Account & Settings', icon: Settings },
];

const ADMIN_NAV_ITEM = { key: 'admin' as StudioSectionKey, label: 'Admin Panel', icon: ShieldCheck };

export function StudioSidebar({
  activeSection,
  onSelectSection,
  onCreateNewVideo,
  mobileOpen,
  onCloseMobile,
  isAdmin = false,
}: StudioSidebarProps) {
  const navItems = isAdmin ? [...NAV_ITEMS, ADMIN_NAV_ITEM] : NAV_ITEMS;
  const sidebarBody = (
    <div className="relative flex h-full flex-col justify-between overflow-y-auto bg-[#060F1C] px-3.5 py-4 border-r border-[#D4AF6A]/20">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-1.5 pb-5">
          <Link
            to="/"
            aria-label="Quran Studio home"
            className="flex min-w-0 items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] rounded-lg"
          >
            <BrandLogo className="h-14 max-w-full" />
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Close navigation drawer"
              onClick={onCloseMobile}
              className="rounded-lg p-1 text-[#AAB5C3] hover:text-[#F5F1E8] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        {/* Public Quran reader: first in the list, above Studio Home */}
        <Link
          to="/quran"
          onClick={onCloseMobile}
          className="mb-1 flex w-full items-center gap-3 rounded-xl border border-[#10B981]/35 bg-[#0D806A]/15 px-3 py-2.5 text-left text-sm font-semibold text-[#F5F1E8] transition hover:border-[#10B981]/70 hover:bg-[#0D806A]/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
        >
          <Headphones className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
          <span>Quran Listen &amp; Read</span>
        </Link>
        <nav aria-label="Studio Navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectSection(item.key);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                  isActive
                    ? 'border border-[#D4AF6A]/55 bg-gradient-to-r from-[#0D806A]/35 to-[#101C2C] text-[#F5F1E8] shadow-[0_0_16px_rgba(13,128,106,0.25)]'
                    : 'border border-transparent text-[#AAB5C3] hover:bg-[#101C2C]/70 hover:text-[#F5F1E8]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#D4AF6A]' : 'text-[#AAB5C3]'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Studio Card */}
      <div className="mt-6 space-y-3">
        <div className="rounded-2xl border border-[#D4AF6A]/40 bg-gradient-to-b from-[#101E30] to-[#07111F] p-4 text-center">
          <p className="font-display text-sm font-bold text-[#F5F1E8]">
            Create Verified
            <br />
            Quran Videos
          </p>
          <ul className="mt-3 space-y-1.5 text-left text-xs text-[#AAB5C3]">
            {['100% Free', 'Verified Quran Text', 'Professional Templates'].map((text) => (
              <li key={text} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0D806A]" aria-hidden="true" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              onCreateNewVideo();
              onCloseMobile();
            }}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0D806A] px-3 py-2 text-xs font-semibold text-[#F5F1E8] transition hover:bg-[#0f967d]"
          >
            Create New Video
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">{sidebarBody}</aside>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-60 max-w-[80vw]">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
