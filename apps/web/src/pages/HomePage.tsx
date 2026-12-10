import { lazy, Suspense, useEffect, useState } from 'react';
import type { QuranAyah } from '@quran-reels/shared-types';
import { DemoAndPreviewModal } from '../components/home/DemoAndPreviewModal.tsx';
import { FeaturesSection } from '../components/home/FeaturesSection.tsx';
import { FinalCtaAndFooter } from '../components/home/FinalCtaAndFooter.tsx';
import { HeroSection } from '../components/home/HeroSection.tsx';
import { TEMPLATE_CARDS, type TemplateCardSpec } from '../components/home/homeData.ts';
import { HowItWorksSection } from '../components/home/HowItWorksSection.tsx';
import { IntegritySection } from '../components/home/IntegritySection.tsx';
import { Navbar } from '../components/home/Navbar.tsx';
import { InstallBanner, IosInstallSheet, useInstallApp } from '../components/InstallApp.tsx';
import { MobileHome } from '../components/mobile/MobileHome.tsx';
import { MobileMoreSheet, MobileTabBar, useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { PlatformsAndFaqSection } from '../components/home/PlatformsAndFaqSection.tsx';
import { TemplatesSection } from '../components/home/TemplatesSection.tsx';
import { api } from '../services/api.ts';
import { setPageSeo } from '../seo.ts';

// The Quran reader shares the full reader's player and sync engine; loaded in its own chunk.
const QuranHomeReader = lazy(() => import('../components/home/QuranHomeReader.tsx'));

interface HomePageProps {
  isAuthenticated: boolean;
}

export function HomePage({ isAuthenticated }: HomePageProps) {
  const [ayahsByRef, setAyahsByRef] = useState<Record<string, QuranAyah>>({});
  const [editionLabel, setEditionLabel] = useState('tanzil-uthmani-v1');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('Quran Studio — Live Demo');
  const [modalCard, setModalCard] = useState<TemplateCardSpec | null>(null);
  const [modalAyah, setModalAyah] = useState<QuranAyah | null>(null);
  const isMobile = useIsMobile();
  const [moreOpen, setMoreOpen] = useState(false);
  const installApp = useInstallApp();

  useEffect(() => {
    setPageSeo({
      title: 'Quran Studio — Read & Listen to the Holy Quran Online Free | Word-by-Word Audio',
      description:
        'Read and listen to the Holy Quran online free — all 114 surahs with verified Uthmani text, word-by-word highlighted recitation, translations, tafsir and MP3 downloads. No sign-in, no ads. Create Quran videos too.',
      path: '/',
    });
  }, []);

  useEffect(() => {
    let active = true;

    async function loadCanonicalDemoAyahs() {
      try {
        const edRes = await api.getEditions();
        const activeEdition = edRes.editions[0];
        if (active && activeEdition) {
          setEditionLabel(activeEdition.id);
        }

        const uniqueSurahs = Array.from(new Set(TEMPLATE_CARDS.map((c) => c.surahNumber)));
        const responses = await Promise.all(
          uniqueSurahs.map((surahNum) =>
            api.getSurahAyahs(surahNum, activeEdition?.id).catch(() => null),
          ),
        );

        if (!active) return;
        const map: Record<string, QuranAyah> = {};
        for (const res of responses) {
          if (!res) continue;
          for (const ayah of res.ayahs) {
            map[`${ayah.surahNumber}:${ayah.ayahNumber}`] = ayah;
          }
        }
        setAyahsByRef(map);
      } catch {
        // Offline / API unavailable fallback handled cleanly by clearly labeled placeholders
      }
    }

    void loadCanonicalDemoAyahs();
    return () => {
      active = false;
    };
  }, []);

  const heroAyah = ayahsByRef['94:6'] ?? ayahsByRef['1:2'] ?? null;

  function handleWatchDemo() {
    setModalTitle('Quran Studio — Live Word-by-Word Demo');
    setModalCard(TEMPLATE_CARDS[3]);
    setModalAyah(heroAyah);
    setModalOpen(true);
  }

  function handlePreviewTemplate(card: TemplateCardSpec, ayah: QuranAyah | null) {
    setModalTitle(`Template Preview: ${card.name}`);
    setModalCard(card);
    setModalAyah(ayah);
    setModalOpen(true);
  }

  return (
    <div className={`min-h-screen bg-[#07111F] text-[#F5F1E8] ${isMobile ? 'pb-[calc(84px+env(safe-area-inset-bottom))]' : ''}`}>
      {/* 1. Navigation (phones get the app-style home screen and bottom tabs instead) */}
      {!isMobile && <Navbar isAuthenticated={isAuthenticated} />}
      <InstallBanner />

      <main>
        {/* 1b. Read & listen to the Quran straight away, no account needed */}
        {isMobile ? (
          <MobileHome />
        ) : (
          <Suspense fallback={<div className="h-[620px] bg-[#050D18]" aria-hidden="true" />}>
            <QuranHomeReader />
          </Suspense>
        )}

        {/* 2. Hero */}
        <HeroSection
          heroAyah={heroAyah}
          editionLabel={editionLabel}
          onWatchDemo={handleWatchDemo}
        />

        {/* 3. Platform Features */}
        <FeaturesSection />

        {/* 4. How It Works */}
        <HowItWorksSection />

        {/* 5. Video Templates */}
        <TemplatesSection ayahsByRef={ayahsByRef} onPreviewTemplate={handlePreviewTemplate} />

        {/* 6. Quran Integrity & Verification */}
        <IntegritySection />

        {/* 7. Social Media Platforms & 8. FAQ */}
        <PlatformsAndFaqSection />

        {/* 9. Final CTA & 10. Footer */}
        <FinalCtaAndFooter />
      </main>

      <DemoAndPreviewModal
        open={modalOpen}
        title={modalTitle}
        templateCard={modalCard}
        ayah={modalAyah}
        editionLabel={editionLabel}
        onClose={() => setModalOpen(false)}
      />
      {isMobile && <MobileTabBar active="home" onMore={() => setMoreOpen(true)} />}
      {moreOpen && (
        <MobileMoreSheet
          canInstall={installApp.available}
          onInstall={() => {
            setMoreOpen(false);
            void installApp.install();
          }}
          onClose={() => setMoreOpen(false)}
        />
      )}
      <IosInstallSheet open={installApp.iosHelp} onClose={installApp.closeIosHelp} />
    </div>
  );
}
