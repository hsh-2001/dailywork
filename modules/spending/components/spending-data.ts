import type { Expense, ExpenseCategoryId, ExpenseCurrency, PaymentMethod } from "@/modules/spending/dtos/expense";
import type { SpendingCategory } from "@/modules/spending/dtos/spendingCategory";

export type { Expense, ExpenseCategoryId, ExpenseCurrency, ExpenseInput, PaymentMethod, TransactionType } from "@/modules/spending/dtos/expense";
export type { SpendingCategory } from "@/modules/spending/dtos/spendingCategory";

export const KHR_PER_USD = 4_000;

export function convertExpenseAmountToUsdCents(expense: Pick<Expense, "amountCents" | "currency">) {
  return expense.currency === "KHR"
    ? expense.amountCents / KHR_PER_USD
    : expense.amountCents;
}

export function formatExpenseAmount(
  amountCents: number,
  currency: ExpenseCurrency,
  locale: string,
) {
  if (currency === "USD") {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amountCents / 100);
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amountCents / 100)} ៛`;
}

export const EXPENSE_CATEGORIES: SpendingCategory[] = [
  { id: "food", label: "Food & Dining", budgetCents: 65_000, color: "#f59e0b", icon: "utensils", isActive: true },
  { id: "transportation", label: "Transportation", budgetCents: 30_000, color: "#0ea5e9", icon: "bus-front", isActive: true },
  { id: "shopping", label: "Shopping", budgetCents: 45_000, color: "#8b5cf6", icon: "shopping-bag", isActive: true },
  { id: "bills", label: "Bills & Utilities", budgetCents: 100_000, color: "#6366f1", icon: "receipt-text", isActive: true },
  { id: "entertainment", label: "Entertainment", budgetCents: 25_000, color: "#ec4899", icon: "clapperboard", isActive: true },
  { id: "healthcare", label: "Healthcare", budgetCents: 35_000, color: "#10b981", icon: "heart-pulse", isActive: true },
  { id: "education", label: "Education", budgetCents: 35_000, color: "#14b8a6", icon: "graduation-cap", isActive: true },
  { id: "other", label: "Other", budgetCents: 15_000, color: "#64748b", icon: "ellipsis", isActive: true },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  "Credit card",
  "Debit card",
  "Cash",
  "Bank transfer",
  "Digital wallet",
];

export const MONTHLY_BUDGET_CENTS = EXPENSE_CATEGORIES.reduce(
  (total, category) => total + (category.isActive ? category.budgetCents : 0),
  0,
);

export function getSpendingBudgetCents(categories: SpendingCategory[]) {
  return categories.reduce(
    (total, category) => total + (category.isActive ? category.budgetCents : 0),
    0,
  );
}

export function getDefaultSpendingCategories(monthlyBudgetCents = MONTHLY_BUDGET_CENTS) {
  const scale = monthlyBudgetCents / MONTHLY_BUDGET_CENTS;
  const categories = EXPENSE_CATEGORIES.map((category) => ({
    ...category,
    budgetCents: Math.round(category.budgetCents * scale),
  }));
  const allocated = categories.reduce((total, category) => total + category.budgetCents, 0);
  categories[categories.length - 1].budgetCents += monthlyBudgetCents - allocated;
  return categories;
}

export function getMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function getPreviousMonthKey(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return getMonthKey(new Date(year, month - 2, 1));
}

export function getDaysInMonth(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month, 0).getDate();
}

export function getMonthLabel(monthKey: string, locale = "en") {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
    new Date(year, month - 1, 1),
  );
}

export function getMonthKeysEndingAt(monthKey: string, count: number) {
  const [year, month] = monthKey.split("-").map(Number);
  return Array.from({ length: count }, (_, index) =>
    getMonthKey(new Date(year, month - count + index, 1)),
  );
}

export function getMonthRange(monthKey: string, months = 6) {
  const monthKeys = getMonthKeysEndingAt(monthKey, months);
  return {
    dateFrom: `${monthKeys[0]}-01`,
    dateTo: `${monthKey}-${String(getDaysInMonth(monthKey)).padStart(2, "0")}`,
  };
}

export function calculateMonthSpending(expenses: Expense[], monthKey: string) {
  return expenses
    .filter((expense) => expense.date.startsWith(`${monthKey}-`) && expense.transactionType === "OUTCOME")
    .reduce((total, expense) => total + convertExpenseAmountToUsdCents(expense), 0);
}

export function calculateMonthIncome(expenses: Expense[], monthKey: string) {
  return expenses
    .filter((expense) => expense.date.startsWith(`${monthKey}-`) && expense.transactionType === "INCOME")
    .reduce((total, expense) => total + convertExpenseAmountToUsdCents(expense), 0);
}

export function calculateDailySeries(expenses: Expense[], monthKey: string) {
  const totals = new Map<string, number>();
  for (const expense of expenses) {
    if (!expense.date.startsWith(`${monthKey}-`) || expense.transactionType !== "OUTCOME") continue;
    totals.set(
      expense.date,
      (totals.get(expense.date) ?? 0) + convertExpenseAmountToUsdCents(expense),
    );
  }
  return Array.from({ length: getDaysInMonth(monthKey) }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");
    const date = `${monthKey}-${day}`;
    return { date, day: index + 1, amountCents: totals.get(date) ?? 0 };
  });
}

export function calculateCategorySpending(
  expenses: Expense[],
  monthKey: string,
  categories: SpendingCategory[] = EXPENSE_CATEGORIES,
) {
  const totals = new Map<ExpenseCategoryId, number>();
  for (const expense of expenses) {
    if (!expense.date.startsWith(`${monthKey}-`) || expense.transactionType !== "OUTCOME") continue;
    totals.set(
      expense.category,
      (totals.get(expense.category) ?? 0) + convertExpenseAmountToUsdCents(expense),
    );
  }
  const totalSpending = Array.from(totals.values()).reduce((total, amount) => total + amount, 0);
  return categories
    .filter((category) => category.isActive || (totals.get(category.id) ?? 0) > 0)
    .map((category) => {
    const amountCents = totals.get(category.id) ?? 0;
    const budgetCents = category.isActive ? category.budgetCents : 0;
    return {
      ...category,
      budgetCents,
      amountCents,
      share: totalSpending > 0 ? amountCents / totalSpending : 0,
      budgetUsage: !category.isActive
        ? 0
        : budgetCents > 0
          ? amountCents / budgetCents
          : amountCents > 0
            ? 1
            : 0,
    };
  })
    .sort((left, right) => right.amountCents - left.amountCents);
}

export function calculateSummary(
  expenses: Expense[],
  monthKey: string,
  monthlyBudgetCents = MONTHLY_BUDGET_CENTS,
  today = new Date(),
) {
  const previousMonth = getPreviousMonthKey(monthKey);
  const spendingCents = calculateMonthSpending(expenses, monthKey);
  const previousSpendingCents = calculateMonthSpending(expenses, previousMonth);
  const incomeCents = calculateMonthIncome(expenses, monthKey);
  const previousIncomeCents = calculateMonthIncome(expenses, previousMonth);
  const [selectedYear, selectedMonth] = monthKey.split("-").map(Number);
  const selectedIsCurrentMonth =
    selectedYear === today.getFullYear() && selectedMonth === today.getMonth() + 1;
  const elapsedDays = selectedIsCurrentMonth
    ? today.getDate()
    : getDaysInMonth(monthKey);
  const previousElapsedDays = Math.min(elapsedDays, getDaysInMonth(previousMonth));
  const dailyAverageCents = elapsedDays > 0 ? spendingCents / elapsedDays : 0;
  const previousDailyAverageCents = previousElapsedDays > 0
    ? previousSpendingCents / previousElapsedDays
    : 0;
  const percentChange = previousSpendingCents > 0
    ? (spendingCents - previousSpendingCents) / previousSpendingCents
    : null;
  const averageChange = previousDailyAverageCents > 0
    ? (dailyAverageCents - previousDailyAverageCents) / previousDailyAverageCents
    : null;

  return {
    spendingCents,
    incomeCents,
    balanceCents: incomeCents - spendingCents,
    previousIncomeCents,
    previousSpendingCents,
    percentChange,
    monthlyBudgetCents,
    remainingCents: monthlyBudgetCents - spendingCents,
    budgetUsage: monthlyBudgetCents > 0 ? spendingCents / monthlyBudgetCents : spendingCents > 0 ? 1 : 0,
    dailyAverageCents,
    previousDailyAverageCents,
    averageChange,
    elapsedDays,
  };
}

export function calculateMonthlySeries(expenses: Expense[], monthKey: string) {
  return getMonthKeysEndingAt(monthKey, 6).map((key) => ({
    month: key,
    amountCents: calculateMonthSpending(expenses, key),
  }));
}
