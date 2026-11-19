CREATE TABLE IF NOT EXISTS "water_reminder_settings" (
  "user_id" varchar(255) PRIMARY KEY NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "enabled" boolean NOT NULL DEFAULT false,
  "telegram_enabled" boolean NOT NULL DEFAULT false,
  "interval_minutes" integer NOT NULL DEFAULT 60,
  "goal_ml" integer NOT NULL DEFAULT 2000,
  "serving_ml" integer NOT NULL DEFAULT 250,
  "next_reminder_at" timestamp,
  "updated_at" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT "water_reminder_interval_minutes_check" CHECK ("interval_minutes" BETWEEN 5 AND 240),
  CONSTRAINT "water_reminder_goal_ml_check" CHECK ("goal_ml" BETWEEN 250 AND 6000),
  CONSTRAINT "water_reminder_serving_ml_check" CHECK ("serving_ml" BETWEEN 100 AND 1000)
);

CREATE INDEX IF NOT EXISTS "water_reminder_settings_due_idx"
  ON "water_reminder_settings" ("next_reminder_at");
