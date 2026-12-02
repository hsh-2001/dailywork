ALTER TABLE "custom_schedules"
  ADD COLUMN "repeat_interval_minutes" integer,
  ADD COLUMN "repeat_until_time" varchar(5),
  ADD COLUMN "last_triggered_at" varchar(16);

ALTER TABLE "custom_schedules"
  ADD CONSTRAINT "custom_schedules_time_interval_check"
  CHECK (
    ("repeat_interval_minutes" IS NULL AND "repeat_until_time" IS NULL)
    OR (
      "repeat_interval_minutes" IS NOT NULL
      AND "repeat_until_time" IS NOT NULL
      AND
      "repeat_interval_minutes" BETWEEN 1 AND 1440
      AND "repeat_until_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      AND "repeat_until_time" > "scheduled_time"
    )
  );
