# Quran Content Creator

## AI Model Training & Experiment Management --- Developer Implementation Specification

**Version:** 1.0\
**Target model:** Quran Alignment v2.1\
**Base architecture:** Quran Phoneme Aligner v2 (subject to verification
against the implemented model)

## 1. Purpose

Build a production-grade training management module for dataset
management, experiment configuration, asynchronous training jobs,
evaluation, model registration and controlled deployment.

The primary task is audio-to-Quran-word forced alignment: given a
recitation recording and the correct canonical Quran text, estimate each
word's start and end time. The system must expose uncertainty and review
status.

**Critical distinction:** a Quran text corpus is not, by itself, an
audio-alignment training dataset. Supervised alignment requires
accessible recitation audio and suitable word-boundary labels, or a
separately specified training method that derives alignments from audio
and validates them. Never invent timestamps or label synthetic timings
as verified.

## 2. Product principles

1.  Canonical Quran text is immutable. Store source, edition, script and
    version.
2.  Distinguish Ayah count, word-token count, audio-recording count and
    verified word-boundary count. Do not label 6,236 Ayahs as 6,236
    audio samples.
3.  Do not use estimated or generated timestamps as verified ground
    truth.
4.  Keep train, validation and test splits independent; avoid leakage
    across recordings, sessions and reciters.
5.  Alignment and Tajweed/pronunciation assessment are separate tasks
    with separate labels and evaluation.
6.  Pin dataset, model, code, configuration, random seed and runtime for
    reproducibility.
7.  Low-confidence and anomalous records require review.
8.  Fail closed on integrity, provenance, licensing or validation
    failures.

## 3. Information architecture

Recommended tabs:

  -----------------------------------------------------------------------
  Tab                                 Purpose
  ----------------------------------- -----------------------------------
  Overview                            Dataset readiness, active model,
                                      recent jobs and system health

  Dataset Management                  Import, version, inspect, validate
                                      and split datasets

  Training Configuration              Configure and launch experiments

  Audio Processing                    Preprocessing and feature
                                      extraction settings

  Quran Integrity                     Immutable text checks and review
                                      rules

  Evaluation & Metrics                Metrics, reports and experiment
                                      comparisons

  Training History                    Job queue, logs, checkpoints and
                                      status

  Model Registry                      Model versions, artifacts and
                                      approvals

  Deployment                          Staging, production promotion and
                                      rollback
  -----------------------------------------------------------------------

The first release may group these sections on one page, but preserve
logical separation in routing, permissions and backend services.

## 4. Training Configuration screen

### 4.1 Header and status

Display: - Page title: AI Model Training. - Active production model and
version. - Selected dataset and exact version. - Dataset readiness
state. - Current job state. - Start Training action, disabled until
preflight passes.

Replace generic errors with a safe actionable message, error code and
request/job ID. Keep detailed exceptions in protected server logs.

### 4.2 Training mode

  -----------------------------------------------------------------------
  Field             Type              Suggested         Validation
                                      default/options   
  ----------------- ----------------- ----------------- -----------------
  Training mode     Enum              Fine-tune, From   Resume requires
                                      scratch, Resume   compatible
                                                        checkpoint

  Base model        Selector          Quran Phoneme     Must be
                                      Aligner v2        registered and
                                                        compatible

  Target model name Text              Quran Alignment   Required

  Target version    Text              Next available    Must be unique

  Experiment name   Text              User entered      Required

  Description       Textarea          Optional          Length limit

  Random seed       Integer           42                Server-defined
                                                        range

  Deterministic     Boolean           Off unless        Record runtime
  mode                                supported         limitations
  -----------------------------------------------------------------------

### 4.3 Dataset selection and statistics

  ------------------------------------------------------------------------------
  Field                Type              Default             Validation
  -------------------- ----------------- ------------------- -------------------
  Dataset              Versioned         None                Must be validated
                       selector                              

  Dataset version      Selector          Latest approved     Pin exact version

  Training split       Selector          Train               Must not overlap
                                                             other splits

  Validation split     Selector          Validation          Required for
                                                             monitored training

  Test split           Selector          Test                Must not be used
                                                             for tuning

  Qira'ah/recitation   Multi-select      Dataset-supported   Must match
                                         values              annotations

  Script edition       Selector          Explicit source     Record source and
                                         edition             version

  Reciter filter       Multi-select      Compatible reciters Record selection

  Include unverified   Boolean           Off                 Experimental-only
  records                                                    warning and
                                                             separate tracking
  ------------------------------------------------------------------------------

Show: - Surahs represented / total. - Ayah records. - Arabic word
tokens. - Audio recordings and total duration. - Words with measured
start/end boundaries. - Human-verified boundaries. - Missing/invalid
audio assets. - Reciters, recitation categories and source licenses. -
Counts and duration for each data split.

The Ayah total and numbering convention must come from the selected text
edition; do not hard-code a universal count without source metadata.

### 4.4 Hyperparameters

These are candidate starting values, not universal optima. Confirm
compatibility with the actual model and runtime.

  ------------------------------------------------------------------------
  Field                      Candidate initial value Notes
  --------------------- ---------------------------- ---------------------
  Epochs                                          30 Configurable; early
                                                     stopping may end
                                                     earlier

  Batch size                                      16 Must fit device
                                                     memory

  Learning rate                               0.0001 Tune for architecture
                                                     and fine-tuning
                                                     strategy

  Optimizer                                    AdamW Expose only
                                                     implemented options

  Weight decay                                  0.01 Configurable

  Scheduler                                   Cosine Alternatives only if
                                                     implemented

  Gradient clipping                              1.0 Architecture
                                                     dependent

  Gradient accumulation                            1 Configurable

  Mixed precision                               Auto FP32/FP16/BF16 only
                                                     if supported

  Checkpoint interval                    Every epoch Record exact policy

  Early stopping                             Enabled Monitor validation
                                                     metric

  Patience                                         5 Non-improving
                                                     evaluations

  Minimum improvement                  Model-defined Document metric
                                                     direction
  ------------------------------------------------------------------------

Validate positive integer fields, finite numeric values and supported
optimizer/scheduler/precision combinations. Show resource estimates only
when the backend can calculate them; label estimates clearly.

### 4.5 Audio preprocessing

Only expose parameters supported by the selected model. Training and
inference must use a compatible preprocessing contract.

  -----------------------------------------------------------------------
  Field                               Requirement
  ----------------------------------- -----------------------------------
  Input format                        WAV/FLAC; others only if backend
                                      supports them

  Sample rate                         Model-defined; resample
                                      consistently

  Channels                            Explicit mono/stereo policy

  Normalization                       Optional and documented

  Silence handling                    Configurable; preserve original
                                      audio

  Feature extractor                   Model-defined, e.g. log-Mel if
                                      implemented

  Mel bins, FFT, hop, window          Read from model config; editable
                                      only if supported

  Segmentation                        Defined Ayah/phrase/recording
                                      policy

  Trimming                            Preserve source offsets and
                                      meaningful recitation

  Augmentation                        Optional, task-safe and
                                      reproducible
  -----------------------------------------------------------------------

An example such as 80 Mel bins, 25 ms window and 10 ms hop is only a
candidate. The actual model contract is authoritative.

### 4.6 Quran integrity and alignment rules

  -----------------------------------------------------------------------
  Rule                                Default
  ----------------------------------- -----------------------------------
  Canonical text immutable            Always enforced

  Source edition/version required     Block import if absent

  Preserve selected Uthmani text and  Always enforced
  diacritics                          

  Word order and Ayah reference       Strict

  Audio provenance and license        Required

  Timestamps measured from audio      Required for supervised labels

  Start/end validity                  `start_ms >= 0`,
                                      `end_ms > start_ms`

  Monotonicity                        Enforce annotation convention

  Overlap                             Reject unless annotation convention
                                      explicitly permits it

  Out-of-audio timestamps             Reject

  Missing/extra/substituted-word      Store as labels; never rewrite
  flags                               canonical text

  Low confidence                      Send to review

  Gold evaluation labels              Human verified
  -----------------------------------------------------------------------

A 250 ms drift threshold and 0.90 confidence threshold may be
configurable initial operational values, but must be calibrated on
representative validation data. They are not guarantees of Quranic
correctness.

### 4.7 Evaluation configuration

Required metrics: - Training and validation loss. - Word-boundary mean
absolute error (MAE), milliseconds. - Median and percentile boundary
error. - Percentage of boundaries within configured tolerances,
e.g. 50/100/250 ms. - Boundary precision, recall and F1 with documented
matching tolerance. - Alignment coverage: expected words with valid
predicted intervals. - Invalid, overlapping and out-of-range interval
rates. - Confidence calibration, if confidence is produced. - Breakdown
by Surah, Ayah, reciter and recording condition where sample sizes
support it.

CER/WER apply only if the model predicts text; they do not replace
alignment metrics. Tajweed/pronunciation metrics require a separate
task, expert-reviewed labels and separate evaluation.

### 4.8 Checkpoints and artifacts

-   Save checkpoints on configured intervals.
-   Save best checkpoint using a selected validation metric and
    guardrails.
-   Resume only from compatible checkpoints.
-   Store model weights, preprocessing config, phoneme/token inventory,
    evaluation report and logs.
-   Record checksum, size, format and storage location.
-   Pin dataset and code versions.
-   Never overwrite a registered model version.
-   Apply organization retention/deletion policy.

### 4.9 Start Training preflight

On Start Training, run server-side checks and show a confirmation
summary.

Block training if: 1. Dataset exists and exact version is pinned. 2.
Dataset validation passed. 3. Audio assets are accessible and licensed
for intended use. 4. Required alignment labels exist for the selected
training method. 5. Canonical text source, edition and script metadata
exist. 6. Train/validation/test splits exist and leakage checks pass. 7.
No critical timestamp or integrity errors remain. 8. Model supports the
selected task and configuration. 9. Runtime dependencies and compute
resources are available. 10. User has permission to train.

For text-only data, show: **"Training blocked: no eligible
audio-alignment labels. Import recitation audio and verified word
timestamps, or select a supported self-supervised/weakly supervised
workflow."**

## 5. Dataset import and record contract

### 5.1 Formats

-   JSON: structured dataset package.
-   JSONL: one record per line.
-   CSV: flat word-level rows with documented mapping and UTF-8
    encoding.
-   Audio: private object/media storage; records reference asset
    IDs/URIs, never embed audio bytes.

### 5.2 Recommended JSON record

``` json
{
  "record_id": "unique-record-id",
  "dataset_id": "dataset-id",
  "dataset_version": "1.0.0",
  "source": {
    "quran_text_source": "source-name",
    "text_edition": "edition-name",
    "text_version": "version",
    "script": "uthmani",
    "qiraah": "hafs_an_asim"
  },
  "reference": {
    "surah_number": 1,
    "ayah_number": 1,
    "canonical_ayah_text": "EXACT_CANONICAL_TEXT"
  },
  "audio": {
    "asset_id": "audio-asset-id",
    "uri": "storage://approved-bucket/path",
    "sha256": "hex-checksum",
    "reciter_id": "reciter-id",
    "duration_ms": 5000,
    "sample_rate_hz": 48000,
    "channels": 1,
    "license_id": "license-record-id"
  },
  "words": [
    {
      "word_index": 1,
      "canonical_token": "EXACT_TOKEN_FROM_SELECTED_TEXT",
      "start_ms": 120,
      "end_ms": 540,
      "alignment_confidence": 0.97,
      "label_source": "human_verified",
      "review_status": "approved",
      "pronunciation_annotation": "not_assessed"
    }
  ],
  "split": "train",
  "alignment_status": "human_verified",
  "training_eligible": true,
  "annotation": {
    "annotator_id": "reviewer-id",
    "reviewed_at": "ISO-8601 timestamp",
    "guideline_version": "alignment-guideline-1.0"
  }
}
```

**Schema example only:** the sample timings are illustrative and must
never be copied as real training labels.

### 5.3 CSV columns

Required:

`dataset_id,dataset_version,record_id,surah_number,ayah_number,word_index,canonical_token,audio_asset_id,start_ms,end_ms,reciter_id,qiraah,script,label_source,review_status,split`

Optional:

`alignment_confidence,annotator_id,reviewed_at,pronunciation_annotation,notes`

Import requirements: - UTF-8; preserve Arabic Unicode exactly. -
Validate timestamps and foreign keys. - Reject duplicate record/word
keys. - Provide row-numbered error reports. - Do not silently normalize
or repair canonical Arabic text.

## 6. Suggested database entities

Adapt to the existing database and tenant architecture.

### `training_datasets`

`id`, `name`, `description`, `status`, `source_metadata`,
`text_edition`, `script`, `qiraah`, `created_by`, `created_at`,
`updated_at`.

### `training_dataset_versions`

`id`, `dataset_id`, `version`, `manifest_uri`, `manifest_checksum`,
`record_count`, `ayah_count`, `word_count`, `audio_record_count`,
`verified_word_count`, `validation_report_uri`, `status`, `created_by`,
`created_at`. Unique (`dataset_id`, `version`).

### `quran_reference_records`

`id`, `dataset_version_id`, `surah_number`, `ayah_number`,
`canonical_text`, `text_source`, `text_edition`, `text_checksum`. Unique
key must respect selected edition and numbering.

### `audio_assets`

`id`, `storage_uri`, `sha256`, `duration_ms`, `sample_rate_hz`,
`channels`, `format`, `reciter_id`, `license_id`, `source_metadata`,
`created_at`.

### `word_alignment_annotations`

`id`, `reference_record_id`, `audio_asset_id`, `word_index`,
`canonical_token`, `start_ms`, `end_ms`, `confidence`, `label_source`,
`review_status`, `annotator_id`, `reviewed_at`, `guideline_version`,
`annotation_version`.

### `training_experiments`

`id`, `name`, `description`, `training_mode`, `base_model_version_id`,
`dataset_version_id`, `config_json`, `config_checksum`, `random_seed`,
`created_by`, `created_at`.

### `training_jobs`

`id`, `experiment_id`, `status`, `progress_percent`, `current_epoch`,
`total_epochs`, `started_at`, `finished_at`, `heartbeat_at`,
`worker_id`, `error_code`, `safe_error_message`, `log_uri`,
`created_at`.

### `training_metrics`

`id`, `job_id`, `epoch`, `step`, `metric_name`, `metric_value`, `split`,
`recorded_at`.

### `model_registry`

`id`, `model_name`, `version`, `architecture`, `artifact_uri`,
`artifact_checksum`, `preprocessing_config`, `dataset_version_id`,
`experiment_id`, `evaluation_report_uri`, `approval_status`,
`created_at`, `approved_by`, `approved_at`.

### `model_deployments`

`id`, `model_registry_id`, `environment`, `status`, `deployed_by`,
`deployed_at`, `rollback_from_deployment_id`.

### `audit_events`

Actor, action, entity, entity ID, timestamp, request ID and safe
before/after metadata for imports, validation, configuration, job
actions, approvals and deployments.

## 7. Proposed API contract

Adapt route prefix and naming to the existing backend.

  -------------------------------------------------------------------------------------------------
  Method                  Endpoint                                          Purpose
  ----------------------- ------------------------------------------------- -----------------------
  GET                     `/api/training/overview`                          Overview/readiness

  GET                     `/api/training/datasets`                          List datasets

  POST                    `/api/training/datasets/import`                   Start import

  GET                     `/api/training/datasets/{id}`                     Dataset details

  GET                     `/api/training/datasets/{id}/versions`            Dataset versions

  POST                    `/api/training/datasets/{id}/validate`            Validate version

  GET                     `/api/training/datasets/{id}/validation-report`   Validation report

  POST                    `/api/training/datasets/{id}/splits`              Create split manifest

  GET                     `/api/training/models`                            Compatible models

  GET                     `/api/training/config-schema`                     Backend-supported
                                                                            config/limits

  POST                    `/api/training/preflight`                         Validate proposed
                                                                            experiment

  POST                    `/api/training/experiments`                       Create experiment

  POST                    `/api/training/jobs`                              Queue training

  GET                     `/api/training/jobs`                              List jobs

  GET                     `/api/training/jobs/{id}`                         Job status

  GET                     `/api/training/jobs/{id}/metrics`                 Metrics

  GET                     `/api/training/jobs/{id}/logs`                    Authorized logs

  POST                    `/api/training/jobs/{id}/pause`                   Pause if supported

  POST                    `/api/training/jobs/{id}/resume`                  Resume compatible job

  POST                    `/api/training/jobs/{id}/cancel`                  Cancel job

  GET                     `/api/training/models/registry`                   Model registry

  POST                    `/api/training/models/{id}/approve`               Approve candidate

  POST                    `/api/training/deployments`                       Deploy approved model

  POST                    `/api/training/deployments/{id}/rollback`         Roll back
  -------------------------------------------------------------------------------------------------

### 7.1 Example preflight request

``` json
{
  "dataset_version_id": "uuid",
  "base_model": "quran-phoneme-aligner-v2",
  "training_mode": "fine_tune",
  "config": {
    "epochs": 30,
    "batch_size": 16,
    "learning_rate": 0.0001,
    "optimizer": "adamw",
    "weight_decay": 0.01,
    "scheduler": "cosine",
    "random_seed": 42
  }
}
```

### 7.2 Example preflight response

``` json
{
  "ready": false,
  "blocking_errors": [
    {
      "code": "AUDIO_ALIGNMENT_LABELS_MISSING",
      "message": "No eligible verified audio word-boundary annotations were found."
    }
  ],
  "warnings": [
    {
      "code": "TEXT_ONLY_DATASET",
      "message": "The dataset contains canonical Quran text but no eligible audio alignment labels."
    }
  ],
  "summary": {
    "ayah_records": 6236,
    "audio_records": 0,
    "verified_word_boundaries": 0,
    "training_eligible_records": 0
  }
}
```

Illustrative response only; populate counts from the selected dataset's
real validation report.

### 7.3 Example job response

``` json
{
  "job_id": "uuid",
  "status": "queued",
  "experiment_id": "uuid",
  "dataset_version_id": "uuid",
  "created_at": "ISO-8601 timestamp"
}
```

API requirements: - Validate server-side; never trust frontend-only
validation. - Use idempotency keys for imports/job creation where
appropriate. - Return stable machine-readable error codes. - Paginate
lists and logs. - Use WebSocket/SSE for live updates if supported,
otherwise polling with backoff. - Execute training asynchronously in
workers, not inside an HTTP request. - Enforce tenant scoping on every
query.

## 8. Job lifecycle and ML worker

Lifecycle:

`draft → preflight → queued → running → completed`

Additional transitions:

-   `running → pausing → paused → running`
-   `queued/running/paused → cancelled`
-   `running → failed`
-   `completed → evaluation → approved/rejected`
-   `approved → staged → production`

Validate every transition server-side and retain transition history.

Worker responsibilities: 1. Load pinned dataset manifest and
configuration. 2. Verify checksums and data access. 3. Load compatible
model and preprocessing contract. 4. Create train/validation data
loaders. 5. Train and emit metrics/heartbeat. 6. Evaluate at configured
intervals. 7. Save checkpoints and artifacts. 8. Generate final
evaluation report. 9. Register candidate model. 10. Mark complete or
failed with traceable reason.

A training loop ending is not sufficient for success; evaluation and
artifact integrity must also complete.

## 9. Frontend UX requirements

### Dataset readiness

Show pass/warning/fail for: - Canonical source and edition. - Surah/Ayah
coverage. - Audio availability and license metadata. - Word
timestamps. - Human review. - Split leakage checks. - Dataset checksum.

Failed items should open detailed validation results.

### Configuration UX

-   Group Basic and Advanced settings.
-   Explain hyperparameters with tooltips.
-   Load options/ranges from `/config-schema`.
-   Save presets and reset to model defaults.
-   Show effective configuration before submission.
-   Warn about out-of-range values; never silently change them.
-   Confirmation summary includes dataset version, model, mode, compute
    request and cost estimate only if known.

### Training monitor

Show job state, elapsed time, epoch/step, train/validation curves,
alignment metrics, resource utilization when available, latest
checkpoint, logs and supported pause/resume/cancel controls.

### Accessibility

Keyboard support, clear labels, status not conveyed by colour alone,
responsive desktop/tablet layout and preservation of unsaved settings.

## 10. Security and governance

-   Role-based permissions: view, import, configure, train, approve,
    deploy, administer.
-   Separate training permission from production deployment.
-   Validate file signatures, types, sizes and archive contents.
-   Scan uploaded files.
-   Keep audio/model artifacts in private object storage.
-   Use short-lived signed URLs when needed.
-   Encrypt data in transit and at rest according to platform policy.
-   Store secrets in a secrets manager, never frontend code or dataset
    JSON.
-   Enforce tenant isolation and database row-level security where
    supported.
-   Audit sensitive actions.
-   Record license and permitted-use metadata for every audio source.
-   Define retention/deletion policy.
-   Never expose private storage paths, secrets or stack traces to
    ordinary users.

## 11. Error codes

  -----------------------------------------------------------------------
  Code                                Meaning
  ----------------------------------- -----------------------------------
  `DATASET_NOT_READY`                 Dataset validation has not passed

  `AUDIO_ASSET_MISSING`               Audio assets unavailable

  `AUDIO_ALIGNMENT_LABELS_MISSING`    Required word timestamps absent

  `CANONICAL_TEXT_MISMATCH`           Text differs from selected
                                      reference edition

  `INVALID_TIMESTAMP`                 Invalid word interval

  `SPLIT_LEAKAGE_DETECTED`            Related recordings cross data
                                      splits

  `MODEL_CONFIG_UNSUPPORTED`          Model does not support
                                      configuration

  `RESOURCE_UNAVAILABLE`              Required compute unavailable

  `CHECKPOINT_INCOMPATIBLE`           Checkpoint cannot be resumed

  `ARTIFACT_INTEGRITY_FAILED`         Artifact checksum failed
  -----------------------------------------------------------------------

Return actionable messages and a request/job ID. Keep detailed
diagnostics in protected logs.

## 12. Roles and permissions

  -----------------------------------------------------------------------------------------
  Role               View   Import/validate   Configure/train        Approve         Deploy
  ---------- ------------ ----------------- ----------------- -------------- --------------
  Viewer              Yes                No                No             No             No

  Dataset             Yes               Yes                No             No             No
  Manager                                                                    

  ML                  Yes               Yes               Yes  No by default             No
  Engineer                                                                   

  Model               Yes               Yes                No            Yes             No
  Reviewer                                                                   

  System              Yes               Yes      Configurable   Configurable   Configurable
  Admin                                                                      
  -----------------------------------------------------------------------------------------

Use least privilege. Require explicit approval for production
deployment.

## 13. Acceptance criteria

1.  JSON, JSONL and documented CSV imports work.
2.  Arabic text is preserved exactly with source edition/version
    recorded.
3.  Counts distinguish Ayahs, words, audio recordings and verified
    boundaries.
4.  Validation identifies missing audio, invalid timestamps, duplicates
    and text mismatches.
5.  Text-only data cannot accidentally start supervised audio-alignment
    training.
6.  Split leakage checks are implemented.
7.  UI exposes only backend-supported parameters.
8.  Jobs pin dataset, model, configuration and code versions.
9.  Jobs run asynchronously and expose status/logs.
10. Checkpoints and artifacts have checksums.
11. Evaluation uses independent references.
12. Approval and production deployment are separate.
13. Rollback to a prior approved model is supported.
14. Permissions, tenant isolation and audit logging are tested.
15. Errors are actionable and do not expose secrets or stack traces.

## 14. Implementation phases

### Phase 1 --- Dataset foundation

Dataset registry/versioning, JSON/JSONL/CSV import, audio references and
licensing, canonical integrity checks, validation reports and split
management.

### Phase 2 --- Configuration and execution

Model compatibility/config schema, experiment presets, preflight API,
asynchronous job queue/worker, metrics, logs and checkpoints,
pause/resume/cancel where supported.

### Phase 3 --- Evaluation and registry

Independent evaluation, word-boundary metrics, reports, candidate
registry and human approval.

### Phase 4 --- Deployment and operations

Staging/production deployment, rollback, resource monitoring, audit
reports, alerts and retention.

### Phase 5 --- Advanced capabilities

Multi-reciter robustness evaluation, additional Qira'at with suitable
expert-reviewed data, separate Tajweed/pronunciation task,
hyperparameter search and distributed training.

## 15. Decisions required before development

Confirm: 1. Existing backend framework and ML runtime. 2. Model
architecture and input/output tensor contract. 3. Whether the selected
full Quran dataset is text-only or includes audio and verified timings.
4. First-release Qira'ah and text edition. 5. Audio storage, licensing
and supported formats. 6. Available compute/GPU resources and job
orchestration. 7. Database and tenant isolation design. 8.
Authentication and role permissions. 9. Model artifact format and
inference deployment target. 10. Training method: supervised forced
alignment, CTC-based alignment or another explicitly selected method.

Do not implement controls for unsupported backend functionality. Backend
model/config schema is the source of truth.

## 16. Candidate initial fine-tuning preset

  -----------------------------------------------------------------------
  Parameter                                               Candidate value
  ------------------------------ ----------------------------------------
  Training mode                                                 Fine-tune

  Base architecture                              Quran Phoneme Aligner v2

  Epochs                                                               30

  Batch size                                                           16

  Learning rate                                                    0.0001

  Optimizer                                                         AdamW

  Weight decay                                                       0.01

  Scheduler                                                        Cosine

  Gradient clipping                                                   1.0

  Random seed                                                          42

  Early stopping                                                  Enabled

  Patience                                                              5

  Checkpoint                                                  Every epoch

  Validation                                                  Every epoch

  Best model                           Lowest validation loss, subject to
                                              alignment metric guardrails
  -----------------------------------------------------------------------

This preset must be loaded only if supported by the actual
implementation. Run a pilot and tune from measured convergence and
alignment metrics.

## 17. Final requirement

The AI Model Training module is an experiment-management and
model-governance system, not merely a form containing Epochs and
Learning Rate.

**No supervised Quran audio-alignment job may be presented as valid
unless the selected dataset has eligible audio, correct canonical
references and suitable alignment labels for the chosen training
method.**

**No candidate model may be deployed to production until independent
evaluation, Quran integrity checks and required human approval have
passed.**
