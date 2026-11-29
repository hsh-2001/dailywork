ALTER TABLE "water_reminder_settings"
  ADD COLUMN IF NOT EXISTS "telegram_chat_id" varchar(255);
