import db from "@/db/db";
import { waterIntakeLogsTable, waterReminderActionsTable } from "@/db/tables/water_intake";
import { and, eq, gt, sum } from "drizzle-orm";
import { trackingDayKey } from "@/utils/tracking-day";
import { waterTotalCacheKey, writeTemporaryCache } from "@/lib/temp-cache";
import { getWaterTrackingConfig } from "@/services/daily-tracking-settings.server";
import { getCustomScheduleStorage } from "@/services/custom-schedule-d1.server";
import {
  getD1WaterReminderAction,
  markD1WaterReminderActionUsed,
} from "@/services/reminder-d1.server";

export type WaterReminderActionResult =
  | { status: "expired" }
  | { status: "logged" | "already_logged"; amountMl: number; totalMl: number };

export async function recordWaterReminderAction(actionId: string): Promise<WaterReminderActionResult> {
  const now = new Date();
  const storage = getCustomScheduleStorage();
  const action = storage.kind === "d1"
    ? await getD1WaterReminderAction(storage.db, actionId)
    : (await db.select().from(waterReminderActionsTable).where(and(
      eq(waterReminderActionsTable.id, actionId),
      gt(waterReminderActionsTable.expiresAt, now),
    )).limit(1))[0];
  if (!action) return { status: "expired" };
  if (action.expiresAt <= now) return { status: "expired" };

  const settings = await getWaterTrackingConfig(action.userId);
  const loggedOn = trackingDayKey(settings.resetAt, now);
  const [inserted] = await db.insert(waterIntakeLogsTable).values({
    userId: action.userId,
    amountMl: action.amountMl,
    loggedOn,
    source: "telegram",
    actionId: action.id,
  }).onConflictDoNothing({ target: waterIntakeLogsTable.actionId }).returning({ id: waterIntakeLogsTable.id });

  if (inserted) {
    if (storage.kind === "d1") {
      await markD1WaterReminderActionUsed(storage.db, action.id, now);
    } else {
      await db.update(waterReminderActionsTable).set({ usedAt: now })
        .where(eq(waterReminderActionsTable.id, action.id));
    }
  }

  const [total] = await db.select({ amountMl: sum(waterIntakeLogsTable.amountMl) })
    .from(waterIntakeLogsTable)
    .where(and(eq(waterIntakeLogsTable.userId, action.userId), eq(waterIntakeLogsTable.loggedOn, loggedOn)));
  await writeTemporaryCache(waterTotalCacheKey(action.userId, loggedOn), Number(total?.amountMl ?? 0));
  return {
    status: inserted ? "logged" : "already_logged",
    amountMl: action.amountMl,
    totalMl: Number(total?.amountMl ?? 0),
  };
}
