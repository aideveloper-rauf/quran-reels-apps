-- Page views counted by Quran Studio itself (no outside analytics service).
-- No IP address, no account and no cookie is stored: `visitor` is a hash that changes every day,
-- `session` is a random id that lives only in one browser tab. Rows older than 400 days are removed.
CREATE TABLE IF NOT EXISTS site_hits (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  day DATE NOT NULL,
  path VARCHAR(191) NOT NULL,
  section VARCHAR(24) NOT NULL,
  ref_host VARCHAR(120) NULL,
  country CHAR(2) NULL,
  device VARCHAR(8) NOT NULL,
  browser VARCHAR(12) NOT NULL,
  os VARCHAR(10) NOT NULL,
  visitor CHAR(16) NOT NULL,
  session CHAR(12) NOT NULL,
  new_visitor BOOLEAN NOT NULL DEFAULT FALSE,
  session_start BOOLEAN NOT NULL DEFAULT FALSE,
  INDEX idx_site_hits_day (day),
  INDEX idx_site_hits_at (at),
  INDEX idx_site_hits_session (session)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
