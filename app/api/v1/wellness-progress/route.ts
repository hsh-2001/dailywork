import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform, hasPermission } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import type { NextRequest } from "next/server";
import { trackingDayKey } from "@/utils/tracking-day";
import { deleteTemporaryCache, readTemporaryCache, wellnessProgressCacheKey, writeTemporaryCache } from "@/lib/temp-cache";
import { getWellnessTrackingConfig } from "@/modules/daily-tracking/services/daily-tracking-settings.server";
import { getCustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import { insertD1WellnessTrackingLog, listD1WellnessProgressLogs } from "@/modules/daily-tracking/services/tracking-d1.server";

type WellnessProgress = { eyeDate: string; eyeBreaks: number; movementDate: string; movementMinutes: number };

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "daily-tracking.view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    const settings = await getWellnessTrackingConfig(user.id);
    const eyeDate = trackingDayKey(settings.eyeReset);
    const movementDate = trackingDayKey(settings.movementReset);
    const cacheKey = wellnessProgressCacheKey(user.id);
    const cachedProgress = await readTemporaryCache<WellnessProgress>(cacheKey);
    if (cachedProgress?.eyeDate === eyeDate && cachedProgress.movementDate === movementDate) {
      return ApiResponse.success(cachedProgress);
    }
    const storage = getCustomScheduleStorage();
    const rows = await listD1WellnessProgressLogs(storage.db, user.id, eyeDate, movementDate);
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
    const parsedBody = await readJsonBody(request);
    const body = parsedBody.ok ? parsedBody.value : null;
    if (typeof body !== "object" || body === null || Array.isArray(body)) return ApiResponse.failed("Invalid progress update", "INVALID_INPUT", 400);
    const values = body as Record<string, unknown>;
    const activity = values.activity;
    const amount = values.amount;
    if ((activity !== "eye" && activity !== "movement") || typeof amount !== "number" || !Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 120) {
      return ApiResponse.failed("Invalid progress update", "INVALID_INPUT", 400);
    }
    const action = amount < 0 ? "update" : "create";
    if (!canPerform(user, "daily-tracking", action)) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    const settings = await getWellnessTrackingConfig(user.id);
    const storage = getCustomScheduleStorage();
    await insertD1WellnessTrackingLog(storage.db, {
      userId: user.id, activity, amount,
      loggedOn: trackingDayKey(activity === "eye" ? settings.eyeReset : settings.movementReset),
      source: "manual",
    });
    await deleteTemporaryCache(wellnessProgressCacheKey(user.id));
    return ApiResponse.success({ saved: true });
  } catch (error) {
    console.error("Unable to save wellness progress", error);
    return ApiResponse.failed("Unable to save wellness progress", "DB_ERROR", 500);
  }
}
