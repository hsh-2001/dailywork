import { and, desc, eq, gte, lte } from "drizzle-orm";
import type { NextRequest } from "next/server";
import fontkit from "fontkit";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import db from "@/db/db";
import { spendingExpensesTable } from "@/db/tables/spending_expenses";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { getUserSpendingCategories } from "@/lib/spending-categories";
import { getWaterTrackingConfig } from "@/services/daily-tracking-settings.server";
import { ApiResponse } from "@/shares/types/apiResponse";
import { KHMER_FONT_BASE64 } from "./khmer-font-data";

const usdCents = (amountCents: number, currency: string) =>
  currency === "KHR" ? amountCents / 4_000 : amountCents;
const safeText = (value: unknown) => String(value ?? "-")
  .replace(/[^\x20-\x7E\u1780-\u17FF\u19E0-\u19FF\u200C-\u200D\u25CC]/gu, "?")
  .trim() || "-";

function splitTextRuns(text: string, regular: PDFFont, khmer: PDFFont) {
  const parts = text.match(/[\u1780-\u17FF\u19E0-\u19FF\u200C-\u200D\u25CC]+|[^\u1780-\u17FF\u19E0-\u19FF\u200C-\u200D\u25CC]+/gu) ?? [];
  return parts.map((part) => ({
    text: part,
    font: /[\u1780-\u17FF\u19E0-\u19FF\u200C-\u200D\u25CC]/u.test(part) ? khmer : regular,
  }));
}

function drawTextFit(page: PDFPage, text: string, x: number, y: number, width: number, regular: PDFFont, khmer: PDFFont, size: number, color = rgb(0.13, 0.18, 0.27)) {
  let output = safeText(text);
  const measure = (value: string) => splitTextRuns(value, regular, khmer)
    .reduce((total, run) => total + run.font.widthOfTextAtSize(run.text, size), 0);
  while (output.length > 1 && measure(output) > width) output = `${output.slice(0, -2)}...`;
  let cursor = x;
  for (const run of splitTextRuns(output, regular, khmer)) {
    page.drawText(run.text, { x: cursor, y, size, font: run.font, color });
    cursor += run.font.widthOfTextAtSize(run.text, size);
  }
}

async function createSpendingPdf(expenses: Array<{
  name: string;
  amountCents: number;
  currency: string;
  category: string;
  expenseDate: string;
  paymentMethod: string;
  note: string | null;
}>, monthKey: string, categories: Array<{ id: string; label: string }>) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Spending report ${monthKey}`);
  pdf.setCreator("Daily Work");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.registerFontkit(fontkit as unknown as Parameters<typeof pdf.registerFontkit>[0]);
  const khmer = await pdf.embedFont(Uint8Array.from(atob(KHMER_FONT_BASE64), (character) => character.charCodeAt(0)), { subset: false });
  const pageSize: [number, number] = [842, 595];
  const margin = 36;
  const columns = [
    { label: "DATE", width: 72 },
    { label: "DESCRIPTION", width: 185 },
    { label: "CATEGORY", width: 115 },
    { label: "PAYMENT", width: 100 },
    { label: "AMOUNT", width: 90 },
    { label: "USD EQUIVALENT", width: 90 },
    { label: "NOTE", width: 118 },
  ];
  const totalUsdCents = expenses.reduce((sum, expense) => sum + usdCents(expense.amountCents, expense.currency), 0);
  const categoriesById = new Map(categories.map(({ id, label }) => [id, label]));
  const rowsPerPage = 17;
  const pageCount = Math.max(1, Math.ceil(expenses.length / rowsPerPage));

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    const page = pdf.addPage(pageSize);
    page.drawRectangle({ x: 0, y: 0, width: pageSize[0], height: pageSize[1], color: rgb(1, 1, 1) });
    page.drawRectangle({ x: 0, y: 503, width: pageSize[0], height: 92, color: rgb(0.10, 0.17, 0.28) });
    page.drawText("SPENDING REPORT", { x: margin, y: 558, size: 18, font: bold, color: rgb(1, 1, 1) });
    page.drawText(`${monthKey}  |  ${expenses.length} expenses  |  Total USD equivalent: $${(totalUsdCents / 100).toFixed(2)}`, {
      x: margin,
      y: 535,
      size: 9,
      font: regular,
      color: rgb(0.82, 0.86, 0.92),
    });
    page.drawText(`PAGE ${pageIndex + 1} OF ${pageCount}`, {
      x: 724,
      y: 558,
      size: 8,
      font: bold,
      color: rgb(0.82, 0.86, 0.92),
    });

    const headerY = 468;
    page.drawRectangle({ x: margin, y: headerY, width: 770, height: 24, color: rgb(0.91, 0.94, 0.98) });
    let x = margin;
    for (const column of columns) {
      drawTextFit(page, column.label, x + 6, headerY + 8, column.width - 12, bold, khmer, 7, rgb(0.322, 0.4, 0.847));
      x += column.width;
    }

    const visible = expenses.slice(pageIndex * rowsPerPage, (pageIndex + 1) * rowsPerPage);
    visible.forEach((expense, rowIndex) => {
      const y = headerY - 25 - rowIndex * 25;
      page.drawRectangle({
        x: margin,
        y,
        width: 770,
        height: 25,
        color: rowIndex % 2 ? rgb(0.97, 0.98, 0.99) : rgb(1, 1, 1),
        borderColor: rgb(0.89, 0.91, 0.94),
        borderWidth: 0.35,
      });
      const amount = `${expense.currency} ${(expense.amountCents / 100).toLocaleString("en-US", { minimumFractionDigits: expense.currency === "USD" ? 2 : 0, maximumFractionDigits: expense.currency === "USD" ? 2 : 0 })}`;
      const values = [
        expense.expenseDate,
        expense.name,
        categoriesById.get(expense.category) ?? expense.category,
        expense.paymentMethod,
        amount,
        `$${(usdCents(expense.amountCents, expense.currency) / 100).toFixed(2)}`,
        expense.note ?? "—",
      ];
      let cellX = margin;
      values.forEach((value, columnIndex) => {
        drawTextFit(page, value, cellX + 6, y + 9, columns[columnIndex].width - 12, columnIndex === 4 || columnIndex === 5 ? bold : regular, khmer, 7.5);
        cellX += columns[columnIndex].width;
      });
    });
    page.drawLine({ start: { x: margin, y: 30 }, end: { x: 806, y: 30 }, thickness: 0.7, color: rgb(0.89, 0.91, 0.94) });
    page.drawText("Daily Work  |  Spending", { x: margin, y: 17, size: 7, font: regular, color: rgb(0.39, 0.45, 0.54) });
  }
  return pdf.save();
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    const body = await request.json().catch(() => null) as { monthKey?: unknown; sendToTelegram?: unknown } | null;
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
        note: spendingExpensesTable.note,
      }).from(spendingExpensesTable)
        .where(and(
          eq(spendingExpensesTable.userId, user.id),
          gte(spendingExpensesTable.expenseDate, dateFrom),
          lte(spendingExpensesTable.expenseDate, dateTo),
        ))
        .orderBy(desc(spendingExpensesTable.expenseDate), desc(spendingExpensesTable.createdAt)),
      getUserSpendingCategories(user.id),
    ]);
    if (rows.length === 0) return ApiResponse.failed("There are no expenses to export for this month.", "NO_EXPENSES", 404);

    const pdf = await createSpendingPdf(rows, monthKey, categories);
    const pdfBuffer = Uint8Array.from(pdf).buffer;
    const filename = `spending-report-${monthKey}.pdf`;
    if (body?.sendToTelegram === true) {
      const settings = await getWaterTrackingConfig(user.id);
      const chatId = settings.telegramChatId?.trim();
      const apiToken = process.env.TELEGRAM_API_TOKEN;
      const apiCenter = process.env.API_CENTER;
      if (!settings.telegramEnabled || !chatId) return ApiResponse.failed("Enable Telegram delivery and save a chat destination in Telegram settings first.", "TELEGRAM_NOT_CONFIGURED", 503);
      if (!apiToken || !apiCenter) return ApiResponse.failed("Telegram PDF delivery is not configured on the server.", "TELEGRAM_NOT_CONFIGURED", 503);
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
      form.set("document", new Blob([pdfBuffer], { type: "application/pdf" }), filename);
      form.set("caption", `Spending PDF (${monthKey}, ${rows.length} expenses)`);
      const telegramResponse = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}` },
        body: form,
        signal: AbortSignal.timeout(20_000),
      });
      const result = await telegramResponse.json().catch(() => null) as { ok?: boolean; error?: string; details?: string } | null;
      if (!telegramResponse.ok || !result?.ok) {
        console.error("Unable to send spending PDF through API Center", { status: telegramResponse.status, error: result?.error, details: result?.details });
        const detail = result?.details || result?.error;
        return ApiResponse.failed(detail ? `Telegram could not send the PDF: ${detail}` : "Telegram could not send the PDF. Check the bot and destination settings.", "TELEGRAM_SEND_FAILED", 502);
      }
      return ApiResponse.success({ sent: true });
    }
    return new Response(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Unable to export spending report", error);
    return ApiResponse.failed("Unable to export spending report.", "EXPORT_FAILED", 500);
  }
}
