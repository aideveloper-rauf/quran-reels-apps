# Quran Source & Integrity Policy

## 1. Non-Negotiable Principle
AI may assist with search, recognition, alignment, recommendations, and editing. **AI must never generate, rewrite, autocorrect, or silently alter canonical Quranic Arabic text.**

## 2. Canonical Data Model
- `quran_editions`: Versioned, checksummed (`checksum_sha256`), and explicitly approved (`is_approved`, `is_active`).
- `quran_ayahs.text_canonical`: Stores exact Unicode Arabic with diacritics untouched.
- `quran_ayahs.search_text_normalized`: Separate search-only column with diacritics stripped.
- `quran_words`: Exact tokenized words referencing `ayah_id` and `edition_id`.

## 3. Importing a Verified Production Edition
1. Obtain a licensed, verified edition (e.g., Tanzil Uthmani) and convert it to the JSON schema expected by `apps/api/src/database/import-edition.ts`.
2. Run:
   ```bash
   npx tsx apps/api/src/database/import-edition.ts path/to/edition.json
   ```
3. An administrator must review and activate the edition via `PATCH /api/v1/admin/editions/:editionId` (`{ "isApproved": true, "isActive": true }`), which records an `audit_logs` entry.
4. Deactivate the dev sample edition (`uthmani-dev-sample`) before public launch.
