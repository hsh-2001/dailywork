ALTER TABLE "water_reminder_settings"
  DROP CONSTRAINT IF EXISTS "water_reminder_interval_minutes_check";

ALTER TABLE "water_reminder_settings"
  ADD CONSTRAINT "water_reminder_interval_minutes_check"
  CHECK ("interval_minutes" BETWEEN 1 AND 240);
