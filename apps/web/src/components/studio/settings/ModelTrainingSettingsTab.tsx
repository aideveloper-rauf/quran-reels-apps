import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  FileUp,
  History,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../../../services/api.ts';
import { StudioSelect } from '../StudioSelect.tsx';

interface TrainingJob {
  id: string;
  datasetName: string;
  modelName: string;
  versionLabel: string;
  status: string;
  accuracyPct: number | null;
  progressPct: number;
  createdAt: string;
}

interface ModelTrainingSettingsTabProps {
  accessToken: string;
  modelTraining: Record<string, unknown>;
  trainingJobs: TrainingJob[];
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

export function ModelTrainingSettingsTab({
  accessToken,
  modelTraining,
  trainingJobs,
  onUpdateModelTraining,
  onRefreshSettings,
  onNotify,
}: ModelTrainingSettingsTabProps) {
  const [datasets, setDatasets] = useState<
    Array<{ id: string; name: string; format: string; sampleCount: number; surahCoverage: string; status: string }>
  >([]);
  const [newDatasetName, setNewDatasetName] = useState('quran-studio-verified-v2');
  const [datasetFormat, setDatasetFormat] = useState<'studio_revisions' | 'json' | 'jsonl' | 'csv'>('json');
  const [datasetFile, setDatasetFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [promotingId, setPromotingId] = useState<string | null>(null);

  const loadDatasets = async () => {
    try {
      const res = await api.getAdminTrainingDatasets(accessToken);
      setDatasets(res.datasets);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadDatasets();
  }, [accessToken]);

  const trainingConfig = (modelTraining.trainingConfig as Record<string, unknown> | undefined) ?? {
    baseModel: 'Quran Phoneme Aligner v2',
    epochs: 10,
    batchSize: 32,
    learningRate: '0.0003',
    validationSplitPct: 15,
  };

  const rules = (modelTraining.rulesAndBoundaries as Record<string, unknown> | undefined) ?? {
    lockCanonicalArabicText: true,
    strictDiacriticMatching: true,
    maxWordDriftMs: 250,
    minConfidenceToApprove: 90,
    customInstructions: '',
  };

  const handleImportDataset = async () => {
    setImporting(true);
    onNotify(null, null);
    try {
      let contentBase64: string | undefined;
      if (datasetFormat !== 'studio_revisions') {
        if (!datasetFile) {
          onNotify(null, 'Please choose a .jsonl or .csv dataset file.');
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
      await loadDatasets();
      onUpdateModelTraining({ activeDataset: created.name });
      onNotify(`Dataset "${created.name}" imported (${created.sampleCount} samples).`);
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
      const res = await api.startAdminTrainingJob(
        accessToken,
        String(trainingConfig.baseModel ?? 'Quran Phoneme Aligner v2'),
        String(modelTraining.activeDataset ?? 'quran-hafs-verified-v1'),
        trainingConfig,
        rules,
      );
      onNotify(`Training job ${res.versionLabel ?? ''} started. Evaluating alignment metrics...`);
      await onRefreshSettings();
      setTimeout(() => {
        void onRefreshSettings();
      }, 2200);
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
      onNotify(`Promoted ${res.activeModelVersion} as active alignment model.`);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Failed to promote model.');
    } finally {
      setPromotingId(null);
    }
  };

  const datasetOptions = [
    { value: 'quran-hafs-verified-v1', label: 'quran-hafs-verified-v1 (Built-in)' },
    ...datasets
      .filter((d) => d.name !== 'quran-hafs-verified-v1')
      .map((d) => ({ value: d.name, label: `${d.name} (${d.sampleCount} samples)` })),
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Dataset Import */}
        <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
          <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5">
            <Database className="h-4 w-4 text-[#D4AF6A]" />
            <div>
              <h3 className="text-sm font-semibold text-[#F5F1E8]">1. Training Dataset Import</h3>
              <p className="text-[11px] text-[#AAB5C3]">
                Import JSONL/CSV alignment datasets or snapshot verified Studio word timings.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-[#AAB5C3]">Dataset Name</label>
                <input
                  type="text"
                  value={newDatasetName}
                  onChange={(e) => setNewDatasetName(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#AAB5C3]">Source Format</label>
                <StudioSelect
                  value={datasetFormat}
                  onChange={(v) => setDatasetFormat(v as 'studio_revisions' | 'json' | 'jsonl' | 'csv')}
                  options={[
                    { value: 'json', label: 'JSON Quran / Dataset (.json)' },
                    { value: 'jsonl', label: 'JSONL Alignment File (.jsonl)' },
                    { value: 'csv', label: 'CSV Timing File (.csv)' },
                    { value: 'studio_revisions', label: 'Verified Studio Alignments (MySQL)' },
                  ]}
                  ariaLabel="Dataset Format"
                />
              </div>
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
              {importing ? 'Importing...' : 'Import & Validate Dataset'}
            </button>

            {datasets.length > 0 && (
              <div className="max-h-36 overflow-y-auto rounded-lg border border-white/10 bg-[#07111F] p-2">
                {datasets.map((d) => (
                  <div key={d.id} className="flex items-center justify-between border-b border-white/5 px-2 py-1.5 text-[11px] last:border-b-0">
                    <span className="font-medium text-[#F5F1E8]">{d.name}</span>
                    <span className="text-[#AAB5C3]">
                      {d.format} • {d.sampleCount} samples
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Training Configuration */}
        <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#D4AF6A]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F5F1E8]">2. Training Configuration</h3>
                <p className="text-[11px] text-[#AAB5C3]">
                  Active Model: <span className="text-[#D4AF6A]">{String(modelTraining.activeModelVersion ?? 'Quran Alignment v2.1')}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={starting}
              onClick={() => void handleStartTraining()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF6A] px-3.5 py-1.5 text-xs font-semibold text-[#07111F] hover:bg-[#e1be7c] disabled:opacity-50"
            >
              {starting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {starting ? 'Starting...' : 'Start Training'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Active Dataset</label>
              <StudioSelect
                value={String(modelTraining.activeDataset ?? 'quran-hafs-verified-v1')}
                onChange={(v) => onUpdateModelTraining({ activeDataset: v })}
                options={datasetOptions}
                ariaLabel="Active Dataset"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Base Model Architecture</label>
              <StudioSelect
                value={String(trainingConfig.baseModel ?? 'Quran Phoneme Aligner v2')}
                onChange={(v) =>
                  onUpdateModelTraining({ trainingConfig: { ...trainingConfig, baseModel: v } })
                }
                options={[
                  { value: 'Quran Phoneme Aligner v2', label: 'Quran Phoneme Aligner v2' },
                  { value: 'Whisper-Large-v3-Arabic', label: 'Whisper-Large-v3-Arabic' },
                  { value: 'Wav2Vec2-Quran-Base', label: 'Wav2Vec2-Quran-Base' },
                ]}
                ariaLabel="Base Model Architecture"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Epochs</label>
              <input
                type="number"
                value={Number(trainingConfig.epochs ?? 10)}
                onChange={(e) =>
                  onUpdateModelTraining({
                    trainingConfig: { ...trainingConfig, epochs: Math.max(1, Number(e.target.value) || 10) },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Learning Rate</label>
              <input
                type="text"
                value={String(trainingConfig.learningRate ?? '0.0003')}
                onChange={(e) =>
                  onUpdateModelTraining({
                    trainingConfig: { ...trainingConfig, learningRate: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 font-mono text-xs text-[#F5F1E8]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Rules, Boundaries & Instructions */}
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
        <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5">
          <ShieldCheck className="h-4 w-4 text-[#0D806A]" />
          <div>
            <h3 className="text-sm font-semibold text-[#F5F1E8]">3. Instructions, Rules & Quran Integrity Boundaries</h3>
            <p className="text-[11px] text-[#AAB5C3]">
              Hard constraints enforced during training, evaluation, and live forced alignment.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#07111F] px-3.5 py-2.5">
              <div>
                <p className="text-xs font-medium text-[#F5F1E8]">Lock Canonical Arabic Text (Immutable)</p>
                <p className="text-[10px] text-[#AAB5C3]">Zero tolerance for word substitution or rewriting.</p>
              </div>
              <span className="rounded-full bg-[#0D806A]/25 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                Always Enforced
              </span>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#07111F] p-3">
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#AAB5C3]">Max Allowed Word Drift (ms)</span>
                <span className="font-mono text-[#D4AF6A]">{Number(rules.maxWordDriftMs ?? 250)}ms</span>
              </div>
              <input
                type="range"
                min={50}
                max={600}
                step={25}
                value={Number(rules.maxWordDriftMs ?? 250)}
                onChange={(e) =>
                  onUpdateModelTraining({
                    rulesAndBoundaries: { ...rules, maxWordDriftMs: Number(e.target.value) },
                  })
                }
                className="w-full accent-[#0D806A]"
              />
            </div>

            <div className="rounded-lg border border-white/10 bg-[#07111F] p-3">
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#AAB5C3]">Min Confidence to Auto-Approve</span>
                <span className="font-mono text-[#D4AF6A]">{Number(rules.minConfidenceToApprove ?? 90)}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={99}
                value={Number(rules.minConfidenceToApprove ?? 90)}
                onChange={(e) =>
                  onUpdateModelTraining({
                    rulesAndBoundaries: { ...rules, minConfidenceToApprove: Number(e.target.value) },
                  })
                }
                className="w-full accent-[#0D806A]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">
              Alignment Rules & Custom Model Instructions
            </label>
            <textarea
              rows={7}
              value={String(rules.customInstructions ?? '')}
              onChange={(e) =>
                onUpdateModelTraining({
                  rulesAndBoundaries: { ...rules, customInstructions: e.target.value },
                })
              }
              className="w-full rounded-lg border border-white/15 bg-[#07111F] p-3 text-xs leading-relaxed text-[#F5F1E8] outline-none focus:border-[#D4AF6A]/60"
            />
          </div>
        </div>
      </div>

      {/* Training Jobs & History */}
      <div className="rounded-xl border border-white/10 bg-[#0A1626] p-5">
        <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5">
          <History className="h-4 w-4 text-[#D4AF6A]" />
          <h3 className="text-sm font-semibold text-[#F5F1E8]">4. Training Jobs & Evaluation History</h3>
        </div>

        <div className="space-y-2">
          {trainingJobs.length === 0 ? (
            <p className="text-xs text-[#AAB5C3]">No training jobs recorded yet. Click "Start Training" above to run an evaluation pass.</p>
          ) : (
            trainingJobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#07111F] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-[#F5F1E8]">
                    {job.modelName} <span className="font-mono text-[#D4AF6A]">{job.versionLabel}</span>
                  </p>
                  <p className="text-[11px] text-[#AAB5C3]">Dataset: {job.datasetName}</p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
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
                    {job.accuracyPct !== null ? `${job.accuracyPct}% acc` : `${job.progressPct}%`}
                  </span>
                  {job.status === 'trained' && (
                    <button
                      type="button"
                      disabled={promotingId === job.id}
                      onClick={() => void handlePromote(job.id)}
                      className="inline-flex items-center gap-1 rounded border border-[#D4AF6A]/40 px-2.5 py-1 text-[11px] text-[#D4AF6A] hover:bg-[#D4AF6A]/10"
                    >
                      {promotingId === job.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      Promote
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
