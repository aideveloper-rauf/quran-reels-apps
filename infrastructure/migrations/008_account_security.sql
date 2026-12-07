-- 008_account_security.sql
-- Email verification & password reset tokens, plus role/permission alignment for production.

CREATE TABLE IF NOT EXISTS auth_action_tokens (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  purpose ENUM('email_verify', 'password_reset') NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  used_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_auth_action_user_purpose (user_id, purpose),
  CONSTRAINT fk_auth_action_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Accounts created before email verification existed are grandfathered as verified,
-- so turning on "Require email verification" never locks out existing users or admins.
UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL;

-- New sign-ups now receive the configurable default role (users_access.defaultRole, 'creator').
-- Existing accounts that only hold the basic 'user' role are upgraded to 'creator' so they keep
-- the AI alignment access they had before permissions were enforced.
INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT ur.user_id, (SELECT id FROM roles WHERE name = 'creator' LIMIT 1)
FROM user_roles ur
INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'user'
WHERE (SELECT id FROM roles WHERE name = 'creator' LIMIT 1) IS NOT NULL;
