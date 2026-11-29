ALTER TABLE "custom_schedules"
  ADD COLUMN "schedule_date" varchar(10);

ALTER TABLE "custom_schedules"
  ADD CONSTRAINT "custom_schedules_date_format_check"
  CHECK ("schedule_date" IS NULL OR "schedule_date" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');

CREATE INDEX "custom_schedules_enabled_date_idx"
  ON "custom_schedules" ("enabled", "schedule_date");
