import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { customSchedulesTable } from "@/db/tables/custom_schedules";

type CustomScheduleRecord = typeof customSchedulesTable.$inferSelect;

export type CustomScheduleActionRecord = {
  id: string;
  customScheduleId: number;
  userId: string;
  scheduledOn: string;
  status: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
};

type D1ScheduleRow = Omit<
  CustomScheduleRecord,
  | "daysOfWeek"
  | "notificationEnabled"
  | "doneButtonEnabled"
  | "autoDisableAfterDone"
  | "enabled"
  | "createdAt"
  | "updatedAt"
> & {
  daysOfWeek: string;
  notificationEnabled: number;
  doneButtonEnabled: number;
  autoDisableAfterDone: number;
  enabled: number;
  createdAt: string;
  updatedAt: string;
};

const SCHEDULE_COLUMNS = `
  id,
  user_id AS userId,
  title,
  icon,
  description,
  scheduled_time AS scheduledTime,
  schedule_date AS scheduleDate,
  repeat_interval_minutes AS repeatIntervalMinutes,
  repeat_until_time AS repeatUntilTime,
  days_of_week AS daysOfWeek,
  notification_enabled AS notificationEnabled,
  done_button_enabled AS doneButtonEnabled,
  auto_disable_after_done AS autoDisableAfterDone,
  enabled,
  last_triggered_on AS lastTriggeredOn,
  last_triggered_at AS lastTriggeredAt,
  completed_on AS completedOn,
  created_at AS createdAt,
  updated_at AS updatedAt
`;

type CustomScheduleFields = Pick<
  CustomScheduleRecord,
  | "title"
  | "icon"
  | "description"
  | "scheduledTime"
  | "scheduleDate"
  | "repeatIntervalMinutes"
  | "repeatUntilTime"
  | "daysOfWeek"
  | "notificationEnabled"
  | "doneButtonEnabled"
  | "autoDisableAfterDone"
  | "enabled"
>;

export type CustomScheduleStorage =
  | { kind: "neon" }
  | { kind: "d1"; db: DailyWorkD1Database };

export function getCustomScheduleStorage(env?: CloudflareEnv): CustomScheduleStorage {
  let runtimeEnv = env;
  if (!runtimeEnv) {
    try {
      runtimeEnv = getCloudflareContext().env;
    } catch (error) {
      if (process.env.NODE_ENV === "development") return { kind: "neon" };
      throw error;
    }
  }

  const storage = runtimeEnv.CUSTOM_SCHEDULES_STORAGE ?? "neon";
  if (storage === "neon") return { kind: "neon" };
  if (storage !== "d1") {
    throw new Error(`Unsupported custom schedule storage "${storage}".`);
  }
  if (!runtimeEnv.CUSTOM_SCHEDULES_DB) {
    throw new Error("CUSTOM_SCHEDULES_STORAGE is d1, but CUSTOM_SCHEDULES_DB is not bound.");
  }
  return { kind: "d1", db: runtimeEnv.CUSTOM_SCHEDULES_DB };
}

function mapSchedule(row: D1ScheduleRow): CustomScheduleRecord {
  const daysOfWeek: unknown = JSON.parse(row.daysOfWeek);
  if (
    !Array.isArray(daysOfWeek) ||
    daysOfWeek.some((day) =>
      typeof day !== "number" || !Number.isInteger(day) || day < 1 || day > 7
    ) ||
    new Set(daysOfWeek).size !== daysOfWeek.length
  ) {
    throw new Error(`Custom schedule ${row.id} has invalid days_of_week data in D1.`);
  }
  if ([row.notificationEnabled, row.doneButtonEnabled, row.autoDisableAfterDone, row.enabled]
    .some((value) => value !== 0 && value !== 1)) {
    throw new Error(`Custom schedule ${row.id} has invalid boolean data in D1.`);
  }

  const createdAt = new Date(row.createdAt);
  const updatedAt = new Date(row.updatedAt);
  if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime())) {
    throw new Error(`Custom schedule ${row.id} has invalid timestamps in D1.`);
  }

  return {
    ...row,
    daysOfWeek,
    notificationEnabled: row.notificationEnabled === 1,
    doneButtonEnabled: row.doneButtonEnabled === 1,
    autoDisableAfterDone: row.autoDisableAfterDone === 1,
    enabled: row.enabled === 1,
    createdAt,
    updatedAt,
  };
}

function mapAction(row: {
  id: string;
  customScheduleId: number;
  userId: string;
  scheduledOn: string;
  status: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}): CustomScheduleActionRecord {
  const expiresAt = new Date(row.expiresAt);
  const usedAt = row.usedAt ? new Date(row.usedAt) : null;
  const createdAt = new Date(row.createdAt);
  if (
    Number.isNaN(expiresAt.getTime()) ||
    (usedAt && Number.isNaN(usedAt.getTime())) ||
    Number.isNaN(createdAt.getTime())
  ) {
    throw new Error(`Custom schedule action ${row.id} has invalid timestamps in D1.`);
  }
  return { ...row, expiresAt, usedAt, createdAt };
}

export async function listD1CustomSchedules(db: DailyWorkD1Database, userId: string) {
  const [scheduleResult, actionResult] = await Promise.all([
    db.prepare(`
      SELECT ${SCHEDULE_COLUMNS}
      FROM custom_schedules
      WHERE user_id = ?
      ORDER BY scheduled_time ASC, title ASC
    `).bind(userId).all<D1ScheduleRow>(),
    db.prepare(`
      SELECT custom_schedule_id AS scheduleId, status, used_at AS usedAt, created_at AS createdAt
      FROM custom_schedule_actions
      WHERE user_id = ?
      ORDER BY created_at DESC
    `).bind(userId).all<{
      scheduleId: number;
      status: string;
      usedAt: string | null;
      createdAt: string;
    }>(),
  ]);
  if (!scheduleResult.success || !actionResult.success) {
    throw new Error("Unable to read custom schedules from D1.");
  }

  const latestActionBySchedule = new Map<number, string>();
  for (const action of actionResult.results) {
    if (!latestActionBySchedule.has(action.scheduleId)) {
      latestActionBySchedule.set(
        action.scheduleId,
        action.status === "pending" && action.usedAt ? "done" : action.status,
      );
    }
  }
  return scheduleResult.results.map((row) => ({
    ...mapSchedule(row),
    actionStatus: latestActionBySchedule.get(row.id) ?? "pending",
  }));
}

export async function listAllD1CustomSchedules(db: DailyWorkD1Database) {
  const result = await db.prepare(`
    SELECT ${SCHEDULE_COLUMNS}
    FROM custom_schedules
    WHERE enabled = 1 AND notification_enabled = 1
    ORDER BY scheduled_time ASC, title ASC
  `).all<D1ScheduleRow>();
  if (!result.success) throw new Error("Unable to read reminder schedules from D1.");
  return result.results.map(mapSchedule);
}

export async function listAllD1CustomSchedulesWithActions(db: DailyWorkD1Database) {
  const [scheduleResult, actionResult] = await Promise.all([
    db.prepare(`
      SELECT ${SCHEDULE_COLUMNS}
      FROM custom_schedules
      ORDER BY user_id ASC, scheduled_time ASC, title ASC
    `).all<D1ScheduleRow>(),
    db.prepare(`
      SELECT custom_schedule_id AS scheduleId, status, used_at AS usedAt, created_at AS createdAt
      FROM custom_schedule_actions
      ORDER BY created_at DESC
    `).all<{
      scheduleId: number;
      status: string;
      usedAt: string | null;
      createdAt: string;
    }>(),
  ]);
  if (!scheduleResult.success || !actionResult.success) {
    throw new Error("Unable to read custom schedule snapshots from D1.");
  }

  const latestActionBySchedule = new Map<number, string>();
  for (const action of actionResult.results) {
    if (!latestActionBySchedule.has(action.scheduleId)) {
      latestActionBySchedule.set(
        action.scheduleId,
        action.status === "pending" && action.usedAt ? "done" : action.status,
      );
    }
  }
  return scheduleResult.results.map((row) => ({
    ...mapSchedule(row),
    actionStatus: latestActionBySchedule.get(row.id) ?? "pending",
  }));
}

export async function cleanupExpiredD1ScheduleActions(db: DailyWorkD1Database, now: Date) {
  const result = await db.prepare(`
    DELETE FROM custom_schedule_actions
    WHERE expires_at < ?
  `).bind(now.toISOString()).run();
  if (!result.success) throw new Error("Unable to clean up expired custom schedule actions in D1.");
}

export async function claimD1ScheduleTrigger(
  db: DailyWorkD1Database,
  scheduleId: number,
  lastTriggeredAt: string | null,
  lastTriggeredOn: string | null,
  occurrenceKey: string | null,
  localDate: string,
  now: Date,
) {
  const result = occurrenceKey
    ? await db.prepare(`
      UPDATE custom_schedules
      SET last_triggered_at = ?, updated_at = ?
      WHERE id = ? AND enabled = 1 AND notification_enabled = 1
        AND last_triggered_at IS ?
      RETURNING id
    `).bind(occurrenceKey, now.toISOString(), scheduleId, lastTriggeredAt).first<{ id: number }>()
    : await db.prepare(`
      UPDATE custom_schedules
      SET last_triggered_on = ?, updated_at = ?
      WHERE id = ? AND enabled = 1 AND notification_enabled = 1
        AND last_triggered_on IS ?
      RETURNING id
    `).bind(localDate, now.toISOString(), scheduleId, lastTriggeredOn).first<{ id: number }>();
  return result;
}

export async function insertD1ScheduleAction(
  db: DailyWorkD1Database,
  action: Pick<CustomScheduleActionRecord, "id" | "customScheduleId" | "userId" | "scheduledOn" | "expiresAt">,
) {
  const result = await db.prepare(`
    INSERT INTO custom_schedule_actions (
      id, custom_schedule_id, user_id, scheduled_on, expires_at
    ) VALUES (?, ?, ?, ?, ?)
  `).bind(
    action.id,
    action.customScheduleId,
    action.userId,
    action.scheduledOn,
    action.expiresAt.toISOString(),
  ).run();
  if (!result.success) throw new Error("Unable to create custom schedule action in D1.");
}

export async function deleteD1ScheduleAction(db: DailyWorkD1Database, id: string) {
  const result = await db.prepare(`
    DELETE FROM custom_schedule_actions
    WHERE id = ?
  `).bind(id).run();
  if (!result.success) throw new Error("Unable to delete custom schedule action from D1.");
}

export async function getD1ScheduleAction(db: DailyWorkD1Database, id: string) {
  const result = await db.prepare(`
    SELECT
      id,
      custom_schedule_id AS customScheduleId,
      user_id AS userId,
      scheduled_on AS scheduledOn,
      status,
      expires_at AS expiresAt,
      used_at AS usedAt,
      created_at AS createdAt
    FROM custom_schedule_actions
    WHERE id = ?
    LIMIT 1
  `).bind(id).first<{
    id: string;
    customScheduleId: number;
    userId: string;
    scheduledOn: string;
    status: string;
    expiresAt: string;
    usedAt: string | null;
    createdAt: string;
  }>();
  return result ? mapAction(result) : null;
}

export async function claimD1ScheduleAction(db: DailyWorkD1Database, id: string, now: Date, status: "done" | "rejected") {
  const result = await db.prepare(`
    UPDATE custom_schedule_actions
    SET used_at = ?, status = ?
    WHERE id = ? AND used_at IS NULL AND expires_at > ?
    RETURNING id
  `).bind(now.toISOString(), status, id, now.toISOString()).first<{ id: string }>();
  return result;
}

export async function getD1ScheduleAutoDisable(db: DailyWorkD1Database, id: number) {
  const result = await db.prepare(`
    SELECT auto_disable_after_done AS autoDisableAfterDone
    FROM custom_schedules
    WHERE id = ?
    LIMIT 1
  `).bind(id).first<{ autoDisableAfterDone: number }>();
  return result?.autoDisableAfterDone === 1;
}

export async function completeD1CustomSchedule(
  db: DailyWorkD1Database,
  id: number,
  scheduledOn: string,
  autoDisableAfterDone: boolean,
  now: Date,
) {
  const result = await db.prepare(`
    UPDATE custom_schedules
    SET completed_on = ?, enabled = CASE WHEN ? = 1 THEN 0 ELSE enabled END, updated_at = ?
    WHERE id = ?
  `).bind(scheduledOn, Number(autoDisableAfterDone), now.toISOString(), id).run();
  if (!result.success) throw new Error("Unable to update completed custom schedule in D1.");
}

export async function markD1ScheduleOneTimeComplete(
  db: DailyWorkD1Database,
  scheduleId: number,
  scheduleDate: string,
  localDate: string,
  now: Date,
) {
  const result = await db.prepare(`
    UPDATE custom_schedules
    SET enabled = 0, updated_at = ?
    WHERE id = ? AND schedule_date = ? AND last_triggered_on = ?
  `).bind(now.toISOString(), scheduleId, scheduleDate, localDate).run();
  if (!result.success) throw new Error("Unable to disable completed one-time custom schedule in D1.");
}

export async function restoreD1ScheduleTrigger(
  db: DailyWorkD1Database,
  scheduleId: number,
  lastTriggeredAt: string | null,
  lastTriggeredOn: string | null,
  occurrenceKey: string | null,
  localDate: string,
  now: Date,
) {
  const result = occurrenceKey
    ? await db.prepare(`
      UPDATE custom_schedules
      SET last_triggered_at = ?, updated_at = ?
      WHERE id = ? AND last_triggered_at = ?
    `).bind(lastTriggeredAt, now.toISOString(), scheduleId, occurrenceKey).run()
    : await db.prepare(`
      UPDATE custom_schedules
      SET last_triggered_on = ?, updated_at = ?
      WHERE id = ? AND last_triggered_on = ?
    `).bind(lastTriggeredOn, now.toISOString(), scheduleId, localDate).run();
  if (!result.success) throw new Error("Unable to restore custom schedule trigger state in D1.");
}

export async function insertD1CustomSchedule(
  db: DailyWorkD1Database,
  userId: string,
  fields: CustomScheduleFields,
  lastTriggeredOn: string | null,
) {
  const row = await db.prepare(`
    INSERT INTO custom_schedules (
      user_id, title, icon, description, scheduled_time, schedule_date,
      repeat_interval_minutes, repeat_until_time, days_of_week,
      notification_enabled, done_button_enabled, auto_disable_after_done,
      enabled, last_triggered_on
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    RETURNING ${SCHEDULE_COLUMNS}
  `).bind(
    userId,
    fields.title,
    fields.icon,
    fields.description,
    fields.scheduledTime,
    fields.scheduleDate,
    fields.repeatIntervalMinutes,
    fields.repeatUntilTime,
    JSON.stringify(fields.daysOfWeek),
    Number(fields.notificationEnabled),
    Number(fields.doneButtonEnabled),
    Number(fields.autoDisableAfterDone),
    Number(fields.enabled),
    lastTriggeredOn,
  ).first<D1ScheduleRow>();
  if (!row) throw new Error("D1 did not return the created custom schedule.");
  return mapSchedule(row);
}

export async function updateD1CustomSchedule(
  db: DailyWorkD1Database,
  id: number,
  userId: string,
  fields: CustomScheduleFields,
  lastTriggeredOn: string | null,
  updatedAt: Date,
) {
  const row = await db.prepare(`
    UPDATE custom_schedules
    SET
      title = ?,
      icon = ?,
      description = ?,
      scheduled_time = ?,
      schedule_date = ?,
      repeat_interval_minutes = ?,
      repeat_until_time = ?,
      days_of_week = ?,
      notification_enabled = ?,
      done_button_enabled = ?,
      auto_disable_after_done = ?,
      enabled = ?,
      last_triggered_on = ?,
      last_triggered_at = NULL,
      updated_at = ?
    WHERE id = ? AND user_id = ?
    RETURNING ${SCHEDULE_COLUMNS}
  `).bind(
    fields.title,
    fields.icon,
    fields.description,
    fields.scheduledTime,
    fields.scheduleDate,
    fields.repeatIntervalMinutes,
    fields.repeatUntilTime,
    JSON.stringify(fields.daysOfWeek),
    Number(fields.notificationEnabled),
    Number(fields.doneButtonEnabled),
    Number(fields.autoDisableAfterDone),
    Number(fields.enabled),
    lastTriggeredOn,
    updatedAt.toISOString(),
    id,
    userId,
  ).first<D1ScheduleRow>();
  return row ? mapSchedule(row) : null;
}

export async function deleteD1CustomSchedule(db: DailyWorkD1Database, id: number, userId: string) {
  const result = await db.prepare(`
    DELETE FROM custom_schedules
    WHERE id = ? AND user_id = ?
    RETURNING id
  `).bind(id, userId).first<{ id: number }>();
  return result;
}
