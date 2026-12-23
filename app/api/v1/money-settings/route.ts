import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import db from "@/db/db";
import { moneySettingsTable } from "@/db/tables/money_settings";
import { MONTHLY_BUDGET_CENTS } from "@/app/tracking-spending/spending-data";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { invalidateUserDataCache } from "@/lib/temp-cache";
import { ApiResponse } from "@/shares/types/apiResponse";
import type { MoneySetting } from "@/shares/dtos/money-settings/moneySetting";

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);

    const [savedSetting] = await db
      .select({ monthlyBudgetCents: moneySettingsTable.monthlyBudgetCents })
      .from(moneySettingsTable)
      .where(and(
        eq(moneySettingsTable.userId, user.id),
        eq(moneySettingsTable.currency, "USD"),
      ))
      .limit(1);
    const setting: MoneySetting = {
      currency: "USD",
      monthlyBudgetCents: savedSetting?.monthlyBudgetCents ?? MONTHLY_BUDGET_CENTS,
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
    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      !("monthlyBudgetCents" in body) ||
      typeof body.monthlyBudgetCents !== "number" ||
      !Number.isInteger(body.monthlyBudgetCents) ||
      body.monthlyBudgetCents < 0 ||
      body.monthlyBudgetCents > 1_000_000_000
    ) {
      return ApiResponse.failed(
        "Monthly budget must be a non-negative amount in cents.",
        "INVALID_INPUT",
        400,
      );
    }

    const [savedSetting] = await db
      .insert(moneySettingsTable)
      .values({
        userId: user.id,
        currency: "USD",
        monthlyBudgetCents: body.monthlyBudgetCents,
      })
      .onConflictDoUpdate({
        target: [moneySettingsTable.userId, moneySettingsTable.currency],
        set: {
          monthlyBudgetCents: body.monthlyBudgetCents,
          updatedAt: new Date(),
        },
      })
      .returning({ monthlyBudgetCents: moneySettingsTable.monthlyBudgetCents });

    await Promise.all([
      invalidateUserDataCache(user.id, "salary-settings"),
      invalidateUserDataCache(user.id, "money-settings"),
    ]);
    return ApiResponse.success({
      currency: "USD",
      monthlyBudgetCents: savedSetting.monthlyBudgetCents,
    }, "Money settings saved successfully");
  } catch (error) {
    console.error("Error saving money settings:", error);
    return ApiResponse.failed("Failed to save money settings", "DB_ERROR", 500);
  }
}
