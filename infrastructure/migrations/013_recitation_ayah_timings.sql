-- 013_recitation_ayah_timings.sql
-- Exact ayah boundaries for recitations that are assembled from per-ayah files (Qurani.ai
-- reciters imported in the Recitation step): [{"ayah": 1, "startMs": 0, "endMs": 5230}, ...].
-- Auto Sync places each ayah's words inside these bounds instead of estimating them.
ALTER TABLE recitations
  ADD COLUMN ayah_timings_json JSON NULL AFTER duration_probed_at;
