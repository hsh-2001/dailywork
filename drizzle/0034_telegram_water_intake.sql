CREATE TABLE "water_intake_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar(255) NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "amount_ml" integer NOT NULL,
  "logged_on" varchar(10) NOT NULL,
  "source" varchar(20) DEFAULT 'manual' NOT NULL,
  "action_id" uuid,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX "water_intake_logs_user_date_idx" ON "water_intake_logs" ("user_id", "logged_on");
CREATE UNIQUE INDEX "water_intake_logs_action_id_unique" ON "water_intake_logs" ("action_id");

CREATE TABLE "water_reminder_actions" (
  "id" uuid PRIMARY KEY NOT NULL,
  "user_id" varchar(255) NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "amount_ml" integer NOT NULL,
  "expires_at" timestamp NOT NULL,
  "used_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX "water_reminder_actions_expires_at_idx" ON "water_reminder_actions" ("expires_at");
