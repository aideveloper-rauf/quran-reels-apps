import { useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  KeyRound,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Webhook,
} from 'lucide-react';
import { StudioSelect } from '../StudioSelect.tsx';
import type { LlmProviderEntry } from './AddLlmProviderModal.tsx';

export type LlmSubSection =
  | 'providers'
  | 'model_settings'
  | 'api_keys'
  | 'usage_quotas'
  | 'routing'
  | 'prompts'
  | 'features';

function PillToggle({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[#0D806A]' : 'bg-[#1d2b3e]'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#F5F1E8] transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

interface LlmManagementViewsProps {
  subSection: Exclude<LlmSubSection, 'providers'>;
  aiLlm: Record<string, unknown>;
  providers: LlmProviderEntry[];
  secretInputs: Record<string, string>;
  onSecretInputChange: (providerId: string, value: string) => void;
  onUpdateAiLlm: (patch: Record<string, unknown>) => void;
  onUpdateProviders: (next: LlmProviderEntry[]) => void;
  onTestProvider: (p: LlmProviderEntry) => Promise<void>;
  onOpenAddProvider: () => void;
}

export function LlmManagementViews({
  subSection,
  aiLlm,
  providers,
  secretInputs,
  onSecretInputChange,
  onUpdateAiLlm,
  onUpdateProviders,
  onTestProvider,
  onOpenAddProvider,
}: LlmManagementViewsProps) {
  const [testingId, setTestingId] = useState<string | null>(null);

  const modelSettings = (aiLlm.modelSettings as Record<string, unknown> | undefined) ?? {
    defaultTemperature: 0.1,
    defaultMaxTokens: 2048,
    topP: 0.95,
    retryAttempts: 2,
    timeoutSec: 30,
    jsonStrictMode: true,
  };

  const routing = (aiLlm.routing as Record<string, unknown> | undefined) ?? {
    strategy: 'priority_fallback',
    primaryAlignmentProvider: providers[0]?.id ?? 'gemini',
    fallbackProvider: providers[1]?.id ?? 'openai',
    enableAutoFailover: true,
  };

  const prompts = (aiLlm.promptTemplates as Record<string, unknown> | undefined) ?? {
    alignmentAssistPrompt: '',
    verseVerificationPrompt: '',
    translationQcPrompt: '',
  };

  const aiFeatures = (aiLlm.aiFeatures as Record<string, unknown> | undefined) ?? {
    autoWordAlignment: true,
    smartReciterDetection: true,
    quranIntegrityGuard: true,
    tajweedPauseHints: true,
    autoTranslationMatching: true,
  };

  if (subSection === 'model_settings') {
    return (
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#D4AF6A]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F5F1E8]">Model Inference & Hyperparameter Settings</h2>
              <p className="text-[11px] text-[#AAB5C3]">
                Control deterministic sampling, token limits, and strict JSON output across all active LLMs.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#0D806A]/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
            Deterministic Quran Mode
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-white/10 bg-[#07111F] p-3.5">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[#AAB5C3]">Temperature (Sampling)</span>
              <span className="font-mono text-[#D4AF6A]">{Number(modelSettings.defaultTemperature ?? 0.1).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={Number(modelSettings.defaultTemperature ?? 0.1)}
              onChange={(e) =>
                onUpdateAiLlm({
                  modelSettings: { ...modelSettings, defaultTemperature: Number(e.target.value) },
                })
              }
              className="w-full accent-[#0D806A]"
            />
            <p className="mt-1 text-[10px] text-[#AAB5C3]">Lower values (0.0–0.2) prevent creative drift during alignment.</p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#07111F] p-3.5">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[#AAB5C3]">Top-P Nucleus Sampling</span>
              <span className="font-mono text-[#D4AF6A]">{Number(modelSettings.topP ?? 0.95).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={Number(modelSettings.topP ?? 0.95)}
              onChange={(e) =>
                onUpdateAiLlm({
                  modelSettings: { ...modelSettings, topP: Number(e.target.value) },
                })
              }
              className="w-full accent-[#0D806A]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Max Output Tokens</label>
            <input
              type="number"
              value={Number(modelSettings.defaultMaxTokens ?? 2048)}
              onChange={(e) =>
                onUpdateAiLlm({
                  modelSettings: { ...modelSettings, defaultMaxTokens: Number(e.target.value) || 2048 },
                })
              }
              className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Timeout (Seconds)</label>
              <input
                type="number"
                value={Number(modelSettings.timeoutSec ?? 30)}
                onChange={(e) =>
                  onUpdateAiLlm({
                    modelSettings: { ...modelSettings, timeoutSec: Number(e.target.value) || 30 },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Retry Attempts</label>
              <StudioSelect
                value={String(modelSettings.retryAttempts ?? 2)}
                onChange={(v) =>
                  onUpdateAiLlm({ modelSettings: { ...modelSettings, retryAttempts: Number(v) } })
                }
                options={[
                  { value: '0', label: '0 retries' },
                  { value: '1', label: '1 retry' },
                  { value: '2', label: '2 retries' },
                  { value: '3', label: '3 retries' },
                ]}
                ariaLabel="Retry Attempts"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-white/10 bg-[#07111F] px-4 py-3">
          <div>
            <p className="text-xs font-medium text-[#F5F1E8]">Enforce Strict JSON Schema Output</p>
            <p className="text-[11px] text-[#AAB5C3]">Requires structured JSON responses for word-timing alignment calls.</p>
          </div>
          <PillToggle
            checked={Boolean(modelSettings.jsonStrictMode ?? true)}
            label="Strict JSON Mode"
            onToggle={() =>
              onUpdateAiLlm({
                modelSettings: { ...modelSettings, jsonStrictMode: !Boolean(modelSettings.jsonStrictMode ?? true) },
              })
            }
          />
        </div>
      </div>
    );
  }

  if (subSection === 'api_keys') {
    return (
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#D4AF6A]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F5F1E8]">API Keys & Encrypted Vault</h2>
              <p className="text-[11px] text-[#AAB5C3]">
                Keys are encrypted at rest using AES-256-GCM. Masked previews never expose plaintext secrets.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAddProvider}
            className="rounded-lg bg-[#0D806A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f967c]"
          >
            + Add LLM Provider
          </button>
        </div>

        <div className="space-y-3">
          {providers.map((p) => (
            <div key={p.id} className="rounded-lg border border-white/10 bg-[#07111F] p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#F5F1E8]">{p.name}</span>
                  <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-[#AAB5C3]">
                    {p.model}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      p.hasApiKey || (secretInputs[p.id] ?? '').trim()
                        ? 'bg-[#0D806A]/25 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {p.hasApiKey ? `Encrypted (${p.maskedKey || '••••'})` : 'No Key Saved'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={testingId === p.id}
                    onClick={() => {
                      setTestingId(p.id);
                      void onTestProvider(p).finally(() => setTestingId(null));
                    }}
                    className="inline-flex items-center gap-1 rounded border border-white/15 px-2.5 py-1 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A]/50"
                  >
                    {testingId === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3 text-[#0D806A]" />}
                    Test Connection
                  </button>
                  {!['openai', 'anthropic', 'gemini', 'groq'].includes(p.id) && (
                    <button
                      type="button"
                      onClick={() => onUpdateProviders(providers.filter((x) => x.id !== p.id))}
                      className="rounded border border-red-400/20 p-1 text-red-300 hover:bg-red-500/10"
                      title="Remove custom provider"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="url"
                  value={p.endpointUrl ?? ''}
                  onChange={(e) =>
                    onUpdateProviders(
                      providers.map((x) => (x.id === p.id ? { ...x, endpointUrl: e.target.value } : x)),
                    )
                  }
                  placeholder="https://api.example.com/v1"
                  className="rounded border border-white/10 bg-[#0A1626] px-2.5 py-1.5 font-mono text-[11px] text-[#F5F1E8]"
                />
                <input
                  type="password"
                  value={secretInputs[p.id] ?? ''}
                  onChange={(e) => onSecretInputChange(p.id, e.target.value)}
                  placeholder={p.hasApiKey ? `Rotate key (${p.maskedKey ?? '••••'})` : 'Enter API key...'}
                  className="rounded border border-white/10 bg-[#0A1626] px-2.5 py-1.5 font-mono text-[11px] text-[#F5F1E8]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (subSection === 'usage_quotas') {
    return (
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-3">
          <Activity className="h-4 w-4 text-[#D4AF6A]" />
          <div>
            <h2 className="text-sm font-semibold text-[#F5F1E8]">Token Usage & Monthly Quotas</h2>
            <p className="text-[11px] text-[#AAB5C3]">
              Set hard token limits per provider to prevent unexpected billing spikes.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {providers.map((p) => {
            const used = p.usedTokens ?? 0;
            const limit = Math.max(1000, p.tokenLimit || 100000);
            const pct = Math.min(100, Math.round((used / limit) * 100));
            return (
              <div key={p.id} className="rounded-lg border border-white/10 bg-[#07111F] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-[#F5F1E8]">{p.name}</span>
                    <span className="ml-2 text-[11px] text-[#AAB5C3]">
                      {used.toLocaleString()} / {limit.toLocaleString()} tokens ({pct}%)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={limit}
                      onChange={(e) =>
                        onUpdateProviders(
                          providers.map((x) =>
                            x.id === p.id ? { ...x, tokenLimit: Math.max(1000, Number(e.target.value) || 100000) } : x,
                          ),
                        )
                      }
                      className="w-28 rounded border border-white/15 bg-[#0A1626] px-2 py-1 text-right text-xs text-[#F5F1E8]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProviders(providers.map((x) => (x.id === p.id ? { ...x, usedTokens: 0 } : x)))
                      }
                      className="rounded border border-white/15 px-2 py-1 text-[10px] text-[#AAB5C3] hover:text-[#F5F1E8]"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${pct > 85 ? 'bg-amber-400' : 'bg-[#0D806A]'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (subSection === 'routing') {
    const providerOptions = providers.map((p) => ({ value: p.id, label: `${p.name} (${p.model})` }));
    return (
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-3">
          <Webhook className="h-4 w-4 text-[#D4AF6A]" />
          <div>
            <h2 className="text-sm font-semibold text-[#F5F1E8]">Intelligent Model Routing & Failover</h2>
            <p className="text-[11px] text-[#AAB5C3]">
              Define primary, fallback, and load-balancing strategies for alignment & verification tasks.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Routing Strategy</label>
            <StudioSelect
              value={String(routing.strategy ?? 'priority_fallback')}
              onChange={(v) => onUpdateAiLlm({ routing: { ...routing, strategy: v } })}
              options={[
                { value: 'priority_fallback', label: 'Priority Order + Auto-Failover' },
                { value: 'lowest_latency', label: 'Lowest Latency First' },
                { value: 'cost_optimized', label: 'Cost-Optimized Routing' },
                { value: 'round_robin', label: 'Balanced Round-Robin' },
              ]}
              ariaLabel="Routing Strategy"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#07111F] px-3.5 py-2.5">
            <div>
              <p className="text-xs font-medium text-[#F5F1E8]">Automatic Failover</p>
              <p className="text-[10px] text-[#AAB5C3]">Switch to fallback provider on rate-limit or timeout.</p>
            </div>
            <PillToggle
              checked={Boolean(routing.enableAutoFailover ?? true)}
              label="Auto Failover"
              onToggle={() =>
                onUpdateAiLlm({
                  routing: { ...routing, enableAutoFailover: !Boolean(routing.enableAutoFailover ?? true) },
                })
              }
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Primary Alignment Provider</label>
            <StudioSelect
              value={String(routing.primaryAlignmentProvider ?? providers[0]?.id ?? 'gemini')}
              onChange={(v) => onUpdateAiLlm({ routing: { ...routing, primaryAlignmentProvider: v } })}
              options={providerOptions}
              ariaLabel="Primary Alignment Provider"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Fallback Provider</label>
            <StudioSelect
              value={String(routing.fallbackProvider ?? providers[1]?.id ?? 'openai')}
              onChange={(v) => onUpdateAiLlm({ routing: { ...routing, fallbackProvider: v } })}
              options={providerOptions}
              ariaLabel="Fallback Provider"
            />
          </div>
        </div>
      </div>
    );
  }

  if (subSection === 'prompts') {
    return (
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#D4AF6A]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F5F1E8]">System Prompt Templates</h2>
              <p className="text-[11px] text-[#AAB5C3]">
                Customize system instructions. Canonical Quran Integrity Guardrails are always appended.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateAiLlm({
                promptTemplates: {
                  alignmentAssistPrompt:
                    'Align the recitation transcript timestamps to the provided canonical Quran words strictly in order. Never modify, add, or remove canonical Arabic tokens.',
                  verseVerificationPrompt:
                    'Verify that the recited Surah and Ayah range matches the canonical Uthmani Quran text with zero omitted or substituted words.',
                  translationQcPrompt:
                    'Check that the selected translation aligns with the canonical Ayah boundaries without altering religious meaning.',
                },
              })
            }
            className="inline-flex items-center gap-1 rounded border border-white/15 px-2.5 py-1 text-[11px] text-[#AAB5C3] hover:text-[#F5F1E8]"
          >
            <RotateCcw className="h-3 w-3" /> Reset Prompts
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">Alignment Assist System Prompt</label>
            <textarea
              rows={3}
              value={String(prompts.alignmentAssistPrompt ?? '')}
              onChange={(e) =>
                onUpdateAiLlm({ promptTemplates: { ...prompts, alignmentAssistPrompt: e.target.value } })
              }
              className="w-full rounded-lg border border-white/15 bg-[#07111F] p-2.5 text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/50"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">Verse Verification Prompt</label>
            <textarea
              rows={3}
              value={String(prompts.verseVerificationPrompt ?? '')}
              onChange={(e) =>
                onUpdateAiLlm({ promptTemplates: { ...prompts, verseVerificationPrompt: e.target.value } })
              }
              className="w-full rounded-lg border border-white/15 bg-[#07111F] p-2.5 text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/50"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">Translation QC Prompt</label>
            <textarea
              rows={2}
              value={String(prompts.translationQcPrompt ?? '')}
              onChange={(e) =>
                onUpdateAiLlm({ promptTemplates: { ...prompts, translationQcPrompt: e.target.value } })
              }
              className="w-full rounded-lg border border-white/15 bg-[#07111F] p-2.5 text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/50"
            />
          </div>
        </div>
      </div>
    );
  }

  // 'features'
  const featureItems: Array<{ key: string; title: string; desc: string; locked?: boolean }> = [
    {
      key: 'autoWordAlignment',
      title: 'AI Word-Level Forced Alignment',
      desc: 'Use configured LLMs + acoustic aligner to generate word-level start/end timestamps.',
    },
    {
      key: 'smartReciterDetection',
      title: 'Smart Reciter & Qira’at Detection',
      desc: 'Automatically identify recitation pace and Qira’at style on uploaded audio.',
    },
    {
      key: 'quranIntegrityGuard',
      title: 'Canonical Quran Integrity Guard (Non-Negotiable)',
      desc: 'Prevents AI from ever altering, rewriting, or substituting canonical Arabic Quran text.',
      locked: true,
    },
    {
      key: 'tajweedPauseHints',
      title: 'Tajweed & Waqf Pause Hints',
      desc: 'Detect natural breath pauses between Ayahs for cleaner reel subtitle transitions.',
    },
    {
      key: 'autoTranslationMatching',
      title: 'Auto Translation Phrase Matching',
      desc: 'Synchronize translated phrases with corresponding Arabic Ayah segments.',
    },
  ];

  return (
    <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
      <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-3">
        <Sparkles className="h-4 w-4 text-[#D4AF6A]" />
        <div>
          <h2 className="text-sm font-semibold text-[#F5F1E8]">AI Studio Features & Guardrails</h2>
          <p className="text-[11px] text-[#AAB5C3]">
            Enable or disable AI-powered capabilities in the Audio, Synchronization and Design steps.
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        {featureItems.map((item) => {
          const checked = item.locked ? true : Boolean(aiFeatures[item.key] ?? true);
          return (
            <div
              key={item.key}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-[#07111F] px-4 py-3"
            >
              <div className="pr-4">
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#F5F1E8]">
                  {item.locked && <ShieldCheck className="h-3.5 w-3.5 text-[#0D806A]" />}
                  {item.title}
                </p>
                <p className="text-[11px] text-[#AAB5C3]">{item.desc}</p>
              </div>
              <PillToggle
                checked={checked}
                label={item.title}
                onToggle={() => {
                  if (item.locked) return;
                  onUpdateAiLlm({ aiFeatures: { ...aiFeatures, [item.key]: !checked } });
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
