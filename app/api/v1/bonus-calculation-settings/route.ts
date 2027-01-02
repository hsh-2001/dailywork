import db from "@/db/db";
import { bonusCalculationSettingsTable } from "@/db/tables/bonus_calculation_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { canUseBonusFeatures } from "@/lib/auth/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";
import { cacheUserData, invalidateUserDataCache } from "@/lib/temp-cache";
import { NextRequest } from "next/server";
import { readJsonBody } from "@/app/api/utils/request";

const defaults = {
  workingDaysPerMonth: 22,
  hoursPerWorkday: 8,
  weekdayMultiplier: 1,
  normalHolidayMultiplier: 2,
  weekendMultiplier: 2,
  specialDayMultiplier: 2,
  khrPerUsd: 4000,
};

const isRate = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 10 &&
  Number(value.toFixed(2)) === value;

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) {
      return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    }
    if (!canUseBonusFeatures(user)) return ApiResponse.failed("Overtime tools are not enabled for this account", "FORBIDDEN", 403);

    const settings = await cacheUserData(user.id, "bonus-settings", "current", async () => {
      const [saved] = await db
      .select({
        workingDaysPerMonth: bonusCalculationSettingsTable.workingDaysPerMonth,
        hoursPerWorkday: bonusCalculationSettingsTable.hoursPerWorkday,
        weekdayMultiplier: bonusCalculationSettingsTable.weekdayMultiplier,
        normalHolidayMultiplier: bonusCalculationSettingsTable.normalHolidayMultiplier,
        weekendMultiplier: bonusCalculationSettingsTable.weekendMultiplier,
        specialDayMultiplier: bonusCalculationSettingsTable.specialDayMultiplier,
        khrPerUsd: bonusCalculationSettingsTable.khrPerUsd,
      })
      .from(bonusCalculationSettingsTable)
      .where(eq(bonusCalculationSettingsTable.userId, user.id))
      .limit(1);
      return saved ?? defaults;
    });

    return ApiResponse.success(settings, "OT budget calculation settings retrieved successfully");
  } catch (error) {
    console.error("Error fetching bonus calculation settings:", error);
    return ApiResponse.failed(
      "Failed to retrieve OT budget calculation settings",
      "DB_ERROR",
      500,
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) {
      return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    }
    if (!canUseBonusFeatures(user)) return ApiResponse.failed("Overtime tools are not enabled for this account", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok) return ApiResponse.failed("A valid JSON body is required", "INVALID_INPUT", 400);
    const body = parsedBody.value;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return ApiResponse.failed(
        "OT budget calculation settings are required",
        "INVALID_INPUT",
        400,
      );
    }

    const {
      workingDaysPerMonth,
      hoursPerWorkday,
      weekdayMultiplier,
      normalHolidayMultiplier,
      weekendMultiplier,
      specialDayMultiplier,
      khrPerUsd,
    } = body as {
      workingDaysPerMonth?: unknown;
      hoursPerWorkday?: unknown;
      weekdayMultiplier?: unknown;
      normalHolidayMultiplier?: unknown;
      weekendMultiplier?: unknown;
      specialDayMultiplier?: unknown;
      khrPerUsd?: unknown;
    };

    if (
      typeof workingDaysPerMonth !== "number" ||
      !Number.isInteger(workingDaysPerMonth) ||
      workingDaysPerMonth < 1 ||
      workingDaysPerMonth > 31
    ) {
      return ApiResponse.failed(
        "Workdays per month must be a whole number between 1 and 31",
        "INVALID_INPUT",
        400,
      );
    }
    if (
      typeof hoursPerWorkday !== "number" ||
      !Number.isFinite(hoursPerWorkday) ||
      hoursPerWorkday < 1 ||
      hoursPerWorkday > 24 ||
      Number(hoursPerWorkday.toFixed(2)) !== hoursPerWorkday
    ) {
      return ApiResponse.failed(
        "Hours per workday must be between 1 and 24 with up to two decimal places",
        "INVALID_INPUT",
        400,
      );
    }
    if (
      !isRate(weekdayMultiplier) ||
      !isRate(normalHolidayMultiplier) ||
      !isRate(weekendMultiplier) ||
      !isRate(specialDayMultiplier)
    ) {
      return ApiResponse.failed(
        "Overtime multipliers must be between 0 and 10 with up to two decimal places",
        "INVALID_INPUT",
        400,
      );
    }
    if (
      typeof khrPerUsd !== "number" ||
      !Number.isFinite(khrPerUsd) ||
      khrPerUsd <= 0 ||
      khrPerUsd > 99999999.9999 ||
      Number(khrPerUsd.toFixed(4)) !== khrPerUsd
    ) {
      return ApiResponse.failed(
        "Exchange rate must be greater than 0 and have up to four decimal places",
        "INVALID_INPUT",
        400,
      );
    }
    const [settings] = await db
      .insert(bonusCalculationSettingsTable)
      .values({
        userId: user.id,
        workingDaysPerMonth,
        hoursPerWorkday,
        weekdayMultiplier,
        normalHolidayMultiplier,
        weekendMultiplier,
        specialDayMultiplier,
        khrPerUsd,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: bonusCalculationSettingsTable.userId,
        set: {
          workingDaysPerMonth,
          hoursPerWorkday,
          weekdayMultiplier,
          normalHolidayMultiplier,
          weekendMultiplier,
          specialDayMultiplier,
          khrPerUsd,
          updatedAt: new Date(),
        },
      })
      .returning({
        workingDaysPerMonth: bonusCalculationSettingsTable.workingDaysPerMonth,
        hoursPerWorkday: bonusCalculationSettingsTable.hoursPerWorkday,
        weekdayMultiplier: bonusCalculationSettingsTable.weekdayMultiplier,
        normalHolidayMultiplier: bonusCalculationSettingsTable.normalHolidayMultiplier,
        weekendMultiplier: bonusCalculationSettingsTable.weekendMultiplier,
        specialDayMultiplier: bonusCalculationSettingsTable.specialDayMultiplier,
        khrPerUsd: bonusCalculationSettingsTable.khrPerUsd,
      });

    await invalidateUserDataCache(user.id, "bonus-settings");
    return ApiResponse.success(settings, "OT budget calculation settings saved successfully");
  } catch (error) {
    console.error("Error saving bonus calculation settings:", error);
    return ApiResponse.failed(
      "Failed to save OT budget calculation settings",
      "DB_ERROR",
      500,
    );
  }
}
