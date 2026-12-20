-- Two-factor sign-in (authenticator app codes). Required for the admin panel.
-- totp_secret_enc: AES-256-GCM encrypted secret (key MFA_ENC_KEY, server environment only).
-- totp_pending_enc: secret shown during setup, until the first code confirms it.
-- totp_last_step: last accepted 30-second step, so each code works only once.
-- totp_backup_json: SHA-256 hashes of unused one-time backup codes.
ALTER TABLE users
  ADD COLUMN totp_secret_enc VARCHAR(255) NULL,
  ADD COLUMN totp_pending_enc VARCHAR(255) NULL,
  ADD COLUMN totp_enabled_at DATETIME(3) NULL,
  ADD COLUMN totp_last_step BIGINT NULL,
  ADD COLUMN totp_backup_json JSON NULL;

-- A session started with a confirmed code keeps that mark when its token is renewed.
ALTER TABLE refresh_tokens
  ADD COLUMN mfa_at DATETIME(3) NULL;
