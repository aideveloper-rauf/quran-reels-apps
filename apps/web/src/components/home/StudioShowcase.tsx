/**
 * Home hero, image side: a live, animated preview of the Creator Studio, so visitors see at a glance
 * that Quran Studio is not only for reading and listening but also for creating Quran videos.
 *
 * The ayah shown is the verified text from our API (never typed in here); until it loads the phone
 * shows a placeholder shimmer instead of any Arabic. With "reduce motion" on, it shows a still,
 * finished state.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenText, CheckCircle2, Clapperboard, Download, Mic, ShieldCheck, Sparkles, Wand2 } from 'lucide-react';
import type { QuranAyah } from '@quran-reels/shared-types';
import { BrandTile } from '../brandIcons.tsx';
import { useLang } from '../../site/lang.ts';

const STEP_MS = 2600;
const STEPS = [
  { key: 'scStep1', icon: BookOpenText },
  { key: 'scStep2', icon: Mic },
  { key: 'scStep3', icon: Wand2 },
  { key: 'scStep4', icon: Download },
] as const;
const BARS = [5, 9, 14, 8, 18, 12, 22, 15, 10, 19, 26, 17, 11, 21, 14, 8, 16, 24, 13, 9, 18, 12, 7, 15, 20, 11, 17, 9, 13, 6];

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export function StudioShowcase({ ayah }: { ayah: QuranAyah | null }) {
  const { t } = useLang();
  const reduced = useReducedMotion();
  const words = ayah ? ayah.textCanonical.split(/\s+/).filter(Boolean) : [];
  const [step, setStep] = useState(reduced ? 3 : 0);
  const [word, setWord] = useState(0);

  useEffect(() => {
    if (reduced) {
      setStep(3);
      return;
    }
    const id = window.setInterval(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [reduced]);
  useEffect(() => {
    if (reduced || words.length === 0) return;
    const id = window.setInterval(() => setWord((w) => (w + 1) % words.length), 700);
    return () => window.clearInterval(id);
  }, [reduced, words.length]);

  const exporting = step === 3;

  return (
    <div className="relative w-full max-w-[600px]" aria-label={t('scTitle')}>
      <div className="pointer-events-none absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.22),transparent)] blur-2xl" />

      {/* Studio window */}
      <div className="overflow-hidden rounded-3xl border border-[#D4AF6A]/35 bg-[#081424]/85 shadow-[0_30px_80px_rgba(0,0,0,0.55)] backdrop-blur-md">
        <div className="flex items-center gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden="true">
            <i className="h-2.5 w-2.5 rounded-full bg-[#F87171]/80" />
            <i className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]/80" />
            <i className="h-2.5 w-2.5 rounded-full bg-[#34D399]/80" />
          </span>
          <Clapperboard className="ms-2 h-4 w-4 text-[#E9C46A]" aria-hidden="true" />
          <span className="text-sm font-semibold text-[#F5F1E8]">{t('scTitle')}</span>
          <span className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-[#F87171]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#FCA5A5]">
            <i className={`h-1.5 w-1.5 rounded-full bg-[#F87171] ${reduced ? '' : 'animate-pulse'}`} aria-hidden="true" /> {t('scLive')}
          </span>
        </div>

        <div className="grid grid-cols-[176px_1fr] gap-5 p-5 xl:grid-cols-[196px_1fr]">
          {/* Phone preview (9:16) */}
          <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[26px] border-[5px] border-[#1A2738] bg-black shadow-[0_0_0_1px_rgba(212,175,106,0.35),0_18px_40px_rgba(0,0,0,0.6)]">
            <img src="/images/home/hero.webp" alt="" aria-hidden="true" className={`absolute inset-0 h-full w-full object-cover object-[60%_50%] ${reduced ? '' : 'qs-kenburns'}`} />
            <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/45 to-black/80" />
            <span className="absolute inset-x-0 top-2 mx-auto h-1.5 w-12 rounded-full bg-black/70" aria-hidden="true" />
            <div className="absolute inset-x-0 top-[34%] px-3 text-center">
              {words.length ? (
                <p lang="ar" dir="rtl" className="font-quran text-[19px] leading-[1.9] text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.8)] xl:text-[21px]">
                  {words.map((w, i) => (
                    <span key={i} className={`rounded-md px-0.5 transition-colors duration-300 ${i === word && !reduced ? 'bg-[#E9C46A]/25 text-[#FDE68A]' : ''}`}>
                      {w}{' '}
                    </span>
                  ))}
                </p>
              ) : (
                <div className="mx-auto space-y-2" aria-hidden="true">
                  <div className="mx-auto h-3 w-4/5 animate-pulse rounded bg-white/20" />
                  <div className="mx-auto h-3 w-3/5 animate-pulse rounded bg-white/15" />
                </div>
              )}
              {ayah && (
                <span className="mt-2 inline-block rounded-full border border-[#D4AF6A]/50 bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-[#F5D27A]" dir="ltr">
                  {ayah.surahNumber}:{ayah.ayahNumber}
                </span>
              )}
            </div>
            <div className="absolute inset-x-3 bottom-3">
              <div className="h-1 overflow-hidden rounded-full bg-white/20">
                <div className={`h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#E9C46A] rtl:bg-gradient-to-l ${reduced ? 'w-full' : 'qs-progress'}`} />
              </div>
              <p className="mt-1.5 text-center text-[9px] font-medium tracking-wide text-white/70">QURAN STUDIO</p>
            </div>
          </div>

          {/* Steps, waveform and export */}
          <div className="flex min-w-0 flex-col gap-3">
            <ol className="grid gap-1.5">
              {STEPS.map((s, i) => {
                const done = i < step || (reduced && i <= step);
                const on = i === step && !reduced;
                const Icon = s.icon;
                return (
                  <li
                    key={s.key}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-[13px] transition-all duration-500 ${
                      on ? 'border-[#34D399]/60 bg-[#0D806A]/25 text-white shadow-[0_0_18px_rgba(16,185,129,0.25)]' : done ? 'border-white/10 bg-white/[0.03] text-[#CBD5E1]' : 'border-white/5 text-[#7E8DA0]'
                    }`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${on ? 'bg-[#10B981] text-white' : done ? 'bg-[#10B981]/15 text-[#34D399]' : 'bg-white/5'}`}>
                      {done && !on ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{t(s.key)}</span>
                    {on && <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#E9C46A]" aria-hidden="true" />}
                  </li>
                );
              })}
            </ol>

            <div className="rounded-xl border border-white/10 bg-[#050E1A]/70 p-3">
              <div className="relative flex h-12 items-center gap-[3px]" aria-hidden="true">
                {BARS.map((h, i) => (
                  <i
                    key={i}
                    className={`w-full rounded-full bg-gradient-to-t from-[#0D806A] to-[#34D399] ${reduced ? '' : 'qs-wave'}`}
                    style={{ height: `${h + 14}px`, animationDelay: `${(i % 10) * 0.09}s` }}
                  />
                ))}
                {!reduced && <span className="qs-playhead absolute inset-y-0 w-0.5 rounded bg-[#E9C46A] shadow-[0_0_10px_#E9C46A]" />}
              </div>
            </div>

            <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#D4AF6A]/[0.06] p-3">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="truncate font-semibold text-[#F5D27A]">{exporting ? t('scStep4') : t('scVerified')}</span>
                <span className="shrink-0 text-[#A7F3D0]">{exporting ? t('scReady') : '9:16'}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full bg-gradient-to-r from-[#E9C46A] to-[#34D399] rtl:bg-gradient-to-l ${reduced ? '' : 'transition-[width] ease-linear'}`}
                  style={{ width: exporting ? '100%' : `${(step / 3) * 70}%`, transitionDuration: exporting ? `${STEP_MS - 300}ms` : '400ms' }}
                />
              </div>
              <div className={`mt-2.5 flex items-center gap-2 transition-opacity duration-500 ${exporting || reduced ? 'opacity-100' : 'opacity-40'}`}>
                <BrandTile brand="instagram" size={24} />
                <BrandTile brand="tiktok" size={24} />
                <BrandTile brand="youtubeshorts" size={24} />
                <BrandTile brand="facebook" size={24} />
                <BrandTile brand="snapchat" size={24} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating badges */}
      <span className={`absolute -top-4 start-6 inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/50 bg-[#06201A]/90 px-3 py-1.5 text-xs font-semibold text-[#A7F3D0] shadow-lg backdrop-blur ${reduced ? '' : 'qs-float'}`}>
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> {t('scVerified')}
      </span>
      <Link
        to="/app/studio/new?method=quran"
        className={`absolute -bottom-5 end-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#F5D27A] to-[#D4AF6A] px-4 py-2 text-sm font-bold text-[#07111F] shadow-[0_10px_30px_rgba(212,175,106,0.4)] transition hover:brightness-110 ${reduced ? '' : 'qs-float-slow'}`}
      >
        <Clapperboard className="h-4 w-4" aria-hidden="true" /> {t('createVideo')}
      </Link>
    </div>
  );
}
