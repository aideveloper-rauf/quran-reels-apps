-- Corrected English spellings of five surah names and one meaning (same list: apps/api/src/database/surahs-data.ts).
UPDATE quran_surahs SET name_transliteration = 'Aal-Imran' WHERE surah_number = 3;
UPDATE quran_surahs SET name_transliteration = 'Al-Anbiya' WHERE surah_number = 21;
UPDATE quran_surahs SET name_transliteration = 'Ash-Shura' WHERE surah_number = 42;
UPDATE quran_surahs SET name_transliteration = 'As-Saff' WHERE surah_number = 61;
UPDATE quran_surahs SET name_transliteration = 'Ad-Duha' WHERE surah_number = 93;
UPDATE quran_surahs SET name_english = 'The Night-Comer' WHERE surah_number = 86;
