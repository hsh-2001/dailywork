import { NextRequest } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import db from "@/db/db";
import { moneySettingsTable } from "@/modules/money-settings/db/tables/money_settings";
import { spendingExpensesTable } from "@/modules/spending/db/tables/spending_expenses";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform, hasPermission } from "@/modules/auth/server/permissions";
import { invalidateUserDataCache } from "@/lib/temp-cache";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import type { MoneySetting } from "@/modules/money-settings/dtos/money-settings/moneySetting";
import { EXPENSE_CATEGORIES, getSpendingBudgetCents } from "@/modules/spending/components/spending-data";
import { getUserSpendingCategories, parseSpendingCategories } from "@/modules/spending/lib/spending-categories";

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "money-records.view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const categories = await getUserSpendingCategories(user.id);
    const setting: MoneySetting = {
      currency: "USD",
      monthlyBudgetCents: getSpendingBudgetCents(categories),
      categories,
    };
    return ApiResponse.success(setting, "Money settings retrieved successfully");
  } catch (error) {
    console.error("Error fetching money settings:", error);
    return ApiResponse.failed("Failed to retrieve money settings", "DB_ERROR", 500);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "money-records", "update")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return ApiResponse.failed("Request body must be valid JSON", "INVALID_INPUT", 400);
    }
    const body = parsedBody.value;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return ApiResponse.failed(
        "Money settings are invalid.",
        "INVALID_INPUT",
        400,
      );
    }
    const settings = body as Record<string, unknown>;
    const categories = parseSpendingCategories(settings.categories);
    if (!categories || ("currency" in settings && settings.currency !== "USD")) {
      return ApiResponse.failed("Spending categories are invalid.", "INVALID_INPUT", 400);
    }
    const existingCategories = await getUserSpendingCategories(user.id);
    const submittedIds = new Set(categories.map(({ id }) => id));
    const removedCategories = existingCategories.filter(({ id }) => !submittedIds.has(id));
    const builtInCategoryIds = new Set(EXPENSE_CATEGORIES.map(({ id }) => id));
    if (removedCategories.some(({ id }) => builtInCategoryIds.has(id))) {
      return ApiResponse.failed(
        "Built-in categories cannot be deleted.",
        "INVALID_INPUT",
        400,
      );
    }
    const removedCustomCategoryIds = removedCategories.map(({ id }) => id);
    if (removedCustomCategoryIds.length > 0) {
      const [usedCategory] = await db
        .select({ id: spendingExpensesTable.id })
        .from(spendingExpensesTable)
        .where(and(
          eq(spendingExpensesTable.userId, user.id),
          inArray(spendingExpensesTable.category, removedCustomCategoryIds),
        ))
        .limit(1);
      if (usedCategory) {
        return ApiResponse.failed(
          "Custom categories used by transactions cannot be deleted. Archive them instead.",
          "CATEGORY_IN_USE",
          409,
        );
      }
    }
    const monthlyBudgetCents = getSpendingBudgetCents(categories);

    const [savedSetting] = await db
      .insert(moneySettingsTable)
      .values({
        userId: user.id,
        currency: "USD",
        monthlyBudgetCents,
        spendingCategories: categories,
      })
      .onConflictDoUpdate({
        target: [moneySettingsTable.userId, moneySettingsTable.currency],
        set: {
          monthlyBudgetCents,
          spendingCategories: categories,
          updatedAt: new Date(),
        },
      })
      .returning({
        monthlyBudgetCents: moneySettingsTable.monthlyBudgetCents,
        spendingCategories: moneySettingsTable.spendingCategories,
      });

    await Promise.all([
      invalidateUserDataCache(user.id, "salary-settings"),
      invalidateUserDataCache(user.id, "money-settings"),
    ]);
    return ApiResponse.success({
      currency: "USD",
      monthlyBudgetCents: savedSetting.monthlyBudgetCents,
      categories: savedSetting.spendingCategories ?? categories,
    }, "Money settings saved successfully");
  } catch (error) {
    console.error("Error saving money settings:", error);
    return ApiResponse.failed("Failed to save money settings", "DB_ERROR", 500);
  }
}
