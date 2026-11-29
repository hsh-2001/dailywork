CREATE TABLE "custom_schedules" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar(255) NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "title" varchar(100) NOT NULL,
  "description" varchar(500) NOT NULL DEFAULT '',
  "scheduled_time" varchar(5) NOT NULL,
  "days_of_week" jsonb NOT NULL DEFAULT '[1,2,3,4,5,6,7]'::jsonb,
  "notification_enabled" boolean NOT NULL DEFAULT true,
  "enabled" boolean NOT NULL DEFAULT true,
  "last_triggered_on" varchar(10),
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT "custom_schedules_time_format_check"
    CHECK ("scheduled_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);

CREATE INDEX "custom_schedules_user_id_idx" ON "custom_schedules" ("user_id");
CREATE INDEX "custom_schedules_enabled_time_idx" ON "custom_schedules" ("enabled", "scheduled_time");
