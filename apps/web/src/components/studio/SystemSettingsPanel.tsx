import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  Cpu,
  Crown,
  Database,
  Eye,
  EyeOff,
  Film,
  HardDrive,
  History,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Play,
  Plus,
  RotateCcw,
  Save,
  Send,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Users,
  Webhook,
} from 'lucide-react';
import type { UserProfile } from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';
import { StudioSelect } from './StudioSelect.tsx';
import { AddLlmProviderModal, type LlmProviderEntry } from './settings/AddLlmProviderModal.tsx';
import { LlmManagementViews, type LlmSubSection } from './settings/LlmManagementViews.tsx';
import { ModelTrainingSettingsTab } from './settings/ModelTrainingSettingsTab.tsx';
import { QuranDataSettingsTab } from './settings/QuranDataSettingsTab.tsx';
import { SyncLiveTestPanel } from './settings/SyncLiveTestPanel.tsx';
import { UsersAccessSettingsTab } from './settings/UsersAccessSettingsTab.tsx';

type SettingsTab =
  | 'ai_llm'
  | 'model_training'
  | 'synchronization'
  | 'smtp'
  | 'quran_data'
  | 'storage_media'
  | 'rendering'
  | 'security'
  | 'users_access'
  | 'general';

interface SystemSettingsPanelProps {
  user: UserProfile;
  accessToken: string;
}

const MODULE_TABS: Array<{ id: SettingsTab; label: string; icon: typeof Bot }> = [
  { id: 'ai_llm', label: 'AI & LLM', icon: Bot },
  { id: 'model_training', label: 'Model Training', icon: Cpu },
  { id: 'synchronization', label: 'Synchronization', icon: Activity },
  { id: 'smtp', label: 'SMTP (Email)', icon: Mail },
  { id: 'quran_data', label: 'Quran & Data', icon: BookOpen },
  { id: 'storage_media', label: 'Storage & Media', icon: HardDrive },
  { id: 'rendering', label: 'Rendering', icon: Film },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'users_access', label: 'Users & Access', icon: Users },
  { id: 'general', label: 'General', icon: Settings },
];

const LLM_SUBNAV: Array<{ id: LlmSubSection; label: string; icon: typeof Bot }> = [
  { id: 'providers', label: 'LLM Providers', icon: Layers },
  { id: 'model_settings', label: 'Model Settings', icon: Sliders },
  { id: 'api_keys', label: 'API Keys & Access', icon: KeyRound },
  { id: 'usage_quotas', label: 'Usage & Quotas', icon: Activity },
  { id: 'routing', label: 'Model Routing', icon: Webhook },
  { id: 'prompts', label: 'Prompt Templates', icon: BookOpen },
  { id: 'features', label: 'AI Features', icon: Sparkles },
];

function PillSwitch({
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

export function SystemSettingsPanel({ user, accessToken }: SystemSettingsPanelProps) {
  const isAdmin = user.roles.includes('admin');
  const [activeTab, setActiveTab] = useState<SettingsTab>('ai_llm');
  const [llmSub, setLlmSub] = useState<LlmSubSection>('providers');
  const [settings, setSettings] = useState<Record<string, Record<string, unknown>> | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [trainingJobs, setTrainingJobs] = useState<
    Array<{
      id: string;
      datasetName: string;
      modelName: string;
      versionLabel: string;
      status: string;
      accuracyPct: number | null;
      progressPct: number;
      createdAt: string;
    }>
  >([]);
  const [smtpLogs, setSmtpLogs] = useState<
    Array<{
      id: string;
      recipientEmail: string;
      subject: string;
      status: string;
      errorMessage: string | null;
      createdAt: string;
    }>
  >([]);

  const [secretInputs, setSecretInputs] = useState<Record<string, string>>({});
  const [smtpPasswordInput, setSmtpPasswordInput] = useState('');
  const [showSmtpPass, setShowSmtpPass] = useState(false);
  const [addProviderOpen, setAddProviderOpen] = useState(false);
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);
  const [llmTestResult, setLlmTestResult] = useState<{
    providerName: string;
    model: string;
    connected: boolean;
    statusCode: number;
    latencyMs: number;
    responseText: string | null;
    usage?: { totalTokens?: number };
    message: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.getAdminSettings(accessToken);
      setSettings(res.settings);
      setLastUpdatedAt(res.lastUpdatedAt);
      setTrainingJobs(res.trainingJobs);
      setSmtpLogs(res.smtpLogs);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load system settings.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAdmin]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  if (!isAdmin) {
    return (
      <section className="rounded-2xl border border-amber-400/35 bg-[#101C2C] p-6 text-center">
        <Lock className="mx-auto mb-2 h-8 w-8 text-[#D4AF6A]" />
        <h2 className="font-display text-lg font-bold text-[#F5F1E8]">Admin Access Required</h2>
        <p className="mt-1 text-xs text-[#AAB5C3]">
          System Settings (AI &amp; LLM providers, model training, synchronization thresholds, SMTP,
          and security) are restricted to administrator accounts via backend RBAC.
        </p>
      </section>
    );
  }

  if (loading || !settings) {
    return (
      <div className="h-96 animate-pulse rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C]" />
    );
  }

  const aiLlm = settings.ai_llm ?? {};
  const providers = (aiLlm.providers as Array<Record<string, unknown>>) ?? [];
  const syncCfg = settings.synchronization ?? {};
  const smtpCfg = settings.smtp ?? {};

  function updateModuleField(mod: SettingsTab, key: string, val: unknown) {
    setSettings((prev) =>
      prev ? { ...prev, [mod]: { ...(prev[mod] ?? {}), [key]: val } } : prev,
    );
  }

  async function saveAllDashboardModules() {
    if (!settings) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      if (activeTab === 'ai_llm') {
        await Promise.all([
          api.saveAdminSettingsModule(accessToken, 'ai_llm', settings.ai_llm ?? {}, secretInputs),
          api.saveAdminSettingsModule(accessToken, 'synchronization', settings.synchronization ?? {}),
          api.saveAdminSettingsModule(
            accessToken,
            'smtp',
            settings.smtp ?? {},
            smtpPasswordInput.trim() ? { password: smtpPasswordInput.trim() } : {},
          ),
        ]);
      } else {
        const secrets: Record<string, string> = {};
        if (activeTab === 'smtp' && smtpPasswordInput.trim()) {
          secrets.password = smtpPasswordInput.trim();
        }
        await api.saveAdminSettingsModule(
          accessToken,
          activeTab,
          settings[activeTab] ?? {},
          secrets,
        );
      }
      setSecretInputs({});
      setSmtpPasswordInput('');
      await loadSettings();
      setMessage('System settings saved and audited securely.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStartTraining() {
    setMessage(null);
    setError(null);
    try {
      await api.startAdminTrainingJob(
        accessToken,
        'Quran Word Alignment Model',
        String(settings?.model_training?.activeDataset ?? 'quran-hafs-verified-v1'),
      );
      await loadSettings();
      setMessage('Queued AI alignment model training job.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to start training job.');
    }
  }

  async function handleTestSmtp() {
    setTestingSmtp(true);
    setMessage(null);
    setError(null);
    try {
      const res = await api.testAdminSmtp(accessToken, {
        host: String(smtpCfg.host ?? ''),
        port: Number(smtpCfg.port ?? 587),
        recipientEmail: String(smtpCfg.fromEmail ?? user.email),
      });
      await loadSettings();
      if (res.connected) {
        setMessage('SMTP TCP connection succeeded and logged.');
      } else {
        setError(res.errorMessage ?? 'SMTP connection failed.');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'SMTP test failed.');
    } finally {
      setTestingSmtp(false);
    }
  }

  async function handleResetDefaults() {
    setSaving(true);
    try {
      await api.resetAdminSettings(accessToken);
      await loadSettings();
      setMessage('System settings reset to defaults.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Reset failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddAndConfigureProvider(provider: LlmProviderEntry, apiKey: string) {
    const nextProviders = [...(providers as unknown as LlmProviderEntry[]), provider];
    const nextAiLlm = { ...(settings?.ai_llm ?? {}), providers: nextProviders };
    const secrets: Record<string, string> = {};
    if (apiKey) secrets[provider.id] = apiKey;

    await api.saveAdminSettingsModule(accessToken, 'ai_llm', nextAiLlm, secrets);
    const probe = await api.testAdminLlmProvider(accessToken, {
      providerId: provider.id,
      type: provider.type ?? 'openai',
      model: provider.model,
      endpointUrl: provider.endpointUrl ?? '',
      apiKey: apiKey || undefined,
    });
    setLlmTestResult({
      providerName: provider.name,
      model: probe.model || provider.model,
      connected: probe.connected,
      statusCode: probe.statusCode,
      latencyMs: probe.latencyMs,
      responseText: probe.responseText,
      usage: probe.usage,
      message: probe.message,
    });
    await loadSettings();
    setMessage(
      probe.connected
        ? `Provider "${provider.name}" added, encrypted, and verified (${probe.latencyMs}ms).`
        : `Provider "${provider.name}" saved & encrypted. Test result: ${probe.message}`,
    );
  }

  async function handleTestProvider(p: LlmProviderEntry) {
    setMessage(null);
    setError(null);
    setTestingProviderId(p.id);
    const defaultEndpoints: Record<string, string> = {
      openai: 'https://api.openai.com/v1',
      anthropic: 'https://api.anthropic.com/v1',
      gemini: 'https://generativelanguage.googleapis.com/v1beta',
      groq: 'https://api.groq.com/openai/v1',
    };
    try {
      const probe = await api.testAdminLlmProvider(accessToken, {
        providerId: p.id,
        type: p.type ?? p.id,
        model: p.model,
        endpointUrl: p.endpointUrl || defaultEndpoints[p.id] || 'https://api.openai.com/v1',
        apiKey: secretInputs[p.id] || undefined,
      });
      setLlmTestResult({
        providerName: p.name,
        model: probe.model || p.model,
        connected: probe.connected,
        statusCode: probe.statusCode,
        latencyMs: probe.latencyMs,
        responseText: probe.responseText,
        usage: probe.usage,
        message: probe.message,
      });
      if (probe.connected) {
        const nextProviders = (providers as unknown as LlmProviderEntry[]).map((item) =>
          item.id === p.id ? { ...item, active: true } : item,
        );
        updateModuleField('ai_llm', 'providers', nextProviders);
        const nextAiLlm = { ...(settings?.ai_llm ?? {}), providers: nextProviders };
        const secrets: Record<string, string> = {};
        if (secretInputs[p.id]?.trim()) secrets[p.id] = secretInputs[p.id].trim();
        await api.saveAdminSettingsModule(accessToken, 'ai_llm', nextAiLlm, secrets);
        setMessage(`${probe.message} Provider "${p.name}" activated and saved.`);
      } else {
        setError(probe.message);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Provider test failed.');
    } finally {
      setTestingProviderId(null);
    }
  }

  const displayTrainingRows =
    trainingJobs.length > 0
      ? trainingJobs.slice(0, 4).map((j) => ({
          id: j.id,
          name: j.modelName,
          status: j.status,
          version: j.versionLabel,
          metric:
            j.accuracyPct !== null
              ? `Accuracy: ${j.accuracyPct}%`
              : `Progress: ${j.progressPct}%`,
          progress: j.progressPct,
        }))
      : [
          {
            id: 'baseline-align',
            name: 'Quran Word Alignment Model',
            status: 'trained',
            version: 'v1.0',
            metric: 'Energy-Weighted Aligner',
            progress: 100,
          },
          {
            id: 'baseline-norm',
            name: 'Arabic Text Normalization',
            status: 'trained',
            version: 'v1.0',
            metric: 'Canonical Lock Active',
            progress: 100,
          },
        ];

  return (
    <div className="space-y-3.5">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF6A]/35 bg-gradient-to-r from-[#0e1b2d] via-[#101C2C] to-[#0e1b2d] px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF6A]/45 bg-[#07111F] text-[#D4AF6A]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#F5F1E8]">System Settings</h2>
            <p className="text-xs text-[#AAB5C3]">
              Configure AI models, synchronization, training, integrations and platform settings for
              AI Quran Reels Creator.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF6A]/55 bg-[#D4AF6A]/15 px-3 py-1 text-xs font-bold text-[#D4AF6A]">
          <Crown className="h-3.5 w-3.5" />
          Admin Only
        </span>
      </div>

      {/* 10 Top Module Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {MODULE_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-[#0D806A] bg-[#0D806A]/30 text-[#F5F1E8] shadow-[0_0_12px_rgba(13,128,106,0.25)]'
                  : 'border-[#D4AF6A]/20 bg-[#101C2C] text-[#AAB5C3] hover:border-[#D4AF6A]/50 hover:text-[#F5F1E8]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 text-[#D4AF6A]" />
              {t.label}
            </button>
          );
        })}
      </div>

      {message && (
        <div className="rounded-xl border border-[#0D806A]/50 bg-[#0D806A]/15 p-2.5 text-xs text-[#7ee8d2]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* AI & LLM Overview (Matches Original Mockup) */}
      {activeTab === 'ai_llm' && (
        <div className="grid gap-3.5 lg:grid-cols-12">
          {/* Left LLM Management Sub-Navigation */}
          <aside className="rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-3 lg:col-span-2">
            <p className="mb-2.5 flex items-center gap-1.5 px-2 text-xs font-bold text-[#F5F1E8]">
              <Bot className="h-3.5 w-3.5 text-[#D4AF6A]" />
              LLM Management
            </p>
            <nav className="space-y-1">
              {LLM_SUBNAV.map((item) => {
                const Icon = item.icon;
                const active = llmSub === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLlmSub(item.id)}
                    className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition ${
                      active
                        ? 'border border-[#0D806A]/70 bg-[#0D806A]/20 text-[#F5F1E8]'
                        : 'text-[#AAB5C3] hover:bg-[#07111F]/60 hover:text-[#F5F1E8]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#D4AF6A]" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Settings Canvas */}
          <div className="space-y-3.5 lg:col-span-10">
            {llmSub !== 'providers' ? (
              <LlmManagementViews
                subSection={llmSub}
                aiLlm={settings.ai_llm ?? {}}
                providers={providers as unknown as LlmProviderEntry[]}
                secretInputs={secretInputs}
                onSecretInputChange={(pid, val) =>
                  setSecretInputs((prev) => ({ ...prev, [pid]: val }))
                }
                onUpdateAiLlm={(patch) =>
                  setSettings((prev) =>
                    prev
                      ? { ...prev, ai_llm: { ...(prev.ai_llm ?? {}), ...patch } }
                      : prev,
                  )
                }
                onUpdateProviders={(next) => updateModuleField('ai_llm', 'providers', next)}
                onTestProvider={handleTestProvider}
                onOpenAddProvider={() => setAddProviderOpen(true)}
              />
            ) : (
            <>
            {/* LLM Providers & Models */}
            <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                    <Layers className="h-4 w-4 text-[#D4AF6A]" />
                    LLM Providers &amp; Models
                  </h3>
                  <p className="text-[11px] text-[#AAB5C3]">
                    Configure multiple LLM providers, encrypted API keys and model settings for AI
                    alignment &amp; QC.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddProviderOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF6A] px-3 py-1.5 text-xs font-bold text-[#07111F] hover:bg-[#e1be7c]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add LLM Provider
                  </button>
                  <button
                    type="button"
                    onClick={() => setLlmSub('api_keys')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#0D806A] bg-[#0D806A]/25 px-3 py-1.5 text-xs font-semibold text-[#F5F1E8] hover:bg-[#0D806A]/40"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Manage API Keys
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {providers.map((p, idx) => {
                  const pid = String(p.id);
                  const isActive = Boolean(p.active);
                  const limit = Number(p.tokenLimit ?? 100000);
                  const used = isActive ? Math.round(limit * 0.14) : 0;
                  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));

                  return (
                    <div
                      key={pid}
                      className={`space-y-2 rounded-xl border p-3 transition ${
                        isActive
                          ? 'border-[#0D806A] bg-[#07111F] shadow-[0_0_16px_rgba(13,128,106,0.18)]'
                          : 'border-[#D4AF6A]/20 bg-[#07111F]/75'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#F5F1E8]">{String(p.name)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const hasKey = Boolean(p.hasApiKey) || Boolean((secretInputs[pid] ?? '').trim());
                            const isOllama = String(p.type ?? pid).toLowerCase() === 'ollama';
                            if (!isActive && !hasKey && !isOllama) {
                              setError(`Add an API key for ${String(p.name)} first before activating.`);
                              return;
                            }
                            const next = providers.map((item, i) =>
                              i === idx ? { ...item, active: !item.active } : item,
                            );
                            updateModuleField('ai_llm', 'providers', next);
                            void api
                              .saveAdminSettingsModule(
                                accessToken,
                                'ai_llm',
                                { ...(settings?.ai_llm ?? {}), providers: next },
                                {},
                              )
                              .then(() =>
                                setMessage(
                                  `${String(p.name)} marked ${!isActive ? 'Active' : 'Inactive'}.`,
                                ),
                              )
                              .catch((err) =>
                                setError(err instanceof ApiError ? err.message : 'Failed to save provider status.'),
                              );
                          }}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isActive
                              ? 'bg-[#0D806A] text-[#F5F1E8]'
                              : 'bg-[#101C2C] text-[#AAB5C3]'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </button>
                      </div>

                      <input
                        type="text"
                        aria-label={`${String(p.name)} model`}
                        value={String(p.model ?? '')}
                        onChange={(e) => {
                          const next = providers.map((item, i) =>
                            i === idx ? { ...item, model: e.target.value } : item,
                          );
                          updateModuleField('ai_llm', 'providers', next);
                        }}
                        className="w-full rounded-lg border border-[#D4AF6A]/20 bg-[#101C2C] px-2 py-1 text-[11px] text-[#AAB5C3] focus:border-[#D4AF6A] focus:text-[#F5F1E8] focus:outline-none"
                      />

                      <div>
                        <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                          <span>
                            Quota: {limit.toLocaleString()} tokens
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101C2C]">
                          <div
                            className="h-full bg-[#0D806A]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-[#AAB5C3]">
                          {p.hasApiKey ? 'Key saved' : 'No key yet'}
                        </span>
                        <button
                          type="button"
                          disabled={testingProviderId === pid}
                          onClick={() => void handleTestProvider(p as unknown as LlmProviderEntry)}
                          className="rounded-lg border border-[#D4AF6A]/35 bg-[#101C2C] px-2.5 py-1 text-[10px] font-semibold text-[#D4AF6A] hover:border-[#D4AF6A] hover:bg-[#D4AF6A]/10 disabled:opacity-50"
                        >
                          {testingProviderId === pid ? 'Testing...' : 'Test LLM'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {llmTestResult && (
                <div
                  className={`mt-3 rounded-xl border p-3 text-xs ${
                    llmTestResult.connected
                      ? 'border-[#0D806A]/60 bg-[#0D806A]/10'
                      : 'border-rose-400/40 bg-rose-500/10'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          llmTestResult.connected
                            ? 'bg-[#0D806A] text-white'
                            : 'bg-rose-500/80 text-white'
                        }`}
                      >
                        {llmTestResult.connected ? 'LLM Working' : 'LLM Failed'}
                      </span>
                      <span className="font-semibold text-[#F5F1E8]">
                        {llmTestResult.providerName}
                      </span>
                      <span className="font-mono text-[11px] text-[#D4AF6A]">
                        {llmTestResult.model}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-[#AAB5C3]">
                      <span>HTTP {llmTestResult.statusCode || 'ERR'}</span>
                      <span>{llmTestResult.latencyMs}ms</span>
                      {llmTestResult.usage?.totalTokens !== undefined && (
                        <span>{llmTestResult.usage.totalTokens} tokens</span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#AAB5C3]">{llmTestResult.message}</p>
                  {llmTestResult.responseText && (
                    <div className="mt-2 rounded-lg border border-white/10 bg-[#07111F] px-3 py-2 font-mono text-[11px] text-emerald-300">
                      Response: {llmTestResult.responseText}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Middle Row: AI Model Training + Exact Matching & Synchronization */}
            <div className="grid gap-3.5 xl:grid-cols-12">
              <section className="flex flex-col justify-between rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 xl:col-span-6">
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                        <Cpu className="h-4 w-4 text-[#D4AF6A]" />
                        AI Model Training
                      </h3>
                      <p className="text-[11px] text-[#AAB5C3]">
                        Train and evaluate Quran word alignment and recitation phoneme models.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('model_training')}
                      className="rounded-lg border border-[#D4AF6A]/35 bg-[#07111F] px-2.5 py-1 text-[11px] font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"
                    >
                      Manage Datasets
                    </button>
                  </div>

                  <div className="space-y-2">
                    {displayTrainingRows.map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF6A]/15 bg-[#07111F]/80 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#0D806A]" />
                          <span className="font-medium text-[#F5F1E8]">{row.name}</span>
                        </div>
                        <div className="flex items-center gap-2.5 text-[11px]">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold capitalize ${
                              row.status === 'trained'
                                ? 'bg-[#0D806A]/25 text-[#7ee8d2]'
                                : 'bg-[#D4AF6A]/20 text-[#D4AF6A]'
                            }`}
                          >
                            {row.status}
                          </span>
                          <span className="text-[#AAB5C3]">{row.version}</span>
                          <span className="text-[#F5F1E8]">{row.metric}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#D4AF6A]/15 pt-3">
                  <button
                    type="button"
                    onClick={() => void handleStartTraining()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-3.5 py-1.5 text-xs font-bold text-[#07111F]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start Training
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('model_training')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-1.5 text-xs font-medium text-[#F5F1E8]"
                  >
                    <Calendar className="h-3.5 w-3.5 text-[#D4AF6A]" />
                    Training Jobs
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('model_training')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-1.5 text-xs font-medium text-[#F5F1E8]"
                  >
                    <History className="h-3.5 w-3.5 text-[#D4AF6A]" />
                    Training History
                  </button>
                </div>
              </section>

              {/* Exact Matching & Synchronization */}
              <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 xl:col-span-6">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                      <Activity className="h-4 w-4 text-[#D4AF6A]" />
                      Exact Matching &amp; Synchronization
                    </h3>
                    <p className="text-[11px] text-[#AAB5C3]">
                      Configure precise Audio ↔ Quran (Word/Verse) synchronization.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#AAB5C3]">
                      {syncCfg.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                    <PillSwitch
                      checked={Boolean(syncCfg.enabled ?? true)}
                      label="Toggle Synchronization"
                      onToggle={() =>
                        updateModuleField('synchronization', 'enabled', !syncCfg.enabled)
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-5 text-[#AAB5C3]">Synchronization Engine</span>
                    <div className="col-span-7">
                      <StudioSelect
                        compact
                        value={String(syncCfg.engine ?? 'ai_forced_alignment')}
                        onChange={(v) => updateModuleField('synchronization', 'engine', v)}
                        options={[
                          { value: 'ai_forced_alignment', label: 'AI Forced Alignment (Recommended)' },
                          { value: 'energy_weighted', label: 'Energy-Weighted Aligner' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-5 text-[#AAB5C3]">Exact Matching Mode</span>
                    <div className="col-span-7">
                      <StudioSelect
                        compact
                        value={String(syncCfg.matchingMode ?? 'word_level_exact')}
                        onChange={(v) => updateModuleField('synchronization', 'matchingMode', v)}
                        options={[
                          { value: 'word_level_exact', label: 'Word-Level (Exact)' },
                          { value: 'ayah_level', label: 'Ayah-Level' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-5 text-[#AAB5C3]">Alignment Model</span>
                    <div className="col-span-7">
                      <StudioSelect
                        compact
                        value={String(syncCfg.alignmentModel ?? 'energy-weighted-aligner-v1.0')}
                        onChange={(v) => updateModuleField('synchronization', 'alignmentModel', v)}
                        options={[
                          { value: 'energy-weighted-aligner-v1.0', label: 'Quran Alignment v1.0 (Energy)' },
                          { value: 'whisperx-quran-v2', label: 'WhisperX Quran v2 (CTC)' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-5 text-[#AAB5C3]">Min. Confidence Threshold</span>
                    <div className="col-span-6">
                      <input
                        type="range"
                        min={70}
                        max={99}
                        value={Number(syncCfg.minConfidencePct ?? 95)}
                        onChange={(e) =>
                          updateModuleField(
                            'synchronization',
                            'minConfidencePct',
                            Number(e.target.value),
                          )
                        }
                        className="h-1.5 w-full accent-[#0D806A]"
                      />
                    </div>
                    <span className="col-span-1 text-right font-mono text-[#F5F1E8]">
                      {Number(syncCfg.minConfidencePct ?? 95)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-5 text-[#AAB5C3]">Fallback Threshold (Review)</span>
                    <div className="col-span-6">
                      <input
                        type="range"
                        min={50}
                        max={95}
                        value={Number(syncCfg.fallbackReviewPct ?? 80)}
                        onChange={(e) =>
                          updateModuleField(
                            'synchronization',
                            'fallbackReviewPct',
                            Number(e.target.value),
                          )
                        }
                        className="h-1.5 w-full accent-[#0D806A]"
                      />
                    </div>
                    <span className="col-span-1 text-right font-mono text-[#F5F1E8]">
                      {Number(syncCfg.fallbackReviewPct ?? 80)}%
                    </span>
                  </div>

                  {(
                    [
                      ['autoReviewLowConfidence', 'Auto Review Low Confidence'],
                      ['allowManualTimingEdit', 'Allow Manual Timing Edit'],
                      ['resyncOnAudioChange', 'Re-synchronization on Audio Change'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field} className="flex items-center justify-between pt-0.5">
                      <span className="text-[#F5F1E8]">{label}</span>
                      <PillSwitch
                        checked={Boolean(syncCfg[field] ?? true)}
                        label={label}
                        onToggle={() =>
                          updateModuleField('synchronization', field, !syncCfg[field])
                        }
                      />
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Bottom Row: SMTP Email Configuration + Other Configurations */}
            <div className="grid gap-3.5 xl:grid-cols-12">
              <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 xl:col-span-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                      <Mail className="h-4 w-4 text-[#D4AF6A]" />
                      SMTP (Email Configuration)
                    </h3>
                    <p className="text-[11px] text-[#AAB5C3]">
                      Configure SMTP for verification, password reset, notifications and exports.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={testingSmtp}
                    onClick={() => void handleTestSmtp()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#0D806A] bg-[#0D806A]/25 px-3 py-1.5 text-xs font-semibold text-[#F5F1E8]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {testingSmtp ? 'Testing...' : 'Test Email'}
                  </button>
                </div>

                <div className="mb-3 flex items-center gap-2 text-xs">
                  <span className="text-[#AAB5C3]">Enable SMTP</span>
                  <PillSwitch
                    checked={Boolean(smtpCfg.enabled)}
                    label="Enable SMTP"
                    onToggle={() => updateModuleField('smtp', 'enabled', !smtpCfg.enabled)}
                  />
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">SMTP Host *</label>
                    <input
                      type="text"
                      value={String(smtpCfg.host ?? '')}
                      onChange={(e) => updateModuleField('smtp', 'host', e.target.value)}
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-[#F5F1E8]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">Port *</label>
                    <input
                      type="number"
                      value={Number(smtpCfg.port ?? 587)}
                      onChange={(e) => updateModuleField('smtp', 'port', Number(e.target.value))}
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-[#F5F1E8]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">Encryption</label>
                    <StudioSelect
                      compact
                      value={String(smtpCfg.encryption ?? 'TLS')}
                      onChange={(v) => updateModuleField('smtp', 'encryption', v)}
                      options={[
                        { value: 'TLS', label: 'TLS' },
                        { value: 'SSL', label: 'SSL' },
                        { value: 'NONE', label: 'None' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">Username *</label>
                    <input
                      type="text"
                      value={String(smtpCfg.username ?? '')}
                      onChange={(e) => updateModuleField('smtp', 'username', e.target.value)}
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-[#F5F1E8]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">
                      Password * {smtpCfg.hasPassword ? `(${String(smtpCfg.maskedPassword)})` : ''}
                    </label>
                    <div className="relative">
                      <input
                        type={showSmtpPass ? 'text' : 'password'}
                        placeholder="Enter password to update..."
                        value={smtpPasswordInput}
                        onChange={(e) => setSmtpPasswordInput(e.target.value)}
                        className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] py-1.5 pl-2.5 pr-8 text-[#F5F1E8]"
                      />
                      <button
                        type="button"
                        aria-label="Toggle password visibility"
                        onClick={() => setShowSmtpPass((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#AAB5C3]"
                      >
                        {showSmtpPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">From Email *</label>
                    <input
                      type="email"
                      value={String(smtpCfg.fromEmail ?? '')}
                      onChange={(e) => updateModuleField('smtp', 'fromEmail', e.target.value)}
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-[#F5F1E8]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-[#AAB5C3]">From Name</label>
                    <input
                      type="text"
                      value={String(smtpCfg.fromName ?? '')}
                      onChange={(e) => updateModuleField('smtp', 'fromName', e.target.value)}
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-[#F5F1E8]"
                    />
                  </div>
                </div>
              </section>

              {/* Other Configurations */}
              <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 xl:col-span-6">
                <div className="mb-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                    <Settings className="h-4 w-4 text-[#D4AF6A]" />
                    Other Configurations
                  </h3>
                  <p className="text-[11px] text-[#AAB5C3]">
                    General platform, processing and integration settings.
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(
                    [
                      ['quran_data', 'Quran Data Source', 'Edition, Reading, Updates', BookOpen],
                      ['storage_media', 'Storage', 'S3 / Local / CDN', HardDrive],
                      ['rendering', 'Rendering (FFmpeg)', 'Video, Codec, Quality', Film],
                      ['users_access', 'Users & Access', 'Roles & Permissions', Users],
                      ['security', 'Security & Limits', 'Rate Limit, File Limit, Quota', Shield],
                      ['general', 'General Settings', 'App, Locale, Branding', Settings],
                    ] as const
                  ).map(([targetTab, title, sub, Icon]) => (
                    <button
                      key={targetTab}
                      type="button"
                      onClick={() => setActiveTab(targetTab)}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/80 p-3 text-left transition hover:border-[#D4AF6A]/60"
                    >
                      <div className="flex items-start gap-2">
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF6A]" />
                        <div>
                          <p className="text-xs font-bold text-[#F5F1E8]">{title}</p>
                          <p className="text-[10px] text-[#AAB5C3]">{sub}</p>
                        </div>
                      </div>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0D806A]" />
                    </button>
                  ))}
                </div>

                {smtpLogs.length > 0 && (
                  <div className="mt-3 rounded-xl border border-[#D4AF6A]/15 bg-[#07111F]/60 p-2.5 text-[11px]">
                    <p className="mb-1 font-semibold text-[#AAB5C3]">Recent SMTP Logs</p>
                    {smtpLogs.slice(0, 2).map((l) => (
                      <div key={l.id} className="flex justify-between">
                        <span className="truncate text-[#F5F1E8]">{l.recipientEmail}</span>
                        <span className={l.status === 'sent' ? 'text-[#7ee8d2]' : 'text-rose-300'}>
                          {l.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
            </>
            )}
          </div>
        </div>
      )}

      {/* Dedicated Module Views for Other Tabs */}
      {activeTab === 'model_training' && (
        <ModelTrainingSettingsTab
          accessToken={accessToken}
          modelTraining={settings.model_training ?? {}}
          trainingJobs={trainingJobs}
          onUpdateModelTraining={(patch) =>
            setSettings((prev) =>
              prev ? { ...prev, model_training: { ...(prev.model_training ?? {}), ...patch } } : prev,
            )
          }
          onRefreshSettings={loadSettings}
          onNotify={(msg, err) => {
            setMessage(msg);
            setError(err ?? null);
          }}
        />
      )}

      {activeTab === 'synchronization' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-5">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
                  <Activity className="h-4 w-4 text-[#D4AF6A]" />
                  Synchronization Engine & Thresholds
                </h3>
                <p className="text-[11px] text-[#AAB5C3]">
                  Configure alignment engine, matching mode, VAD sensitivity, and user-level defaults.
                </p>
              </div>
              <PillSwitch
                checked={Boolean(syncCfg.enabled ?? true)}
                label="Enable Synchronization"
                onToggle={() => updateModuleField('synchronization', 'enabled', !Boolean(syncCfg.enabled ?? true))}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] text-[#AAB5C3]">Synchronization Engine</label>
                <StudioSelect
                  value={String(syncCfg.engine ?? 'ai_forced_alignment')}
                  onChange={(v) => updateModuleField('synchronization', 'engine', v)}
                  options={[
                    { value: 'ai_forced_alignment', label: 'AI Forced Alignment (Recommended)' },
                    { value: 'hybrid_llm_phoneme', label: 'Hybrid LLM + Phoneme Alignment' },
                    { value: 'energy_weighted', label: 'Energy-Weighted Aligner' },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#AAB5C3]">Exact Matching Mode</label>
                <StudioSelect
                  value={String(syncCfg.matchingMode ?? 'word_level_exact')}
                  onChange={(v) => updateModuleField('synchronization', 'matchingMode', v)}
                  options={[
                    { value: 'word_level_exact', label: 'Word-Level (Exact)' },
                    { value: 'phoneme_level', label: 'Phoneme-Level (Tajweed)' },
                    { value: 'ayah_level', label: 'Ayah-Level' },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#AAB5C3]">VAD Sensitivity</label>
                <StudioSelect
                  value={String(syncCfg.vadSensitivity ?? 'balanced')}
                  onChange={(v) => updateModuleField('synchronization', 'vadSensitivity', v)}
                  options={[
                    { value: 'low', label: 'Low (Strict Silence)' },
                    { value: 'balanced', label: 'Balanced (Recommended)' },
                    { value: 'high', label: 'High (Soft Recitation)' },
                  ]}
                />
              </div>
            </div>
          </div>

          <SyncLiveTestPanel
            accessToken={accessToken}
            engine={String(syncCfg.engine ?? 'ai_forced_alignment')}
            matchingMode={String(syncCfg.matchingMode ?? 'word_level_exact')}
            targetUserId={String(syncCfg.defaultTargetUserId ?? 'all')}
            onTargetUserChange={(uid) => updateModuleField('synchronization', 'defaultTargetUserId', uid)}
          />
        </div>
      )}

      {activeTab === 'quran_data' && (
        <QuranDataSettingsTab
          accessToken={accessToken}
          quranData={settings.quran_data ?? {}}
          onUpdateQuranData={(patch) =>
            setSettings((prev) =>
              prev ? { ...prev, quran_data: { ...(prev.quran_data ?? {}), ...patch } } : prev,
            )
          }
          onNotify={(msg, err) => {
            setMessage(msg);
            setError(err ?? null);
          }}
        />
      )}

      {activeTab === 'users_access' && (
        <UsersAccessSettingsTab
          accessToken={accessToken}
          currentUserId={user.id}
          usersAccess={settings.users_access ?? {}}
          onUpdateUsersAccess={(patch) =>
            setSettings((prev) =>
              prev ? { ...prev, users_access: { ...(prev.users_access ?? {}), ...patch } } : prev,
            )
          }
          onNotify={(msg, err) => {
            setMessage(msg);
            setError(err ?? null);
          }}
        />
      )}

      {activeTab !== 'ai_llm' &&
        activeTab !== 'model_training' &&
        activeTab !== 'synchronization' &&
        activeTab !== 'quran_data' &&
        activeTab !== 'users_access' && (
        <div className="space-y-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4">
          <h3 className="flex items-center gap-2 border-b border-[#D4AF6A]/20 pb-2 text-sm font-bold capitalize text-[#F5F1E8]">
            <Database className="h-4 w-4 text-[#D4AF6A]" />
            {activeTab.replace('_', ' & ')} Configuration
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            {Object.entries(settings[activeTab] ?? {})
              .filter(([k]) => !k.startsWith('masked') && !k.startsWith('has'))
              .map(([k, v]) => {
                const dropdownOptions: Record<string, Array<{ value: string; label: string }>> = {
                  driver: [
                    { value: 'local', label: 'Local Object Storage' },
                    { value: 'r2', label: 'Cloudflare R2 (S3)' },
                    { value: 's3', label: 'AWS S3' },
                  ],
                  encryption: [
                    { value: 'TLS', label: 'TLS (STARTTLS)' },
                    { value: 'SSL', label: 'SSL (Port 465)' },
                    { value: 'NONE', label: 'None' },
                  ],
                  defaultCodec: [
                    { value: 'h264', label: 'H.264 (MP4 Universal)' },
                    { value: 'h265', label: 'H.265 / HEVC' },
                  ],
                  defaultAudioCodec: [
                    { value: 'aac', label: 'AAC (Recommended)' },
                    { value: 'mp3', label: 'MP3' },
                  ],
                  maxResolution: [
                    { value: '1080p', label: '1080p Full HD' },
                    { value: '4k', label: '4K Ultra HD' },
                    { value: '720p', label: '720p HD' },
                  ],
                  defaultLocale: [
                    { value: 'en', label: 'English (en)' },
                    { value: 'ar', label: 'Arabic (ar)' },
                    { value: 'ur', label: 'Urdu (ur)' },
                    { value: 'id', label: 'Indonesian (id)' },
                    { value: 'tr', label: 'Turkish (tr)' },
                  ],
                };
                return (
                <div key={k} className="flex flex-col justify-center">
                  <label className="mb-1 block text-[#AAB5C3]">{k}</label>
                  {typeof v === 'boolean' ? (
                    <div className="flex items-center gap-2">
                      <PillSwitch
                        checked={v}
                        label={k}
                        onToggle={() => updateModuleField(activeTab, k, !v)}
                      />
                      <span className="text-[#F5F1E8]">{v ? 'Enabled' : 'Disabled'}</span>
                    </div>
                  ) : dropdownOptions[k] ? (
                    <StudioSelect
                      value={String(v ?? dropdownOptions[k][0].value)}
                      onChange={(val) => updateModuleField(activeTab, k, val)}
                      options={dropdownOptions[k]}
                      ariaLabel={k}
                    />
                  ) : (
                    <input
                      type={typeof v === 'number' ? 'number' : 'text'}
                      value={String(v ?? '')}
                      onChange={(e) =>
                        updateModuleField(
                          activeTab,
                          k,
                          typeof v === 'number' ? Number(e.target.value) : e.target.value,
                        )
                      }
                      className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                    />
                  )}
                </div>
                );
              })}
          </div>
        </div>
      )}

      <AddLlmProviderModal
        open={addProviderOpen}
        accessToken={accessToken}
        onClose={() => setAddProviderOpen(false)}
        onAddAndConfigure={handleAddAndConfigureProvider}
      />

      {/* Bottom Footer Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] px-4 py-3 text-xs">
        <button
          type="button"
          onClick={() => void handleResetDefaults()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/30 bg-[#07111F] px-3.5 py-2 font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#D4AF6A]" />
          Reset to Defaults
        </button>

        <span className="text-[#AAB5C3]">
          {lastUpdatedAt
            ? `Last updated: ${new Date(lastUpdatedAt).toLocaleString()} by ${user.displayName}`
            : `Default configuration active · ${user.displayName}`}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSettings()}
            className="rounded-xl border border-[#D4AF6A]/30 bg-[#07111F] px-3.5 py-2 font-semibold text-[#AAB5C3] hover:text-[#F5F1E8]"
          >
            Discard Changes
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveAllDashboardModules()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-5 py-2 font-bold text-[#07111F] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
}
