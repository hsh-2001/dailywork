export type ExpenseCategoryId = string;

export type PaymentMethod =
  | "Credit card"
  | "Debit card"
  | "Cash"
  | "Bank transfer"
  | "Digital wallet";

export type ExpenseCurrency = "USD" | "KHR";
export type TransactionType = "INCOME" | "OUTCOME";

export type ExpenseInput = {
  name: string;
  amountCents: number;
  currency: ExpenseCurrency;
  transactionType: TransactionType;
  category: ExpenseCategoryId;
  date: string;
  time?: string;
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
