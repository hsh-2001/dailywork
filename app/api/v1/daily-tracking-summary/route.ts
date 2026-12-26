import { and, eq, gte, lte } from "drizzle-orm";
import db from "@/db/db";
import { waterIntakeLogsTable } from "@/db/tables/water_intake";
import { wellnessTrackingLogsTable } from "@/db/tables/wellness_tracking";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { APP_TZ } from "@/utils/datetime";
import { trackingDayKey } from "@/utils/tracking-day";
import { getWaterTrackingConfig } from "@/services/daily-tracking-settings.server";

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

    const today = todayKey();
    const waterConfig = await getWaterTrackingConfig(user.id);
    const waterToday = trackingDayKey(waterConfig.resetAt);
    const startDate = shiftDate(today, -6);
    const waterStartDate = shiftDate(waterToday, -6);
    const [waterLogs, wellnessLogs] = await Promise.all([
      db.select({ loggedOn: waterIntakeLogsTable.loggedOn, amountMl: waterIntakeLogsTable.amountMl })
        .from(waterIntakeLogsTable)
        .where(and(eq(waterIntakeLogsTable.userId, user.id), gte(waterIntakeLogsTable.loggedOn, waterStartDate), lte(waterIntakeLogsTable.loggedOn, waterToday))),
      db.select({ loggedOn: wellnessTrackingLogsTable.loggedOn, activity: wellnessTrackingLogsTable.activity, amount: wellnessTrackingLogsTable.amount })
        .from(wellnessTrackingLogsTable)
        .where(and(eq(wellnessTrackingLogsTable.userId, user.id), gte(wellnessTrackingLogsTable.loggedOn, startDate), lte(wellnessTrackingLogsTable.loggedOn, today))),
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
