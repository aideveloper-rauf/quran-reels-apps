-- 012_content_cache.sql
-- Shared, restart-proof cache for third-party Quran content (Qurani.ai General APIs).
-- Second tier behind the API's in-memory cache. Rows past expires_at are still used as a
-- fallback while the provider is down; the cleanup cron deletes them 7 days after expiry.
CREATE TABLE IF NOT EXISTS content_cache (
  key_hash     CHAR(64)     NOT NULL PRIMARY KEY,  -- SHA-256 of provider + request path
  provider     VARCHAR(32)  NOT NULL,
  cache_key    VARCHAR(1024) NOT NULL,             -- request path, for debugging
  payload_json MEDIUMTEXT   NOT NULL,
  payload_bytes INT UNSIGNED NOT NULL,
  fetched_at   DATETIME(3)  NOT NULL,
  expires_at   DATETIME(3)  NOT NULL,
  INDEX idx_content_cache_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
