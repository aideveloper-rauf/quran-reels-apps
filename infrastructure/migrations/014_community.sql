-- 014_community.sql
-- Ummah community: questions and discussions written by members, answers, likes and reports.
CREATE TABLE IF NOT EXISTS community_posts (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  kind ENUM('question', 'discussion') NOT NULL,
  topic VARCHAR(24) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  best_answer_id CHAR(36) NULL,
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_community_posts_new (hidden, created_at),
  INDEX idx_community_posts_topic (topic, hidden, created_at),
  INDEX idx_community_posts_user (user_id, created_at),
  CONSTRAINT fk_community_posts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_answers (
  id CHAR(36) NOT NULL PRIMARY KEY,
  post_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  body TEXT NOT NULL,
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_community_answers_post (post_id, hidden, created_at),
  INDEX idx_community_answers_user (user_id, created_at),
  CONSTRAINT fk_community_answers_post FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_community_answers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- target_id is a post or an answer (both are UUIDs).
CREATE TABLE IF NOT EXISTS community_likes (
  target_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (target_id, user_id),
  CONSTRAINT fk_community_likes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_reports (
  target_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  target_type ENUM('posts', 'answers') NOT NULL,
  reason VARCHAR(24) NOT NULL,
  handled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (target_id, user_id),
  INDEX idx_community_reports_open (handled, created_at),
  CONSTRAINT fk_community_reports_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_members (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  seen_at DATETIME(3) NULL,
  blocked BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_community_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
