ALTER TABLE "water_reminder_settings"
  ALTER COLUMN "time_zone" SET DEFAULT 'Asia/Phnom_Penh';

UPDATE "water_reminder_settings"
SET "time_zone" = 'Asia/Phnom_Penh';
