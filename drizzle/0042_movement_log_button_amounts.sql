ALTER TABLE "health_reminder_settings"
  ADD COLUMN "movement_quick_add_minutes" integer NOT NULL DEFAULT 5,
  ADD COLUMN "movement_large_add_minutes" integer NOT NULL DEFAULT 10,
  ADD COLUMN "movement_undo_minutes" integer NOT NULL DEFAULT 5;
