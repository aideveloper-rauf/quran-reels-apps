-- 011_recitation_duration_probe.sql
-- Recitation lengths are measured from the audio file (ffprobe). Rows that were stored with a
-- guessed length (30 s default) are re-measured once by the API; this column records that.
ALTER TABLE recitations
  ADD COLUMN duration_probed_at DATETIME(3) NULL AFTER duration_ms;
