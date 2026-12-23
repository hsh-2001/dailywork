ALTER TABLE "salary_settings" RENAME TO "money_settings";

ALTER TABLE "money_settings"
  RENAME CONSTRAINT "salary_settings_pkey" TO "money_settings_pkey";

ALTER TABLE "money_settings"
  RENAME CONSTRAINT "salary_settings_user_id_users_user_id_fk"
  TO "money_settings_user_id_users_user_id_fk";

ALTER TABLE "money_settings"
  ADD COLUMN "monthly_budget_cents" integer NOT NULL DEFAULT 0;

UPDATE "money_settings"
SET "monthly_budget_cents" = 350000
WHERE "currency" = 'USD';

ALTER TABLE "money_settings"
  ADD CONSTRAINT "money_settings_monthly_budget_cents_check"
  CHECK ("monthly_budget_cents" >= 0);
