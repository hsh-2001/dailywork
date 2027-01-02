ALTER TABLE "spending_expenses"
  ADD COLUMN IF NOT EXISTS "receipt_object_key" varchar(512);
