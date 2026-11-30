-- 005_admin_advanced_settings.sql
-- Adds role permissions, AI training datasets, and extended training job metadata.

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INT NOT NULL PRIMARY KEY,
  permissions_json JSON NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_role_perms_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO roles (name, description) VALUES
  ('admin', 'Full system administrator access'),
  ('moderator', 'Content and edition review access'),
  ('editor', 'Studio and template editor access'),
  ('creator', 'Standard Quran Reels creator'),
  ('user', 'Basic authenticated user');

CREATE TABLE IF NOT EXISTS ai_training_datasets (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  format ENUM('jsonl', 'csv', 'studio_revisions') NOT NULL DEFAULT 'jsonl',
  sample_count INT NOT NULL DEFAULT 0,
  surah_coverage VARCHAR(120) NOT NULL DEFAULT '1-114',
  status ENUM('ready', 'validating', 'failed') NOT NULL DEFAULT 'ready',
  metadata_json JSON NULL,
  created_by_user_id CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_datasets_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE ai_training_jobs
  ADD COLUMN config_json JSON NULL,
  ADD COLUMN metrics_json JSON NULL,
  ADD COLUMN notes TEXT NULL,
  ADD COLUMN completed_at DATETIME(3) NULL;
