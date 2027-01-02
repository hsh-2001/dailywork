import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { hasPermission } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { APP_TZ } from "@/utils/datetime";
import { trackingDayKey } from "@/utils/tracking-day";
import { getWaterTrackingConfig } from "@/modules/daily-tracking/services/daily-tracking-settings.server";
import { getCustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import { listD1WaterIntakeLogs, listD1WellnessTrackingLogs } from "@/modules/daily-tracking/services/tracking-d1.server";

const dateKey = (date: Date) => date.toISOString().slice(0, 10);
const shiftDate = (date: string, days: number) =>
  dateKey(new Date(Date.parse(`${date}T00:00:00Z`) + days * 24 * 60 * 60 * 1000));

function todayKey() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((item) => item.type === type)?.value);
  return dateKey(new Date(Date.UTC(part("year"), part("month") - 1, part("day"))));
}

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "daily-tracking.view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const today = todayKey();
    const waterConfig = await getWaterTrackingConfig(user.id);
    const waterToday = trackingDayKey(waterConfig.resetAt);
    const startDate = shiftDate(today, -6);
    const waterStartDate = shiftDate(waterToday, -6);
    const storage = getCustomScheduleStorage();
    const [waterLogs, wellnessLogs] = await Promise.all([
      listD1WaterIntakeLogs(storage.db, user.id, waterStartDate, waterToday),
      listD1WellnessTrackingLogs(storage.db, user.id, startDate, today),
    ]);

    const days = Array.from({ length: 7 }, (_, index) => {
      const date = shiftDate(today, index - 6);
      return { date, waterMl: 0, eyeBreaks: 0, movementMinutes: 0 };
    });
    const byDate = new Map(days.map((day) => [day.date, day]));
    const waterDays = Array.from({ length: 7 }, (_, index) => ({
      date: shiftDate(waterToday, index - 6),
      waterMl: 0,
    }));
    const waterByDate = new Map(waterDays.map((day) => [day.date, day]));
    for (const row of waterLogs) {
      const day = waterByDate.get(row.loggedOn);
      if (day) day.waterMl += row.amountMl;
    }
    for (const row of wellnessLogs) {
      const day = byDate.get(row.loggedOn);
      if (!day) continue;
      if (row.activity === "eye") day.eyeBreaks += row.amount;
      if (row.activity === "movement") day.movementMinutes += row.amount;
    }
    for (const day of days) {
      day.eyeBreaks = Math.max(0, day.eyeBreaks);
      day.movementMinutes = Math.max(0, day.movementMinutes);
    }
    for (const day of waterDays) day.waterMl = Math.max(0, day.waterMl);
    return ApiResponse.success({ data: days, waterDays });
  } catch (error) {
    console.error("Unable to load daily tracking summary", error);
    return ApiResponse.failed("Unable to load daily tracking summary", "DB_ERROR", 500);
  }
}
