import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import db from "@/db/db";
import { spendingExpensesTable } from "@/modules/spending/db/tables/spending_expenses";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform } from "@/modules/auth/server/permissions";
import { getUserSpendingCategories } from "@/modules/spending/lib/spending-categories";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import { parseExpenseInput, toExpenseResponse } from "@/modules/spending/api/validation";
import { deleteStoredExpenseReceipt, storeExpenseReceipt } from "@/modules/spending/services/spending-receipts.server";

function getExpenseId(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/").pop() ?? "";
  return /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)
    ? id
    : null;
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "money-records", "update")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const id = getExpenseId(request);
    if (!id) return ApiResponse.failed("Invalid expense ID", "INVALID_INPUT", 400);

    const [existing] = await db
      .select({
        category: spendingExpensesTable.category,
        receiptObjectKey: spendingExpensesTable.receiptObjectKey,
      })
      .from(spendingExpensesTable)
      .where(and(eq(spendingExpensesTable.id, id), eq(spendingExpensesTable.userId, user.id)))
      .limit(1);
    if (!existing) return ApiResponse.failed("Expense not found", "NOT_FOUND", 404);

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return ApiResponse.failed("Request body must be valid JSON", "INVALID_INPUT", 400);
    }
    const categories = await getUserSpendingCategories(user.id);
    const allowedCategoryIds = new Set(
      categories.filter(({ isActive }) => isActive).map(({ id }) => id),
    );
    allowedCategoryIds.add(existing.category);
    const expense = parseExpenseInput(parsedBody.value, allowedCategoryIds);
    if (!expense) {
      return ApiResponse.failed("Expense details are invalid", "INVALID_INPUT", 400);
    }

    const newReceipt = expense.receiptDataUrl === undefined
      ? null
      : expense.receiptDataUrl === null
        ? { objectKey: null, receiptDataUrl: null }
        : await storeExpenseReceipt(user.id, expense.receiptDataUrl);
    let updated: typeof spendingExpensesTable.$inferSelect | undefined;
    try {
      [updated] = await db
        .update(spendingExpensesTable)
        .set({
          name: expense.name,
          amountCents: expense.amountCents,
          currency: expense.currency,
          transactionType: expense.transactionType,
          category: expense.category,
          expenseDate: expense.date,
          expenseTime: expense.time ?? null,
          paymentMethod: expense.paymentMethod,
          note: expense.note ?? null,
          ...(expense.receiptDataUrl === undefined ? {} : {
            receiptName: expense.receiptName ?? null,
            receiptObjectKey: newReceipt?.objectKey ?? null,
            receiptDataUrl: newReceipt?.receiptDataUrl ?? null,
          }),
          updatedAt: new Date(),
        })
        .where(and(eq(spendingExpensesTable.id, id), eq(spendingExpensesTable.userId, user.id)))
        .returning();
    } catch (error) {
      await deleteStoredExpenseReceipt(newReceipt?.objectKey).catch((cleanupError) => {
        console.error("Could not clean up the replaced spending receipt", cleanupError);
      });
      throw error;
    }

    if (!updated) {
      await deleteStoredExpenseReceipt(newReceipt?.objectKey).catch((cleanupError) => {
        console.error("Could not clean up the unlinked spending receipt", cleanupError);
      });
      return ApiResponse.failed("Expense not found", "NOT_FOUND", 404);
    }
    if (expense.receiptDataUrl !== undefined && existing.receiptObjectKey &&
      existing.receiptObjectKey !== newReceipt?.objectKey) {
      await deleteStoredExpenseReceipt(existing.receiptObjectKey).catch((cleanupError) => {
        console.error("Could not remove the previous spending receipt", cleanupError);
      });
    }
    return ApiResponse.success(toExpenseResponse(updated), "Expense updated successfully");
  } catch (error) {
    console.error("Error updating expense:", error);
    return ApiResponse.failed("Failed to update expense", "DB_ERROR", 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "money-records", "delete")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const id = getExpenseId(request);
    if (!id) return ApiResponse.failed("Invalid expense ID", "INVALID_INPUT", 400);

    const [existing] = await db
      .select({ receiptObjectKey: spendingExpensesTable.receiptObjectKey })
      .from(spendingExpensesTable)
      .where(and(eq(spendingExpensesTable.id, id), eq(spendingExpensesTable.userId, user.id)))
      .limit(1);
    if (!existing) return ApiResponse.failed("Expense not found", "NOT_FOUND", 404);

    const [deleted] = await db
      .delete(spendingExpensesTable)
      .where(and(eq(spendingExpensesTable.id, id), eq(spendingExpensesTable.userId, user.id)))
      .returning({ id: spendingExpensesTable.id });

    if (!deleted) return ApiResponse.failed("Expense not found", "NOT_FOUND", 404);
    await deleteStoredExpenseReceipt(existing.receiptObjectKey).catch((cleanupError) => {
      console.error("Could not remove the deleted spending receipt", cleanupError);
    });
    return ApiResponse.success(deleted, "Expense deleted successfully");
  } catch (error) {
    console.error("Error deleting expense:", error);
    return ApiResponse.failed("Failed to delete expense", "DB_ERROR", 500);
  }
}
