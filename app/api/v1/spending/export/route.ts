import { and, desc, eq, gte, lte } from "drizzle-orm";
import type { NextRequest } from "next/server";
import db from "@/db/db";
import { spendingExpensesTable } from "@/modules/spending/db/tables/spending_expenses";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { hasPermission } from "@/modules/auth/server/permissions";
import { getUserSpendingCategories } from "@/modules/spending/lib/spending-categories";
import { getWaterTrackingConfig } from "@/modules/daily-tracking/services/daily-tracking-settings.server";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";

const usdCents = (amountCents: number, currency: string) =>
  currency === "KHR" ? amountCents / 4_000 : amountCents;

function csvCell(value: string | number) {
  const text = String(value);
  const safeText = /^[\s]*[=+@-]/u.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

function createSpendingCsv(expenses: Array<{
  name: string;
  amountCents: number;
  currency: string;
  category: string;
  expenseDate: string;
  paymentMethod: string;
  transactionType: string;
  note: string | null;
}>, categories: Array<{ id: string; label: string }>) {
  const categoriesById = new Map(categories.map(({ id, label }) => [id, label]));
  const lines = [
    ["Date", "Description", "Type", "Category", "Payment method", "Amount", "Currency", "USD equivalent", "Note"],
    ...expenses.map((expense) => [
      expense.expenseDate,
      expense.name,
      expense.transactionType,
      categoriesById.get(expense.category) ?? expense.category,
      expense.paymentMethod,
      expense.currency === "KHR"
        ? String(Math.round(expense.amountCents / 100))
        : (expense.amountCents / 100).toFixed(2),
      expense.currency,
      (usdCents(expense.amountCents, expense.currency) / 100).toFixed(2),
      expense.note ?? "",
    ]),
  ];
  return `\uFEFF${lines.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "money-records.view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    const parsedBody = await readJsonBody(request);
    const body = parsedBody.ok && typeof parsedBody.value === "object" && parsedBody.value !== null
      ? parsedBody.value as { monthKey?: unknown; sendToTelegram?: unknown }
      : null;
    const monthKey = typeof body?.monthKey === "string" ? body.monthKey : "";
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
      return ApiResponse.failed("A valid report month is required.", "INVALID_INPUT", 400);
    }
    const dateFrom = `${monthKey}-01`;
    const dateTo = new Date(Date.UTC(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)), 0)).toISOString().slice(0, 10);
    const [rows, categories] = await Promise.all([
      db.select({
        name: spendingExpensesTable.name,
        amountCents: spendingExpensesTable.amountCents,
        currency: spendingExpensesTable.currency,
        category: spendingExpensesTable.category,
        expenseDate: spendingExpensesTable.expenseDate,
        paymentMethod: spendingExpensesTable.paymentMethod,
        transactionType: spendingExpensesTable.transactionType,
        note: spendingExpensesTable.note,
      }).from(spendingExpensesTable)
        .where(and(
          eq(spendingExpensesTable.userId, user.id),
          gte(spendingExpensesTable.expenseDate, dateFrom),
          lte(spendingExpensesTable.expenseDate, dateTo),
        ))
        .orderBy(
          desc(spendingExpensesTable.expenseDate),
          desc(spendingExpensesTable.expenseTime),
          desc(spendingExpensesTable.createdAt),
        ),
      getUserSpendingCategories(user.id),
    ]);
    if (rows.length === 0) return ApiResponse.failed("There are no expenses to export for this month.", "NO_EXPENSES", 404);

    const csv = createSpendingCsv(rows, categories);
    const filename = `spending-report-${monthKey}.csv`;
    if (body?.sendToTelegram === true) {
      const settings = await getWaterTrackingConfig(user.id);
      const chatId = settings.telegramChatId?.trim();
      const apiToken = process.env.TELEGRAM_API_TOKEN;
      const apiCenter = process.env.API_CENTER;
      if (!settings.telegramEnabled || !chatId) return ApiResponse.failed("Enable Telegram delivery and save a chat destination in Telegram settings first.", "TELEGRAM_NOT_CONFIGURED", 503);
      if (!apiToken || !apiCenter) return ApiResponse.failed("Telegram CSV delivery is not configured on the server.", "TELEGRAM_NOT_CONFIGURED", 503);
      let endpoint: URL;
      try {
        const baseUrl = new URL(apiCenter);
        if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) throw new Error("Invalid API Center URL");
        endpoint = new URL("/telegram/send-document", baseUrl);
      } catch {
        return ApiResponse.failed("The server Telegram endpoint is invalid.", "INVALID_TELEGRAM_ENDPOINT", 500);
      }
      const form = new FormData();
      form.set("chatId", chatId);
      form.set("document", new Blob([csv], { type: "text/csv;charset=utf-8" }), filename);
      form.set("caption", `Spending CSV (${monthKey}, ${rows.length} expenses)`);
      const telegramResponse = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}` },
        body: form,
        signal: AbortSignal.timeout(20_000),
      });
      const result = await telegramResponse.json().catch(() => null) as { ok?: boolean; error?: string; details?: string } | null;
      if (!telegramResponse.ok || !result?.ok) {
        console.error("Unable to send spending CSV through API Center", { status: telegramResponse.status, error: result?.error, details: result?.details });
        const detail = result?.details || result?.error;
        return ApiResponse.failed(detail ? `Telegram could not send the CSV: ${detail}` : "Telegram could not send the CSV. Check the bot and destination settings.", "TELEGRAM_SEND_FAILED", 502);
      }
      return ApiResponse.success({ sent: true });
    }
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Unable to export spending report", error);
    return ApiResponse.failed("Unable to export spending report.", "EXPORT_FAILED", 500);
  }
}
