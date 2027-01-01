-- 021_measured_word_timings.sql
-- Recitations cut from our own catalogue (recitations/) bring the word times that are already
-- published on the site, so the Studio no longer measures them again:
--   {"words": [[wordId, startMs, endMs, confidence], ...], "repeats": [[wordId, startMs, endMs], ...]}
-- "words" holds every word once, in order. "repeats" are the phrases the reciter says again.
ALTER TABLE recitations
  ADD COLUMN word_timings_json JSON NULL AFTER ayah_timings_json;

-- The same repeats for one project's sync, so the highlight goes back with the reciter.
ALTER TABLE alignment_jobs
  ADD COLUMN repeats_json JSON NULL AFTER overall_confidence;
