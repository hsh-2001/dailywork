ALTER TABLE "water_reminder_settings"
  ADD COLUMN IF NOT EXISTS "reminder_message" varchar(500) NOT NULL DEFAULT 'A quick reminder to pause and drink some water.';
