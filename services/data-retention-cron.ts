import { lt } from "drizzle-orm";
import db from "@/db/db";
import { waterIntakeLogsTable } from "@/db/tables/water_intake";
import { wellnessTrackingActionsTable, wellnessTrackingLogsTable } from "@/db/tables/wellness_tracking";
import { getCustomScheduleStorage } from "@/services/custom-schedule-d1.server";
import { cleanupD1ReminderActions } from "@/services/reminder-d1.server";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

/** Remove tracking history older than three days and reminder buttons that can no longer be used. */
export async function runDataRetentionCleanup(now = new Date()) {
  // The Worker runs every minute, so this runs once daily at 00:00 UTC.
  if (now.getUTCHours() !== 0 || now.getUTCMinutes() !== 0) return;

  const cutoff = new Date(now.getTime() - THREE_DAYS_MS);
  const cleanup: Promise<unknown>[] = [
    db.delete(waterIntakeLogsTable).where(lt(waterIntakeLogsTable.createdAt, cutoff)),
    db.delete(wellnessTrackingLogsTable).where(lt(wellnessTrackingLogsTable.createdAt, cutoff)),
  ];
  const storage = getCustomScheduleStorage();
  if (storage.kind === "d1") {
    cleanup.push(cleanupD1ReminderActions(storage.db, now));
  } else {
    cleanup.push(db.delete(wellnessTrackingActionsTable).where(lt(wellnessTrackingActionsTable.expiresAt, now)));
  }
  await Promise.all(cleanup);
}
