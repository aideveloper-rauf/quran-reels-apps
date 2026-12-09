import { QuranLibrary } from '../QuranLibrary.tsx';

/**
 * Studio → Quran Explorer. One explorer: our verified Quran text for reading and building reels,
 * with Qurani.ai built in — 130+ reciters, any-language search, Juz/Hizb/Page browsing, 160+
 * translations, tafsir and tajweed.
 */
export function QuranExplorerSection({ accessToken }: { accessToken: string }) {
  return <QuranLibrary accessToken={accessToken} />;
}
