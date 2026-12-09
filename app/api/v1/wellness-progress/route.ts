import db from "@/db/db";
import { healthReminderSettingsTable } from "@/db/tables/health_reminder_settings";
import { wellnessTrackingLogsTable } from "@/db/tables/wellness_tracking";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { and, eq, or } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { trackingDayKey } from "@/utils/tracking-day";
import { deleteTemporaryCache, readTemporaryCache, wellnessProgressCacheKey, writeTemporaryCache } from "@/lib/temp-cache";

type WellnessProgress = { eyeDate: string; eyeBreaks: number; movementDate: string; movementMinutes: number };

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    const [settings] = await db.select({ eyeReset: healthReminderSettingsTable.eyeDailyResetAt, movementReset: healthReminderSettingsTable.movementDailyResetAt })
      .from(healthReminderSettingsTable).where(eq(healthReminderSettingsTable.userId, user.id)).limit(1);
    const eyeDate = trackingDayKey(settings?.eyeReset ?? "00:00");
    const movementDate = trackingDayKey(settings?.movementReset ?? "00:00");
    const cacheKey = wellnessProgressCacheKey(user.id);
    const cachedProgress = await readTemporaryCache<WellnessProgress>(cacheKey);
    if (cachedProgress?.eyeDate === eyeDate && cachedProgress.movementDate === movementDate) {
      return ApiResponse.success(cachedProgress);
    }
    const rows = await db.select({ activity: wellnessTrackingLogsTable.activity, amount: wellnessTrackingLogsTable.amount, loggedOn: wellnessTrackingLogsTable.loggedOn })
      .from(wellnessTrackingLogsTable)
      .where(and(
        eq(wellnessTrackingLogsTable.userId, user.id),
        or(
          and(eq(wellnessTrackingLogsTable.activity, "eye"), eq(wellnessTrackingLogsTable.loggedOn, eyeDate)),
          and(eq(wellnessTrackingLogsTable.activity, "movement"), eq(wellnessTrackingLogsTable.loggedOn, movementDate)),
        ),
      ));
    let eyeBreaks = 0;
    let movementMinutes = 0;
    for (const row of rows) {
      if (row.activity === "eye" && row.loggedOn === eyeDate) eyeBreaks += row.amount;
      if (row.activity === "movement" && row.loggedOn === movementDate) movementMinutes += row.amount;
    }
    const progress = { eyeDate, eyeBreaks, movementDate, movementMinutes };
    await writeTemporaryCache(cacheKey, progress);
    return ApiResponse.success(progress);
  } catch (error) {
    console.error("Unable to load wellness progress", error);
    return ApiResponse.failed("Unable to load wellness progress", "DB_ERROR", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    const body: unknown = await request.json().catch(() => null);
    if (typeof body !== "object" || body === null || Array.isArray(body)) return ApiResponse.failed("Invalid progress update", "INVALID_INPUT", 400);
    const values = body as Record<string, unknown>;
    const activity = values.activity;
    const amount = values.amount;
    if ((activity !== "eye" && activity !== "movement") || typeof amount !== "number" || !Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 120) {
      return ApiResponse.failed("Invalid progress update", "INVALID_INPUT", 400);
    }
    const [settings] = await db.select({ eyeReset: healthReminderSettingsTable.eyeDailyResetAt, movementReset: healthReminderSettingsTable.movementDailyResetAt })
      .from(healthReminderSettingsTable).where(eq(healthReminderSettingsTable.userId, user.id)).limit(1);
    await db.insert(wellnessTrackingLogsTable).values({
      userId: user.id, activity, amount,
      loggedOn: trackingDayKey(activity === "eye" ? settings?.eyeReset ?? "00:00" : settings?.movementReset ?? "00:00"),
      source: "manual",
    });
    await deleteTemporaryCache(wellnessProgressCacheKey(user.id));
    return ApiResponse.success({ saved: true });
  } catch (error) {
    console.error("Unable to save wellness progress", error);
    return ApiResponse.failed("Unable to save wellness progress", "DB_ERROR", 500);
  }
}
