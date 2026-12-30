-- ════════════════════════════════════════════════════════════════════
--  Umurage Hub: MySQL / MariaDB database
--
--  How to use it (XAMPP):
--    1. Open http://localhost/phpmyadmin
--    2. New > name it  umurage  > collation utf8mb4_unicode_ci > Create
--    3. Open the umurage database > Import > choose this file > Go
--
--  It is safe to import again: existing tables and rows are kept.
--  It adds no people, posts or places. Everything starts empty.
--
--  To make yourself an administrator after you register on the site:
--    open the profiles table, find your row and set is_admin to 1.
-- ════════════════════════════════════════════════════════════════════

SET NAMES utf8mb4;
SET time_zone = '+02:00';
SET FOREIGN_KEY_CHECKS = 0;

-- ── People and signing in ───────────────────────────────────────────

-- The private half of an account. Passwords are stored only as a hash.
CREATE TABLE IF NOT EXISTS users (
  id                  CHAR(36)     NOT NULL DEFAULT (UUID()),
  email               VARCHAR(190) NOT NULL,
  phone_login         VARCHAR(20)  NULL COMMENT 'phone number, digits only, used to sign in',
  password_hash       VARCHAR(255) NOT NULL,
  status              ENUM('active','blocked') NOT NULL DEFAULT 'active',
  password_changed_at DATETIME     NULL,
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_phone (phone_login)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What other people can see (email, phone_number and settings are only ever sent to the owner).
CREATE TABLE IF NOT EXISTS profiles (
  id                CHAR(36)     NOT NULL,
  username          VARCHAR(40)  NOT NULL,
  full_name         VARCHAR(120) NOT NULL DEFAULT '',
  email             VARCHAR(190) NULL,
  phone_number      VARCHAR(30)  NULL,
  avatar_url        VARCHAR(600) NULL,
  cover_image_url   VARCHAR(600) NULL,
  bio               TEXT         NULL,
  location          VARCHAR(160) NULL,
  interests         JSON         NULL,
  role              VARCHAR(30)  NOT NULL DEFAULT 'user',
  verified          TINYINT(1)   NOT NULL DEFAULT 0,
  verified_type     VARCHAR(60)  NULL,
  is_admin          TINYINT(1)   NOT NULL DEFAULT 0,
  followers_count   INT UNSIGNED NOT NULL DEFAULT 0,
  following_count   INT UNSIGNED NOT NULL DEFAULT 0,
  posts_count       INT UNSIGNED NOT NULL DEFAULT 0,
  settings          JSON         NULL,
  show_activity     TINYINT(1)   NOT NULL DEFAULT 0,
  last_seen_at      DATETIME     NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_profiles_username (username),
  KEY ix_profiles_verified (verified, followers_count),
  CONSTRAINT fk_profiles_user FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Signed-in devices. Only a fingerprint of the token is kept.
CREATE TABLE IF NOT EXISTS sessions (
  token        CHAR(64)     NOT NULL,
  user_id      CHAR(36)     NOT NULL,
  ip           VARCHAR(45)  NULL,
  user_agent   VARCHAR(255) NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME     NULL,
  expires_at   DATETIME     NOT NULL,
  PRIMARY KEY (token),
  KEY ix_sessions_user (user_id),
  KEY ix_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_resets (
  user_id    CHAR(36) NOT NULL,
  code_hash  CHAR(64) NOT NULL,
  attempts   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Counts attempts so passwords and codes can't be guessed.
CREATE TABLE IF NOT EXISTS auth_throttle (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  kind       VARCHAR(30) NOT NULL,
  who        VARCHAR(64) NOT NULL,
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_throttle (kind, who, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS follows (
  id           CHAR(36) NOT NULL DEFAULT (UUID()),
  follower_id  CHAR(36) NOT NULL,
  following_id CHAR(36) NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_follows (follower_id, following_id),
  KEY ix_follows_following (following_id),
  CONSTRAINT fk_follows_a FOREIGN KEY (follower_id)  REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_follows_b FOREIGN KEY (following_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Posts and stories ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS posts (
  id             CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id        CHAR(36)     NOT NULL,
  type           VARCHAR(20)  NOT NULL DEFAULT 'article',
  title          VARCHAR(255) NOT NULL DEFAULT '',
  description    MEDIUMTEXT   NULL,
  thumbnail_url  VARCHAR(600) NULL,
  media_url      VARCHAR(600) NULL,
  duration       VARCHAR(30)  NULL,
  category       VARCHAR(80)  NULL,
  region         VARCHAR(80)  NULL,
  location       VARCHAR(160) NULL,
  tags           JSON         NULL,
  views_count    INT UNSIGNED NOT NULL DEFAULT 0,
  likes_count    INT UNSIGNED NOT NULL DEFAULT 0,
  comments_count INT UNSIGNED NOT NULL DEFAULT 0,
  shares_count   INT UNSIGNED NOT NULL DEFAULT 0,
  published      TINYINT(1)   NOT NULL DEFAULT 1,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_posts_feed (published, created_at),
  KEY ix_posts_user (user_id, created_at),
  KEY ix_posts_type (type, published, created_at),
  CONSTRAINT fk_posts_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS likes (
  id         CHAR(36) NOT NULL DEFAULT (UUID()),
  post_id    CHAR(36) NOT NULL,
  user_id    CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_likes (post_id, user_id),
  KEY ix_likes_user (user_id),
  CONSTRAINT fk_likes_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_likes_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saves (
  id         CHAR(36) NOT NULL DEFAULT (UUID()),
  post_id    CHAR(36) NOT NULL,
  user_id    CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_saves (post_id, user_id),
  KEY ix_saves_user (user_id),
  CONSTRAINT fk_saves_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_saves_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS comments (
  id         CHAR(36)    NOT NULL DEFAULT (UUID()),
  post_id    CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  content    TEXT        NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_comments_post (post_id, created_at),
  CONSTRAINT fk_comments_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per person and item, so refreshing a page doesn't count twice.
CREATE TABLE IF NOT EXISTS content_views (
  content_type VARCHAR(20) NOT NULL,
  content_id   CHAR(36)    NOT NULL,
  user_id      CHAR(36)    NOT NULL,
  created_at   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (content_type, content_id, user_id),
  KEY ix_views_user (user_id),
  CONSTRAINT fk_views_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stories (
  id         CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id    CHAR(36)     NOT NULL,
  media_url  VARCHAR(600) NOT NULL,
  type       VARCHAR(20)  NOT NULL DEFAULT 'image',
  caption    TEXT         NULL,
  views      INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY ix_stories_expires (expires_at),
  CONSTRAINT fk_stories_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Messages and notifications ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS conversations (
  id         CHAR(36)    NOT NULL DEFAULT (UUID()),
  pair_key   CHAR(64)    NULL COMMENT 'fingerprint of the two people, so a pair has one chat',
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_conversation_pair (pair_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS conversation_members (
  id              CHAR(36) NOT NULL DEFAULT (UUID()),
  conversation_id CHAR(36) NOT NULL,
  user_id         CHAR(36) NOT NULL,
  joined_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_members (conversation_id, user_id),
  KEY ix_members_user (user_id),
  CONSTRAINT fk_members_c FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_members_u FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS messages (
  id              CHAR(36)     NOT NULL DEFAULT (UUID()),
  conversation_id CHAR(36)     NOT NULL,
  sender_id       CHAR(36)     NOT NULL,
  content         TEXT         NOT NULL,
  media_url       VARCHAR(600) NULL,
  `read`          TINYINT(1)   NOT NULL DEFAULT 0,
  edited_at       DATETIME     NULL,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_messages_c (conversation_id, created_at),
  KEY ix_messages_unread (conversation_id, `read`, sender_id),
  CONSTRAINT fk_messages_c FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_u FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id           CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id      CHAR(36)     NOT NULL,
  actor_id     CHAR(36)     NULL,
  type         VARCHAR(30)  NOT NULL,
  title        VARCHAR(200) NULL,
  message      VARCHAR(500) NOT NULL DEFAULT '',
  post_id      CHAR(36)     NULL,
  topic_id     CHAR(36)     NULL,
  reference_id CHAR(36)     NULL,
  `read`       TINYINT(1)   NOT NULL DEFAULT 0,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_notif_user (user_id, `read`, created_at),
  CONSTRAINT fk_notif_user  FOREIGN KEY (user_id)  REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_actor FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_post  FOREIGN KEY (post_id)  REFERENCES posts(id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Discussions ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS discussion_topics (
  id            CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id       CHAR(36)     NOT NULL,
  title         VARCHAR(255) NOT NULL,
  body          TEXT         NOT NULL,
  category      VARCHAR(80)  NOT NULL DEFAULT 'General',
  pinned        TINYINT(1)   NOT NULL DEFAULT 0,
  votes         INT          NOT NULL DEFAULT 0,
  replies_count INT UNSIGNED NOT NULL DEFAULT 0,
  views_count   INT UNSIGNED NOT NULL DEFAULT 0,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_topics (pinned, created_at),
  CONSTRAINT fk_topics_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS discussion_replies (
  id         CHAR(36)    NOT NULL DEFAULT (UUID()),
  topic_id   CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  content    TEXT        NOT NULL,
  votes      INT         NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_replies (topic_id, created_at),
  CONSTRAINT fk_replies_topic FOREIGN KEY (topic_id) REFERENCES discussion_topics(id) ON DELETE CASCADE,
  CONSTRAINT fk_replies_user  FOREIGN KEY (user_id)  REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS discussion_votes (
  id         CHAR(36)   NOT NULL DEFAULT (UUID()),
  user_id    CHAR(36)   NOT NULL,
  topic_id   CHAR(36)   NULL,
  reply_id   CHAR(36)   NULL,
  vote_type  ENUM('up','down') NOT NULL DEFAULT 'up',
  created_at DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_vote_topic (user_id, topic_id),
  UNIQUE KEY uq_vote_reply (user_id, reply_id),
  CONSTRAINT fk_votes_user  FOREIGN KEY (user_id)  REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_votes_topic FOREIGN KEY (topic_id) REFERENCES discussion_topics(id) ON DELETE CASCADE,
  CONSTRAINT fk_votes_reply FOREIGN KEY (reply_id) REFERENCES discussion_replies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS discussion_saves (
  id         CHAR(36) NOT NULL DEFAULT (UUID()),
  user_id    CHAR(36) NOT NULL,
  topic_id   CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_dsaves (user_id, topic_id),
  CONSTRAINT fk_dsaves_user  FOREIGN KEY (user_id)  REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_dsaves_topic FOREIGN KEY (topic_id) REFERENCES discussion_topics(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Heritage: recordings, library, music, knowledge, map ────────────

CREATE TABLE IF NOT EXISTS heritage_recordings (
  id               CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id          CHAR(36)     NOT NULL,
  title            VARCHAR(255) NOT NULL,
  description      TEXT         NULL,
  audio_url        VARCHAR(600) NULL,
  duration         VARCHAR(30)  NULL,
  storyteller_name VARCHAR(160) NULL,
  elder_name       VARCHAR(160) NULL,
  elder_age        SMALLINT UNSIGNED NULL,
  region           VARCHAR(80)  NULL,
  language         VARCHAR(40)  NOT NULL DEFAULT 'Kinyarwanda',
  category         VARCHAR(80)  NULL,
  media_type       VARCHAR(20)  NOT NULL DEFAULT 'audio',
  tags             JSON         NULL,
  transcript       MEDIUMTEXT   NULL,
  ai_translation   MEDIUMTEXT   NULL,
  visibility       ENUM('public','private') NOT NULL DEFAULT 'public',
  verified         TINYINT(1)   NOT NULL DEFAULT 0,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_recordings (created_at),
  CONSTRAINT fk_recordings_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS heritage_saves (
  id         CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id    CHAR(36)     NOT NULL,
  item_type  VARCHAR(40)  NOT NULL DEFAULT 'recording',
  item_id    VARCHAR(120) NOT NULL,
  item_data  JSON         NULL,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_hsaves (user_id, item_type, item_id),
  CONSTRAINT fk_hsaves_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS library_items (
  id            CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id       CHAR(36)     NULL,
  title         VARCHAR(255) NOT NULL,
  description   TEXT         NULL,
  category      VARCHAR(80)  NULL,
  type          VARCHAR(20)  NOT NULL DEFAULT 'book',
  media_type    VARCHAR(20)  NULL,
  media_url     VARCHAR(600) NULL,
  file_url      VARCHAR(600) NULL,
  thumbnail_url VARCHAR(600) NULL,
  author        VARCHAR(160) NULL,
  year_created  SMALLINT     NULL,
  views_count   INT UNSIGNED NOT NULL DEFAULT 0,
  verified      TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_library (created_at),
  CONSTRAINT fk_library_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Music people may add to a story. Add only recordings you have permission to use.
CREATE TABLE IF NOT EXISTS cultural_music (
  id                CHAR(36)     NOT NULL DEFAULT (UUID()),
  title             VARCHAR(200) NOT NULL,
  artist            VARCHAR(160) NULL,
  category          VARCHAR(80)  NULL,
  description       TEXT         NULL,
  duration          VARCHAR(20)  NULL,
  audio_url         VARCHAR(600) NULL,
  cover_url         VARCHAR(600) NULL,
  permission_status ENUM('AVAILABLE_TO_USE','LICENSING_REQUIRED') NOT NULL DEFAULT 'LICENSING_REQUIRED',
  license           VARCHAR(200) NULL,
  source_name       VARCHAR(200) NULL,
  is_active         TINYINT(1)   NOT NULL DEFAULT 1,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What the AI guide may quote. source_name is shown to readers, so only fill in real sources.
CREATE TABLE IF NOT EXISTS cultural_knowledge (
  id                  CHAR(36)     NOT NULL DEFAULT (UUID()),
  title               VARCHAR(255) NOT NULL,
  category            VARCHAR(80)  NOT NULL DEFAULT 'General',
  language            VARCHAR(10)  NOT NULL DEFAULT 'en',
  topic               VARCHAR(160) NOT NULL DEFAULT '',
  content             TEXT         NOT NULL,
  summary             TEXT         NULL,
  source_name         VARCHAR(200) NULL,
  source_url          VARCHAR(600) NULL,
  verification_status ENUM('pending','verified') NOT NULL DEFAULT 'pending',
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cultural_places (
  id                  CHAR(36)     NOT NULL DEFAULT (UUID()),
  name                VARCHAR(200) NOT NULL,
  kinyarwanda_name    VARCHAR(200) NULL,
  alternative_names   JSON         NULL,
  category            ENUM('museum','heritage_site','historical_site','cultural_institution','cultural_landscape','other') NOT NULL DEFAULT 'other',
  description         TEXT         NULL,
  historical_context  TEXT         NULL,
  latitude            DOUBLE       NOT NULL,
  longitude           DOUBLE       NOT NULL,
  province            ENUM('Southern','Northern','Eastern','Western','Kigali') NULL,
  district            VARCHAR(80)  NULL,
  sector              VARCHAR(80)  NULL,
  cell                VARCHAR(80)  NULL,
  image_url           VARCHAR(600) NULL,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  is_published        TINYINT(1)   NOT NULL DEFAULT 0,
  created_by          CHAR(36)     NULL,
  verified_by         CHAR(36)     NULL,
  verified_at         DATETIME     NULL,
  review_notes        TEXT         NULL,
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_places_public (verification_status, is_published),
  CONSTRAINT fk_places_by FOREIGN KEY (created_by)  REFERENCES profiles(id) ON DELETE SET NULL,
  CONSTRAINT fk_places_vb FOREIGN KEY (verified_by) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cultural_place_sources (
  id                  CHAR(36)     NOT NULL DEFAULT (UUID()),
  place_id            CHAR(36)     NOT NULL,
  source_title        VARCHAR(255) NOT NULL,
  source_organization VARCHAR(200) NULL,
  source_url          VARCHAR(600) NULL,
  source_type         ENUM('institutional_archive','academic_publication','government_document','oral_history_record','other') NULL,
  notes               TEXT         NULL,
  created_by          CHAR(36)     NULL,
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_sources_place (place_id),
  CONSTRAINT fk_sources_place FOREIGN KEY (place_id)   REFERENCES cultural_places(id) ON DELETE CASCADE,
  CONSTRAINT fk_sources_by    FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Events ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS cultural_events (
  id              CHAR(36)     NOT NULL DEFAULT (UUID()),
  creator_id      CHAR(36)     NOT NULL,
  user_id         CHAR(36)     NULL COMMENT 'same person as creator_id',
  title           VARCHAR(255) NOT NULL,
  description     TEXT         NULL,
  event_date      DATE         NULL,
  start_date      DATETIME     NOT NULL,
  end_date        DATETIME     NULL,
  location        VARCHAR(200) NULL,
  event_type      VARCHAR(60)  NOT NULL DEFAULT 'Cultural',
  category        VARCHAR(80)  NULL,
  image_url       VARCHAR(600) NULL,
  rsvp_count      INT UNSIGNED NOT NULL DEFAULT 0,
  attendees_count INT UNSIGNED NOT NULL DEFAULT 0,
  verified        TINYINT(1)   NOT NULL DEFAULT 0,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_events_start (start_date),
  CONSTRAINT fk_events_creator FOREIGN KEY (creator_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS event_registrations (
  id         CHAR(36)    NOT NULL DEFAULT (UUID()),
  event_id   CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  status     VARCHAR(20) NOT NULL DEFAULT 'attending',
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_registrations (event_id, user_id),
  KEY ix_registrations_user (user_id),
  CONSTRAINT fk_reg_event FOREIGN KEY (event_id) REFERENCES cultural_events(id) ON DELETE CASCADE,
  CONSTRAINT fk_reg_user  FOREIGN KEY (user_id)  REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Courses ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS courses (
  id              CHAR(36)     NOT NULL DEFAULT (UUID()),
  title           VARCHAR(255) NOT NULL,
  description     TEXT         NULL,
  category        VARCHAR(80)  NOT NULL DEFAULT 'Heritage',
  level           ENUM('beginner','intermediate','advanced') NOT NULL DEFAULT 'beginner',
  duration        VARCHAR(40)  NULL,
  instructor_name VARCHAR(160) NULL,
  thumbnail_url   VARCHAR(600) NULL,
  is_published    TINYINT(1)   NOT NULL DEFAULT 1,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS course_lessons (
  id           CHAR(36)     NOT NULL DEFAULT (UUID()),
  course_id    CHAR(36)     NOT NULL,
  lesson_order SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  title        VARCHAR(255) NOT NULL,
  content      MEDIUMTEXT   NOT NULL,
  media_url    VARCHAR(600) NULL,
  media_type   VARCHAR(20)  NOT NULL DEFAULT 'text',
  duration     VARCHAR(40)  NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_lessons (course_id, lesson_order),
  CONSTRAINT fk_lessons_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- course_id is text because the built-in starter course has a short name instead of an id.
CREATE TABLE IF NOT EXISTS enrollments (
  id          CHAR(36)    NOT NULL DEFAULT (UUID()),
  user_id     CHAR(36)    NOT NULL,
  course_id   VARCHAR(60) NOT NULL,
  progress    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  enrolled_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_enrollments (user_id, course_id),
  CONSTRAINT fk_enroll_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Marketplace ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sellers (
  id            CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id       CHAR(36)     NOT NULL,
  business_name VARCHAR(160) NOT NULL,
  phone         VARCHAR(30)  NOT NULL,
  email         VARCHAR(190) NOT NULL DEFAULT '',
  district      VARCHAR(80)  NOT NULL DEFAULT '',
  city          VARCHAR(80)  NOT NULL DEFAULT '',
  description   TEXT         NULL,
  payout_info   VARCHAR(200) NULL,
  status        ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sellers_user (user_id),
  CONSTRAINT fk_sellers_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS marketplace_products (
  id           CHAR(36)      NOT NULL DEFAULT (UUID()),
  seller_id    CHAR(36)      NOT NULL,
  title        VARCHAR(200)  NOT NULL,
  name         VARCHAR(200)  NULL,
  description  TEXT          NULL,
  category     VARCHAR(80)   NOT NULL DEFAULT 'Crafts',
  price        DECIMAL(12,2) NOT NULL DEFAULT 0,
  currency     CHAR(3)       NOT NULL DEFAULT 'RWF',
  stock_count  INT UNSIGNED  NOT NULL DEFAULT 1,
  image_url    VARCHAR(600)  NULL,
  location     VARCHAR(160)  NULL,
  is_featured  TINYINT(1)    NOT NULL DEFAULT 0,
  rating       DECIMAL(3,2)  NULL,
  review_count INT UNSIGNED  NOT NULL DEFAULT 0,
  available    TINYINT(1)    NOT NULL DEFAULT 1,
  verified     TINYINT(1)    NOT NULL DEFAULT 0,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_products (available, created_at),
  KEY ix_products_seller (seller_id),
  CONSTRAINT fk_products_seller FOREIGN KEY (seller_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS marketplace_orders (
  id                    CHAR(36)      NOT NULL DEFAULT (UUID()),
  buyer_id              CHAR(36)      NOT NULL,
  buyer_name            VARCHAR(160)  NOT NULL,
  phone                 VARCHAR(30)   NOT NULL,
  email                 VARCHAR(190)  NULL,
  delivery_address      VARCHAR(300)  NOT NULL,
  district              VARCHAR(80)   NOT NULL,
  city                  VARCHAR(80)   NOT NULL,
  delivery_instructions VARCHAR(500)  NULL,
  total_amount          DECIMAL(14,2) NOT NULL,
  currency              CHAR(3)       NOT NULL DEFAULT 'RWF',
  payment_method        VARCHAR(40)   NOT NULL DEFAULT 'Pay on delivery',
  payment_status        ENUM('pending','paid') NOT NULL DEFAULT 'pending',
  status                ENUM('pending','confirmed','on_the_way','delivered','cancelled') NOT NULL DEFAULT 'pending',
  created_at            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_orders_buyer (buyer_id, created_at),
  CONSTRAINT fk_orders_buyer FOREIGN KEY (buyer_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS marketplace_order_items (
  id          CHAR(36)      NOT NULL DEFAULT (UUID()),
  order_id    CHAR(36)      NOT NULL,
  product_id  CHAR(36)      NULL,
  seller_id   CHAR(36)      NULL,
  title       VARCHAR(200)  NOT NULL COMMENT 'kept even if the product is later removed',
  quantity    INT UNSIGNED  NOT NULL DEFAULT 1,
  unit_price  DECIMAL(12,2) NOT NULL,
  total_price DECIMAL(14,2) NOT NULL,
  PRIMARY KEY (id),
  KEY ix_items_order (order_id),
  KEY ix_items_seller (seller_id),
  CONSTRAINT fk_items_order   FOREIGN KEY (order_id)   REFERENCES marketplace_orders(id)   ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES marketplace_products(id) ON DELETE SET NULL,
  CONSTRAINT fk_items_seller  FOREIGN KEY (seller_id)  REFERENCES profiles(id)             ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Verification requests ───────────────────────────────────────────

CREATE TABLE IF NOT EXISTS verification_applications (
  id                   CHAR(36)     NOT NULL DEFAULT (UUID()),
  user_id              CHAR(36)     NOT NULL,
  full_name            VARCHAR(160) NOT NULL,
  category             VARCHAR(80)  NOT NULL DEFAULT '',
  biography            TEXT         NULL,
  evidence_description TEXT         NULL,
  evidence_links       JSON         NULL,
  awards               TEXT         NULL,
  published_works      TEXT         NULL,
  certificates         TEXT         NULL,
  status               ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  review_notes         TEXT         NULL,
  reviewed_at          DATETIME     NULL,
  created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_verif (status, created_at),
  CONSTRAINT fk_verif_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
