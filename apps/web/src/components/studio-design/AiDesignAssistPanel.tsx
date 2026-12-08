import { useState } from 'react';
import { Check, Loader2, RefreshCw, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { api, ApiError, type AiDesignSuggestion } from '../../services/api.ts';

const MOODS = ['Calm & peaceful', 'Night / Tahajjud', 'Majestic & powerful', 'Hope & mercy', 'Minimal modern', 'Ramadan', 'Nature / Jannah', 'Classic Mushaf'];
const FOCUS: Array<[string, string]> = [
  ['full', 'Complete design'],
  ['colors', 'Colours only'],
  ['typography', 'Fonts & text style'],
  ['layout', 'Layout & frame'],
  ['motion', 'Motion & transitions'],
  ['elements', 'Decorations'],
];

interface Props {
  accessToken: string;
  projectId: string | null;
  backgrounds: Array<{ id: string; name: string; category: string }>;
  /** Apply a suggestion (the page records one undo step). */
  onApply: (s: AiDesignSuggestion) => void;
  onUndo?: () => void;
  canUndo?: boolean;
  compact?: boolean;
}

/**
 * AI Design Assist: describe the mood, get a complete design from the AI provider configured by
 * the admin (or the built-in designer), preview what it changes, apply with one click, undo.
 */
export function AiDesignAssistPanel({ accessToken, projectId, backgrounds, onApply, onUndo, canUndo, compact = false }: Props) {
  const [prompt, setPrompt] = useState('');
  const [focus, setFocus] = useState('full');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ s: AiDesignSuggestion; engine: 'ai' | 'rules'; provider?: string } | null>(null);
  const [variation, setVariation] = useState(0);
  const [applied, setApplied] = useState(false);

  async function generate(nextVariation = variation, autoApply = compact) {
    if (!projectId) return;
    setBusy(true);
    setError(null);
    setApplied(false);
    try {
      const r = await api.suggestDesignWithAi(accessToken, projectId, { prompt: prompt.trim() || undefined, focus, variation: nextVariation, backgrounds });
      setResult({ s: r.suggestion, engine: r.engine, provider: r.provider });
      if (autoApply) {
        onApply(r.suggestion);
        setApplied(true);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The AI designer is not reachable right now.');
    } finally {
      setBusy(false);
    }
  }

  const swatches = result ? [result.s.highlightColor, result.s.arabicColor, result.s.translationColor, result.s.overlayColor].filter(Boolean) : [];

  return (
    <div className="space-y-2.5">
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value.slice(0, 300))}
        rows={compact ? 2 : 3}
        placeholder="Describe the mood, e.g. “calm night reel with gold calligraphy and a crescent”"
        className="w-full resize-none rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] placeholder-[#AAB5C3]/60 focus:border-[#D4AF6A] focus:outline-none"
        aria-label="Describe the design you want"
      />
      <div className="flex flex-wrap gap-1">
        {MOODS.slice(0, compact ? 4 : MOODS.length).map((m) => (
          <button key={m} type="button" onClick={() => setPrompt(m)} className={`rounded-full border px-2 py-0.5 text-[10px] ${prompt === m ? 'border-[#D4AF6A] bg-[#D4AF6A]/15 text-[#F2D899]' : 'border-white/15 text-[#AAB5C3] hover:text-[#F5F1E8]'}`}>
            {m}
          </button>
        ))}
      </div>
      {!compact && (
        <div className="grid grid-cols-3 gap-1">
          {FOCUS.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setFocus(id)} className={`rounded-lg border px-1.5 py-1.5 text-[10px] ${focus === id ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]' : 'border-white/10 text-[#AAB5C3] hover:text-[#F5F1E8]'}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={busy || !projectId}
          onClick={() => {
            setVariation(0);
            void generate(0);
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#C026D3] px-3 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {busy ? 'Designing…' : 'Generate with AI'}
        </button>
        {result && (
          <button
            type="button"
            disabled={busy}
            title="Another variation"
            onClick={() => {
              const v = variation + 1;
              setVariation(v);
              void generate(v);
            }}
            className="rounded-xl border border-[#D4AF6A]/30 px-2.5 text-[#D5DCE6] hover:border-[#D4AF6A] disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {error && <p role="alert" className="rounded-lg bg-rose-500/10 p-2 text-[11px] text-rose-200">{error}</p>}
      {result && (
        <div className="space-y-2 rounded-xl border border-[#7C3AED]/40 bg-[#7C3AED]/10 p-2.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-[#F5F1E8]">{result.s.title}</p>
            <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${result.engine === 'ai' ? 'bg-[#7C3AED]/40 text-white' : 'bg-white/10 text-[#D5DCE6]'}`}>
              {result.engine === 'ai' ? `AI · ${result.provider ?? 'provider'}` : 'Built-in designer'}
            </span>
          </div>
          <p className="text-[11px] leading-snug text-[#D5DCE6]">{result.s.rationale}</p>
          <div className="flex flex-wrap items-center gap-1 text-[10px] text-[#AAB5C3]">
            {swatches.map((c, i) => (
              <span key={`${c}-${i}`} className="h-4 w-4 rounded-full border border-white/20" style={{ background: c }} title={c} />
            ))}
            {result.s.arabicFont && <span className="rounded bg-white/5 px-1.5 py-0.5">{result.s.arabicFont}</span>}
            {result.s.filter && <span className="rounded bg-white/5 px-1.5 py-0.5">filter: {result.s.filter}</span>}
            {result.s.frameBorder && <span className="rounded bg-white/5 px-1.5 py-0.5">frame: {result.s.frameBorder}</span>}
            {result.s.transition && <span className="rounded bg-white/5 px-1.5 py-0.5">{result.s.transition}</span>}
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={applied}
              onClick={() => {
                onApply(result.s);
                setApplied(true);
              }}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#0D806A] px-2 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60"
            >
              {applied ? <Check className="h-3.5 w-3.5" /> : <Wand2 className="h-3.5 w-3.5" />} {applied ? 'Applied' : 'Apply design'}
            </button>
            {onUndo && (
              <button type="button" disabled={!canUndo} onClick={() => { onUndo(); setApplied(false); }} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1.5 text-[11px] text-[#D5DCE6] disabled:opacity-40">
                <Undo2 className="h-3.5 w-3.5" /> Undo
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
