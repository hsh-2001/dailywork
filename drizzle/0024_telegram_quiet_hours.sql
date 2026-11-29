ALTER TABLE "water_reminder_settings"
  ADD COLUMN IF NOT EXISTS "quiet_hours_enabled" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "quiet_hours_start" varchar(5) NOT NULL DEFAULT '22:00',
  ADD COLUMN IF NOT EXISTS "quiet_hours_end" varchar(5) NOT NULL DEFAULT '07:00',
  ADD COLUMN IF NOT EXISTS "time_zone" varchar(64) NOT NULL DEFAULT 'UTC';
