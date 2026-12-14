/**
 * The address of a section that is not built yet (spec §1.4: no dead links, honest coming-soon
 * states). It says what the section will offer and where its content will come from, and points
 * to what works today. Search engines are asked not to index it until the real page exists.
 */
import { SiteTabBar } from '../components/mobile/MobileTabBar.tsx';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Clapperboard, Clock, Headphones, House, ShieldCheck } from 'lucide-react';
import { FEATURES, type FeatureKey } from '../features.ts';
import { SiteHeader } from '../components/site/SiteHeader.tsx';
import { FinalCtaAndFooter } from '../components/home/FinalCtaAndFooter.tsx';
import { setPageSeo } from '../seo.ts';

export function FeatureSoonPage({ feature, isAuthenticated }: { feature: FeatureKey; isAuthenticated: boolean }) {
  const f = FEATURES[feature];
  const Icon = f.icon;

  useEffect(() => {
    setPageSeo({ title: `${f.label} — Coming soon | Quran Studio`, description: f.blurb, path: f.path });
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, follow';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, [f]);

  return (
    <div className="min-h-screen bg-[#06101C] pb-[76px] text-[#F5F1E8] md:pb-0">
      <SiteHeader isAuthenticated={isAuthenticated} />
      <main>
        <section className="relative isolate overflow-hidden border-b border-[#D4AF6A]/20">
          <img src="/images/home/hero.webp" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_60%] opacity-70" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06101C] via-[#06101C]/85 to-[#06101C]/30" />
          <div className="mx-auto max-w-[1680px] px-3 py-10 sm:px-5 sm:py-14">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-[#CBD5E1]">
              <Link to="/" className="inline-flex items-center gap-1 hover:text-white">
                <House className="h-4 w-4" aria-hidden="true" /> Home
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-[#E9C46A]" aria-current="page">
                {f.label}
              </span>
            </nav>
            <div className="mt-4 flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#E9C46A]/50 bg-[#E9C46A]/10 text-[#F5D27A]">
                <Icon className="h-8 w-8" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-4xl font-bold sm:text-5xl">{f.label}</h1>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#E9C46A]/50 bg-[#1A1408]/85 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#F5D27A]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Coming soon
                </span>
              </div>
            </div>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#D5DCE6]">{f.blurb}</p>
          </div>
        </section>

        <section className="mx-auto grid max-w-[1680px] gap-5 px-3 py-10 sm:px-5 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-2xl border border-[#10B981]/30 bg-[#0A1A20] p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <ShieldCheck className="h-5 w-5 text-[#34D399]" aria-hidden="true" /> How the content will be sourced
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{f.source ?? 'Every item will show where it comes from.'}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
              We publish this section only when its content has been reviewed — never AI-written religious text and never made-up figures.
            </p>
            <Link to="/content-sources" className="mt-3 inline-block text-sm font-semibold text-[#E9C46A] hover:underline">
              Read our content sources &amp; authenticity policy
            </Link>
          </div>
          <div className="rounded-2xl border border-[#D4AF6A]/30 bg-[#0A1822] p-5">
            <h2 className="text-lg font-bold">Available today</h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <Link to="/quran" className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 text-sm font-semibold hover:border-[#D4AF6A]/60">
                <BookOpen className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Read the Quran
              </Link>
              <Link to="/listen" className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 text-sm font-semibold hover:border-[#D4AF6A]/60">
                <Headphones className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Listen to recitation
              </Link>
              <Link to="/app/studio" className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 text-sm font-semibold hover:border-[#D4AF6A]/60">
                <Clapperboard className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Creator Studio
              </Link>
            </div>
          </div>
        </section>
      </main>
      <FinalCtaAndFooter showCta={false} />
      <SiteTabBar />
    </div>
  );
}
