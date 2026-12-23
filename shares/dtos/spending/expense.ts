export type ExpenseCategoryId =
  | "food"
  | "transportation"
  | "shopping"
  | "bills"
  | "entertainment"
  | "healthcare"
  | "education"
  | "other";

export type PaymentMethod =
  | "Credit card"
  | "Debit card"
  | "Cash"
  | "Bank transfer"
  | "Digital wallet";

export type ExpenseCurrency = "USD" | "KHR";

export type ExpenseInput = {
  name: string;
  amountCents: number;
  currency: ExpenseCurrency;
  category: ExpenseCategoryId;
  date: string;
  paymentMethod: PaymentMethod;
  note?: string;
  receiptName?: string | null;
  receiptDataUrl?: string | null;
};

export type Expense = ExpenseInput & {
  id: string;
  status: "PAID";
  createdAt: string;
};
