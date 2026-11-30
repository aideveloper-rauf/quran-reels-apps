import { useState } from 'react';
import { Bot, KeyRound, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { api } from '../../../services/api.ts';
import { StudioSelect } from '../StudioSelect.tsx';

export interface LlmProviderEntry {
  id: string;
  name: string;
  type?: string;
  active: boolean;
  model: string;
  endpointUrl?: string;
  routingPriority: number;
  tokenLimit: number;
  usedTokens?: number;
  hasApiKey?: boolean;
  maskedKey?: string;
}

const PROVIDER_PRESETS: Array<{
  value: string;
  label: string;
  defaultName: string;
  defaultModel: string;
  defaultEndpoint: string;
  defaultQuota: number;
}> = [
  {
    value: 'openai',
    label: 'OpenAI',
    defaultName: 'OpenAI',
    defaultModel: 'gpt-4o',
    defaultEndpoint: 'https://api.openai.com/v1',
    defaultQuota: 100000,
  },
  {
    value: 'anthropic',
    label: 'Anthropic (Claude)',
    defaultName: 'Anthropic',
    defaultModel: 'claude-3-5-sonnet-20241022',
    defaultEndpoint: 'https://api.anthropic.com/v1',
    defaultQuota: 100000,
  },
  {
    value: 'gemini',
    label: 'Google (Gemini)',
    defaultName: 'Google (Gemini)',
    defaultModel: 'gemini-2.0-pro',
    defaultEndpoint: 'https://generativelanguage.googleapis.com/v1beta',
    defaultQuota: 250000,
  },
  {
    value: 'groq',
    label: 'Groq',
    defaultName: 'Groq',
    defaultModel: 'llama-3.1-70b-versatile',
    defaultEndpoint: 'https://api.groq.com/openai/v1',
    defaultQuota: 200000,
  },
  {
    value: 'deepseek',
    label: 'DeepSeek',
    defaultName: 'DeepSeek',
    defaultModel: 'deepseek-chat',
    defaultEndpoint: 'https://api.deepseek.com/v1',
    defaultQuota: 200000,
  },
  {
    value: 'mistral',
    label: 'Mistral AI',
    defaultName: 'Mistral AI',
    defaultModel: 'mistral-small-latest',
    defaultEndpoint: 'https://api.mistral.ai/v1',
    defaultQuota: 150000,
  },
  {
    value: 'ollama',
    label: 'Ollama (Local / Self-Hosted)',
    defaultName: 'Ollama Local',
    defaultModel: 'qwen2.5:14b',
    defaultEndpoint: 'http://localhost:11434/v1',
    defaultQuota: 1000000,
  },
  {
    value: 'custom',
    label: 'Custom OpenAI-Compatible Endpoint',
    defaultName: 'Custom LLM',
    defaultModel: 'gpt-4o-mini',
    defaultEndpoint: 'https://api.example.com/v1',
    defaultQuota: 100000,
  },
];

interface AddLlmProviderModalProps {
  open: boolean;
  accessToken: string;
  onClose: () => void;
  onAddAndConfigure: (provider: LlmProviderEntry, apiKey: string) => Promise<void>;
}

export function AddLlmProviderModal({
  open,
  accessToken,
  onClose,
  onAddAndConfigure,
}: AddLlmProviderModalProps) {
  const [presetType, setPresetType] = useState('deepseek');
  const [name, setName] = useState('DeepSeek');
  const [model, setModel] = useState('deepseek-chat');
  const [endpointUrl, setEndpointUrl] = useState('https://api.deepseek.com/v1');
  const [apiKey, setApiKey] = useState('');
  const [tokenLimit, setTokenLimit] = useState(200000);
  const [routingPriority, setRoutingPriority] = useState(2);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleFetchModels = async () => {
    setErr(null);
    setFetchingModels(true);
    try {
      const res = await api.fetchAdminLlmModels(accessToken, {
        type: presetType,
        endpointUrl,
        apiKey: apiKey.trim() || undefined,
      });
      setAvailableModels(res.models);
      if (res.models.length > 0 && !res.models.includes(model)) {
        setModel(res.models[0]);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to fetch models.');
    } finally {
      setFetchingModels(false);
    }
  };

  const handlePresetChange = (nextType: string) => {
    setPresetType(nextType);
    const p = PROVIDER_PRESETS.find((x) => x.value === nextType);
    if (p) {
      setName(p.defaultName);
      setModel(p.defaultModel);
      setEndpointUrl(p.defaultEndpoint);
      setTokenLimit(p.defaultQuota);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!name.trim() || !model.trim() || !endpointUrl.trim()) {
      setErr('Provider name, model, and endpoint URL are required.');
      return;
    }
    if (presetType !== 'ollama' && !apiKey.trim()) {
      setErr('API Key is required (except for local Ollama).');
      return;
    }
    setSubmitting(true);
    try {
      const slug = `${presetType}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}-${Date.now().toString(36).slice(-4)}`;
      await onAddAndConfigure(
        {
          id: slug,
          name: name.trim(),
          type: presetType,
          active: true,
          model: model.trim(),
          endpointUrl: endpointUrl.trim().replace(/\/+$/, ''),
          routingPriority,
          tokenLimit,
          usedTokens: 0,
          hasApiKey: Boolean(apiKey.trim()),
        },
        apiKey.trim(),
      );
      setApiKey('');
      onClose();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to add provider.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-[#D4AF6A]/35 bg-[#0A1626] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D806A]/25 text-[#D4AF6A]">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#F5F1E8]">Add & Auto-Configure LLM Provider</h3>
              <p className="text-[11px] text-[#AAB5C3]">
                Enter model, API key, and endpoint to encrypt, verify, and activate automatically.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#AAB5C3] hover:bg-white/10 hover:text-[#F5F1E8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">Provider Preset</label>
            <StudioSelect
              value={presetType}
              onChange={handlePresetChange}
              options={PROVIDER_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
              ariaLabel="Provider Preset"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/60"
                placeholder="e.g. DeepSeek Production"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#AAB5C3]">Model ID</label>
                <button
                  type="button"
                  disabled={fetchingModels}
                  onClick={() => void handleFetchModels()}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D4AF6A] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${fetchingModels ? 'animate-spin' : ''}`} />
                  {fetchingModels ? 'Fetching...' : 'Fetch Models'}
                </button>
              </div>
              {availableModels.length > 0 ? (
                <StudioSelect
                  value={model}
                  onChange={setModel}
                  options={availableModels.map((m) => ({ value: m, label: m }))}
                  ariaLabel="Model ID"
                />
              ) : (
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/60"
                  placeholder="e.g. mistral-small-latest"
                />
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">API Endpoint URL</label>
            <input
              type="url"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 font-mono text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/60"
              placeholder="https://api.openai.com/v1"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[#AAB5C3]">
              <KeyRound className="h-3 w-3 text-[#D4AF6A]" /> API Key (AES-256-GCM Encrypted)
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 font-mono text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/60"
              placeholder={presetType === 'ollama' ? 'Optional for local Ollama' : 'sk-...'}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">Monthly Token Quota</label>
              <input
                type="number"
                value={tokenLimit}
                onChange={(e) => setTokenLimit(Math.max(1000, Number(e.target.value) || 100000))}
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/60"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">Routing Priority</label>
              <StudioSelect
                value={String(routingPriority)}
                onChange={(v) => setRoutingPriority(Number(v))}
                options={[
                  { value: '1', label: 'Priority 1 (Primary)' },
                  { value: '2', label: 'Priority 2 (Secondary)' },
                  { value: '3', label: 'Priority 3 (Fallback)' },
                ]}
                ariaLabel="Routing Priority"
              />
            </div>
          </div>

          {err && (
            <div className="rounded-lg border border-red-400/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {err}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 px-3.5 py-2 text-xs text-[#AAB5C3] hover:text-[#F5F1E8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF6A] px-4 py-2 text-xs font-semibold text-[#07111F] hover:bg-[#e1be7c] disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {submitting ? 'Configuring...' : 'Save & Auto-Configure'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
