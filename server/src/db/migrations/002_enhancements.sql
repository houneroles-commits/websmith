-- Migration 002: Profile experience, SEO job slugs, admin hiding, and chat system messages

ALTER TABLE developer_profiles
  ADD COLUMN IF NOT EXISTS years_experience INTEGER NOT NULL DEFAULT 0;

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS slug TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS hidden_by_admin BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS is_system BOOLEAN NOT NULL DEFAULT FALSE;
