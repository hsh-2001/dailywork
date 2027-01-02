import type { Expense, ExpenseCurrency, ExpenseInput, TransactionType } from "@/modules/spending/dtos/expense";
import { PAYMENT_METHODS } from "@/modules/spending/components/spending-data";
import { spendingExpensesTable } from "@/modules/spending/db/tables/spending_expenses";

const paymentMethods = new Set<string>(PAYMENT_METHODS);
const currencies = new Set(["USD", "KHR"]);

function isExpenseCategory(
  value: string,
  allowedCategoryIds: ReadonlySet<string>,
): value is ExpenseInput["category"] {
  return /^[a-z0-9-]{1,32}$/i.test(value) && allowedCategoryIds.has(value);
}

function isPaymentMethod(value: string): value is ExpenseInput["paymentMethod"] {
  return paymentMethods.has(value);
}

function isExpenseCurrency(value: string): value is ExpenseCurrency {
  return currencies.has(value);
}

function isTransactionType(value: unknown): value is TransactionType {
  return value === "INCOME" || value === "OUTCOME";
}

export function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidTime(value: unknown): value is string {
  return typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isValidReceiptDataUrl(value: string) {
  return value.length <= 1_400_000 &&
    /^data:(?:image\/(?:png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

export function parseExpenseInput(
  value: unknown,
  allowedCategoryIds: ReadonlySet<string>,
): ExpenseInput | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const date = typeof body.date === "string" ? body.date : "";
  const time = body.time;
  const currency = body.currency === undefined ? "USD" : body.currency;
  const transactionType = body.transactionType === undefined ? "OUTCOME" : body.transactionType;
  const note = body.note;
  const receiptName = body.receiptName;
  const receiptDataUrl = body.receiptDataUrl;

  if (
    !name ||
    name.length > 120 ||
    typeof body.amountCents !== "number" ||
    !Number.isInteger(body.amountCents) ||
    body.amountCents <= 0 ||
    body.amountCents > 1_000_000_000 ||
    typeof currency !== "string" ||
    !isExpenseCurrency(currency) ||
    !isTransactionType(transactionType) ||
    (currency === "KHR" && body.amountCents % 100 !== 0) ||
    typeof body.category !== "string" ||
    !isExpenseCategory(body.category, allowedCategoryIds) ||
    !isValidDate(date) ||
    (time !== undefined && time !== null && !isValidTime(time)) ||
    typeof body.paymentMethod !== "string" ||
    !isPaymentMethod(body.paymentMethod) ||
    (note !== undefined && note !== null && (typeof note !== "string" || note.length > 240)) ||
    (receiptName !== undefined && receiptName !== null &&
      (typeof receiptName !== "string" || receiptName.length > 255)) ||
    (receiptDataUrl !== undefined && receiptDataUrl !== null &&
      (typeof receiptDataUrl !== "string" || !isValidReceiptDataUrl(receiptDataUrl))) ||
    (typeof receiptDataUrl === "string" && typeof receiptName !== "string")
  ) {
    return null;
  }

  return {
    name,
    amountCents: body.amountCents,
    currency,
    transactionType,
    category: body.category,
    date,
    time: isValidTime(time) ? time : time === null ? undefined : undefined,
    paymentMethod: body.paymentMethod,
    note: typeof note === "string" && note.trim() ? note.trim() : undefined,
    receiptName: typeof receiptName === "string"
      ? receiptName.trim() || null
      : receiptName === null ? null : undefined,
    receiptDataUrl: typeof receiptDataUrl === "string"
      ? receiptDataUrl
      : receiptDataUrl === null ? null : undefined,
  };
}

type ExpenseRow = Pick<
  typeof spendingExpensesTable.$inferSelect,
  "id" | "name" | "amountCents" | "currency" | "transactionType" | "category" | "expenseDate" |
  "expenseTime" | "paymentMethod" | "note" | "receiptName" | "status" | "createdAt"
>;

export function toExpenseResponse(
  row: ExpenseRow,
): Expense {
  if (!isExpenseCurrency(row.currency)) {
    throw new Error("Stored expense has an invalid currency.");
  }
  if (!isTransactionType(row.transactionType)) {
    throw new Error("Stored expense has an invalid transaction type.");
  }
  if (!/^[a-z0-9-]{1,32}$/i.test(row.category) || !isPaymentMethod(row.paymentMethod)) {
    throw new Error("Stored expense has an invalid category or payment method.");
  }
  if (row.status !== "PAID") throw new Error("Stored expense has an invalid status.");
  return {
    id: row.id,
    name: row.name,
    amountCents: row.amountCents,
    currency: row.currency,
    transactionType: row.transactionType,
    category: row.category,
    date: row.expenseDate,
    time: row.expenseTime ?? undefined,
    paymentMethod: row.paymentMethod,
    note: row.note ?? undefined,
    receiptName: row.receiptName ?? undefined,
    status: "PAID",
    createdAt: row.createdAt.toISOString(),
  };
}
