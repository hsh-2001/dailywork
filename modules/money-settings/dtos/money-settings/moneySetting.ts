import type { SpendingCategory } from "@/modules/spending/dtos/spendingCategory";

export interface MoneySetting {
  currency: "USD";
  monthlyBudgetCents: number;
  categories: SpendingCategory[];
}

export interface MoneySettingResponse {
  data: MoneySetting;
}
