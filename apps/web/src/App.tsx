import { useEffect, useState, type ReactElement } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { AuthResponse, UserProfile } from '@quran-reels/shared-types';
import { AuthPanel } from './components/AuthPanel.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LegalPage } from './pages/LegalPage.tsx';
import { StudioAudioSelectionPage } from './pages/StudioAudioSelectionPage.tsx';
import { StudioAudioSynchronizationPage } from './pages/StudioAudioSynchronizationPage.tsx';
import { StudioDesignPage } from './pages/StudioDesignPage.tsx';
import { StudioEditorPage } from './pages/StudioEditorPage.tsx';
import { StudioHomePage } from './pages/StudioHomePage.tsx';
import { StudioQuranSelectionPage } from './pages/StudioQuranSelectionPage.tsx';
import { StudioSetupPage } from './pages/StudioSetupPage.tsx';
import { api, AUTH_STORAGE_KEY, setAuthSessionHandlers } from './services/api.ts';

interface StudioPageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

function FullScreenLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-[#07111F] text-sm text-[#AAB5C3]"
    >
      <span className="mr-3 h-5 w-5 animate-spin rounded-full border-2 border-[#D4AF6A] border-t-transparent" />
      Restoring your session…
    </div>
  );
}

/**
 * Guards a studio route. While the saved session is being restored we show a loader
 * instead of redirecting, so a page refresh keeps the user on the same screen.
 * The requested location is passed to /login so the user returns there after sign-in.
 */
function RequireAuth({
  authReady,
  user,
  accessToken,
  children,
}: {
  authReady: boolean;
  user: UserProfile | null;
  accessToken: string | null;
  children: (props: { user: UserProfile; accessToken: string }) => ReactElement;
}) {
  const location = useLocation();
  if (!authReady) return <FullScreenLoader />;
  if (!user || !accessToken) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  return children({ user, accessToken });
}

function AuthRoutePage({
  mode,
  authReady,
  user,
  onAuthenticated,
  onLogout,
}: {
  mode: 'login' | 'register';
  authReady: boolean;
  user: UserProfile | null;
  onAuthenticated: (auth: AuthResponse) => void;
  onLogout: () => Promise<void>;
}) {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  // Only allow in-app redirects (avoid open-redirects via crafted state).
  const returnTo = from && from.startsWith('/app/') ? from : '/app/studio';

  if (!authReady) return <FullScreenLoader />;
  if (user) {
    return <Navigate to={returnTo} replace />;
  }

  return (
    <div className="min-h-screen bg-[#07111F] text-[#F5F1E8] px-4 py-12">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-sm font-medium text-[#D4AF6A] hover:underline">
            &larr; Back to Home
          </Link>
        </div>
        <AuthPanel
          user={user}
          initialMode={mode}
          onAuthenticated={onAuthenticated}
          onLogout={() => void onLogout()}
        />
      </div>
    </div>
  );
}

const STUDIO_ROUTES: Array<{ path: string; Page: (props: StudioPageProps) => ReactElement }> = [
  { path: '/app/studio', Page: StudioHomePage },
  { path: '/app/studio/new', Page: StudioSetupPage },
  { path: '/app/studio/quran', Page: StudioQuranSelectionPage },
  { path: '/app/studio/audio', Page: StudioAudioSelectionPage },
  { path: '/app/studio/sync', Page: StudioAudioSynchronizationPage },
  { path: '/app/studio/design', Page: StudioDesignPage },
  { path: '/app/studio/editor', Page: StudioEditorPage },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    setAuthSessionHandlers({
      onRefreshed: (auth) => {
        setUser(auth.user);
        setAccessToken(auth.accessToken);
        setRefreshToken(auth.refreshToken);
      },
      onExpired: () => {
        setUser(null);
        setAccessToken(null);
        setRefreshToken(null);
      },
    });

    let cancelled = false;
    const saved = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!saved) {
      setAuthReady(true);
    } else {
      try {
        const parsed = JSON.parse(saved) as { accessToken: string; refreshToken: string };
        setAccessToken(parsed.accessToken);
        setRefreshToken(parsed.refreshToken);
        // getMe transparently refreshes an expired access token via the refresh token.
        void api
          .getMe(parsed.accessToken)
          .then((profile) => {
            if (cancelled) return;
            setUser(profile);
            const latest = localStorage.getItem(AUTH_STORAGE_KEY);
            if (latest) {
              const l = JSON.parse(latest) as { accessToken: string; refreshToken: string };
              setAccessToken(l.accessToken);
              setRefreshToken(l.refreshToken);
            }
          })
          .catch(() => {
            if (cancelled) return;
            localStorage.removeItem(AUTH_STORAGE_KEY);
            setUser(null);
            setAccessToken(null);
            setRefreshToken(null);
          })
          .finally(() => {
            if (!cancelled) setAuthReady(true);
          });
      } catch {
        localStorage.removeItem(AUTH_STORAGE_KEY);
        setAuthReady(true);
      }
    }

    return () => {
      cancelled = true;
      setAuthSessionHandlers({});
    };
  }, []);

  function handleAuthenticated(auth: AuthResponse) {
    setUser(auth.user);
    setAccessToken(auth.accessToken);
    setRefreshToken(auth.refreshToken);
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ accessToken: auth.accessToken, refreshToken: auth.refreshToken }),
    );
  }

  async function handleLogout() {
    if (refreshToken) {
      await api.logout(refreshToken).catch(() => undefined);
    }
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage isAuthenticated={Boolean(user)} />} />
        <Route path="/privacy" element={<LegalPage doc="privacy" />} />
        <Route path="/terms" element={<LegalPage doc="terms" />} />
        <Route path="/content-policy" element={<LegalPage doc="content-policy" />} />
        {(['login', 'register'] as const).map((mode) => (
          <Route
            key={mode}
            path={`/${mode}`}
            element={
              <AuthRoutePage
                mode={mode}
                authReady={authReady}
                user={user}
                onAuthenticated={handleAuthenticated}
                onLogout={handleLogout}
              />
            }
          />
        ))}
        {STUDIO_ROUTES.map(({ path, Page }) => (
          <Route
            key={path}
            path={path}
            element={
              <RequireAuth authReady={authReady} user={user} accessToken={accessToken}>
                {(p) => <Page user={p.user} accessToken={p.accessToken} onLogout={() => void handleLogout()} />}
              </RequireAuth>
            }
          />
        ))}
        <Route
          path="/studio"
          element={<Navigate to={user && accessToken ? '/app/studio' : '/login'} replace />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
