/**
 * Quran Studio Admin Panel (admin.quranstudio.org; /admin when testing locally).
 * Signed in with a normal Quran Studio account that has the admin role; the API checks the role on every call.
 */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, BrainCircuit, Inbox, Newspaper, ChartNoAxesColumn, ChevronDown, CloudUpload, ExternalLink, FileText, FolderOpen, House, LayoutDashboard, Library, LockKeyhole, LogOut, Menu,
  Search, Server, Settings, ShieldCheck, Users, X, type LucideIcon,
} from 'lucide-react';
import type { AuthResponse } from '@quran-reels/shared-types';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { api } from '../services/api.ts';
import { useSession } from '../site/session.ts';
import { BTN_VIOLET, INPUT, Initials, PANEL } from './ui.tsx';
import { Dashboard } from './Dashboard.tsx';
import { UsersPage } from './UsersPage.tsx';
import { RolesPage } from './RolesPage.tsx';
import { LogsPage, SystemPage } from './SystemPages.tsx';
import { SoonPage } from './SoonPage.tsx';
import { ContentPage } from './ContentPage.tsx';
import { AnalyticsPage } from './AnalyticsPage.tsx';
import { MediaPage } from './MediaPage.tsx';
import { AiPage } from './AiPage.tsx';
import { NotificationsPage } from './NotificationsPage.tsx';
import { EmailPage } from './EmailPage.tsx';
import { NewsletterAdminPage } from './NewsletterAdminPage.tsx';
import { SettingsPage } from './SettingsPage.tsx';
import { BackupPage } from './BackupPage.tsx';
import { SITE } from './data.ts';
import { MfaGate } from './MfaGate.tsx';

const BASE = typeof window !== 'undefined' && window.location.hostname.startsWith('admin.') ? '' : '/admin';

interface NavItem {
  icon: LucideIcon;
  label: string;
  to?: string;
  children?: { label: string; to: string }[];
}
const NAV: NavItem[] = [
  { icon: LayoutDashboard, label: 'Dashboard', to: '/' },
  { icon: ChartNoAxesColumn, label: 'Analytics & Reports', to: '/analytics' },
  { icon: Users, label: 'User Management', children: [{ label: 'All Users', to: '/users' }, { label: 'Suspended', to: '/users?status=suspended' }] },
  { icon: LockKeyhole, label: 'Roles & Permissions', to: '/roles' },
  {
    icon: Library,
    label: 'Content Management',
    children: [
      { label: 'All Content', to: '/content' },
      { label: 'Add Content', to: '/content?add=choose' },
      { label: 'Quran Editions', to: '/content?tab=editions' },
      { label: 'Video Templates', to: '/content?tab=templates' },
      { label: 'Ummah Moderation', to: '/content?tab=ummah' },
    ],
  },
  {
    icon: FolderOpen,
    label: 'Media & Files',
    children: [
      { label: 'Quran Audio', to: '/media' },
      { label: 'Rendered Videos', to: '/media?tab=videos' },
      { label: 'Uploads', to: '/media?tab=uploads' },
    ],
  },
  { icon: BrainCircuit, label: 'AI & Automation', to: '/ai' },
  { icon: Bell, label: 'Notifications', to: '/notifications' },
  { icon: Inbox, label: 'Email & Mailboxes', to: '/email' },
  { icon: Newspaper, label: 'Daily Newsletter', to: '/newsletter' },
  { icon: Settings, label: 'Settings', to: '/settings' },
  { icon: Server, label: 'System Health', to: '/system' },
  { icon: FileText, label: 'Logs & Monitoring', to: '/logs' },
  { icon: CloudUpload, label: 'Backup & Maintenance', to: '/backup' },
];
const TITLES: [RegExp, string][] = [
  [/^\/users/, 'User Management'],
  [/^\/roles/, 'Roles & Permissions'],
  [/^\/logs/, 'Logs & Monitoring'],
  [/^\/system/, 'System Health'],
  [/^\/content/, 'Content Management'],
  [/^\/analytics/, 'Analytics & Reports'],
  [/^\/media/, 'Media & Storage'],
  [/^\/ai/, 'AI & Automation'],
  [/^\/notifications/, 'Notifications & Email'],
  [/^\/email/, 'Email & Mailboxes'],
  [/^\/newsletter/, 'Daily Newsletter'],
  [/^\/settings/, 'Settings'],
  [/^\/backup/, 'Backup & Maintenance'],
  [/^\/soon\//, 'Admin Panel'],
  [/^\/$/, 'Admin Dashboard'],
];

export function AdminApp({ onAuthenticated }: { onAuthenticated: (auth: AuthResponse) => void }) {
  const { user, ready } = useSession();
  useEffect(() => {
    document.title = 'Quran Studio Admin';
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
  }, []);
  if (!ready) return <Center>Loading…</Center>;
  if (!user) return <SignIn onAuthenticated={onAuthenticated} />;
  if (!user.roles.includes('admin')) return <NoAccess />;
  return (
    <MfaGate onAuthenticated={onAuthenticated}>
    <BrowserRouter basename={BASE}>
      <Shell>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/roles" element={<RolesPage />} />
          <Route path="/logs" element={<LogsPage />} />
          <Route path="/system" element={<SystemPage />} />
          <Route path="/content" element={<ContentPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/media" element={<MediaPage />} />
          <Route path="/ai" element={<AiPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/email" element={<EmailPage />} />
          <Route path="/newsletter" element={<NewsletterAdminPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/backup" element={<BackupPage />} />
          <Route path="/soon/:key" element={<SoonPage />} />
          <Route path="*" element={<SoonPage />} />
        </Routes>
      </Shell>
    </BrowserRouter>
    </MfaGate>
  );
}

function Center({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center bg-[#060A1C] [color-scheme:dark] p-4 text-[15px] text-[#C9D3EA]">{children}</div>;
}

function SignIn({ onAuthenticated }: { onAuthenticated: (auth: AuthResponse) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onAuthenticated(await api.login({ email: email.trim(), password }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Center>
      <form onSubmit={submit} className={`${PANEL} w-full max-w-[400px] space-y-4 !p-6`}>
        <div className="flex items-center gap-3">
          <BrandLogo variant="mark" className="h-12 w-12" />
          <div>
            <p className="text-[22px] font-bold text-white">
              Quran <span className="text-[#F5C842]">Studio</span>
            </p>
            <p className="text-[14px] text-[#C9D3EA]">Admin Panel</p>
          </div>
        </div>
        <p className="text-[14.5px] text-[#C9D3EA]">Sign in with an administrator account.</p>
        <label className="block text-[14px] text-[#D6DEF0]">
          Email
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${INPUT} mt-1 w-full`} />
        </label>
        <label className="block text-[14px] text-[#D6DEF0]">
          Password
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={`${INPUT} mt-1 w-full`} />
        </label>
        {error && (
          <p role="alert" className="text-[14px] text-[#FDA4AF]">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${BTN_VIOLET} w-full`}>
          {busy ? 'Signing in…' : 'Sign In'}
        </button>
        <a href={`${SITE}/forgot-password`} className="block text-center text-[13.5px] text-[#A5B4FC] hover:text-white">
          Forgot your password?
        </a>
      </form>
    </Center>
  );
}

function NoAccess() {
  const { user, logout } = useSession();
  return (
    <Center>
      <div className={`${PANEL} max-w-[420px] space-y-3 !p-6 text-center`}>
        <ShieldCheck className="mx-auto h-10 w-10 text-[#FACC15]" aria-hidden="true" />
        <p className="text-[18px] font-bold text-white">No admin access</p>
        <p className="text-[14.5px] text-[#C9D3EA]">
          <bdi>{user?.email}</bdi> is not an administrator. Sign in with an admin account.
        </p>
        <button type="button" onClick={() => void logout()} className={`${BTN_VIOLET} w-full`}>
          Sign out
        </button>
      </div>
    </Center>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { user, logout } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  useEffect(() => {
    setOpen(false);
    setMenu(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  const title = TITLES.find(([re]) => re.test(pathname))?.[1] ?? 'Admin Panel';

  return (
    <div className="min-h-dvh bg-[#060A1C] text-[#E6EBF7] [color-scheme:dark] [background-image:radial-gradient(ellipse_at_top,rgba(76,29,149,0.18),transparent_60%)]">
      {/* sidebar */}
      <aside className={`fixed inset-y-0 start-0 z-40 flex w-[264px] flex-col border-e border-[#33407A]/45 bg-[#070C22] transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`} aria-label="Admin sections">
        <Link to="/" className="flex items-center gap-2.5 px-4 pb-3 pt-4">
          <BrandLogo variant="mark" className="h-12 w-12" />
          <span className="leading-tight">
            <span className="block text-[21px] font-bold text-white">
              Quran <span className="text-[#F5C842]">Studio</span>
            </span>
            <span className="block text-[15px] text-[#D6DEF0]">Admin Panel</span>
          </span>
        </Link>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {NAV.map((item) => (
            <NavRow key={item.label} item={item} />
          ))}
        </nav>
        <a href={SITE} className="mx-3 mb-3 flex h-10 items-center justify-center gap-2 rounded-xl border border-white/15 text-[14px] text-[#D6DEF0] hover:border-white/35">
          <House className="h-4 w-4" aria-hidden="true" /> Open the website <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </aside>
      {open && <button type="button" aria-label="Close the menu" className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="lg:ps-[264px]">
        {/* top bar */}
        <header className="sticky top-0 z-20 flex h-[68px] items-center gap-3 border-b border-[#33407A]/45 bg-[#070C22]/95 px-4 backdrop-blur">
          <button type="button" onClick={() => setOpen((v) => !v)} aria-label="Menu" className="flex h-10 w-10 items-center justify-center rounded-xl text-white hover:bg-white/5 lg:hidden">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
          <p className="min-w-0 truncate text-[22px] font-semibold text-white">{title}</p>
          <span className="flex-1" />
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/users?q=${encodeURIComponent(q.trim())}`);
            }}
            className="relative hidden w-[min(420px,36vw)] md:block"
          >
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users by name or email…" aria-label="Search users" className="h-11 w-full rounded-full border border-white/15 bg-[#0B1330] ps-11 pe-4 text-[14.5px] text-white placeholder:text-[#7F8CAD] focus:border-[#A78BFA] focus:outline-none" />
          </form>
          <div className="relative">
            <button type="button" onClick={() => setMenu((v) => !v)} aria-expanded={menu} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-white/5">
              <Initials name={user?.displayName ?? 'Admin'} className="h-10 w-10 text-[15px]" />
              <span className="hidden text-start leading-tight sm:block">
                <span className="block max-w-[160px] truncate text-[15px] font-semibold text-white">{user?.displayName}</span>
                <span className="block text-[13px] text-[#C9D3EA]">Administrator</span>
              </span>
              <ChevronDown className="h-4 w-4 text-[#C9D3EA]" aria-hidden="true" />
            </button>
            {menu && (
              <div className={`${PANEL} absolute end-0 top-full mt-2 w-60 !p-2`}>
                <p className="truncate px-3 py-2 text-[13.5px] text-[#9AA8C7]">{user?.email}</p>
                <a href={`${SITE}/profile`} className="flex h-10 items-center gap-2 rounded-lg px-3 text-[14.5px] hover:bg-white/5">
                  <Users className="h-4 w-4" aria-hidden="true" /> My profile
                </a>
                <button type="button" onClick={() => void logout()} className="flex h-10 w-full items-center gap-2 rounded-lg px-3 text-[14.5px] text-[#FDA4AF] hover:bg-white/5">
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-[1680px] space-y-4 p-4 xl:p-5">{children}</main>
      </div>
    </div>
  );
}

function NavRow({ item }: { item: NavItem }) {
  const { pathname, search } = useLocation();
  const here = (to: string) => (to.includes('?') ? `${pathname}${search}` === to : pathname === to && (!search || ((pathname === '/content' && search === '?tab=quran') || (pathname === '/media' && search === '?tab=audio'))));
  const inside = item.children?.some((c) => pathname === c.to.split('?')[0]) ?? false;
  const [open, setOpen] = useState(inside);
  const row = 'flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15.5px]';
  const active = 'border border-[#A78BFA]/70 bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] font-semibold text-white shadow-[0_0_18px_rgba(124,58,237,0.45)]';
  const idle = 'border border-transparent text-[#DCE3F2] hover:bg-white/5';
  if (!item.children)
    return (
      <NavLink to={item.to!} end className={({ isActive }) => `${row} ${isActive ? active : idle}`}>
        <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" /> <span className="truncate">{item.label}</span>
      </NavLink>
    );
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`${row} ${inside ? active : idle}`}>
        <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" /> <span className="flex-1 truncate text-start">{item.label}</span>
        <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="ms-5 mt-0.5 space-y-0.5 border-s border-white/10 ps-3">
          {item.children.map((c) => (
            <Link key={c.to} to={c.to} aria-current={here(c.to) ? 'page' : undefined} className={`flex h-9 items-center rounded-lg px-3 text-[14.5px] ${here(c.to) ? 'text-[#86EFAC]' : 'text-[#C9D3EA] hover:text-white'}`}>
              {c.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
