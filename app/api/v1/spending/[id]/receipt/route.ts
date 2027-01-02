import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import db from "@/db/db";
import { spendingExpensesTable } from "@/modules/spending/db/tables/spending_expenses";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { hasPermission } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { decodeReceiptDataUrl, getStoredExpenseReceipt } from "@/modules/spending/services/spending-receipts.server";

function getExpenseId(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/").at(-2) ?? "";
  return /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id) ? id : null;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "money-records.view")) {
      return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    }

    const id = getExpenseId(request);
    if (!id) return ApiResponse.failed("Invalid expense ID", "INVALID_INPUT", 400);
    const [expense] = await db
      .select({
        receiptName: spendingExpensesTable.receiptName,
        receiptObjectKey: spendingExpensesTable.receiptObjectKey,
        receiptDataUrl: spendingExpensesTable.receiptDataUrl,
      })
      .from(spendingExpensesTable)
      .where(and(eq(spendingExpensesTable.id, id), eq(spendingExpensesTable.userId, user.id)))
      .limit(1);
    if (!expense || (!expense.receiptObjectKey && !expense.receiptDataUrl)) {
      return ApiResponse.failed("Receipt not found", "NOT_FOUND", 404);
    }

    const file = expense.receiptObjectKey
      ? await getStoredExpenseReceipt(expense.receiptObjectKey)
      : null;
    if (expense.receiptObjectKey && !file) {
      return ApiResponse.failed("Receipt file not found", "NOT_FOUND", 404);
    }

    const legacyReceipt = !file && expense.receiptDataUrl
      ? decodeReceiptDataUrl(expense.receiptDataUrl)
      : null;
    const contentType = file?.httpMetadata?.contentType ?? legacyReceipt?.contentType ?? "application/octet-stream";
    const filename = expense.receiptName ?? "receipt";
    const asciiFilename = filename.replace(/[^\x20-\x7e]|["\\]/g, "_");
    const body = file?.body ?? new Blob([legacyReceipt!.bytes], { type: contentType }).stream();

    return new Response(body, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${asciiFilename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Error retrieving spending receipt:", error);
    return ApiResponse.failed("Failed to retrieve receipt", "RECEIPT_ERROR", 500);
  }
}
