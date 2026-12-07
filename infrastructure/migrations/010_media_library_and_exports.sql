-- 010_media_library_and_exports.sql
-- Media Library: keep the user's original file name (display only; storage keys stay random)
-- and a per-user favourite flag. My Exports: per-user favourite flag on exports.

ALTER TABLE media_assets
  ADD COLUMN original_name VARCHAR(255) NULL AFTER object_key,
  ADD COLUMN is_favorite BOOLEAN NOT NULL DEFAULT FALSE AFTER rights_declared;

ALTER TABLE exports
  ADD COLUMN is_favorite BOOLEAN NOT NULL DEFAULT FALSE AFTER duration_ms;
