import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  Crown,
  Database,
  Film,
  HardDrive,
  Lock,
  Mail,
  Play,
  RotateCcw,
  Save,
  Send,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import type { UserProfile } from '@quran-reels/shared-types';
import { api, ApiError } from '../../services/api.ts';
import { StudioSelect } from './StudioSelect.tsx';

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

export function SystemSettingsPanel({ user, accessToken }: SystemSettingsPanelProps) {
  const isAdmin = user.roles.includes('admin');
  const [activeTab, setActiveTab] = useState<SettingsTab>('ai_llm');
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
        <h2 className="font-display text-lg font-bold text-[#F5F1E8]">
          Admin Access Required
        </h2>
        <p className="mt-1 text-xs text-[#AAB5C3]">
          System Settings (AI &amp; LLM providers, model training, synchronization thresholds, SMTP, and security) are restricted to administrator accounts via backend RBAC.
        </p>
      </section>
    );
  }

  if (loading || !settings) {
    return (
      <div className="h-72 animate-pulse rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C]" />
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

  async function handleSaveActiveModule() {
    if (!settings) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const secrets: Record<string, string> = {};
      if (activeTab === 'ai_llm') {
        Object.assign(secrets, secretInputs);
      } else if (activeTab === 'smtp' && smtpPasswordInput.trim()) {
        secrets.password = smtpPasswordInput.trim();
      }
      await api.saveAdminSettingsModule(accessToken, activeTab, settings[activeTab] ?? {}, secrets);
      setSecretInputs({});
      setSmtpPasswordInput('');
      await loadSettings();
      setMessage(`Saved ${activeTab.replace('_', ' ')} settings securely.`);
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
      setMessage('Started AI alignment model training job.');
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

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF6A]/35 bg-[#101C2C] p-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F5F1E8]">System Settings</h2>
          <p className="text-xs text-[#AAB5C3]">
            Configure AI models, synchronization, training, SMTP, storage, rendering, and security.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF6A]/50 bg-[#D4AF6A]/15 px-3 py-1 text-xs font-bold text-[#D4AF6A]">
          <Crown className="h-3.5 w-3.5" />
          Admin Only
        </span>
      </div>

      {/* 10 Module Tabs */}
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
                  ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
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
        <div className="rounded-xl border border-[#0D806A]/50 bg-[#0D806A]/15 p-3 text-xs text-[#7ee8d2]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Module Body */}
      {activeTab === 'ai_llm' && (
        <div className="space-y-4 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4">
          <div className="flex items-center justify-between border-b border-[#D4AF6A]/20 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#F5F1E8]">LLM Providers &amp; Models</h3>
              <p className="text-[11px] text-[#AAB5C3]">
                Configure encrypted API keys, active models, and LLM-assisted Quran verse mapping.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(aiLlm.llmAssistedMapping)}
              onClick={() => updateModuleField('ai_llm', 'llmAssistedMapping', !aiLlm.llmAssistedMapping)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                aiLlm.llmAssistedMapping
                  ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#7ee8d2]'
                  : 'border-[#D4AF6A]/25 bg-[#07111F] text-[#AAB5C3]'
              }`}
            >
              LLM Sync Assist: {aiLlm.llmAssistedMapping ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {providers.map((p, idx) => {
              const pid = String(p.id);
              const isActive = Boolean(p.active);
              return (
                <div
                  key={pid}
                  className={`space-y-2.5 rounded-xl border p-3 ${
                    isActive
                      ? 'border-[#0D806A]/65 bg-[#07111F]'
                      : 'border-[#D4AF6A]/20 bg-[#07111F]/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#F5F1E8]">{String(p.name)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = providers.map((item, i) =>
                          i === idx ? { ...item, active: !item.active } : item,
                        );
                        updateModuleField('ai_llm', 'providers', next);
                      }}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? 'bg-[#0D806A]/30 text-[#7ee8d2]'
                          : 'bg-[#101C2C] text-[#AAB5C3]'
                      }`}
                    >
                      {isActive ? 'Active' : 'Inactive'}
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] text-[#AAB5C3]">Model</label>
                    <input
                      type="text"
                      value={String(p.model ?? '')}
                      onChange={(e) => {
                        const next = providers.map((item, i) =>
                          i === idx ? { ...item, model: e.target.value } : item,
                        );
                        updateModuleField('ai_llm', 'providers', next);
                      }}
                      className="w-full rounded-lg border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-1 text-[11px] text-[#F5F1E8]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] text-[#AAB5C3]">
                      API Key {p.hasApiKey ? `(${String(p.maskedKey)})` : '(Not set)'}
                    </label>
                    <input
                      type="password"
                      placeholder={p.hasApiKey ? 'Enter new key to rotate...' : 'sk-...'}
                      value={secretInputs[pid] ?? ''}
                      onChange={(e) =>
                        setSecretInputs((prev) => ({ ...prev, [pid]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#D4AF6A]/25 bg-[#101C2C] px-2.5 py-1 text-[11px] text-[#F5F1E8]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'model_training' && (
        <div className="space-y-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF6A]/20 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#F5F1E8]">AI Model Training &amp; Evaluation</h3>
              <p className="text-[11px] text-[#AAB5C3]">
                Manage verified Quran alignment datasets, training runs, and accuracy history.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleStartTraining()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-4 py-2 text-xs font-bold text-[#07111F]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Start Training
            </button>
          </div>

          <div className="space-y-2">
            {trainingJobs.length === 0 ? (
              <p className="text-xs text-[#AAB5C3]">
                No training jobs recorded yet. Click Start Training to queue a dataset evaluation run.
              </p>
            ) : (
              trainingJobs.map((j) => (
                <div
                  key={j.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F5F1E8]">
                      {j.modelName} ({j.versionLabel})
                    </p>
                    <p className="text-[10px] text-[#AAB5C3]">Dataset: {j.datasetName}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[#0D806A]/20 px-2 py-0.5 text-[10px] font-bold capitalize text-[#7ee8d2]">
                      {j.status} ({j.progressPct}%)
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'synchronization' && (
        <div className="space-y-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4">
          <h3 className="border-b border-[#D4AF6A]/20 pb-2 text-sm font-bold text-[#F5F1E8]">
            Exact Matching &amp; Synchronization
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#AAB5C3]">Synchronization Engine</label>
              <StudioSelect
                value={String(syncCfg.engine ?? 'ai_forced_alignment')}
                onChange={(val) => updateModuleField('synchronization', 'engine', val)}
                options={[
                  { value: 'ai_forced_alignment', label: 'AI Forced Alignment (Recommended)' },
                  { value: 'energy_weighted', label: 'Energy-Weighted Aligner' },
                ]}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#AAB5C3]">
                Min. Confidence Threshold ({String(syncCfg.minConfidencePct ?? 95)}%)
              </label>
              <input
                type="range"
                min={70}
                max={99}
                value={Number(syncCfg.minConfidencePct ?? 95)}
                onChange={(e) =>
                  updateModuleField('synchronization', 'minConfidencePct', Number(e.target.value))
                }
                className="h-2 w-full accent-[#0D806A]"
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'smtp' && (
        <div className="space-y-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF6A]/20 pb-2">
            <h3 className="text-sm font-bold text-[#F5F1E8]">SMTP Email Configuration</h3>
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
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block text-[#AAB5C3]">SMTP Host</label>
              <input
                type="text"
                value={String(smtpCfg.host ?? '')}
                onChange={(e) => updateModuleField('smtp', 'host', e.target.value)}
                className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[#AAB5C3]">Port</label>
              <input
                type="number"
                value={Number(smtpCfg.port ?? 587)}
                onChange={(e) => updateModuleField('smtp', 'port', Number(e.target.value))}
                className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[#AAB5C3]">
                Password {smtpCfg.hasPassword ? `(${String(smtpCfg.maskedPassword)})` : ''}
              </label>
              <input
                type="password"
                value={smtpPasswordInput}
                onChange={(e) => setSmtpPasswordInput(e.target.value)}
                placeholder="Enter SMTP password"
                className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
              />
            </div>
          </div>

          {smtpLogs.length > 0 && (
            <div className="space-y-1 pt-2">
              <p className="text-[11px] font-semibold text-[#AAB5C3]">Recent Delivery Logs</p>
              {smtpLogs.slice(0, 4).map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-lg border border-[#D4AF6A]/15 bg-[#07111F] px-2.5 py-1.5 text-[11px]"
                >
                  <span>
                    {l.recipientEmail} — {l.subject}
                  </span>
                  <span className={l.status === 'sent' ? 'text-[#7ee8d2]' : 'text-rose-300'}>
                    {l.status} {l.errorMessage ? `(${l.errorMessage})` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(['quran_data', 'storage_media', 'rendering', 'security', 'users_access', 'general'] as const).includes(
        activeTab as 'quran_data',
      ) && (
        <div className="space-y-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4">
          <h3 className="flex items-center gap-2 border-b border-[#D4AF6A]/20 pb-2 text-sm font-bold capitalize text-[#F5F1E8]">
            <Database className="h-4 w-4 text-[#D4AF6A]" />
            {activeTab.replace('_', ' & ')} Configuration
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            {Object.entries(settings[activeTab] ?? {}).map(([k, v]) => (
              <div key={k}>
                <label className="mb-1 block text-[#AAB5C3]">{k}</label>
                {typeof v === 'boolean' ? (
                  <button
                    type="button"
                    onClick={() => updateModuleField(activeTab, k, !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-semibold ${
                      v
                        ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#7ee8d2]'
                        : 'border-[#D4AF6A]/25 bg-[#07111F] text-[#AAB5C3]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {v ? 'Enabled' : 'Disabled'}
                  </button>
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
            ))}
          </div>
        </div>
      )}

      {/* Footer Action Bar */}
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
            ? `Last updated: ${new Date(lastUpdatedAt).toLocaleString()}`
            : 'Default configuration active'}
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
            onClick={() => void handleSaveActiveModule()}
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
