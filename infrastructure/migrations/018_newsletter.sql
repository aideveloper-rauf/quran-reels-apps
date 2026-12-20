-- Daily Islamic Newsletter: one issue per date (Asia/Qatar), its subscribers, every email sent and
-- every automatic run. Issue content is a frozen copy of the day's sections with their sources.
CREATE TABLE IF NOT EXISTS newsletters (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  issue_date DATE NOT NULL,
  status ENUM('draft','published','unpublished') NOT NULL DEFAULT 'draft',
  content_json JSON NOT NULL,
  generated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  published_at DATETIME(3) NULL,
  send_after DATETIME(3) NULL,
  email_started_at DATETIME(3) NULL,
  email_finished_at DATETIME(3) NULL,
  email_sent INT UNSIGNED NOT NULL DEFAULT 0,
  email_failed INT UNSIGNED NOT NULL DEFAULT 0,
  edited_by CHAR(36) NULL,
  edited_at DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_newsletters_date (issue_date),
  KEY idx_newsletters_status (status, issue_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- status: pending = asked on the website, waits for the confirmation link; confirmed = receives it;
-- unsubscribed = asked to stop (never emailed again unless they subscribe again).
-- source: form (website form, double opt-in) or account (registered member with a verified email).
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  user_id CHAR(36) NULL,
  source ENUM('form','account','admin') NOT NULL DEFAULT 'form',
  status ENUM('pending','confirmed','unsubscribed') NOT NULL DEFAULT 'pending',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  confirm_sent_at DATETIME(3) NULL,
  confirmed_at DATETIME(3) NULL,
  unsubscribed_at DATETIME(3) NULL,
  last_sent_date DATE NULL,
  UNIQUE KEY uq_newsletter_subscribers_email (email),
  KEY idx_newsletter_subscribers_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per issue per subscriber: a send that is retried never emails the same person twice.
CREATE TABLE IF NOT EXISTS newsletter_sends (
  newsletter_id BIGINT UNSIGNED NOT NULL,
  subscriber_id BIGINT UNSIGNED NOT NULL,
  status ENUM('sent','failed') NOT NULL,
  error_message VARCHAR(255) NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 1,
  sent_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (newsletter_id, subscriber_id),
  KEY idx_newsletter_sends_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS newsletter_runs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  run_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  kind VARCHAR(16) NOT NULL,
  issue_date DATE NULL,
  ok TINYINT(1) NOT NULL,
  message VARCHAR(1000) NOT NULL,
  KEY idx_newsletter_runs_at (run_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
