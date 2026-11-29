CREATE TABLE IF NOT EXISTS alignment_revisions (
  id CHAR(36) PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  alignment_job_id CHAR(36) NOT NULL,
  version_label VARCHAR(32) NOT NULL,
  action_type VARCHAR(32) NOT NULL,
  summary VARCHAR(255) NOT NULL,
  ayah_count INT NOT NULL DEFAULT 0,
  word_count INT NOT NULL DEFAULT 0,
  created_by_user_id CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_alignment_revisions_project (project_id, created_at DESC),
  INDEX idx_alignment_revisions_job (alignment_job_id, created_at DESC),
  CONSTRAINT fk_align_rev_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_align_rev_job FOREIGN KEY (alignment_job_id) REFERENCES alignment_jobs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
