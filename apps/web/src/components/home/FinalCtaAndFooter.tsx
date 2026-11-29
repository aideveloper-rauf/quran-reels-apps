import { ArrowRight, BookOpen, Play, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function FinalCtaAndFooter() {
  return (
    <>
      {/* Section 9: Final CTA */}
      <section className="relative overflow-hidden border-b border-[#D4AF6A]/20 bg-gradient-to-b from-[#0C1C2E] to-[#07111F] py-14 text-center md:py-16 islamic-lattice-bg">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold text-[#F5F1E8] sm:text-4xl">
            Ready to Create Your Quran Video?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#AAB5C3] sm:text-base">
            Join thousands of creators who are sharing the message of the Quran with beautiful,
            authentic and engaging videos.
          </p>
          <div className="mt-7 flex justify-center">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-6 py-3.5 text-sm font-bold text-[#07111F] shadow-xl transition hover:bg-[#e2c285]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Get Started Free Now
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Section 10: Footer */}
      <footer className="bg-[#050C17] py-12 text-[#AAB5C3]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4AF6A]/50 bg-[#101C2C] text-[#D4AF6A]">
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="font-display text-lg font-bold text-[#F5F1E8]">
                  AI Quran Reels Creator
                </span>
                <span className="rounded bg-[#0D806A] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#F5F1E8]">
                  FREE
                </span>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-[#AAB5C3]">
                A free, AI-assisted platform to create beautiful, accurate and engaging Quran videos
                for everyone.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8]">
                Product
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <a href="#features" className="hover:text-[#D4AF6A]">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#D4AF6A]">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#templates" className="hover:text-[#D4AF6A]">
                    Templates
                  </a>
                </li>
                <li>
                  <Link to="/studio?tab=alignment" className="hover:text-[#D4AF6A]">
                    Recitations
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8]">
                Resources
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link to="/studio?tab=quran" className="hover:text-[#D4AF6A]">
                    Quran Explorer
                  </Link>
                </li>
                <li>
                  <a href="#faq" className="hover:text-[#D4AF6A]">
                    FAQ
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-[#D4AF6A]">
                    About Us
                  </a>
                </li>
                <li>
                  <Link to="/studio" className="hover:text-[#D4AF6A]">
                    Creator Studio
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8]">
                Integrity &amp; Legal
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <a href="#about" className="hover:text-[#D4AF6A]">
                    Quran Verification Policy
                  </a>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#D4AF6A]">
                    Create Free Account
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#D4AF6A]">
                    Sign In
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#D4AF6A]/15 pt-6 text-xs">
            <p>&copy; {new Date().getFullYear()} AI Quran Reels Creator. All rights reserved.</p>
            <div className="flex items-center gap-3 text-[#AAB5C3]">
              <span className="inline-flex items-center gap-1 text-[#6ee7b7]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                100% Free
              </span>
              <span>|</span>
              <span>Verified Quran Content</span>
              <span>|</span>
              <span>For Everyone</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
