import { PageText } from '../site/PageText.tsx';
import { ArrowRight, Globe, Play, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo.tsx';
import { BrandTile, type Brand } from '../brandIcons.tsx';
import { CONTACT_EMAIL } from '../../site/contact.ts';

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



type FooterLink = { label: string; to: string; external?: boolean };

const COLUMNS: Array<{ title: string; links: FooterLink[] }> = [
  {
    title: 'Explore',
    links: [
      { label: 'Read the Quran', to: '/quran' },
      { label: 'Listen to Recitation', to: '/listen' },
      { label: 'Daily Islamic Newsletter', to: '/daily-newsletter' },
      { label: '30 Juz of the Quran', to: '/juz' },
      { label: 'Creator Studio', to: '/app/studio' },
      { label: 'FAQ', to: '/#faq' },
    ],
  },
  {
    title: 'Read on one page',
    links: [
      { label: 'Ayatul Kursi', to: '/ayatul-kursi' },
      { label: '99 Names of Allah', to: '/99-names-of-allah' },
      { label: 'Duas from the Quran', to: '/quranic-duas' },
      { label: '40 Hadith an-Nawawi', to: '/40-hadith-nawawi' },
      { label: '40 Hadith Qudsi', to: '/40-hadith-qudsi' },
      { label: 'Juz Amma', to: '/juz/30' },
    ],
  },
  {
    title: 'About',
    links: [
      { label: 'About Quran Studio', to: '/about' },
      { label: 'Sadaka Now', to: '/sadaqah' },
      { label: 'Content Sources & Authenticity', to: '/content-sources' },
      { label: 'Editorial Policy', to: '/content-sources' },
      { label: 'Copyright & Takedown', to: '/content-sources' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms of Service', to: '/terms' },
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Content Policy', to: '/content-policy' },
      ...(CONTACT_EMAIL ? [{ label: 'Contact & Feedback', to: `mailto:${CONTACT_EMAIL}`, external: true }] : []),
    ],
  },
];

export function FinalCtaAndFooter({ showCta = true }: { showCta?: boolean } = {}) {
  return (
    <>
      <PageText />
      {showCta && (
        <section className="relative overflow-hidden bg-[#07111F] py-14 text-center md:py-16">
          <img
            src="/images/hero-mosque.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-65"
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07111F]/65 via-[#07111F]/45 to-[#050C17]" />
          <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-3xl font-bold text-[#F5F1E8] sm:text-4xl">Ready to Create Your Quran Video?</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#AAB5C3] sm:text-base">
              Share the message of the Quran with beautiful, authentic and engaging videos — free.
            </p>
            <div className="mt-7 flex justify-center">
              <Link
                to="/app/studio"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-6 py-3.5 text-sm font-bold text-[#07111F] shadow-xl transition hover:bg-[#e2c285]"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Open Creator Studio
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}

      <footer className="border-t border-[#D4AF6A]/15 bg-[#050C17] py-12 text-[#AAB5C3]">
        <div className="mx-auto max-w-[1680px] px-3 sm:px-5">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-3 lg:col-span-2">
              <BrandLogo className="h-12" />
              <p className="max-w-sm text-xs leading-relaxed text-[#AAB5C3]">
                A free companion for reading, listening to and learning the Quran — with verified text, sourced content and a studio for creating Quran videos.
              </p>
              <p className="flex items-center gap-1.5 text-xs text-[#CBD5E1]">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" /> Language: English
              </p>
            </div>

            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8]">{col.title}</h3>
                <ul className="mt-3 space-y-2 text-xs">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.external || l.to.includes('#') ? (
                        <a href={l.to} className="hover:text-[#D4AF6A]">
                          {l.label}
                        </a>
                      ) : (
                        <Link to={l.to} className="hover:text-[#D4AF6A]">
                          {l.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {HAS_SOCIAL_LINKS && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8]">Follow Us</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {SOCIAL_LINKS.map((l) => (
                    <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} className="transition hover:-translate-y-0.5 hover:opacity-90">
                      <BrandTile brand={l.brand} size={34} rounded="rounded-xl" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#D4AF6A]/15 pt-6 text-xs">
            <p>&copy; {new Date().getFullYear()} Quran Studio. All rights reserved.</p>
            <div className="flex items-center gap-3 text-[#AAB5C3]">
              <span className="inline-flex items-center gap-1 text-[#6ee7b7]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                100% Free
              </span>
              <span aria-hidden="true">|</span>
              <span>Verified Quran Text</span>
              <span aria-hidden="true">|</span>
              <span>No Ads</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
