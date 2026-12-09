/**
 * Shown for sign-in and Studio routes while the site runs without its Studio server
 * (VITE_STUDIO_ENABLED=false, Phase 1 on Cloudflare). Reading and listening stay fully available.
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Clapperboard, Home } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';

export function StudioComingSoonPage() {
  useEffect(() => {
    document.title = 'Quran Studio video creator — coming soon';
  }, []);
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#050C16] px-4 py-16 text-[#F5F1E8]">
      <div className="w-full max-w-lg rounded-3xl border border-[#10B981]/30 bg-gradient-to-b from-[#0A2226] to-[#06151A] p-8 text-center shadow-[0_30px_80px_rgba(0,0,0,0.5)]">
        <div className="flex justify-center">
          <BrandLogo className="h-14" />
        </div>
        <span className="mx-auto mt-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#D4AF6A]/15 text-[#E9C46A]">
          <Clapperboard className="h-8 w-8" />
        </span>
        <h1 className="mt-5 font-display text-3xl font-bold">The video Studio is coming soon</h1>
        <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
          Creating Quran videos and signing in will open shortly, in sha Allah. You can already read and listen to all 114 surahs — free, with no sign-up.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/quran" className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#F5D27A] to-[#D4AF6A] px-5 py-3 text-sm font-bold text-[#07111F] hover:brightness-110">
            <BookOpen className="h-4 w-4" /> Read &amp; Listen to the Quran
          </Link>
          <Link to="/" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-600 px-5 py-3 text-sm font-semibold text-[#E2E8F0] hover:border-[#D4AF6A]/60">
            <Home className="h-4 w-4" /> Home
          </Link>
        </div>
      </div>
    </main>
  );
}
