UPDATE "water_reminder_settings"
SET "eye_reminder_message" = 'Take a quick screen break. Focus on something about 20 feet away for 20 seconds, and let your eyes relax. Your eyes will thank you! ✨'
WHERE "eye_reminder_message" = 'Look at something about 20 feet away for 20 seconds.';

ALTER TABLE "water_reminder_settings"
  ALTER COLUMN "eye_reminder_message"
  SET DEFAULT 'Take a quick screen break. Focus on something about 20 feet away for 20 seconds, and let your eyes relax. Your eyes will thank you! ✨';
