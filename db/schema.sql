-- =====================================================================
-- AccessHub - Database Schema
-- Safe to run multiple times (idempotent)
-- =====================================================================

BEGIN;

-- 1. Extensions -------------------------------------------------------
-- pgcrypto: lets DBeaver / SQL create bcrypt hashes with crypt() + gen_salt('bf')
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Users table ------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username       VARCHAR(50)  NOT NULL,
  email          VARCHAR(255) NOT NULL,
  password_hash  TEXT         NOT NULL,
  full_name      VARCHAR(100),
  city           VARCHAR(100),
  state          VARCHAR(100),
  country        VARCHAR(100),
  role           VARCHAR(20)  NOT NULL DEFAULT 'user',
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  last_login_at  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

  CONSTRAINT users_username_format_chk
    CHECK (username ~ '^[A-Za-z0-9_]{3,50}$'),

  CONSTRAINT users_email_format_chk
    CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),

  CONSTRAINT users_password_hash_bcrypt_chk
    CHECK (password_hash ~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'),

  CONSTRAINT users_role_chk
    CHECK (role IN ('user', 'admin'))
);

-- 3. Case-insensitive unique indexes ----------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_uq ON users (LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uq    ON users (LOWER(email));

-- 4. Auto-update updated_at on every UPDATE ---------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER users_set_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- 5. Login sessions (used by connect-pg-simple) -----------------------
CREATE TABLE IF NOT EXISTS user_sessions (
  sid     VARCHAR      NOT NULL PRIMARY KEY,
  sess    JSON         NOT NULL,
  expire  TIMESTAMP(6) NOT NULL
);

CREATE INDEX IF NOT EXISTS user_sessions_expire_idx ON user_sessions (expire);

COMMIT;