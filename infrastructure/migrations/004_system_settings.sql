CREATE TABLE IF NOT EXISTS system_settings (
  setting_key VARCHAR(64) NOT NULL PRIMARY KEY,
  value_json JSON NOT NULL,
  encrypted_secrets_json TEXT NULL,
  updated_by_user_id CHAR(36) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_training_jobs (
  id CHAR(36) NOT NULL PRIMARY KEY,
  dataset_name VARCHAR(120) NOT NULL,
  model_name VARCHAR(120) NOT NULL,
  version_label VARCHAR(32) NOT NULL,
  status ENUM('queued', 'training', 'trained', 'failed') NOT NULL DEFAULT 'queued',
  accuracy_pct DECIMAL(5,2) NULL,
  progress_pct INT NOT NULL DEFAULT 0,
  created_by_user_id CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_training_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS smtp_delivery_logs (
  id CHAR(36) NOT NULL PRIMARY KEY,
  recipient_email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  status ENUM('sent', 'failed') NOT NULL,
  error_message VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_smtp_logs_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
