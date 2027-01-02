import db from "@/db/db";
import { moneySettingsTable } from "@/modules/money-settings/db/tables/money_settings";
import { MONTHLY_BUDGET_CENTS } from "@/modules/spending/components/spending-data";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform } from "@/modules/auth/server/permissions";
import { SalaryCurrency } from "@/modules/overtime/dtos/salary-settings/salarySettings";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { cacheUserData, invalidateUserDataCache } from "@/lib/temp-cache";
import { readJsonBody } from "@/lib/api/request";

const currencies: SalaryCurrency[] = ["USD", "KHR"];
export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) {
      return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    }
    if (!canPerform(user, "overtime", "view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const settings = await cacheUserData(user.id, "salary-settings", "list", async () => {
      const savedSettings = await db
      .select({
        monthlySalary: moneySettingsTable.monthlySalary,
        currency: moneySettingsTable.currency,
        taxRate: moneySettingsTable.taxRate,
        monthlyBudgetCents: moneySettingsTable.monthlyBudgetCents,
      })
      .from(moneySettingsTable)
      .where(eq(moneySettingsTable.userId, user.id));

      const settingsByCurrency = new Map(
        savedSettings.map((settings) => [settings.currency, settings]),
      );
      return currencies.map(
        (currency) =>
          settingsByCurrency.get(currency) ?? {
            monthlySalary: 0,
            currency,
            taxRate: 0,
            monthlyBudgetCents: currency === "USD" ? MONTHLY_BUDGET_CENTS : 0,
          },
      );
    });

    return ApiResponse.success(settings, "Salary settings retrieved successfully");
  } catch (error) {
    console.error("Error fetching salary settings:", error);
    return ApiResponse.failed("Failed to retrieve salary settings", "DB_ERROR", 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) {
      return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    }
    if (!canPerform(user, "overtime", "update")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok) return ApiResponse.failed("A valid JSON body is required", "INVALID_INPUT", 400);
    const body = parsedBody.value;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return ApiResponse.failed("Salary settings are required", "INVALID_INPUT", 400);
    }

    const {
      monthlySalary,
      currency,
      taxRate,
    } = body as {
      monthlySalary?: unknown;
      currency?: unknown;
      taxRate?: unknown;
    };
    if (
      typeof monthlySalary !== "number" ||
      !Number.isFinite(monthlySalary) ||
      monthlySalary < 0 ||
      monthlySalary > 999999999999.99 ||
      Number(monthlySalary.toFixed(2)) !== monthlySalary
    ) {
      return ApiResponse.failed(
        "Base salary must be a non-negative amount with up to two decimal places",
        "INVALID_INPUT",
        400,
      );
    }
    if (typeof currency !== "string" || !currencies.some((supported) => supported === currency)) {
      return ApiResponse.failed("Unsupported salary currency", "INVALID_INPUT", 400);
    }
    if (
      typeof taxRate !== "number" ||
      !Number.isFinite(taxRate) ||
      taxRate < 0 ||
      taxRate > 100 ||
      Number(taxRate.toFixed(2)) !== taxRate
    ) {
      return ApiResponse.failed(
        "Tax rate must be between 0 and 100 with up to two decimal places",
        "INVALID_INPUT",
        400,
      );
    }
    const [settings] = await db
      .insert(moneySettingsTable)
      .values({
        userId: user.id,
        monthlySalary,
        currency,
        taxRate,
        monthlyBudgetCents: currency === "USD" ? MONTHLY_BUDGET_CENTS : 0,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [moneySettingsTable.userId, moneySettingsTable.currency],
        set: {
          monthlySalary,
          currency,
          taxRate,
          updatedAt: new Date(),
        },
      })
      .returning({
        monthlySalary: moneySettingsTable.monthlySalary,
        currency: moneySettingsTable.currency,
        taxRate: moneySettingsTable.taxRate,
        monthlyBudgetCents: moneySettingsTable.monthlyBudgetCents,
      });

    await invalidateUserDataCache(user.id, "salary-settings");
    return ApiResponse.success(settings, "Salary settings saved successfully");
  } catch (error) {
    console.error("Error saving salary settings:", error);
    return ApiResponse.failed("Failed to save salary settings", "DB_ERROR", 500);
  }
}
