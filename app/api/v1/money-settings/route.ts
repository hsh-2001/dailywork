import { NextRequest } from "next/server";
import db from "@/db/db";
import { moneySettingsTable } from "@/db/tables/money_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { invalidateUserDataCache } from "@/lib/temp-cache";
import { ApiResponse } from "@/shares/types/apiResponse";
import type { MoneySetting } from "@/shares/dtos/money-settings/moneySetting";
import { getSpendingBudgetCents } from "@/app/tracking-spending/spending-data";
import { getUserSpendingCategories, parseSpendingCategories } from "@/lib/spending-categories";

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);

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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return ApiResponse.failed("Request body must be valid JSON", "INVALID_INPUT", 400);
    }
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
    if (existingCategories.some(({ id }) => !submittedIds.has(id))) {
      return ApiResponse.failed(
        "Existing categories must be archived rather than removed.",
        "INVALID_INPUT",
        400,
      );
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
