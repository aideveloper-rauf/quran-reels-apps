CREATE TABLE IF NOT EXISTS video_timeline_tracks (
  id CHAR(36) PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  track_type VARCHAR(48) NOT NULL,
  label VARCHAR(80) NOT NULL,
  track_order INT NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  is_muted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_editor_tracks_project (project_id, track_order),
  CONSTRAINT fk_editor_tracks_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS video_timeline_clips (
  id CHAR(36) PRIMARY KEY,
  track_id CHAR(36) NOT NULL,
  project_id CHAR(36) NOT NULL,
  asset_id CHAR(36) NULL,
  label VARCHAR(120) NOT NULL,
  start_ms INT NOT NULL DEFAULT 0,
  end_ms INT NOT NULL DEFAULT 0,
  source_start_ms INT NOT NULL DEFAULT 0,
  source_end_ms INT NOT NULL DEFAULT 0,
  properties_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_editor_clips_track (track_id, start_ms),
  INDEX idx_editor_clips_project (project_id),
  CONSTRAINT fk_editor_clips_track FOREIGN KEY (track_id) REFERENCES video_timeline_tracks(id) ON DELETE CASCADE,
  CONSTRAINT fk_editor_clips_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS video_editor_revisions (
  id CHAR(36) PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  revision_number INT NOT NULL,
  summary VARCHAR(255) NOT NULL,
  snapshot_json JSON NOT NULL,
  created_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_editor_rev_project (project_id, revision_number DESC),
  CONSTRAINT fk_editor_rev_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
