ALTER TABLE "water_reminder_settings"
  DROP COLUMN IF EXISTS "reminder_message";

ALTER TABLE "health_reminder_settings"
  DROP COLUMN IF EXISTS "eye_reminder_message",
  DROP COLUMN IF EXISTS "movement_reminder_message",
  DROP COLUMN IF EXISTS "movement_reminder_actions";
