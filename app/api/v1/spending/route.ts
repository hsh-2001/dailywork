import { and, desc, eq, gte, lte } from "drizzle-orm";
import { NextRequest } from "next/server";
import db from "@/db/db";
import { spendingExpensesTable } from "@/modules/spending/db/tables/spending_expenses";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform, hasPermission } from "@/modules/auth/server/permissions";
import { getUserSpendingCategories } from "@/modules/spending/lib/spending-categories";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import { isValidDate, parseExpenseInput, toExpenseResponse } from "@/modules/spending/api/validation";
import { deleteStoredExpenseReceipt, storeExpenseReceipt } from "@/modules/spending/services/spending-receipts.server";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "money-records.view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const dateFrom = request.nextUrl.searchParams.get("dateFrom") ?? "";
    const dateTo = request.nextUrl.searchParams.get("dateTo") ?? "";
    if (
      (dateFrom && !isValidDate(dateFrom)) ||
      (dateTo && !isValidDate(dateTo)) ||
      (dateFrom && dateTo && dateFrom > dateTo)
    ) {
      return ApiResponse.failed("Invalid expense date range", "INVALID_INPUT", 400);
    }

    const conditions = [eq(spendingExpensesTable.userId, user.id)];
    if (dateFrom) conditions.push(gte(spendingExpensesTable.expenseDate, dateFrom));
    if (dateTo) conditions.push(lte(spendingExpensesTable.expenseDate, dateTo));

    const rows = await db
      .select({
        id: spendingExpensesTable.id,
        name: spendingExpensesTable.name,
        amountCents: spendingExpensesTable.amountCents,
        currency: spendingExpensesTable.currency,
        transactionType: spendingExpensesTable.transactionType,
        category: spendingExpensesTable.category,
        expenseDate: spendingExpensesTable.expenseDate,
        expenseTime: spendingExpensesTable.expenseTime,
        paymentMethod: spendingExpensesTable.paymentMethod,
        note: spendingExpensesTable.note,
        receiptName: spendingExpensesTable.receiptName,
        status: spendingExpensesTable.status,
        createdAt: spendingExpensesTable.createdAt,
      })
      .from(spendingExpensesTable)
      .where(and(...conditions))
      .orderBy(
        desc(spendingExpensesTable.expenseDate),
        desc(spendingExpensesTable.expenseTime),
        desc(spendingExpensesTable.createdAt),
      );

    return ApiResponse.success(rows.map(toExpenseResponse), "Expenses retrieved successfully");
  } catch (error) {
    console.error("Error fetching expenses:", error);
    return ApiResponse.failed("Failed to retrieve expenses", "DB_ERROR", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "money-records", "create")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return ApiResponse.failed("Request body must be valid JSON", "INVALID_INPUT", 400);
    }
    const categories = await getUserSpendingCategories(user.id);
    const activeCategoryIds = new Set(
      categories.filter(({ isActive }) => isActive).map(({ id }) => id),
    );
    const expense = parseExpenseInput(parsedBody.value, activeCategoryIds);
    if (!expense) {
      return ApiResponse.failed("Expense details are invalid", "INVALID_INPUT", 400);
    }

    const receipt = expense.receiptDataUrl
      ? await storeExpenseReceipt(user.id, expense.receiptDataUrl)
      : { objectKey: null, receiptDataUrl: null };
    let created: typeof spendingExpensesTable.$inferSelect | undefined;
    try {
      [created] = await db
        .insert(spendingExpensesTable)
        .values({
          userId: user.id,
          name: expense.name,
          amountCents: expense.amountCents,
          currency: expense.currency,
          transactionType: expense.transactionType,
          category: expense.category,
          expenseDate: expense.date,
          expenseTime: expense.time ?? null,
          paymentMethod: expense.paymentMethod,
          note: expense.note ?? null,
          receiptName: expense.receiptName ?? null,
          receiptObjectKey: receipt.objectKey,
          receiptDataUrl: receipt.receiptDataUrl,
        })
        .returning();
    } catch (error) {
      await deleteStoredExpenseReceipt(receipt.objectKey).catch((cleanupError) => {
        console.error("Could not clean up the uploaded spending receipt", cleanupError);
      });
      throw error;
    }

    if (!created) {
      await deleteStoredExpenseReceipt(receipt.objectKey).catch((cleanupError) => {
        console.error("Could not clean up the unlinked spending receipt", cleanupError);
      });
      return ApiResponse.failed("Could not create expense", "DB_ERROR", 500);
    }
    return ApiResponse.success(toExpenseResponse(created), "Expense created successfully");
  } catch (error) {
    console.error("Error creating expense:", error);
    return ApiResponse.failed("Failed to create expense", "DB_ERROR", 500);
  }
}
