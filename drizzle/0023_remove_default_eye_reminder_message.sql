UPDATE "water_reminder_settings"
SET "eye_reminder_message" = ''
WHERE "eye_reminder_message" IN (
  'Look at something about 20 feet away for 20 seconds.',
  'Take a quick screen break. Focus on something about 20 feet away for 20 seconds, and let your eyes relax. Your eyes will thank you! ✨'
);

ALTER TABLE "water_reminder_settings"
  ALTER COLUMN "eye_reminder_message" SET DEFAULT '';
