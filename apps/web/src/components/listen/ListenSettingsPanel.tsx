/** Right column: listening mode, reciter, translation, display options and playback settings. */
import type { ReactNode } from 'react';
import {
  AudioLines,
  BookOpen,
  BookOpenText,
  ChevronDown,
  CircleDot,
  Hash,
  Headphones,
  Highlighter,
  Languages,
  Loader2,
  MonitorSmartphone,
  Pause,
  Play,
  Repeat,
  Settings2,
  Sparkles,
  Type,
  UserRound,
} from 'lucide-react';
import type { DiscoverEdition, DiscoverReciter } from '@quran-reels/shared-types';
import { card, ReciterAvatar } from './ListenChrome.tsx';
import { BrandSelect, type SelectOption } from '../BrandSelect.tsx';
import { languageName } from './ReaderPanel.tsx';
import { EditionPicker } from '../quran-text/EditionPicker.tsx';
import { QURAN_FONT, quranFontOf } from '../quran-text/quranFont.ts';
import { QuranTextButton, SizeStepper } from '../quran-text/QuranTextSettings.tsx';
import type { ListenMode, ListenPrefs, RepeatMode } from './listenData.ts';
import type { ListenPlayer } from './useListenPlayer.ts';

interface Props {
  prefs: ListenPrefs;
  player: ListenPlayer;
  reciter: DiscoverReciter | null;
  reciterLabel: string;
  translationEditions: DiscoverEdition[];
  surahAyahCount: number;
  onPrefs: (patch: Partial<ListenPrefs>) => void;
  onPickReciter: () => void;
}

const MODES: Array<{ id: ListenMode; title: string; sub: string; icon: typeof BookOpen }> = [
  { id: 'word', title: 'Word by Word', sub: '(Sync)', icon: AudioLines },
  { id: 'ayah', title: 'Ayah by Ayah', sub: '(Sync)', icon: BookOpen },
  { id: 'audio', title: 'Audio Only', sub: '(Listen)', icon: Headphones },
];

const SPEEDS = [0.75, 1, 1.25, 1.5];

function Section({ title, icon: Icon, children }: { title: string; icon: typeof BookOpen; children: ReactNode }) {
  return (
    <section className="border-b border-slate-800/80 pb-4 last:border-0 last:pb-0">
      <h2 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
        <Icon className="h-4 w-4 text-[#AAB5C3]" /> {title}
      </h2>
      {children}
    </section>
  );
}

function Toggle({ label, icon: Icon, on, onChange }: { label: string; icon?: typeof BookOpen; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm text-[#CBD5E1]">
      <span className="flex items-center gap-2.5">
        {Icon && <Icon className="h-4 w-4 text-[#AAB5C3]" />}
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-[#10B981]' : 'bg-slate-700'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

const selectCls =
  'flex w-full min-w-0 items-center gap-2 rounded-xl border border-slate-700/80 bg-[#07111F] px-3 py-2 text-start text-sm text-[#F5F1E8] transition hover:border-[#10B981]/60 focus:outline-none focus-visible:border-[#10B981]/60';

function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: SelectOption[]; label: string }) {
  return (
    <div className="min-w-0 flex-1">
      <BrandSelect value={value} onChange={onChange} options={options} ariaLabel={label} className={selectCls} />
    </div>
  );
}

export function ListenSettingsPanel({ prefs, player, reciter, reciterLabel, translationEditions, surahAyahCount, onPrefs, onPickReciter }: Props) {
  const primary = prefs.translations[0];
  const edition = translationEditions.find((e) => e.identifier === primary);
  const range = player.range;
  return (
    <aside className={`${card} flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-4`}>
      <Section title="Listening & Reading Mode" icon={MonitorSmartphone}>
        <div className="grid grid-cols-3 gap-2">
          {MODES.map((m) => {
            const on = prefs.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={on}
                onClick={() => onPrefs({ mode: m.id })}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-1.5 py-3 text-center transition ${
                  on ? 'border-[#10B981]/80 bg-[#0D806A]/35 text-white shadow-[0_0_18px_rgba(16,185,129,0.25)]' : 'border-slate-700/70 text-[#CBD5E1] hover:border-slate-500'
                }`}
              >
                <m.icon className={`h-6 w-6 ${on ? 'text-[#F5F1E8]' : 'text-[#AAB5C3]'}`} />
                <span className="text-xs font-semibold leading-tight">
                  {m.title}
                  <span className="block font-normal text-[#AAB5C3]">{m.sub}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Reciter" icon={UserRound}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPickReciter}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-slate-700/70 bg-[#07111F] p-1.5 pe-2.5 text-start hover:border-[#D4AF6A]/50"
            aria-label="Choose reciter"
          >
            <ReciterAvatar reciter={reciter} className="h-9 w-9 shrink-0 rounded-full" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#F5F1E8]">{reciterLabel}</span>
              <span className="block truncate text-xs capitalize text-[#AAB5C3]">
                {reciter ? `(${reciter.recitationType ?? reciter.nationality?.en ?? 'Hafs'})` : '(Verified library recording)'}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[#8FA0B5]" />
          </button>
          <button
            type="button"
            aria-label={player.isPlaying ? 'Pause' : 'Play'}
            onClick={player.toggle}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-600 text-white hover:border-[#10B981]"
          >
            {player.loading && !player.isPlaying ? <Loader2 className="h-4 w-4 animate-spin" /> : player.isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
          </button>
        </div>
      </Section>

      <Section title="Quran Font & Size" icon={Type}>
        <QuranTextButton prefs={prefs} setPrefs={onPrefs} className={selectCls}>
          <span className="min-w-0 flex-1 truncate" data-no-translate>
            {quranFontOf(prefs.arabicFont).label}
          </span>
          <span lang="ar" dir="rtl" className="h-7 overflow-hidden text-lg leading-7 text-[#F5D27A]" style={{ fontFamily: QURAN_FONT }} aria-hidden="true">
            ٱللَّهِ
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-[#CBD5E1]" aria-hidden="true" />
        </QuranTextButton>
        <div className="mt-2.5 flex items-center justify-between gap-3 text-sm text-[#CBD5E1]">
          <span>Text size</span>
          <SizeStepper prefs={prefs} setPrefs={onPrefs} />
        </div>
      </Section>

      <Section title="Translation" icon={Languages}>
        <EditionPicker value={primary} editions={translationEditions} onPick={(v) => onPrefs({ translations: [v], showTranslation: true })} className={selectCls}>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{edition?.englishName ?? primary}</span>
            {edition && <span className="block truncate text-xs text-[#AAB5C3]">{languageName(edition.language)}</span>}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-[#CBD5E1]" aria-hidden="true" />
        </EditionPicker>
      </Section>

      <Section title="Display Options" icon={Settings2}>
        <Toggle label="Show Arabic Text" icon={BookOpenText} on={prefs.showArabic} onChange={(v) => onPrefs({ showArabic: v })} />
        <Toggle label="Show Translation" icon={Type} on={prefs.showTranslation} onChange={(v) => onPrefs({ showTranslation: v })} />
        <Toggle label="Show Ayah Number" icon={Hash} on={prefs.showAyahNumber} onChange={(v) => onPrefs({ showAyahNumber: v })} />
        <Toggle label="Show Word Highlight" icon={Highlighter} on={prefs.showWordHighlight} onChange={(v) => onPrefs({ showWordHighlight: v })} />
      </Section>

      <Section title="Playback Settings" icon={CircleDot}>
        <div className="flex items-center justify-between gap-3 text-sm text-[#CBD5E1]">
          <span>Speed</span>
          <div className="flex overflow-hidden rounded-xl border border-slate-700/80" role="group" aria-label="Playback speed">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={prefs.speed === s}
                onClick={() => onPrefs({ speed: s })}
                className={`px-2.5 py-1.5 text-xs font-semibold transition ${prefs.speed === s ? 'bg-[#0D806A] text-white' : 'text-[#CBD5E1] hover:bg-white/5'}`}
              >
                {s === 1 ? '1.0' : s}x
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-sm text-[#CBD5E1]">
          <span>Repeat</span>
          <div className="w-44">
            <BrandSelect
              value={prefs.repeat}
              ariaLabel="Repeat"
              onChange={(v) => {
                const r = v as RepeatMode;
                if (r === 'range' && !range) player.setRange(1, Math.min(surahAyahCount, 5));
                onPrefs({ repeat: r });
              }}
              options={[
                { value: 'none', label: 'No Repeat' },
                { value: 'ayah', label: 'Repeat Ayah' },
                { value: 'range', label: 'Repeat Range' },
                { value: 'surah', label: 'Repeat Surah' },
              ]}
              className={selectCls}
            >
              <Repeat className="h-4 w-4 shrink-0 text-[#AAB5C3]" />
              <span className="min-w-0 flex-1 truncate">{{ none: 'No Repeat', ayah: 'Repeat Ayah', range: 'Repeat Range', surah: 'Repeat Surah' }[prefs.repeat]}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#8FA0B5]" />
            </BrandSelect>
          </div>
        </div>
        {prefs.repeat === 'range' && (
          <div className="mt-2 flex items-center gap-2 rounded-xl bg-[#07111F] px-3 py-2 text-xs text-[#CBD5E1]">
            <span>Ayah</span>
            <input
              type="number"
              min={1}
              max={surahAyahCount}
              value={range?.from ?? 1}
              onChange={(e) => player.setRange(Math.min(surahAyahCount, Math.max(1, Number(e.target.value) || 1)), range?.to ?? 1)}
              aria-label="Repeat from ayah"
              className="w-14 rounded-lg border border-slate-700 bg-transparent px-1.5 py-1 text-center text-[#F5F1E8]"
            />
            <span>to</span>
            <input
              type="number"
              min={1}
              max={surahAyahCount}
              value={range?.to ?? 1}
              onChange={(e) => player.setRange(range?.from ?? 1, Math.min(surahAyahCount, Math.max(1, Number(e.target.value) || 1)))}
              aria-label="Repeat to ayah"
              className="w-14 rounded-lg border border-slate-700 bg-transparent px-1.5 py-1 text-center text-[#F5F1E8]"
            />
            <button type="button" onClick={() => range && player.seekToAyah(range.from, true)} className="ms-auto font-semibold text-[#34D399]">
              Play range
            </button>
          </div>
        )}
        <div className="mt-1">
          <Toggle label="Auto Play Next Surah" icon={Repeat} on={prefs.autoNext} onChange={(v) => onPrefs({ autoNext: v })} />
        </div>
      </Section>

      <Section title="Memorization (Hifz)" icon={Sparkles}>
        <Toggle label="Memorization mode" on={prefs.memorize} onChange={(v) => onPrefs({ memorize: v })} />
        {prefs.memorize && (
          <>
            <div className="flex items-center justify-between gap-3 py-1.5 text-sm text-[#CBD5E1]">
              <span>Repeat each ayah</span>
              <div className="w-24">
                <Select
                  value={String(prefs.memorizeRepeats)}
                  label="Repeat each ayah"
                  onChange={(v) => onPrefs({ memorizeRepeats: Number(v) })}
                  options={[2, 3, 5, 7, 10, 20].map((n) => ({ value: String(n), label: `${n}×` }))}
                />
              </div>
            </div>
            <Toggle label="Hide text (test yourself)" on={prefs.memorizeHide} onChange={(v) => onPrefs({ memorizeHide: v })} />
          </>
        )}
      </Section>
    </aside>
  );
}
