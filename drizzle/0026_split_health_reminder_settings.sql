CREATE TABLE "health_reminder_settings" (
  "user_id" varchar(255) PRIMARY KEY NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "eye_break_goal" integer NOT NULL DEFAULT 8,
  "eye_reminders_enabled" boolean NOT NULL DEFAULT false,
  "eye_reminder_interval_minutes" integer NOT NULL DEFAULT 20,
  "eye_reminder_message" varchar(500) NOT NULL DEFAULT '',
  "next_eye_reminder_at" timestamp,
  "movement_goal_minutes" integer NOT NULL DEFAULT 30,
  "movement_reminders_enabled" boolean NOT NULL DEFAULT false,
  "movement_reminder_interval_minutes" integer NOT NULL DEFAULT 60,
  "movement_reminder_message" varchar(500) NOT NULL DEFAULT 'Take a short stretch or movement break.',
  "next_movement_reminder_at" timestamp,
  "updated_at" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT "health_reminder_eye_interval_minutes_check" CHECK ("eye_reminder_interval_minutes" BETWEEN 1 AND 240),
  CONSTRAINT "health_reminder_eye_break_goal_check" CHECK ("eye_break_goal" BETWEEN 1 AND 24),
  CONSTRAINT "health_reminder_movement_interval_minutes_check" CHECK ("movement_reminder_interval_minutes" BETWEEN 1 AND 240),
  CONSTRAINT "health_reminder_movement_goal_minutes_check" CHECK ("movement_goal_minutes" BETWEEN 5 AND 300)
);

INSERT INTO "health_reminder_settings" (
  "user_id",
  "eye_break_goal",
  "eye_reminders_enabled",
  "eye_reminder_interval_minutes",
  "eye_reminder_message",
  "next_eye_reminder_at",
  "movement_goal_minutes",
  "movement_reminders_enabled",
  "movement_reminder_interval_minutes",
  "movement_reminder_message",
  "next_movement_reminder_at",
  "updated_at"
)
SELECT
  "user_id",
  "eye_break_goal",
  "eye_reminders_enabled",
  "eye_reminder_interval_minutes",
  "eye_reminder_message",
  "next_eye_reminder_at",
  "movement_goal_minutes",
  "movement_reminders_enabled",
  "movement_reminder_interval_minutes",
  "movement_reminder_message",
  "next_movement_reminder_at",
  "updated_at"
FROM "water_reminder_settings";

CREATE INDEX "health_reminder_settings_eye_due_idx"
  ON "health_reminder_settings" ("next_eye_reminder_at");
CREATE INDEX "health_reminder_settings_movement_due_idx"
  ON "health_reminder_settings" ("next_movement_reminder_at");

ALTER TABLE "water_reminder_settings"
  DROP CONSTRAINT IF EXISTS "eye_reminder_interval_minutes_check",
  DROP CONSTRAINT IF EXISTS "eye_break_goal_check",
  DROP CONSTRAINT IF EXISTS "movement_reminder_interval_minutes_check",
  DROP CONSTRAINT IF EXISTS "movement_goal_minutes_check",
  DROP COLUMN "eye_break_goal",
  DROP COLUMN "eye_reminders_enabled",
  DROP COLUMN "eye_reminder_interval_minutes",
  DROP COLUMN "eye_reminder_message",
  DROP COLUMN "next_eye_reminder_at",
  DROP COLUMN "movement_goal_minutes",
  DROP COLUMN "movement_reminders_enabled",
  DROP COLUMN "movement_reminder_interval_minutes",
  DROP COLUMN "movement_reminder_message",
  DROP COLUMN "next_movement_reminder_at";
