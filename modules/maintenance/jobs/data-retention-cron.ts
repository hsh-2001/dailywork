import { getCustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import { cleanupD1ReminderActions } from "@/modules/daily-tracking/services/reminder-d1.server";
import { cleanupD1TrackingLogs } from "@/modules/daily-tracking/services/tracking-d1.server";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

/** Remove tracking history older than three days and reminder buttons that can no longer be used. */
export async function runDataRetentionCleanup(now = new Date()) {
  // The Worker runs every minute, so this runs once daily at 00:00 UTC.
  if (now.getUTCHours() !== 0 || now.getUTCMinutes() !== 0) return;

  const cutoff = new Date(now.getTime() - THREE_DAYS_MS);
  const storage = getCustomScheduleStorage();
  await Promise.all([
    cleanupD1TrackingLogs(storage.db, cutoff),
    cleanupD1ReminderActions(storage.db, now),
  ]);
}
