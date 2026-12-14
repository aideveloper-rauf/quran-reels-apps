import { lazy, Suspense, useEffect, useState } from 'react';
import type { QuranAyah } from '@quran-reels/shared-types';
import { DemoAndPreviewModal } from '../components/home/DemoAndPreviewModal.tsx';
import { FinalCtaAndFooter } from '../components/home/FinalCtaAndFooter.tsx';
import { HeroSection } from '../components/home/HeroSection.tsx';
import { HomeHero } from '../components/home/HomeHero.tsx';
import { ExploreQuran, LearnAndGrow, TodayAtAGlance } from '../components/home/HomeSections.tsx';
import { TEMPLATE_CARDS } from '../components/home/homeData.ts';
import { IntegritySection } from '../components/home/IntegritySection.tsx';
import { InstallBanner, IosInstallSheet, useInstallApp } from '../components/InstallApp.tsx';
import { MobileHome } from '../components/mobile/MobileHome.tsx';
import { MobileMoreSheet, MobileTabBar, useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { PlatformsAndFaqSection } from '../components/home/PlatformsAndFaqSection.tsx';
import { SiteHeader } from '../components/site/SiteHeader.tsx';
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
  const [modalCard, setModalCard] = useState<(typeof TEMPLATE_CARDS)[number] | null>(null);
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

        // The Creator Studio demo shows Ash-Sharh 94:6 (Al-Fatihah 1:2 if it cannot load).
        const uniqueSurahs = [94, 1];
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

  const player = (
    <Suspense fallback={<div className="h-[420px] bg-[#06101C]" aria-hidden="true" />}>
      <QuranHomeReader />
    </Suspense>
  );

  return (
    <div className={`min-h-screen bg-[#06101C] text-[#F5F1E8] ${isMobile ? 'pb-[calc(84px+env(safe-area-inset-bottom))]' : ''}`}>
      {/* Phones get the app-style home screen and bottom tabs; larger screens the site header. */}
      <SiteHeader isAuthenticated={isAuthenticated} />
      <InstallBanner />

      <main>
        {/* Hero, then the Play Quran player directly below it (spec §1.3 B–C). */}
        {isMobile ? (
          <MobileHome afterHero={<div className="mt-4">{player}</div>} />
        ) : (
          <>
            <HomeHero ayah={heroAyah} />
            {player}
          </>
        )}

        <TodayAtAGlance />
        <ExploreQuran />
        <LearnAndGrow />

        {/* Creator Studio */}
        <HeroSection heroAyah={heroAyah} editionLabel={editionLabel} onWatchDemo={handleWatchDemo} />

        <IntegritySection editionId={editionLabel} />
        <PlatformsAndFaqSection />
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
