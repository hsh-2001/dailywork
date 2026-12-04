CREATE TABLE "wellness_tracking_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" varchar(255) NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "activity" varchar(16) NOT NULL,
  "amount" integer NOT NULL,
  "logged_on" varchar(10) NOT NULL,
  "source" varchar(20) NOT NULL DEFAULT 'telegram',
  "created_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX "wellness_tracking_logs_user_date_idx" ON "wellness_tracking_logs" ("user_id", "logged_on");
CREATE TABLE "wellness_tracking_actions" (
  "id" uuid PRIMARY KEY NOT NULL,
  "user_id" varchar(255) NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "activity" varchar(16) NOT NULL,
  "amount" integer NOT NULL,
  "expires_at" timestamp NOT NULL,
  "used_at" timestamp,
  "status" varchar(16) NOT NULL DEFAULT 'pending',
  "created_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX "wellness_tracking_actions_expires_at_idx" ON "wellness_tracking_actions" ("expires_at");
