import { desc, eq } from "drizzle-orm";
import db from "@/db/db";
import { spendingExpensesTable } from "@/modules/spending/db/tables/spending_expenses";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { hasPermission } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "money-records.view")) {
      return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    }

    const rows = await db
      .select({ name: spendingExpensesTable.name })
      .from(spendingExpensesTable)
      .where(eq(spendingExpensesTable.userId, user.id))
      .orderBy(desc(spendingExpensesTable.createdAt), desc(spendingExpensesTable.id))
      .limit(10);
    const titles = [...new Set(rows.map(({ name }) => name.trim()).filter(Boolean))];

    return ApiResponse.success(titles, "Recent transaction titles retrieved successfully");
  } catch (error) {
    console.error("Error fetching recent spending titles:", error);
    return ApiResponse.failed("Failed to retrieve recent transaction titles", "DB_ERROR", 500);
  }
}
