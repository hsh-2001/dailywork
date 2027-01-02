import "server-only";

import db from "@/db/db";
import { customScheduleActionsTable } from "@/modules/daily-tracking/db/tables/custom_schedule_actions";
import { customSchedulesTable } from "@/modules/daily-tracking/db/tables/custom_schedules";
import { cacheUserData } from "@/lib/temp-cache";
import { asc, desc, eq } from "drizzle-orm";
import { getCustomScheduleStorage, listD1CustomSchedules } from "@/modules/daily-tracking/services/custom-schedule-d1.server";

async function loadCustomSchedules(userId: string) {
  const rows = await db
    .select()
    .from(customSchedulesTable)
    .where(eq(customSchedulesTable.userId, userId))
    .orderBy(asc(customSchedulesTable.scheduledTime), asc(customSchedulesTable.title));

  const actions = await db
    .select({
      scheduleId: customScheduleActionsTable.customScheduleId,
      status: customScheduleActionsTable.status,
      usedAt: customScheduleActionsTable.usedAt,
      createdAt: customScheduleActionsTable.createdAt,
    })
    .from(customScheduleActionsTable)
    .where(eq(customScheduleActionsTable.userId, userId))
    .orderBy(desc(customScheduleActionsTable.createdAt));

  const latestActionBySchedule = new Map<number, string>();
  for (const action of actions) {
    if (!latestActionBySchedule.has(action.scheduleId)) {
      latestActionBySchedule.set(
        action.scheduleId,
        action.status === "pending" && action.usedAt ? "done" : action.status,
      );
    }
  }

  return rows.map((schedule) => ({
    ...schedule,
    actionStatus: latestActionBySchedule.get(schedule.id) ?? "pending",
  }));
}

/** Uses the user's KV schedule snapshot when available, loading Neon on a miss. */
export function getCachedCustomSchedules(userId: string) {
  const storage = getCustomScheduleStorage();
  const cacheDomain = storage.kind === "d1" ? "custom-schedules-d1" : "custom-schedules";
  return cacheUserData(
    userId,
    cacheDomain,
    "list",
    () => storage.kind === "d1"
      ? listD1CustomSchedules(storage.db, userId)
      : loadCustomSchedules(userId),
  );
}
