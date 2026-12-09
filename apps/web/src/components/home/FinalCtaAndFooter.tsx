import {
  ArrowRight,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo.tsx';
import { BrandTile, type Brand } from '../brandIcons.tsx';

const SOCIAL_LINKS = (
  [
    ['YouTube', 'youtube', import.meta.env.VITE_SOCIAL_YOUTUBE_URL],
    ['TikTok', 'tiktok', import.meta.env.VITE_SOCIAL_TIKTOK_URL],
    ['Instagram', 'instagram', import.meta.env.VITE_SOCIAL_INSTAGRAM_URL],
    ['Facebook', 'facebook', import.meta.env.VITE_SOCIAL_FACEBOOK_URL],
    ['Telegram', 'telegram', import.meta.env.VITE_SOCIAL_TELEGRAM_URL],
  ] as Array<[string, Brand, string | undefined]>
)
  .filter(([, , href]) => Boolean(href))
  .map(([label, brand, href]) => ({ label, brand, href: href as string }));


const HAS_SOCIAL_LINKS = Boolean(
  import.meta.env.VITE_SOCIAL_YOUTUBE_URL ||
    import.meta.env.VITE_SOCIAL_TIKTOK_URL ||
    import.meta.env.VITE_SOCIAL_INSTAGRAM_URL ||
    import.meta.env.VITE_SOCIAL_FACEBOOK_URL ||
    import.meta.env.VITE_SOCIAL_TELEGRAM_URL,
);

export function FinalCtaAndFooter() {
  return (
    <>
      {/* Section 9: Final CTA with Panoramic Mosque Sunset */}
      <section className="relative overflow-hidden bg-[#07111F] py-14 text-center md:py-16">
        <img
          src="/images/hero-mosque.jpg"
          alt="Mosque skyline at dusk"
          loading="lazy"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07111F]/65 via-[#07111F]/45 to-[#050C17]"
        />
        <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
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
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-3 lg:col-span-2">
              <div className="flex items-center gap-2.5">
                <BrandLogo className="h-16" />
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
                  <Link to="/app/studio?section=recitations" className="hover:text-[#D4AF6A]">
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
                  <Link to="/app/studio?section=quran" className="hover:text-[#D4AF6A]">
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
                  <Link to="/app/studio" className="hover:text-[#D4AF6A]">
                    Creator Studio
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8]">
                Legal
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link to="/terms" className="hover:text-[#D4AF6A]">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-[#D4AF6A]">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/content-policy" className="hover:text-[#D4AF6A]">
                    Content Policy
                  </Link>
                </li>
              </ul>
            </div>

            {HAS_SOCIAL_LINKS && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8]">
                Follow Us
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {SOCIAL_LINKS.map((l) => (
                  <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} className="transition hover:-translate-y-0.5 hover:opacity-90">
                    <BrandTile brand={l.brand} size={34} rounded="rounded-xl" />
                  </a>
                ))}
              </div>
            </div>)}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#D4AF6A]/15 pt-6 text-xs">
            <p>&copy; {new Date().getFullYear()} Quran Studio. All rights reserved.</p>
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
