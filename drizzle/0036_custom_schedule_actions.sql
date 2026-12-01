CREATE TABLE "custom_schedule_actions" (
  "id" uuid PRIMARY KEY NOT NULL,
  "custom_schedule_id" integer NOT NULL REFERENCES "custom_schedules"("id") ON DELETE CASCADE,
  "user_id" varchar(255) NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "scheduled_on" varchar(10) NOT NULL,
  "expires_at" timestamp NOT NULL,
  "used_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX "custom_schedule_actions_expires_at_idx" ON "custom_schedule_actions" ("expires_at");
CREATE INDEX "custom_schedule_actions_schedule_id_idx" ON "custom_schedule_actions" ("custom_schedule_id");
