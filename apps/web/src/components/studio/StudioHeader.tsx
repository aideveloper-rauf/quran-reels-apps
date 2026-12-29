import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProjectSummary, TemplateItem, UserProfile } from '@quran-reels/shared-types';

interface StudioHeaderProps {
  pageTitle: string;
  user: UserProfile;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  projects: ProjectSummary[];
  templates: TemplateItem[];
  onOpenMobileSidebar: () => void;
  onSelectProject: (projectId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export function StudioHeader({
  pageTitle,
  user,
  searchQuery,
  onSearchChange,
  projects,
  templates,
  onOpenMobileSidebar,
  onSelectProject,
  onSelectTemplate,
  onOpenSettings,
  onLogout,
}: StudioHeaderProps) {
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const matchedProjects = q
    ? projects.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.quranReference?.toLowerCase().includes(q) ?? false),
      )
    : [];
  const matchedTemplates = q
    ? templates.filter((t) => t.name.toLowerCase().includes(q))
    : [];

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#D4AF6A]/20 bg-[#07111F]/95 px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))] backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Open studio navigation"
          onClick={onOpenMobileSidebar}
          className="rounded-lg border border-[#D4AF6A]/30 bg-[#101C2C] p-2 text-[#F5F1E8] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F1E8] sm:text-base">
          <Home className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
          <h1>{pageTitle}</h1>
        </div>
      </div>

      {/* Global Search */}
      <div className="relative hidden max-w-md flex-1 md:block">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#AAB5C3]"
          aria-hidden="true"
        />
        <input
          ref={searchRef}
          type="search"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search projects, templates, reciters..."
          aria-label="Search projects, templates, reciters"
          className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] py-2 pl-9 pr-16 text-xs text-[#F5F1E8] placeholder-[#AAB5C3] focus:border-[#D4AF6A] focus:outline-none"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[#D4AF6A]/25 bg-[#07111F] px-1.5 py-0.5 text-[10px] text-[#AAB5C3]">
          Ctrl + K
        </kbd>

        {searchFocused && q.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-[#D4AF6A]/35 bg-[#101C2C] p-2 shadow-2xl">
            {matchedProjects.length === 0 && matchedTemplates.length === 0 ? (
              <p className="p-2 text-xs text-[#AAB5C3]">No matching projects or templates.</p>
            ) : (
              <div className="space-y-1">
                {matchedProjects.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={() => onSelectProject(p.id)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[#F5F1E8] hover:bg-[#07111F]"
                  >
                    <span>Project: {p.title}</span>
                    <span className="text-[10px] text-[#D4AF6A]">{p.status}</span>
                  </button>
                ))}
                {matchedTemplates.slice(0, 3).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onMouseDown={() => onSelectTemplate(t.id)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[#F5F1E8] hover:bg-[#07111F]"
                  >
                    <span>Template: {t.name}</span>
                    <span className="text-[10px] text-[#6ee7b7]">{t.aspectRatio}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            aria-expanded={notifOpen}
            onClick={() => {
              setNotifOpen((o) => !o);
              setHelpOpen(false);
              setProfileOpen(false);
            }}
            className="relative rounded-full border border-[#D4AF6A]/25 bg-[#101C2C] p-2 text-[#F5F1E8] hover:border-[#D4AF6A]"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />
          </button>
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 text-xs shadow-2xl">
              <p className="font-semibold text-[#F5F1E8]">Studio Notifications</p>
              <p className="mt-1.5 text-[#AAB5C3]">
                Uploaded media and rendered exports are temporary and expire automatically after 24
                hours.
              </p>
            </div>
          )}
        </div>

        {/* Help */}
        <div className="relative">
          <button
            type="button"
            aria-label="Help and Quran integrity guide"
            aria-expanded={helpOpen}
            onClick={() => {
              setHelpOpen((o) => !o);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            className="rounded-full border border-[#D4AF6A]/25 bg-[#101C2C] p-2 text-[#F5F1E8] hover:border-[#D4AF6A]"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          {helpOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 text-xs shadow-2xl">
              <p className="font-semibold text-[#D4AF6A]">Quick Help</p>
              <p className="mt-1 text-[#AAB5C3]">
                Press <kbd className="rounded bg-[#07111F] px-1">Ctrl+K</kbd> to search. All
                canonical Quran verses are verified from the approved database before export.
              </p>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative">
          <button
            type="button"
            aria-label="User profile menu"
            aria-expanded={profileOpen}
            onClick={() => {
              setProfileOpen((o) => !o);
              setNotifOpen(false);
              setHelpOpen(false);
            }}
            className="flex items-center gap-2 rounded-full border border-[#D4AF6A]/30 bg-[#101C2C] py-1 pl-1 pr-3 text-xs font-medium text-[#F5F1E8] hover:border-[#D4AF6A]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0D806A] text-xs font-bold text-[#F5F1E8]">
              {user.displayName.slice(0, 1).toUpperCase()}
            </span>
            <span className="hidden max-w-[110px] truncate sm:inline">{user.displayName}</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#AAB5C3]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] p-1.5 text-xs shadow-2xl">
              <div className="border-b border-[#D4AF6A]/15 px-3 py-2">
                <p className="font-semibold text-[#F5F1E8] truncate">{user.displayName}</p>
                <p className="text-[11px] text-[#AAB5C3] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onOpenSettings();
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[#F5F1E8] hover:bg-[#07111F]"
              >
                <Settings className="h-3.5 w-3.5 text-[#D4AF6A]" />
                Settings
              </button>
              <Link
                to="/"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[#F5F1E8] hover:bg-[#07111F]"
              >
                <Home className="h-3.5 w-3.5 text-[#6ee7b7]" />
                Public Home
              </Link>
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-rose-300 hover:bg-[#07111F]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
