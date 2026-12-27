ALTER TABLE "spending_expenses"
  ADD COLUMN "transaction_type" varchar(7) NOT NULL DEFAULT 'OUTCOME';

ALTER TABLE "spending_expenses"
  ADD CONSTRAINT "spending_expenses_transaction_type_check"
  CHECK ("transaction_type" IN ('INCOME', 'OUTCOME'));
