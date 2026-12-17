/** Loads the prayer bell only for those who have turned one on. */
import { lazy, Suspense } from 'react';
import { useLocalState } from '../site/PageKit.tsx';

const Bell = lazy(() => import('./Worship.tsx').then((m) => ({ default: m.PrayerBell })));
export function BellHost() {
  const [bells] = useLocalState<string[]>('qs.prayer.bells', []);
  return bells.length ? (
    <Suspense fallback={null}>
      <Bell />
    </Suspense>
  ) : null;
}
