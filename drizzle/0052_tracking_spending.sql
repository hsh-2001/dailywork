CREATE TABLE IF NOT EXISTS "spending_expenses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" varchar(255) NOT NULL REFERENCES "users" ("user_id") ON DELETE CASCADE,
  "name" varchar(120) NOT NULL,
  "amount_cents" integer NOT NULL,
  "category" varchar(32) NOT NULL,
  "expense_date" date NOT NULL,
  "payment_method" varchar(32) NOT NULL,
  "note" varchar(240),
  "receipt_name" varchar(255),
  "receipt_data_url" text,
  "status" varchar(16) NOT NULL DEFAULT 'PAID',
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

ALTER TABLE "spending_expenses"
  ADD CONSTRAINT "spending_expenses_amount_cents_check" CHECK ("amount_cents" > 0);

CREATE INDEX IF NOT EXISTS "spending_expenses_user_date_idx"
  ON "spending_expenses" ("user_id", "expense_date");
