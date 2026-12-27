-- Newsletter in each reader's language and for their place. lang / place are filled from the site
-- language and Cloudflare's approximate city; 'chosen' means the reader picked it, and is never overwritten.
ALTER TABLE newsletter_subscribers
  ADD COLUMN lang VARCHAR(8) NOT NULL DEFAULT 'en',
  ADD COLUMN lang_source ENUM('default','site','chosen') NOT NULL DEFAULT 'default',
  ADD COLUMN lat DECIMAL(8,4) NULL,
  ADD COLUMN lng DECIMAL(8,4) NULL,
  ADD COLUMN city VARCHAR(80) NULL,
  ADD COLUMN country CHAR(2) NULL,
  ADD COLUMN timezone VARCHAR(64) NULL,
  ADD COLUMN place_source ENUM('ip','chosen') NULL,
  ADD COLUMN place_at DATETIME(3) NULL,
  ADD KEY idx_newsletter_subscribers_user (user_id);
