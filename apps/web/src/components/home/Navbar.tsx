import { useState } from 'react';
import { BookOpen, Menu, X } from 'lucide-react';
import { Link } from 'react-router-dom';

interface NavbarProps {
  isAuthenticated: boolean;
}

const NAV_LINKS = [
  { label: 'Home', href: '#top', isRoute: false },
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
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] rounded-lg">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4AF6A]/50 bg-[#101C2C] text-[#D4AF6A]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-bold tracking-tight text-[#F5F1E8] sm:text-lg">
              AI Quran Reels Creator
            </span>
            <span className="rounded bg-[#0D806A] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5F1E8]">
              FREE
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav aria-label="Primary Navigation" className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((item) =>
            item.isRoute ? (
              <Link
                key={item.label}
                to={item.href}
                className="text-sm font-medium text-[#AAB5C3] transition hover:text-[#D4AF6A]"
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.label}
                href={item.href}
                className="text-sm font-medium text-[#AAB5C3] transition hover:text-[#D4AF6A]"
              >
                {item.label}
              </a>
            ),
          )}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden items-center gap-3 lg:flex">
          {isAuthenticated ? (
            <Link
              to="/app/studio"
              className="rounded-lg bg-[#D4AF6A] px-4 py-2 text-sm font-semibold text-[#07111F] transition hover:bg-[#e2c285]"
            >
              Open Studio
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg border border-[#D4AF6A]/40 bg-[#101C2C] px-4 py-2 text-sm font-medium text-[#F5F1E8] transition hover:border-[#D4AF6A] hover:text-[#D4AF6A]"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-[#D4AF6A] px-4 py-2 text-sm font-semibold text-[#07111F] transition hover:bg-[#e2c285]"
              >
                Get Started Free
              </Link>
            </>
          )}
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
              {isAuthenticated ? (
                <Link
                  to="/studio"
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
