import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  Film,
  Music2,
  Play,
  Share2,
  Video,
} from 'lucide-react';
import { FAQ_ITEMS } from './homeData.ts';

const PLATFORMS = [
  { name: 'Instagram Reels', icon: Camera, color: 'text-pink-400' },
  { name: 'TikTok', icon: Music2, color: 'text-cyan-300' },
  { name: 'Facebook Reels', icon: Share2, color: 'text-blue-400' },
  { name: 'YouTube Shorts', icon: Video, color: 'text-red-400' },
  { name: 'Snapchat Spotlight', icon: Film, color: 'text-yellow-300' },
  { name: 'and More', icon: Play, color: 'text-[#D4AF6A]' },
];

export function PlatformsAndFaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <section className="border-b border-[#D4AF6A]/15 bg-[#0A1626] py-14 md:py-16">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Section 7: Social Media Platforms */}
        <div className="space-y-4 lg:col-span-6">
          <h2 className="font-display text-2xl font-bold text-[#F5F1E8]">
            Create for Your Favorite Platforms
          </h2>
          <p className="text-sm text-[#AAB5C3]">
            Export high-quality, vertical videos optimized for all major social media.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6">
            {PLATFORMS.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.name}
                  className="flex flex-col items-center justify-center rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3 text-center transition hover:border-[#D4AF6A]/60"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#07111F]">
                    <Icon className={`h-5 w-5 ${p.color}`} aria-hidden="true" />
                  </div>
                  <span className="mt-2 text-[11px] font-medium leading-tight text-[#F5F1E8]">
                    {p.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 8: FAQ Accordion */}
        <div id="faq" className="space-y-4 lg:col-span-6">
          <h2 className="font-display text-2xl font-bold text-[#F5F1E8]">
            Frequently Asked Questions
          </h2>

          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openId === item.id;
              const panelId = `${item.id}-panel`;
              const buttonId = `${item.id}-btn`;

              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C]"
                >
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-semibold text-[#F5F1E8] transition hover:text-[#D4AF6A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                    >
                      <span>{item.question}</span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 text-[#D4AF6A] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </h3>
                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="border-t border-[#D4AF6A]/15 px-4 py-3 text-xs leading-relaxed text-[#AAB5C3]"
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
