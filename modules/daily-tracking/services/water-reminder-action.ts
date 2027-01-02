import { trackingDayKey } from "@/utils/tracking-day";
import { waterTotalCacheKey, writeTemporaryCache } from "@/lib/temp-cache";
import { getWaterTrackingConfig } from "@/modules/daily-tracking/services/daily-tracking-settings.server";
import { getCustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import {
  getD1WaterReminderAction,
  markD1WaterReminderActionUsed,
} from "@/modules/daily-tracking/services/reminder-d1.server";
import { getD1WaterIntakeTotal, insertD1WaterIntakeLog } from "@/modules/daily-tracking/services/tracking-d1.server";

export type WaterReminderActionResult =
  | { status: "expired" }
  | { status: "logged" | "already_logged"; amountMl: number; totalMl: number };

export async function recordWaterReminderAction(actionId: string): Promise<WaterReminderActionResult> {
  const now = new Date();
  const storage = getCustomScheduleStorage();
  const action = await getD1WaterReminderAction(storage.db, actionId);
  if (!action) return { status: "expired" };
  if (action.expiresAt <= now) return { status: "expired" };

  const settings = await getWaterTrackingConfig(action.userId);
  const loggedOn = trackingDayKey(settings.resetAt, now);
  const inserted = await insertD1WaterIntakeLog(storage.db, {
    userId: action.userId,
    amountMl: action.amountMl,
    loggedOn,
    source: "telegram",
    actionId: action.id,
  });

  if (inserted) {
    await markD1WaterReminderActionUsed(storage.db, action.id, now);
  }

  const totalMl = await getD1WaterIntakeTotal(storage.db, action.userId, loggedOn);
  await writeTemporaryCache(waterTotalCacheKey(action.userId, loggedOn), totalMl);
  return {
    status: inserted ? "logged" : "already_logged",
    amountMl: action.amountMl,
    totalMl,
  };
}
