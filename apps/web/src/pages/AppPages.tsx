/** The app's own screens: reciters, and everything the listener keeps or sets. */
import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { JuzExplorer } from '../components/app/Explorer.tsx';
import { Bookmarks, Downloads, HistoryPage, Library, Notes, Playlists } from '../components/app/Mine.tsx';
import { HifzPage, ProgressPage } from '../components/app/Progress.tsx';
import { ReciterLibrary, ReciterProfile } from '../components/app/Reciters.tsx';
import { Appearance, AppSettings, QuranSettings } from '../components/app/Settings.tsx';
import { AudioSettings, GoalsPage, Reminders, TodayPage } from '../components/app/MyMore.tsx';
import { ActivityPage, LanguagePage, WorshipPage } from '../components/app/Tracker.tsx';
import { AboutPage, ContactPage, FeedbackPage, HelpPage, PrivacyPage, ReportPage } from '../components/app/Help.tsx';
import { AchievementsPage, ChallengesPage, DirectoryPage, GivePage } from '../components/app/Achieve.tsx';
import { SadaqahPage } from '../components/app/Sadaqah.tsx';
import { AccountPhone } from '../components/app/Account.tsx';
import { LearnPages } from '../components/learn/Learn.tsx';
import { setPageSeo } from '../seo.ts';

const SCREENS: Record<string, () => React.ReactElement> = {
  library: Library,
  bookmarks: Bookmarks,
  playlists: Playlists,
  history: HistoryPage,
  notes: Notes,
  downloads: Downloads,
  progress: () => <ProgressPage />,
  stats: () => <ProgressPage full />,
  hifz: HifzPage,
  settings: AppSettings,
  appearance: Appearance,
  quran: QuranSettings,
  audio: AudioSettings,
  notifications: Reminders,
  goals: GoalsPage,
  today: TodayPage,
  worship: WorshipPage,
  activity: ActivityPage,
  languages: LanguagePage,
  privacy: PrivacyPage,
  help: HelpPage,
  about: AboutPage,
  feedback: FeedbackPage,
  contact: ContactPage,
  report: ReportPage,
  achievements: AchievementsPage,
  challenges: ChallengesPage,
  give: GivePage,
  organizations: DirectoryPage,
  guest: () => <AccountPhone mode="guest" />,
};

export function AppPages() {
  const { pathname } = useLocation();
  const [, first, second] = pathname.split('/');
  useEffect(() => {
    window.scrollTo(0, 0);
    if (first === 'about' || first === 'contact' || first === 'sadaqah') setPageSeo({ title: 'Quran Studio', description: '', path: `/${first}` });
    if (first === 'my') setPageSeo({ title: `My ${second ?? 'library'} | Quran Studio`, description: 'What you keep on this device: bookmarks, playlists, progress and settings.', path: pathname });
  }, [pathname, first, second]);
  if (first === 'about') return <AboutPage />;
  if (first === 'contact') return <ContactPage />;
  if (first === 'sadaqah') return <SadaqahPage />;
  if (first === 'learn') return <LearnPages />;
  if (first === 'juz') return <JuzExplorer />;
  if (first === 'reciters') return second ? <ReciterProfile /> : <ReciterLibrary />;
  const Screen = SCREENS[second ?? ''];
  return Screen ? <Screen key={second} /> : <Navigate to="/my/library" replace />;
}
