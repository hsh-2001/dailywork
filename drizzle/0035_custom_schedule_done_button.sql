ALTER TABLE "custom_schedules"
  ADD COLUMN "done_button_enabled" boolean DEFAULT false NOT NULL,
  ADD COLUMN "completed_on" varchar(10);
