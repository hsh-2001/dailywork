export interface MoneySetting {
  currency: "USD";
  monthlyBudgetCents: number;
}

export interface MoneySettingResponse {
  data: MoneySetting;
}
