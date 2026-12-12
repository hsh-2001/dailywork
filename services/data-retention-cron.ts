import { lt } from "drizzle-orm";
import db from "@/db/db";
import { waterIntakeLogsTable } from "@/db/tables/water_intake";
import { wellnessTrackingActionsTable, wellnessTrackingLogsTable } from "@/db/tables/wellness_tracking";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

/** Remove tracking history older than three days and reminder buttons that can no longer be used. */
export async function runDataRetentionCleanup(now = new Date()) {
  // The Worker runs every minute, so this runs once daily at 00:00 UTC.
  if (now.getUTCHours() !== 0 || now.getUTCMinutes() !== 0) return;

  const cutoff = new Date(now.getTime() - THREE_DAYS_MS);
  await Promise.all([
    db.delete(waterIntakeLogsTable).where(lt(waterIntakeLogsTable.createdAt, cutoff)),
    db.delete(wellnessTrackingLogsTable).where(lt(wellnessTrackingLogsTable.createdAt, cutoff)),
    db.delete(wellnessTrackingActionsTable).where(lt(wellnessTrackingActionsTable.expiresAt, now)),
  ]);
}
