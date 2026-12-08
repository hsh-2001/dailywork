CREATE TABLE "tech_feed_settings" (
  "user_id" varchar(255) PRIMARY KEY NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "enabled" boolean NOT NULL DEFAULT false,
  "youtube_enabled" boolean NOT NULL DEFAULT true,
  "x_enabled" boolean NOT NULL DEFAULT false,
  "topics" text NOT NULL DEFAULT 'Java Programming, Spring Boot, DevOps',
  "interval_minutes" integer NOT NULL DEFAULT 60,
  "next_check_at" timestamp,
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE "tech_feed_items" (
  "id" varchar(512) PRIMARY KEY NOT NULL,
  "user_id" varchar(255) NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "sent_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX "tech_feed_items_user_sent_idx" ON "tech_feed_items" ("user_id", "sent_at");
