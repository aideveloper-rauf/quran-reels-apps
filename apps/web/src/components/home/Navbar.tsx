import { useState } from 'react';
import { Menu, Play, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo.tsx';
import { InstallAppButton } from '../InstallApp.tsx';

interface NavbarProps {
  isAuthenticated: boolean;
}

const NAV_LINKS = [
  { label: 'Listen & Read', href: '/quran', isRoute: true },
  { label: 'Features', href: '#features', isRoute: false },
  { label: 'How It Works', href: '#how-it-works', isRoute: false },
  { label: 'Templates', href: '#templates', isRoute: false },
  { label: 'Recitations', href: '/app/studio?section=recitations', isRoute: true },
  { label: 'About', href: '#about', isRoute: false },
  { label: 'FAQ', href: '#faq', isRoute: false },
];

export function Navbar({ isAuthenticated }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#D4AF6A]/20 bg-[#07111F]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" aria-label="Quran Studio home" className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] rounded-lg">
          <BrandLogo className="h-11 sm:h-12" />
          <span className="rounded bg-[#0D806A] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5F1E8] lg:hidden xl:inline">
            FREE
          </span>
        </Link>

        {/* Desktop Links */}
        <nav aria-label="Primary Navigation" className="hidden items-center gap-1 lg:flex xl:gap-2">
          {NAV_LINKS.map((item) => {
            const cls = 'relative whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium text-[#CBD5E1] transition hover:text-[#D4AF6A] xl:px-3.5';
            return item.isRoute ? (
              <Link key={item.label} to={item.href} className={cls}>
                {item.label}
              </Link>
            ) : (
              <a key={item.label} href={item.href} className={cls}>
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Desktop action (the Studio asks guests to sign in first) */}
        <div className="hidden items-center gap-3 lg:flex">
          <InstallAppButton
            label="Install"
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#10B981]/50 bg-[#0D806A]/20 px-3 py-2.5 text-sm font-semibold text-[#A7F3D0] transition hover:bg-[#0D806A]/35 xl:inline-flex"
          />
          <Link
            to="/app/studio"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-b from-[#F5D27A] to-[#D4AF6A] px-5 py-2.5 text-sm font-bold text-[#07111F] shadow-[0_0_20px_rgba(212,175,106,0.35)] transition hover:brightness-110"
          >
            <Play className="h-4 w-4 fill-current" /> Open Studio
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-[#D4AF6A]/30 bg-[#101C2C] p-2 text-[#F5F1E8] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#D4AF6A]/20 bg-[#07111F] px-4 py-4 lg:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-3">
            {NAV_LINKS.map((item) =>
              item.isRoute ? (
                <Link
                  key={item.label}
                  to={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#AAB5C3] hover:bg-[#101C2C] hover:text-[#D4AF6A]"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#AAB5C3] hover:bg-[#101C2C] hover:text-[#D4AF6A]"
                >
                  {item.label}
                </a>
              ),
            )}
            <div className="mt-2 flex flex-col gap-2 border-t border-[#D4AF6A]/20 pt-3">
              <InstallAppButton
                label="Install the Quran Studio app"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#10B981]/50 bg-[#0D806A]/20 px-4 py-2.5 text-sm font-semibold text-[#A7F3D0]"
              />
              {isAuthenticated ? (
                <Link
                  to="/app/studio"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-[#D4AF6A] px-4 py-2.5 text-center text-sm font-semibold text-[#07111F]"
                >
                  Open Studio
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg border border-[#D4AF6A]/40 bg-[#101C2C] px-4 py-2.5 text-center text-sm font-medium text-[#F5F1E8]"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-[#D4AF6A] px-4 py-2.5 text-center text-sm font-semibold text-[#07111F]"
                  >
                    Get Started Free
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
