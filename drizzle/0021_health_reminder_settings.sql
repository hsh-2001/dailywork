ALTER TABLE "water_reminder_settings"
  ADD COLUMN "eye_break_goal" integer NOT NULL DEFAULT 8,
  ADD COLUMN "eye_reminders_enabled" boolean NOT NULL DEFAULT false,
  ADD COLUMN "eye_reminder_interval_minutes" integer NOT NULL DEFAULT 20,
  ADD COLUMN "eye_reminder_message" varchar(500) NOT NULL DEFAULT 'Look at something about 20 feet away for 20 seconds.',
  ADD COLUMN "next_eye_reminder_at" timestamp,
  ADD COLUMN "movement_goal_minutes" integer NOT NULL DEFAULT 30,
  ADD COLUMN "movement_reminders_enabled" boolean NOT NULL DEFAULT false,
  ADD COLUMN "movement_reminder_interval_minutes" integer NOT NULL DEFAULT 60,
  ADD COLUMN "movement_reminder_message" varchar(500) NOT NULL DEFAULT 'Take a short stretch or movement break.',
  ADD COLUMN "next_movement_reminder_at" timestamp;

ALTER TABLE "water_reminder_settings"
  ADD CONSTRAINT "eye_reminder_interval_minutes_check"
    CHECK ("eye_reminder_interval_minutes" BETWEEN 1 AND 240),
  ADD CONSTRAINT "eye_break_goal_check"
    CHECK ("eye_break_goal" BETWEEN 1 AND 24),
  ADD CONSTRAINT "movement_reminder_interval_minutes_check"
    CHECK ("movement_reminder_interval_minutes" BETWEEN 1 AND 240),
  ADD CONSTRAINT "movement_goal_minutes_check"
    CHECK ("movement_goal_minutes" BETWEEN 5 AND 300);

CREATE INDEX "eye_reminder_settings_due_idx"
  ON "water_reminder_settings" ("next_eye_reminder_at");
CREATE INDEX "movement_reminder_settings_due_idx"
  ON "water_reminder_settings" ("next_movement_reminder_at");
