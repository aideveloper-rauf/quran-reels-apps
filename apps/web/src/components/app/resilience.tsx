import { Component, lazy, type ComponentType, type ErrorInfo, type ReactNode } from 'react';

/**
 * Page chunks can fail to download when the app was rebuilt / redeployed (or hot-updated by the
 * dev server) while the tab was open: the old file names no longer exist, the import rejects and,
 * without handling, React leaves a blank screen until a hard refresh. These helpers retry, then
 * reload the page once to pick up the new build, and otherwise show a recoverable error screen.
 */

const RELOAD_KEY = 'qr.chunkReloadAt';

/** Reload at most once per 30 s so a genuinely broken deploy cannot loop. */
export function reloadForNewBuild(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < 30_000) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    // storage blocked: still try a single reload
  }
  window.location.reload();
  return true;
}

export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk .* failed|Unable to preload CSS/i.test(msg);
}

/** `React.lazy` for a named export, with one retry and a reload-on-stale-build fallback. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T, K extends keyof T>(loader: () => Promise<T>, name: K) {
  type C = T[K] extends ComponentType<any> ? T[K] : never; // eslint-disable-line @typescript-eslint/no-explicit-any
  return lazy<C>(async () => {
    let mod: T;
    try {
      mod = await loader();
    } catch (first) {
      await new Promise((r) => setTimeout(r, 400));
      try {
        mod = await loader();
      } catch (second) {
        if (isChunkLoadError(second) && reloadForNewBuild()) {
          // keep Suspense showing the loader while the page reloads
          return new Promise<never>(() => undefined);
        }
        throw second ?? first;
      }
    }
    return { default: mod[name] as C };
  });
}

interface BoundaryState {
  error: Error | null;
  stack: string;
}

/** Shows a friendly, recoverable screen instead of a blank page when a page crashes. */
export class AppErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, BoundaryState> {
  state: BoundaryState = { error: null, stack: '' };

  static getDerivedStateFromError(error: Error): Partial<BoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isChunkLoadError(error) && reloadForNewBuild()) return;
    console.error('[app] page crashed', error, info.componentStack);
    this.setState({ stack: `${error.stack ?? error.message}

Component stack:${info.componentStack ?? ''}`.slice(0, 4000) });
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    // Navigating to another route clears the error.
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null, stack: '' });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const stale = isChunkLoadError(this.state.error);
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#07111F] p-6 text-center text-[#F5F1E8]">
        <h1 className="font-display text-2xl font-bold">{stale ? 'A new version is available' : 'Something went wrong on this page'}</h1>
        <p className="max-w-md text-sm text-[#AAB5C3]">
          {stale
            ? 'The app was updated while this tab was open. Reload to continue. Your saved work is kept.'
            : 'Your saved work is safe. Reload the page, or go back to the studio and try again.'}
        </p>
        {!stale && (
          <details className="w-full max-w-xl text-start">
            <summary className="cursor-pointer text-xs text-[#AAB5C3]">Technical details (send these to support)</summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-[10px] text-rose-200">
              {`${this.state.error.message}
${window.location.pathname}${window.location.search}

${this.state.stack}`}
            </pre>
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(`${this.state.error?.message}
${window.location.href}

${this.state.stack}`)}
              className="mt-2 rounded-lg border border-white/20 px-3 py-1 text-[11px] text-[#D5DCE6]"
            >
              Copy details
            </button>
          </details>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-5 py-2 text-sm font-bold text-[#07111F]">
            Reload
          </button>
          <a href="/app/studio" className="rounded-xl border border-[#D4AF6A]/40 px-5 py-2 text-sm font-semibold text-[#F5F1E8]">
            Studio home
          </a>
        </div>
      </div>
    );
  }
}
