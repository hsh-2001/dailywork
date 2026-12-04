ALTER TABLE "custom_schedule_actions"
  ADD COLUMN "status" varchar(16) NOT NULL DEFAULT 'pending';

UPDATE "custom_schedule_actions"
SET "status" = 'done'
WHERE "used_at" IS NOT NULL;
