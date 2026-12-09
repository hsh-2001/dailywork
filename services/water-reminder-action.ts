import db from "@/db/db";
import { waterIntakeLogsTable, waterReminderActionsTable } from "@/db/tables/water_intake";
import { and, eq, gt, sum } from "drizzle-orm";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { trackingDayKey } from "@/utils/tracking-day";
import { waterTotalCacheKey, writeTemporaryCache } from "@/lib/temp-cache";

export type WaterReminderActionResult =
  | { status: "expired" }
  | { status: "logged" | "already_logged"; amountMl: number; totalMl: number };

export async function recordWaterReminderAction(actionId: string): Promise<WaterReminderActionResult> {
  const now = new Date();
  const [action] = await db.select().from(waterReminderActionsTable).where(and(
    eq(waterReminderActionsTable.id, actionId),
    gt(waterReminderActionsTable.expiresAt, now),
  )).limit(1);
  if (!action) return { status: "expired" };

  const [settings] = await db.select({ dailyResetAt: waterReminderSettingsTable.dailyResetAt })
    .from(waterReminderSettingsTable)
    .where(eq(waterReminderSettingsTable.userId, action.userId))
    .limit(1);
  const loggedOn = trackingDayKey(settings?.dailyResetAt ?? "00:00", now);
  const [inserted] = await db.insert(waterIntakeLogsTable).values({
    userId: action.userId,
    amountMl: action.amountMl,
    loggedOn,
    source: "telegram",
    actionId: action.id,
  }).onConflictDoNothing({ target: waterIntakeLogsTable.actionId }).returning({ id: waterIntakeLogsTable.id });

  if (inserted) {
    await db.update(waterReminderActionsTable).set({ usedAt: now })
      .where(eq(waterReminderActionsTable.id, action.id));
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
