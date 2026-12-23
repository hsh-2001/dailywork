ALTER TABLE "spending_expenses"
  ADD COLUMN "currency" varchar(3) NOT NULL DEFAULT 'USD';

ALTER TABLE "spending_expenses"
  ADD CONSTRAINT "spending_expenses_currency_check"
  CHECK ("currency" IN ('USD', 'KHR'));
