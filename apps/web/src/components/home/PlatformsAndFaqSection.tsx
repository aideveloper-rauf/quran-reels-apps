import { useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, HelpCircle, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandTile, type Brand } from '../brandIcons.tsx';
import { FAQ_ITEMS } from './homeData.ts';

const PLATFORMS: Array<{ name: string; brand: Brand; note: string }> = [
  { name: 'Instagram Reels', brand: 'instagram', note: 'Reels & Stories' },
  { name: 'TikTok', brand: 'tiktok', note: 'For You feed' },
  { name: 'Facebook Reels', brand: 'facebook', note: 'Reels & Pages' },
  { name: 'YouTube Shorts', brand: 'youtubeshorts', note: 'Shorts feed' },
  { name: 'Snapchat Spotlight', brand: 'snapchat', note: 'Spotlight & Stories' },
];

const SPECS = ['9:16 vertical · 1080×1920', 'MP4 · H.264 + AAC', '30 seconds – 3 minutes', 'Verified Quran text in every frame'];

export function PlatformsAndFaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <section className="relative overflow-hidden bg-[#0A1626] py-16 md:py-20">
      <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-[#10B981]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-[#D4AF6A]/10 blur-[120px]" />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:px-8">
        {/* Platforms */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#34D399]">One video · every platform</p>
          <h2 className="mt-2 font-display text-3xl font-bold leading-tight text-[#F5F1E8] sm:text-4xl">
            Create for Your <span className="text-[#E9C46A]">Favorite Platforms</span>
          </h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-[#AAB5C3]">
            Share the words of Allah where your people are. Export crisp vertical Quran videos, ready to post the moment they are made.
          </p>

          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {PLATFORMS.map((p) => (
              <div
                key={p.name}
                className="group flex flex-col items-center rounded-2xl bg-gradient-to-b from-[#12233A] to-[#0C1A2B] p-4 text-center ring-1 ring-white/5 transition duration-300 hover:-translate-y-1 hover:ring-[#D4AF6A]/40 hover:shadow-[0_16px_36px_rgba(0,0,0,0.35)]"
              >
                <span className="transition duration-300 group-hover:scale-110">
                  <BrandTile brand={p.brand} size={52} />
                </span>
                <span className="mt-3 text-sm font-semibold text-[#F5F1E8]">{p.name}</span>
                <span className="text-[11px] text-[#8FA0B5]">{p.note}</span>
              </div>
            ))}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AF6A]/40 p-4 text-center">
              <span className="flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-[#D4AF6A]/10 text-[#E9C46A]">
                <Plus className="h-6 w-6" />
              </span>
              <span className="mt-3 text-sm font-semibold text-[#F5F1E8]">and More</span>
              <span className="text-[11px] text-[#8FA0B5]">WhatsApp, Telegram…</span>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-gradient-to-r from-[#0D806A]/25 via-[#0E2A2E] to-[#12233A] p-5 ring-1 ring-[#10B981]/25">
            <ul className="grid gap-2 sm:grid-cols-2">
              {SPECS.map((s) => (
                <li key={s} className="flex items-center gap-2 text-sm text-[#E2E8F0]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" /> {s}
                </li>
              ))}
            </ul>
            <Link
              to="/app/studio/new?method=quran"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-[#F5D27A] to-[#D4AF6A] px-5 py-2.5 text-sm font-bold text-[#07111F] shadow-[0_0_20px_rgba(212,175,106,0.3)] transition hover:brightness-110"
            >
              Create a Quran Video Free <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* FAQ */}
        <div id="faq" className="scroll-mt-24">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#34D399]">Questions, answered</p>
          <h2 className="mt-2 font-display text-3xl font-bold leading-tight text-[#F5F1E8] sm:text-4xl">Frequently Asked Questions</h2>
          <p className="mt-3 text-[15px] text-[#AAB5C3]">Everything you need to know about reading, listening and creating with Quran Studio.</p>

          <div className="mt-7 space-y-3">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openId === item.id;
              const panelId = `${item.id}-panel`;
              const buttonId = `${item.id}-btn`;
              return (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-2xl transition duration-300 ${
                    isOpen ? 'bg-gradient-to-b from-[#0E2A2E] to-[#0C1A2B] shadow-[0_16px_40px_rgba(0,0,0,0.3)] ring-1 ring-[#10B981]/40' : 'bg-[#0E1D30] ring-1 ring-white/5 hover:ring-[#D4AF6A]/30'
                  }`}
                >
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="flex w-full items-center gap-3 px-4 py-4 text-start text-[15px] font-semibold text-[#F5F1E8] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4AF6A] sm:px-5"
                    >
                      <HelpCircle className={`h-5 w-5 shrink-0 ${isOpen ? 'text-[#34D399]' : 'text-[#D4AF6A]/70'}`} aria-hidden="true" />
                      <span className="flex-1">{item.question}</span>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition ${isOpen ? 'rotate-180 bg-[#10B981] text-white' : 'bg-white/5 text-[#D4AF6A]'}`}>
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>
                  </h3>
                  {/* Height animates open/closed; the answer stays in the page for search engines. */}
                  <div id={panelId} role="region" aria-labelledby={buttonId} className={`grid transition-all duration-300 ease-out ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                    <div className="overflow-hidden">
                      <p className="px-4 pb-5 ps-12 text-sm leading-relaxed text-[#CBD5E1] sm:px-5 sm:ps-[52px]">{item.answer}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
