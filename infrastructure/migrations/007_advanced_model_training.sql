-- 007_advanced_model_training.sql
-- Extends ai_training_datasets and ai_training_jobs for full experiment management,
-- dataset validation summaries, per-epoch evaluation metrics, checkpoints, and logs.

ALTER TABLE ai_training_datasets
  ADD COLUMN version_label VARCHAR(32) NOT NULL DEFAULT 'v1.0',
  ADD COLUMN dataset_kind ENUM('text_only', 'audio_aligned', 'studio_revisions') NOT NULL DEFAULT 'text_only',
  ADD COLUMN validation_summary_json JSON NULL,
  ADD COLUMN split_config_json JSON NULL;

ALTER TABLE ai_training_jobs
  ADD COLUMN experiment_name VARCHAR(160) NULL,
  ADD COLUMN training_mode ENUM('fine_tune', 'from_scratch', 'resume') NOT NULL DEFAULT 'fine_tune',
  ADD COLUMN epoch_metrics_json JSON NULL,
  ADD COLUMN checkpoint_path VARCHAR(255) NULL,
  ADD COLUMN is_best_model BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN logs_text TEXT NULL;
