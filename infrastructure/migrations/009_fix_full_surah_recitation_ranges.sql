-- 009_fix_full_surah_recitation_ranges.sql
-- Repairs official-library recordings that are complete Surah files but were saved as
-- covering only Ayah 1 (the upload form's manual range defaulted to 1–1). This made the
-- Recitation step report "Incompatible or incomplete coverage" for every other Ayah.
--
-- A recording is treated as a full-Surah file when it is an official library upload stored
-- as 1–1 for a multi-Ayah Surah AND it is clearly a whole-Surah file: it came from the
-- full-Quran folder import, it is named after the Surah number (001.mp3 … 114.mp3), or its
-- duration is far longer than a single Ayah (>= 15 s).

UPDATE recitations r
INNER JOIN quran_surahs s ON s.surah_number = r.surah_number
SET r.ayah_end = s.ayah_count
WHERE r.uploaded_by_user_id IS NULL
  AND r.license_type = 'Official Library'
  AND r.ayah_start = 1
  AND r.ayah_end = 1
  AND s.ayah_count > 1
  AND (
    r.object_key LIKE '%/full-quran/%'
    OR r.reciter_id REGEXP '^[0-9]{1,3}$'
    OR r.duration_ms >= 15000
  );
