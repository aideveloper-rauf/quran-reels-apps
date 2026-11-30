-- 006_training_json_format.sql
-- Adds 'json' format to ai_training_datasets.format ENUM.

ALTER TABLE ai_training_datasets
  MODIFY COLUMN format ENUM('json', 'jsonl', 'csv', 'studio_revisions') NOT NULL DEFAULT 'jsonl';
