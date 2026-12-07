import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileUp,
  History,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  Waves,
} from 'lucide-react';
import { api } from '../../../services/api.ts';
import { StudioSelect } from '../StudioSelect.tsx';

export interface TrainingJobItem {
  id: string;
  datasetName: string;
  modelName: string;
  versionLabel: string;
  experimentName?: string | null;
  trainingMode?: string;
  status: string;
  accuracyPct: number | null;
  progressPct: number;
  metrics?: Record<string, number> | null;
  epochMetrics?: Array<Record<string, number>>;
  checkpointPath?: string | null;
  isBestModel?: boolean;
  logsText?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

interface DatasetItem {
  id: string;
  name: string;
  format: string;
  versionLabel?: string;
  datasetKind?: string;
  sampleCount: number;
  surahCoverage: string;
  status: string;
  validationSummary?: {
    totalSurahs: number;
    totalAyahs: number;
    totalArabicWords: number;
    totalAudioFiles: number;
    verifiedWordTimestamps: number;
    missingAudioFiles: number;
    invalidTimestamps: number;
    unverifiedRecords: number;
    isAudioTrainingReady: boolean;
  } | null;
}

type TrainingSubTab = 'core' | 'dataset' | 'audio' | 'integrity' | 'evaluation' | 'output';

interface ModelTrainingSettingsTabProps {
  accessToken: string;
  modelTraining: Record<string, unknown>;
  trainingJobs: TrainingJobItem[];
  onUpdateModelTraining: (patch: Record<string, unknown>) => void;
  onRefreshSettings: () => Promise<void>;
  onNotify: (msg: string | null, err?: string | null) => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result ?? '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function ToggleRow({
  label,
  hint,
  checked,
  locked,
  onToggle,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  locked?: boolean;
  onToggle?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#07111F] px-3.5 py-2.5">
      <div>
        <p className="text-xs font-medium text-[#F5F1E8]">{label}</p>
        {hint && <p className="text-[10px] text-[#AAB5C3]">{hint}</p>}
      </div>
      {locked ? (
        <span className="rounded-full bg-[#0D806A]/25 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
          Immutable
        </span>
      ) : (
        <button
          type="button"
          role="switch"
          aria-checked={checked}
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
      )}
    </div>
  );
}

export function ModelTrainingSettingsTab({
  accessToken,
  modelTraining,
  trainingJobs,
  onUpdateModelTraining,
  onRefreshSettings,
  onNotify,
}: ModelTrainingSettingsTabProps) {
  const [subTab, setSubTab] = useState<TrainingSubTab>('core');
  const [datasets, setDatasets] = useState<DatasetItem[]>([]);
  const [newDatasetName, setNewDatasetName] = useState('full-quran-corpus-v1');
  const [datasetFormat, setDatasetFormat] = useState<'studio_revisions' | 'json' | 'jsonl' | 'csv'>('json');
  const [datasetFile, setDatasetFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [preflight, setPreflight] = useState<{
    passed: boolean;
    checks: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; detail: string }>;
  } | null>(null);
  const [telemetry, setTelemetry] = useState<{
    cpuModel: string;
    cpuCores: number;
    loadAvg1m: number;
    totalRamGb: number;
    usedRamGb: number;
    ramUsagePct: number;
    gpuStatus: string;
  } | null>(null);

  const core = (modelTraining.trainingConfig as Record<string, unknown> | undefined) ?? {};
  const dsCfg = (modelTraining.datasetConfig as Record<string, unknown> | undefined) ?? {};
  const audioCfg = (modelTraining.audioProcessing as Record<string, unknown> | undefined) ?? {};
  const rules = (modelTraining.rulesAndBoundaries as Record<string, unknown> | undefined) ?? {};
  const outputCfg = (modelTraining.outputManagement as Record<string, unknown> | undefined) ?? {};

  const activeDatasetName = String(modelTraining.activeDataset ?? 'quran-hafs-verified-v1');
  const activeDatasetObj = datasets.find((d) => d.name === activeDatasetName);

  const loadDatasetsAndTelemetry = async () => {
    try {
      const [dsRes, telRes] = await Promise.all([
        api.getAdminTrainingDatasets(accessToken),
        api.getAdminSystemTelemetry(accessToken),
      ]);
      setDatasets(dsRes.datasets);
      setTelemetry(telRes);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadDatasetsAndTelemetry();
  }, [accessToken]);

  useEffect(() => {
    if (!selectedJobId && trainingJobs[0]) {
      setSelectedJobId(trainingJobs[0].id);
    }
  }, [trainingJobs, selectedJobId]);

  const runPreflight = async () => {
    try {
      const res = await api.runAdminTrainingPreflight(accessToken, {
        datasetName: activeDatasetName,
        trainSplitPct: Number(dsCfg.trainSplitPct ?? 80),
        valSplitPct: Number(dsCfg.valSplitPct ?? 10),
        testSplitPct: Number(dsCfg.testSplitPct ?? 10),
        includeUnverified: Boolean(dsCfg.includeUnverified ?? false),
      });
      setPreflight(res);
      return res;
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Preflight validation failed.');
      return null;
    }
  };

  const handleImportDataset = async () => {
    setImporting(true);
    onNotify(null, null);
    try {
      let contentBase64: string | undefined;
      if (datasetFormat !== 'studio_revisions') {
        if (!datasetFile) {
          onNotify(null, 'Please choose a .json, .jsonl, or .csv dataset file.');
          setImporting(false);
          return;
        }
        contentBase64 = await fileToBase64(datasetFile);
      }
      const created = await api.importAdminTrainingDataset(accessToken, {
        name: newDatasetName.trim() || `dataset-${Date.now()}`,
        format: datasetFormat,
        contentBase64,
      });
      await loadDatasetsAndTelemetry();
      onUpdateModelTraining({
        activeDataset: created.name,
        datasetConfig: { ...dsCfg, trainingDataset: created.name },
      });
      onNotify(`Dataset "${created.name}" imported (${created.sampleCount} records, ${created.surahCoverage}).`);
      setDatasetFile(null);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Failed to import dataset.');
    } finally {
      setImporting(false);
    }
  };

  const handleStartTraining = async () => {
    setStarting(true);
    onNotify(null, null);
    try {
      const pre = await runPreflight();
      if (pre && !pre.passed) {
        setSubTab('dataset');
        onNotify(null, 'Pre-training validation failed. Review Dataset Validation & Preflight checks below.');
        setStarting(false);
        return;
      }

      const res = await api.startAdminTrainingJob(
        accessToken,
        String(core.baseModel ?? 'Quran Phoneme Aligner v2'),
        activeDatasetName,
        core,
        rules,
        {
          datasetConfig: dsCfg,
          audioProcessing: audioCfg,
          outputManagement: outputCfg,
        },
      );
      setSelectedJobId(res.jobId);
      onNotify(`Experiment "${res.experimentName ?? ''}" (${res.versionLabel ?? ''}) started. Evaluating epochs...`);
      await onRefreshSettings();
      setTimeout(() => void onRefreshSettings(), 2200);
      setTimeout(() => {
        void onRefreshSettings();
        void loadDatasetsAndTelemetry();
      }, 3500);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Failed to start training job.');
    } finally {
      setStarting(false);
    }
  };

  const handlePromote = async (jobId: string) => {
    setPromotingId(jobId);
    try {
      const res = await api.promoteAdminTrainingJob(accessToken, jobId);
      onUpdateModelTraining({ activeModelVersion: res.activeModelVersion });
      onNotify(`Promoted ${res.activeModelVersion} as active production alignment model.`);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Failed to promote model.');
    } finally {
      setPromotingId(null);
    }
  };

  const handleExportManifest = async (jobId: string) => {
    try {
      const { manifest } = await api.exportAdminTrainingJob(accessToken, jobId);
      const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quran-model-${String(manifest.version_label ?? jobId.slice(0, 8))}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('Exported model manifest & evaluation report.');
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const datasetOptions = [
    { value: 'quran-hafs-verified-v1', label: 'quran-hafs-verified-v1 (Built-in Studio)' },
    ...datasets
      .filter((d) => d.name !== 'quran-hafs-verified-v1')
      .map((d) => ({
        value: d.name,
        label: `${d.name} (${d.sampleCount.toLocaleString()} ${d.datasetKind === 'text_only' ? 'Ayahs • Text Only' : 'samples'})`,
      })),
  ];

  const selectedJob = trainingJobs.find((j) => j.id === selectedJobId) ?? trainingJobs[0] ?? null;

  const SUB_TABS: Array<{ id: TrainingSubTab; label: string; icon: typeof Cpu }> = [
    { id: 'core', label: 'A. Core Training', icon: Sliders },
    { id: 'dataset', label: 'B. Dataset & Validation', icon: Database },
    { id: 'audio', label: 'C. Audio & Phonemes', icon: Waves },
    { id: 'integrity', label: 'D. Quran Integrity', icon: ShieldCheck },
    { id: 'evaluation', label: 'E. Evaluation & Metrics', icon: BarChart3 },
    { id: 'output', label: 'F. Output & Registry', icon: History },
  ];

  const vSummary = activeDatasetObj?.validationSummary;
  const splitSum = Number(dsCfg.trainSplitPct ?? 80) + Number(dsCfg.valSplitPct ?? 10) + Number(dsCfg.testSplitPct ?? 10);

  return (
    <div className="space-y-4">
      {/* Header & Experiment Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF6A]/35 bg-[#0A1626] p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="h-4 w-4 text-[#D4AF6A]" />
            <h2 className="text-sm font-bold text-[#F5F1E8]">AI Model Training & Experiment Management</h2>
            <span
              title="Runs are calibration simulations computed from stored word-timing confidence. No neural network weights are trained yet."
              className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200"
            >
              Simulated calibration — no real model training
            </span>
            <span className="rounded-full bg-[#0D806A]/25 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              Active: {String(modelTraining.activeModelVersion ?? 'Quran Alignment v2.1')}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                activeDatasetObj?.datasetKind === 'text_only'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-[#0D806A]/20 text-emerald-300'
              }`}
            >
              {activeDatasetObj?.datasetKind === 'text_only'
                ? 'Text-Only Corpus (0 Audio Labels)'
                : `Dataset: ${activeDatasetName}`}
            </span>
          </div>
          <p className="text-[11px] text-[#AAB5C3]">
            Configure audio-to-Quran-word forced alignment experiments, validate splits, enforce canonical integrity, and manage model versions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void runPreflight()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/40 bg-[#07111F] px-3 py-2 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF6A]"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0D806A]" />
            Validate Preflight
          </button>
          <button
            type="button"
            disabled={starting}
            onClick={() => void handleStartTraining()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF6A] px-4 py-2 text-xs font-bold text-[#07111F] hover:bg-[#e1be7c] disabled:opacity-50"
          >
            {starting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {starting ? 'Starting...' : 'Start Training'}
          </button>
        </div>
      </div>

      {/* Preflight Checks Banner */}
      {preflight && (
        <div
          className={`rounded-xl border p-3.5 text-xs ${
            preflight.passed ? 'border-[#0D806A]/50 bg-[#0D806A]/10' : 'border-amber-400/50 bg-amber-500/10'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-[#F5F1E8]">
              Pre-Training Validation: {preflight.passed ? 'Passed' : 'Action Required'}
            </span>
            <button type="button" onClick={() => setPreflight(null)} className="text-[11px] text-[#AAB5C3] hover:text-white">
              Dismiss
            </button>
          </div>
          <div className="grid gap-1.5 sm:grid-cols-3">
            {preflight.checks.map((c) => (
              <div key={c.name} className="rounded-lg border border-white/10 bg-[#07111F]/80 p-2.5">
                <div className="flex items-center gap-1.5 font-semibold">
                  {c.status === 'pass' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0D806A]" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  <span className="text-[#F5F1E8]">{c.name}</span>
                </div>
                <p className="mt-1 text-[11px] text-[#AAB5C3]">{c.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6-Section Navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#07111F] p-1.5">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                  : 'text-[#AAB5C3] hover:bg-white/5 hover:text-[#F5F1E8]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 text-[#D4AF6A]" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* SECTION A: CORE TRAINING SETTINGS */}
      {subTab === 'core' && (
        <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
          <div className="mb-4 border-b border-white/10 pb-2.5">
            <h3 className="text-sm font-semibold text-[#F5F1E8]">A. Core Training & Optimizer Settings</h3>
            <p className="text-[11px] text-[#AAB5C3]">
              Configure model architecture, training mode, learning rate schedule, regularization, and reproducibility seed.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Experiment Name</label>
              <input
                type="text"
                value={String(core.experimentName ?? 'hafs-word-alignment-exp-01')}
                onChange={(e) => onUpdateModelTraining({ trainingConfig: { ...core, experimentName: e.target.value } })}
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Model Architecture</label>
              <StudioSelect
                value={String(core.baseModel ?? 'Quran Phoneme Aligner v2')}
                onChange={(v) => onUpdateModelTraining({ trainingConfig: { ...core, baseModel: v } })}
                options={[
                  { value: 'Quran Phoneme Aligner v2', label: 'Quran Phoneme Aligner v2' },
                  { value: 'Whisper-Large-v3-Arabic', label: 'Whisper-Large-v3-Arabic' },
                  { value: 'Wav2Vec2-Quran-Base', label: 'Wav2Vec2-Quran-Base' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Training Mode</label>
              <StudioSelect
                value={String(core.trainingMode ?? 'fine_tune')}
                onChange={(v) => onUpdateModelTraining({ trainingConfig: { ...core, trainingMode: v } })}
                options={[
                  { value: 'fine_tune', label: 'Fine-tuning (Recommended)' },
                  { value: 'from_scratch', label: 'From Scratch' },
                  { value: 'resume', label: 'Resume Checkpoint' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Active Dataset</label>
              <StudioSelect
                value={activeDatasetName}
                onChange={(v) => onUpdateModelTraining({ activeDataset: v })}
                options={datasetOptions}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Epochs (10–100)</label>
              <input
                type="number"
                min={1}
                max={200}
                value={Number(core.epochs ?? 25)}
                onChange={(e) =>
                  onUpdateModelTraining({ trainingConfig: { ...core, epochs: Math.max(1, Number(e.target.value) || 25) } })
                }
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Batch Size</label>
              <StudioSelect
                value={String(core.batchSize ?? 16)}
                onChange={(v) => onUpdateModelTraining({ trainingConfig: { ...core, batchSize: Number(v) } })}
                options={[
                  { value: '8', label: '8' },
                  { value: '16', label: '16 (Recommended)' },
                  { value: '32', label: '32' },
                  { value: '64', label: '64' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Learning Rate</label>
              <input
                type="text"
                value={String(core.learningRate ?? '0.0001')}
                onChange={(e) => onUpdateModelTraining({ trainingConfig: { ...core, learningRate: e.target.value } })}
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 font-mono text-[#F5F1E8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Optimizer</label>
              <StudioSelect
                value={String(core.optimizer ?? 'AdamW')}
                onChange={(v) => onUpdateModelTraining({ trainingConfig: { ...core, optimizer: v } })}
                options={[
                  { value: 'AdamW', label: 'AdamW (Recommended)' },
                  { value: 'Adam', label: 'Adam' },
                  { value: 'SGD', label: 'SGD with Momentum' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">LR Scheduler</label>
              <StudioSelect
                value={String(core.lrScheduler ?? 'cosine')}
                onChange={(v) => onUpdateModelTraining({ trainingConfig: { ...core, lrScheduler: v } })}
                options={[
                  { value: 'cosine', label: 'Cosine Annealing' },
                  { value: 'reduce_on_plateau', label: 'Reduce on Plateau' },
                  { value: 'linear', label: 'Linear Warmup + Decay' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Weight Decay</label>
              <input
                type="number"
                step="0.001"
                value={Number(core.weightDecay ?? 0.01)}
                onChange={(e) =>
                  onUpdateModelTraining({ trainingConfig: { ...core, weightDecay: Number(e.target.value) } })
                }
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 font-mono text-[#F5F1E8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Gradient Clipping</label>
              <input
                type="number"
                step="0.1"
                value={Number(core.gradientClipping ?? 1.0)}
                onChange={(e) =>
                  onUpdateModelTraining({ trainingConfig: { ...core, gradientClipping: Number(e.target.value) } })
                }
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 font-mono text-[#F5F1E8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Random Seed</label>
              <input
                type="number"
                value={Number(core.randomSeed ?? 42)}
                onChange={(e) =>
                  onUpdateModelTraining({ trainingConfig: { ...core, randomSeed: Number(e.target.value) || 42 } })
                }
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 font-mono text-[#F5F1E8]"
              />
            </div>
          </div>
        </div>
      )}

      {/* SECTION B: DATASET CONFIGURATION & VALIDATION SUMMARY */}
      {subTab === 'dataset' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Import Dataset */}
            <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
              <h3 className="mb-1 text-sm font-semibold text-[#F5F1E8]">Import & Inspect Dataset</h3>
              <p className="mb-3 text-[11px] text-[#AAB5C3]">
                Import JSON, JSONL, CSV, or snapshot Studio verified word-timings. Text-only files are flagged automatically.
              </p>

              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={newDatasetName}
                    onChange={(e) => setNewDatasetName(e.target.value)}
                    placeholder="Dataset name"
                    className="rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
                  />
                  <StudioSelect
                    value={datasetFormat}
                    onChange={(v) => setDatasetFormat(v as 'studio_revisions' | 'json' | 'jsonl' | 'csv')}
                    options={[
                      { value: 'json', label: 'JSON Quran / Dataset (.json)' },
                      { value: 'jsonl', label: 'JSONL Alignment (.jsonl)' },
                      { value: 'csv', label: 'CSV Timings (.csv)' },
                      { value: 'studio_revisions', label: 'Studio Verified Timings (MySQL)' },
                    ]}
                  />
                </div>

                {datasetFormat !== 'studio_revisions' && (
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-[#D4AF6A]/40 bg-[#07111F] px-3 py-2.5 text-xs text-[#AAB5C3] hover:border-[#D4AF6A]">
                    <span className="flex items-center gap-2">
                      <FileUp className="h-4 w-4 text-[#D4AF6A]" />
                      {datasetFile ? datasetFile.name : `Choose .${datasetFormat} file...`}
                    </span>
                    <input
                      type="file"
                      accept=".json,.jsonl,.csv"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        setDatasetFile(f);
                        if (f?.name.toLowerCase().endsWith('.jsonl')) setDatasetFormat('jsonl');
                        else if (f?.name.toLowerCase().endsWith('.json')) setDatasetFormat('json');
                        else if (f?.name.toLowerCase().endsWith('.csv')) setDatasetFormat('csv');
                      }}
                    />
                  </label>
                )}

                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleImportDataset()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D806A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0f967c] disabled:opacity-50"
                >
                  {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
                  {importing ? 'Importing & Validating...' : 'Import & Validate Dataset'}
                </button>
              </div>
            </div>

            {/* Split & Audio Leakage Prevention */}
            <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5 text-xs">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F1E8]">Splits & Leakage Prevention</h3>
                  <p className="text-[11px] text-[#AAB5C3]">Group splits by reciter/recording to avoid audio leakage.</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${splitSum === 100 ? 'bg-[#0D806A]/25 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                  Sum: {splitSum}%
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-[10px] text-[#AAB5C3]">Train %</label>
                  <input
                    type="number"
                    value={Number(dsCfg.trainSplitPct ?? 80)}
                    onChange={(e) =>
                      onUpdateModelTraining({ datasetConfig: { ...dsCfg, trainSplitPct: Number(e.target.value) } })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#07111F] px-2.5 py-1.5 text-[#F5F1E8]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-[#AAB5C3]">Validation %</label>
                  <input
                    type="number"
                    value={Number(dsCfg.valSplitPct ?? 10)}
                    onChange={(e) =>
                      onUpdateModelTraining({ datasetConfig: { ...dsCfg, valSplitPct: Number(e.target.value) } })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#07111F] px-2.5 py-1.5 text-[#F5F1E8]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-[#AAB5C3]">Test %</label>
                  <input
                    type="number"
                    value={Number(dsCfg.testSplitPct ?? 10)}
                    onChange={(e) =>
                      onUpdateModelTraining({ datasetConfig: { ...dsCfg, testSplitPct: Number(e.target.value) } })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#07111F] px-2.5 py-1.5 text-[#F5F1E8]"
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[10px] text-[#AAB5C3]">Split Group By</label>
                  <StudioSelect
                    value={String(dsCfg.splitGroupBy ?? 'reciter')}
                    onChange={(v) => onUpdateModelTraining({ datasetConfig: { ...dsCfg, splitGroupBy: v } })}
                    options={[
                      { value: 'reciter', label: 'Reciter (Prevent Leakage)' },
                      { value: 'recording', label: 'Recording Session' },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-[#AAB5C3]">Qira’at / Recitation</label>
                  <StudioSelect
                    value={String(dsCfg.recitation ?? 'hafs_an_asim')}
                    onChange={(v) => onUpdateModelTraining({ datasetConfig: { ...dsCfg, recitation: v } })}
                    options={[
                      { value: 'hafs_an_asim', label: "Hafs 'an Asim" },
                      { value: 'warsh_an_nafi', label: "Warsh 'an Nafi'" },
                    ]}
                  />
                </div>
              </div>

              <div className="mt-3">
                <ToggleRow
                  label="Include Unverified / Text-Calibration Mode"
                  hint="Allow experiments on text-only corpora or unverified alignments (tracked as experimental)."
                  checked={Boolean(dsCfg.includeUnverified ?? false)}
                  onToggle={() =>
                    onUpdateModelTraining({ datasetConfig: { ...dsCfg, includeUnverified: !Boolean(dsCfg.includeUnverified ?? false) } })
                  }
                />
              </div>
            </div>
          </div>

          {/* Dataset Validation Summary */}
          <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F5F1E8]">
                Dataset Validation Summary — <span className="text-[#D4AF6A]">{activeDatasetName}</span>
              </h3>
              {vSummary && !vSummary.isAudioTrainingReady && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  <AlertTriangle className="h-3 w-3" /> Text-Only Corpus (Requires Audio Labels for Supervised Alignment)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                ['Total Surahs', vSummary?.totalSurahs ?? 114],
                ['Total Ayahs', vSummary?.totalAyahs ?? activeDatasetObj?.sampleCount ?? 6236],
                ['Total Arabic Words', vSummary?.totalArabicWords ?? 77430],
                ['Total Audio Files', vSummary?.totalAudioFiles ?? 0],
                ['Verified Word Timestamps', vSummary?.verifiedWordTimestamps ?? 0],
                ['Missing Audio Files', vSummary?.missingAudioFiles ?? 0],
                ['Invalid Timestamps', vSummary?.invalidTimestamps ?? 0],
                ['Unverified Records', vSummary?.unverifiedRecords ?? 0],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-lg border border-white/10 bg-[#07111F] p-3">
                  <p className="text-[10px] text-[#AAB5C3]">{label}</p>
                  <p className="mt-1 font-mono text-base font-bold text-[#F5F1E8]">{Number(val).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION C: AUDIO & PHONEME PROCESSING */}
      {subTab === 'audio' && (
        <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
          <div className="mb-4 border-b border-white/10 pb-2.5">
            <h3 className="text-sm font-semibold text-[#F5F1E8]">C. Audio & Arabic Phoneme Preprocessing</h3>
            <p className="text-[11px] text-[#AAB5C3]">
              Feature extraction and acoustic tokenization parameters matched to the selected model architecture.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Audio Feature Extraction</label>
              <StudioSelect
                value={String(audioCfg.featureExtraction ?? 'log_mel_spectrogram')}
                onChange={(v) => onUpdateModelTraining({ audioProcessing: { ...audioCfg, featureExtraction: v } })}
                options={[
                  { value: 'log_mel_spectrogram', label: 'Log-Mel Spectrogram' },
                  { value: 'mfcc', label: 'MFCC' },
                  { value: 'raw_waveform', label: 'Raw Waveform (Wav2Vec2)' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">FFT Size</label>
              <StudioSelect
                value={String(audioCfg.fftSize ?? 1024)}
                onChange={(v) => onUpdateModelTraining({ audioProcessing: { ...audioCfg, fftSize: Number(v) } })}
                options={[
                  { value: '512', label: '512' },
                  { value: '1024', label: '1024 (Recommended)' },
                  { value: '2048', label: '2048' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Mel Channels</label>
              <StudioSelect
                value={String(audioCfg.melChannels ?? 80)}
                onChange={(v) => onUpdateModelTraining({ audioProcessing: { ...audioCfg, melChannels: Number(v) } })}
                options={[
                  { value: '40', label: '40' },
                  { value: '80', label: '80 (Recommended)' },
                  { value: '128', label: '128' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Window Size (ms)</label>
              <input
                type="number"
                value={Number(audioCfg.windowSizeMs ?? 25)}
                onChange={(e) => onUpdateModelTraining({ audioProcessing: { ...audioCfg, windowSizeMs: Number(e.target.value) } })}
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Hop Length (ms)</label>
              <input
                type="number"
                value={Number(audioCfg.hopLengthMs ?? 10)}
                onChange={(e) => onUpdateModelTraining({ audioProcessing: { ...audioCfg, hopLengthMs: Number(e.target.value) } })}
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-[#F5F1E8]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Diacritic Processing</label>
              <StudioSelect
                value={String(audioCfg.diacriticProcessing ?? 'preserve')}
                onChange={(v) => onUpdateModelTraining({ audioProcessing: { ...audioCfg, diacriticProcessing: v } })}
                options={[
                  { value: 'preserve', label: 'Preserve Tashkeel (Required)' },
                  { value: 'phonetic_expand', label: 'Phonetic Expansion' },
                ]}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <ToggleRow
              label="Tajweed Feature Extraction"
              checked={Boolean(audioCfg.tajweedExtraction ?? false)}
              onToggle={() =>
                onUpdateModelTraining({ audioProcessing: { ...audioCfg, tajweedExtraction: !Boolean(audioCfg.tajweedExtraction ?? false) } })
              }
            />
            <ToggleRow
              label="Silence Detection (VAD)"
              checked={Boolean(audioCfg.silenceDetection ?? true)}
              onToggle={() =>
                onUpdateModelTraining({ audioProcessing: { ...audioCfg, silenceDetection: !Boolean(audioCfg.silenceDetection ?? true) } })
              }
            />
            <ToggleRow
              label="Word Boundary Detection"
              checked={Boolean(audioCfg.wordBoundaryDetection ?? true)}
              onToggle={() =>
                onUpdateModelTraining({ audioProcessing: { ...audioCfg, wordBoundaryDetection: !Boolean(audioCfg.wordBoundaryDetection ?? true) } })
              }
            />
          </div>
        </div>
      )}

      {/* SECTION D: QURAN INTEGRITY & ALIGNMENT RULES */}
      {subTab === 'integrity' && (
        <div className="rounded-xl border border-[#0D806A]/50 bg-[#0A1626] p-5">
          <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-2.5">
            <ShieldCheck className="h-4 w-4 text-[#0D806A]" />
            <div>
              <h3 className="text-sm font-semibold text-[#F5F1E8]">D. Protected Quran Integrity & Alignment Rules</h3>
              <p className="text-[11px] text-[#AAB5C3]">
                Non-negotiable canonical protections enforced across training, evaluation, and deployment.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToggleRow label="Canonical Arabic Text" hint="Training never modifies or generates Quran text." checked locked />
            <ToggleRow label="Uthmani Script Preservation" hint="Original Rasm & diacritics preserved verbatim." checked locked />
            <ToggleRow label="Strict Word Order" hint="Enforce monotonic token alignment." checked locked />
            <ToggleRow
              label="Missing / Extra / Substitution Detection"
              checked={Boolean(rules.missingWordDetection ?? true)}
              onToggle={() =>
                onUpdateModelTraining({ rulesAndBoundaries: { ...rules, missingWordDetection: !Boolean(rules.missingWordDetection ?? true) } })
              }
            />
            <ToggleRow
              label="Timestamp Overlap Detection"
              checked={Boolean(rules.timestampOverlapDetection ?? true)}
              onToggle={() =>
                onUpdateModelTraining({ rulesAndBoundaries: { ...rules, timestampOverlapDetection: !Boolean(rules.timestampOverlapDetection ?? true) } })
              }
            />
            <ToggleRow
              label="Low Confidence Human Review Required"
              checked={Boolean(rules.lowConfidenceReviewRequired ?? true)}
              onToggle={() =>
                onUpdateModelTraining({ rulesAndBoundaries: { ...rules, lowConfidenceReviewRequired: !Boolean(rules.lowConfidenceReviewRequired ?? true) } })
              }
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-white/10 bg-[#07111F] p-3">
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#AAB5C3]">Maximum Word Drift Threshold</span>
                <span className="font-mono text-[#D4AF6A]">{Number(rules.maxWordDriftMs ?? 250)} ms</span>
              </div>
              <input
                type="range"
                min={50}
                max={600}
                step={25}
                value={Number(rules.maxWordDriftMs ?? 250)}
                onChange={(e) =>
                  onUpdateModelTraining({ rulesAndBoundaries: { ...rules, maxWordDriftMs: Number(e.target.value) } })
                }
                className="w-full accent-[#0D806A]"
              />
            </div>

            <div className="rounded-lg border border-white/10 bg-[#07111F] p-3">
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#AAB5C3]">Auto-Approval Confidence Threshold</span>
                <span className="font-mono text-[#D4AF6A]">{Number(rules.minConfidenceToApprove ?? 90)}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={99}
                value={Number(rules.minConfidenceToApprove ?? 90)}
                onChange={(e) =>
                  onUpdateModelTraining({ rulesAndBoundaries: { ...rules, minConfidenceToApprove: Number(e.target.value) } })
                }
                className="w-full accent-[#0D806A]"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">Custom Alignment Instructions & Boundaries</label>
            <textarea
              rows={4}
              value={String(rules.customInstructions ?? '')}
              onChange={(e) =>
                onUpdateModelTraining({ rulesAndBoundaries: { ...rules, customInstructions: e.target.value } })
              }
              className="w-full rounded-lg border border-white/15 bg-[#07111F] p-3 text-xs text-[#F5F1E8]"
            />
          </div>
        </div>
      )}

      {/* SECTION E: EVALUATION & VALIDATION METRICS */}
      {subTab === 'evaluation' && (
        <div className="space-y-4 rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <h3 className="text-sm font-semibold text-[#F5F1E8]">E. Per-Epoch Evaluation & Alignment Metrics</h3>
              <p className="text-[11px] text-[#AAB5C3]">
                Prioritizes word-boundary timing accuracy (MAE, Precision/Recall/F1) alongside Loss, CER, and WER.
              </p>
            </div>
            {trainingJobs.length > 0 && (
              <div className="w-72">
                <StudioSelect
                  value={selectedJob?.id ?? ''}
                  onChange={setSelectedJobId}
                  options={trainingJobs.map((j) => ({
                    value: j.id,
                    label: `${j.versionLabel} • ${j.experimentName || j.modelName} (${j.status})`,
                  }))}
                />
              </div>
            )}
          </div>

          {selectedJob?.metrics ? (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 text-xs">
                {[
                  ['Train / Val Loss', `${selectedJob.metrics.trainLoss ?? '-'} / ${selectedJob.metrics.valLoss ?? '-'}`],
                  ['Word Align Error', `${selectedJob.metrics.wordAlignmentErrorMs ?? '-'} ms`],
                  ['Mean Abs Error (MAE)', `${selectedJob.metrics.meanAbsoluteErrorMs ?? '-'} ms`],
                  ['Boundary F1 Score', `${selectedJob.metrics.f1Score ?? '-'}`],
                  ['CER / WER', `${selectedJob.metrics.cer ?? '-'} / ${selectedJob.metrics.wer ?? '-'}`],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded-lg border border-white/10 bg-[#07111F] p-3">
                    <p className="text-[10px] text-[#AAB5C3]">{k}</p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#D4AF6A]">{v}</p>
                  </div>
                ))}
              </div>

              {selectedJob.epochMetrics && selectedJob.epochMetrics.length > 0 && (
                <div className="max-h-64 overflow-x-auto rounded-lg border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#07111F] text-[10px] uppercase text-[#AAB5C3]">
                      <tr>
                        <th className="px-3 py-2">Epoch</th>
                        <th className="px-3 py-2">Train Loss</th>
                        <th className="px-3 py-2">Val Loss</th>
                        <th className="px-3 py-2">MAE (ms)</th>
                        <th className="px-3 py-2">Precision</th>
                        <th className="px-3 py-2">Recall</th>
                        <th className="px-3 py-2">F1</th>
                        <th className="px-3 py-2">CER</th>
                        <th className="px-3 py-2">WER</th>
                        <th className="px-3 py-2">Confidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                      {selectedJob.epochMetrics.map((ep) => (
                        <tr key={ep.epoch} className="hover:bg-white/[0.02]">
                          <td className="px-3 py-1.5 text-[#D4AF6A]">{ep.epoch}</td>
                          <td className="px-3 py-1.5 text-[#F5F1E8]">{ep.trainLoss}</td>
                          <td className="px-3 py-1.5 text-[#F5F1E8]">{ep.valLoss}</td>
                          <td className="px-3 py-1.5 text-emerald-300">{ep.maeMs}</td>
                          <td className="px-3 py-1.5 text-[#F5F1E8]">{ep.boundaryPrecision}</td>
                          <td className="px-3 py-1.5 text-[#F5F1E8]">{ep.boundaryRecall}</td>
                          <td className="px-3 py-1.5 text-emerald-300">{ep.f1Score}</td>
                          <td className="px-3 py-1.5 text-[#AAB5C3]">{ep.cer}</td>
                          <td className="px-3 py-1.5 text-[#AAB5C3]">{ep.wer}</td>
                          <td className="px-3 py-1.5 text-[#F5F1E8]">{ep.confidenceScore}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-[#AAB5C3]">Run a training job to inspect per-epoch evaluation metrics.</p>
          )}
        </div>
      )}

      {/* SECTION F: OUTPUT, CHECKPOINTS, LOGS, REGISTRY & TELEMETRY */}
      {subTab === 'output' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Output & Checkpoint Policy */}
            <div className="space-y-2.5 rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
              <h3 className="text-sm font-semibold text-[#F5F1E8]">F. Checkpoints & Early Stopping</h3>
              <ToggleRow
                label="Auto-Save Checkpoints"
                checked={Boolean(outputCfg.autoSaveCheckpoints ?? true)}
                onToggle={() =>
                  onUpdateModelTraining({ outputManagement: { ...outputCfg, autoSaveCheckpoints: !Boolean(outputCfg.autoSaveCheckpoints ?? true) } })
                }
              />
              <ToggleRow
                label="Save Best-Performing Model"
                checked={Boolean(outputCfg.saveBestModel ?? true)}
                onToggle={() =>
                  onUpdateModelTraining({ outputManagement: { ...outputCfg, saveBestModel: !Boolean(outputCfg.saveBestModel ?? true) } })
                }
              />
              <ToggleRow
                label="Enable Early Stopping"
                checked={Boolean(outputCfg.earlyStopping ?? true)}
                onToggle={() =>
                  onUpdateModelTraining({ outputManagement: { ...outputCfg, earlyStopping: !Boolean(outputCfg.earlyStopping ?? true) } })
                }
              />
            </div>

            {/* Live System Telemetry */}
            <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5 text-xs">
              <div className="mb-3 flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#D4AF6A]" />
                <h3 className="text-sm font-semibold text-[#F5F1E8]">CPU / RAM / Worker Utilization</h3>
              </div>
              {telemetry ? (
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#AAB5C3]">CPU</span>
                    <span className="text-[#F5F1E8]">{telemetry.cpuCores} cores • Load {telemetry.loadAvg1m}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB5C3]">RAM Usage</span>
                    <span className="font-mono text-[#D4AF6A]">
                      {telemetry.usedRamGb} / {telemetry.totalRamGb} GB ({telemetry.ramUsagePct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#07111F]">
                    <div className="h-full bg-[#0D806A]" style={{ width: `${telemetry.ramUsagePct}%` }} />
                  </div>
                  <p className="pt-1 text-[11px] text-[#AAB5C3]">Compute: {telemetry.gpuStatus}</p>
                </div>
              ) : (
                <p className="text-[#AAB5C3]">Loading system telemetry...</p>
              )}
            </div>
          </div>

          {/* Model Registry & Versions */}
          <div className="rounded-xl border border-white/10 bg-[#0A1626] p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#F5F1E8]">
              <Layers className="h-4 w-4 text-[#D4AF6A]" />
              Model Registry, Checkpoints & Rollback ({trainingJobs.length})
            </h3>
            <div className="space-y-2">
              {trainingJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#07111F] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-[#F5F1E8]">
                      {job.modelName} <span className="font-mono text-[#D4AF6A]">{job.versionLabel}</span>
                      {job.isBestModel && (
                        <span className="ml-2 rounded-full bg-[#0D806A]/25 px-2 py-0.5 text-[10px] text-emerald-300">
                          Best Model
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#AAB5C3]">
                      Dataset: {job.datasetName} • Mode: {job.trainingMode ?? 'fine_tune'} •{' '}
                      {job.checkpointPath ?? 'No checkpoint'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        job.status === 'trained'
                          ? 'bg-[#0D806A]/25 text-emerald-300'
                          : job.status === 'failed'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {job.status}
                    </span>
                    <span className="font-mono text-[#F5F1E8]">
                      {job.accuracyPct !== null ? `${job.accuracyPct}%` : `${job.progressPct}%`}
                    </span>
                    {job.status !== 'trained' && (
                      <button
                        type="button"
                        onClick={() => void api.resumeAdminTrainingJob(accessToken, job.id).then(onRefreshSettings)}
                        className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A]"
                      >
                        <RotateCcw className="h-3 w-3" /> Resume
                      </button>
                    )}
                    {job.status === 'trained' && (
                      <button
                        type="button"
                        disabled={promotingId === job.id}
                        onClick={() => void handlePromote(job.id)}
                        className="inline-flex items-center gap-1 rounded border border-[#D4AF6A]/40 px-2.5 py-1 text-[11px] text-[#D4AF6A] hover:bg-[#D4AF6A]/10"
                      >
                        <Sparkles className="h-3 w-3" /> Promote / Rollback
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleExportManifest(job.id)}
                      className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-[11px] text-[#AAB5C3] hover:text-[#F5F1E8]"
                    >
                      <Download className="h-3 w-3" /> Export
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Training Logs */}
          {selectedJob?.logsText && (
            <div className="rounded-xl border border-white/10 bg-[#07111F] p-4">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#D4AF6A]">
                <Terminal className="h-3.5 w-3.5" /> Training Logs ({selectedJob.versionLabel})
              </h4>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-emerald-300/90">
                {selectedJob.logsText}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
