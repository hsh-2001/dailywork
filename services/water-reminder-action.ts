import db from "@/db/db";
import { waterIntakeLogsTable, waterReminderActionsTable } from "@/db/tables/water_intake";
import { and, eq, gt, sum } from "drizzle-orm";
import { APP_TZ } from "@/utils/datetime";

export type WaterReminderActionResult =
  | { status: "expired" }
  | { status: "logged" | "already_logged"; amountMl: number; totalMl: number };

function todayInAppTimeZone() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function recordWaterReminderAction(actionId: string): Promise<WaterReminderActionResult> {
  const now = new Date();
  const [action] = await db.select().from(waterReminderActionsTable).where(and(
    eq(waterReminderActionsTable.id, actionId),
    gt(waterReminderActionsTable.expiresAt, now),
  )).limit(1);
  if (!action) return { status: "expired" };

  const loggedOn = todayInAppTimeZone();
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
  return {
    status: inserted ? "logged" : "already_logged",
    amountMl: action.amountMl,
    totalMl: Number(total?.amountMl ?? 0),
  };
}
