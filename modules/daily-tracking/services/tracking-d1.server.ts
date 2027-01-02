import type { CustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";

type D1Database = Extract<CustomScheduleStorage, { kind: "d1" }>["db"];

function assertSuccess(success: boolean, message: string) {
  if (!success) throw new Error(message);
}

export async function getD1WaterIntakeTotal(db: D1Database, userId: string, loggedOn: string) {
  const result = await db.prepare(`
    SELECT COALESCE(SUM(amount_ml), 0) AS total
    FROM water_intake_logs
    WHERE user_id = ? AND logged_on = ?
  `).bind(userId, loggedOn).all<{ total: number }>();
  assertSuccess(result.success, "Unable to read water intake total from D1.");
  return Math.max(0, Number(result.results[0]?.total ?? 0));
}

export async function insertD1WaterIntakeLog(
  db: D1Database,
  log: {
    userId: string;
    amountMl: number;
    loggedOn: string;
    source: string;
    actionId?: string;
  },
) {
  const result = await db.prepare(`
    INSERT INTO water_intake_logs (
      id, user_id, amount_ml, logged_on, source, action_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(action_id) DO NOTHING
    RETURNING id
  `).bind(
    crypto.randomUUID(),
    log.userId,
    log.amountMl,
    log.loggedOn,
    log.source,
    log.actionId ?? null,
    new Date().toISOString(),
  ).all<{ id: string }>();
  assertSuccess(result.success, "Unable to save water intake to D1.");
  return result.results[0];
}

export async function listD1WaterIntakeLogs(
  db: D1Database,
  userId: string,
  startDate: string,
  endDate: string,
) {
  const result = await db.prepare(`
    SELECT logged_on AS loggedOn, amount_ml AS amountMl
    FROM water_intake_logs
    WHERE user_id = ? AND logged_on >= ? AND logged_on <= ?
  `).bind(userId, startDate, endDate).all<{ loggedOn: string; amountMl: number }>();
  assertSuccess(result.success, "Unable to read water intake history from D1.");
  return result.results;
}

export async function insertD1WellnessTrackingLog(
  db: D1Database,
  log: {
    userId: string;
    activity: string;
    amount: number;
    loggedOn: string;
    source: string;
  },
) {
  const result = await db.prepare(`
    INSERT INTO wellness_tracking_logs (
      id, user_id, activity, amount, logged_on, source, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(
    crypto.randomUUID(),
    log.userId,
    log.activity,
    log.amount,
    log.loggedOn,
    log.source,
    new Date().toISOString(),
  ).run();
  assertSuccess(result.success, "Unable to save wellness tracking progress to D1.");
}

export async function listD1WellnessTrackingLogs(
  db: D1Database,
  userId: string,
  startDate: string,
  endDate: string,
) {
  const result = await db.prepare(`
    SELECT logged_on AS loggedOn, activity, amount
    FROM wellness_tracking_logs
    WHERE user_id = ? AND logged_on >= ? AND logged_on <= ?
  `).bind(userId, startDate, endDate).all<{
    loggedOn: string;
    activity: string;
    amount: number;
  }>();
  assertSuccess(result.success, "Unable to read wellness tracking history from D1.");
  return result.results;
}

export async function listD1WellnessProgressLogs(
  db: D1Database,
  userId: string,
  eyeDate: string,
  movementDate: string,
) {
  const result = await db.prepare(`
    SELECT activity, amount, logged_on AS loggedOn
    FROM wellness_tracking_logs
    WHERE user_id = ?
      AND ((activity = 'eye' AND logged_on = ?)
        OR (activity = 'movement' AND logged_on = ?))
  `).bind(userId, eyeDate, movementDate).all<{
    activity: string;
    amount: number;
    loggedOn: string;
  }>();
  assertSuccess(result.success, "Unable to read wellness progress from D1.");
  return result.results;
}

export async function cleanupD1TrackingLogs(db: D1Database, cutoff: Date) {
  const timestamp = cutoff.toISOString();
  const water = await db.prepare(`
    DELETE FROM water_intake_logs WHERE created_at < ?
  `).bind(timestamp).run();
  assertSuccess(water.success, "Unable to clean expired water intake logs from D1.");
  const wellness = await db.prepare(`
    DELETE FROM wellness_tracking_logs WHERE created_at < ?
  `).bind(timestamp).run();
  assertSuccess(wellness.success, "Unable to clean expired wellness tracking logs from D1.");
}
