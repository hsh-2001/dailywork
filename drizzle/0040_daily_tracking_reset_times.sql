ALTER TABLE "water_reminder_settings"
  ADD COLUMN "daily_reset_at" varchar(5) NOT NULL DEFAULT '00:00';

ALTER TABLE "health_reminder_settings"
  ADD COLUMN "eye_daily_reset_at" varchar(5) NOT NULL DEFAULT '00:00',
  ADD COLUMN "movement_daily_reset_at" varchar(5) NOT NULL DEFAULT '00:00';
