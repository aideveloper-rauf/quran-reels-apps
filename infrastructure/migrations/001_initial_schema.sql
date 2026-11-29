-- 001_initial_schema.sql
-- MySQL 8.x | InnoDB | utf8mb4 | UTC timestamps

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  email_verified_at DATETIME(3) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  ui_language VARCHAR(16) NOT NULL DEFAULT 'en',
  theme ENUM('dark', 'light', 'system') NOT NULL DEFAULT 'dark',
  default_quran_edition_id VARCHAR(64) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_user_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_roles (
  user_id CHAR(36) NOT NULL,
  role_id INT NOT NULL,
  assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_refresh_tokens_user (user_id),
  CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Canonical Quran tables (Read-only for standard users; versioned & immutable)
CREATE TABLE IF NOT EXISTS quran_editions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  reading VARCHAR(64) NOT NULL DEFAULT 'hafs_an_asim',
  script_type VARCHAR(64) NOT NULL DEFAULT 'uthmani',
  source_name VARCHAR(255) NOT NULL,
  source_url VARCHAR(512) NULL,
  license_name VARCHAR(128) NOT NULL,
  version VARCHAR(32) NOT NULL,
  checksum_sha256 CHAR(64) NULL,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quran_surahs (
  surah_number SMALLINT UNSIGNED NOT NULL PRIMARY KEY,
  name_arabic VARCHAR(100) NOT NULL,
  name_transliteration VARCHAR(100) NOT NULL,
  name_english VARCHAR(100) NOT NULL,
  revelation_place ENUM('makkah', 'madinah') NOT NULL,
  ayah_count SMALLINT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quran_ayahs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  edition_id VARCHAR(64) NOT NULL,
  surah_number SMALLINT UNSIGNED NOT NULL,
  ayah_number SMALLINT UNSIGNED NOT NULL,
  text_canonical TEXT NOT NULL,
  search_text_normalized TEXT NOT NULL,
  juz_number TINYINT UNSIGNED NULL,
  page_number SMALLINT UNSIGNED NULL,
  UNIQUE KEY uq_edition_surah_ayah (edition_id, surah_number, ayah_number),
  INDEX idx_ayahs_surah (surah_number, ayah_number),
  FULLTEXT INDEX ft_ayahs_search (search_text_normalized),
  CONSTRAINT fk_ayahs_edition FOREIGN KEY (edition_id) REFERENCES quran_editions(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ayahs_surah FOREIGN KEY (surah_number) REFERENCES quran_surahs(surah_number) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quran_words (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  edition_id VARCHAR(64) NOT NULL,
  ayah_id BIGINT UNSIGNED NOT NULL,
  word_position SMALLINT UNSIGNED NOT NULL,
  token_canonical VARCHAR(128) NOT NULL,
  UNIQUE KEY uq_word_ayah_pos (ayah_id, word_position),
  INDEX idx_words_edition (edition_id),
  CONSTRAINT fk_words_edition FOREIGN KEY (edition_id) REFERENCES quran_editions(id) ON DELETE RESTRICT,
  CONSTRAINT fk_words_ayah FOREIGN KEY (ayah_id) REFERENCES quran_ayahs(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS translations (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  language_code VARCHAR(16) NOT NULL,
  name VARCHAR(255) NOT NULL,
  translator_name VARCHAR(255) NOT NULL,
  source_name VARCHAR(255) NOT NULL,
  license_name VARCHAR(128) NOT NULL,
  version VARCHAR(32) NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ayah_translations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  translation_id VARCHAR(64) NOT NULL,
  surah_number SMALLINT UNSIGNED NOT NULL,
  ayah_number SMALLINT UNSIGNED NOT NULL,
  text_translated TEXT NOT NULL,
  UNIQUE KEY uq_trans_surah_ayah (translation_id, surah_number, ayah_number),
  CONSTRAINT fk_ayah_trans_catalog FOREIGN KEY (translation_id) REFERENCES translations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ayah_trans_surah FOREIGN KEY (surah_number) REFERENCES quran_surahs(surah_number) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reciters (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  name_arabic VARCHAR(255) NULL,
  reading VARCHAR(64) NOT NULL DEFAULT 'hafs_an_asim',
  style VARCHAR(64) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recitations (
  id CHAR(36) NOT NULL PRIMARY KEY,
  reciter_id VARCHAR(64) NULL,
  uploaded_by_user_id CHAR(36) NULL,
  surah_number SMALLINT UNSIGNED NOT NULL,
  ayah_start SMALLINT UNSIGNED NOT NULL,
  ayah_end SMALLINT UNSIGNED NOT NULL,
  reading VARCHAR(64) NOT NULL DEFAULT 'hafs_an_asim',
  object_key VARCHAR(512) NULL,
  external_stream_url VARCHAR(512) NULL,
  duration_ms INT UNSIGNED NOT NULL DEFAULT 0,
  license_type VARCHAR(128) NOT NULL,
  attribution_text VARCHAR(512) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_recitations_reciter FOREIGN KEY (reciter_id) REFERENCES reciters(id) ON DELETE SET NULL,
  CONSTRAINT fk_recitations_user FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS templates (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  version VARCHAR(32) NOT NULL,
  category VARCHAR(64) NOT NULL,
  name VARCHAR(128) NOT NULL,
  aspect_ratio VARCHAR(16) NOT NULL DEFAULT '9:16',
  spec_json JSON NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media_assets (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  asset_type ENUM('video', 'image', 'audio') NOT NULL,
  object_key VARCHAR(512) NOT NULL UNIQUE,
  mime_type VARCHAR(128) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL,
  duration_ms INT UNSIGNED NULL,
  width INT UNSIGNED NULL,
  height INT UNSIGNED NULL,
  status ENUM('pending_upload', 'uploaded', 'quarantined', 'processing', 'ready', 'deleting', 'deleted', 'expired') NOT NULL DEFAULT 'pending_upload',
  rights_declared BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_media_user (user_id),
  INDEX idx_media_expiry (status, expires_at),
  CONSTRAINT fk_media_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL,
  edition_id VARCHAR(64) NOT NULL,
  translation_id VARCHAR(64) NULL,
  recitation_id CHAR(36) NULL,
  template_id VARCHAR(64) NULL,
  background_media_id CHAR(36) NULL,
  target_duration_sec SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  status ENUM('draft', 'uploading', 'aligning', 'verification_pending', 'ready_to_render', 'rendering', 'completed', 'failed', 'expired') NOT NULL DEFAULT 'draft',
  settings_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_projects_user (user_id),
  CONSTRAINT fk_projects_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_projects_edition FOREIGN KEY (edition_id) REFERENCES quran_editions(id) ON DELETE RESTRICT,
  CONSTRAINT fk_projects_translation FOREIGN KEY (translation_id) REFERENCES translations(id) ON DELETE SET NULL,
  CONSTRAINT fk_projects_recitation FOREIGN KEY (recitation_id) REFERENCES recitations(id) ON DELETE SET NULL,
  CONSTRAINT fk_projects_template FOREIGN KEY (template_id) REFERENCES templates(id) ON DELETE SET NULL,
  CONSTRAINT fk_projects_media FOREIGN KEY (background_media_id) REFERENCES media_assets(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_verses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  sequence_order SMALLINT UNSIGNED NOT NULL,
  surah_number SMALLINT UNSIGNED NOT NULL,
  ayah_number SMALLINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_project_seq (project_id, sequence_order),
  CONSTRAINT fk_proj_verses_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alignment_jobs (
  id CHAR(36) NOT NULL PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  recitation_id CHAR(36) NOT NULL,
  model_version VARCHAR(64) NOT NULL,
  reading VARCHAR(64) NOT NULL,
  status ENUM('queued', 'processing', 'needs_review', 'approved', 'rejected', 'failed') NOT NULL DEFAULT 'queued',
  overall_confidence DECIMAL(5,4) NULL,
  error_message TEXT NULL,
  approved_by_user_id CHAR(36) NULL,
  approved_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_align_project (project_id),
  CONSTRAINT fk_align_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS word_timings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  alignment_job_id CHAR(36) NOT NULL,
  word_id BIGINT UNSIGNED NOT NULL,
  start_ms INT UNSIGNED NOT NULL,
  end_ms INT UNSIGNED NOT NULL,
  confidence DECIMAL(5,4) NOT NULL,
  is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
  INDEX idx_timings_job (alignment_job_id),
  CONSTRAINT fk_timings_job FOREIGN KEY (alignment_job_id) REFERENCES alignment_jobs(id) ON DELETE CASCADE,
  CONSTRAINT fk_timings_word FOREIGN KEY (word_id) REFERENCES quran_words(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS verification_reports (
  id CHAR(36) NOT NULL PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  passed BOOLEAN NOT NULL,
  checks_json JSON NOT NULL,
  summary_message TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_verify_project (project_id),
  CONSTRAINT fk_verify_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS render_jobs (
  id CHAR(36) NOT NULL PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  idempotency_key VARCHAR(128) NULL UNIQUE,
  status ENUM('queued', 'processing', 'verifying', 'completed', 'failed', 'expired') NOT NULL DEFAULT 'queued',
  progress_pct TINYINT UNSIGNED NOT NULL DEFAULT 0,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  error_message TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_render_status (status, created_at),
  CONSTRAINT fk_render_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exports (
  id CHAR(36) NOT NULL PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  render_job_id CHAR(36) NOT NULL,
  verification_report_id CHAR(36) NOT NULL,
  object_key VARCHAR(512) NOT NULL UNIQUE,
  size_bytes BIGINT UNSIGNED NOT NULL,
  duration_ms INT UNSIGNED NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_exports_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_exports_render FOREIGN KEY (render_job_id) REFERENCES render_jobs(id) ON DELETE CASCADE,
  CONSTRAINT fk_exports_verify FOREIGN KEY (verification_report_id) REFERENCES verification_reports(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id CHAR(36) NULL,
  action VARCHAR(128) NOT NULL,
  target_type VARCHAR(64) NOT NULL,
  target_id VARCHAR(128) NULL,
  metadata_json JSON NULL,
  ip_address VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_audit_action (action, created_at),
  INDEX idx_audit_actor (actor_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
