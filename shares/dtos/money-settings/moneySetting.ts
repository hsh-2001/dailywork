import type { SpendingCategory } from "@/shares/dtos/spending/spendingCategory";

export interface MoneySetting {
  currency: "USD";
  monthlyBudgetCents: number;
  categories: SpendingCategory[];
}

export interface MoneySettingResponse {
  data: MoneySetting;
}
