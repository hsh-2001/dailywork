import type { healthReminderSettingsTable } from "@/modules/daily-tracking/db/tables/health_reminder_settings";
import type { waterReminderSettingsTable } from "@/modules/daily-tracking/db/tables/water_reminder_settings";
import type { CustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";

type D1Database = Extract<CustomScheduleStorage, { kind: "d1" }>["db"];
type WaterSettings = typeof waterReminderSettingsTable.$inferSelect;
type HealthSettings = typeof healthReminderSettingsTable.$inferSelect;

export type D1WaterReminderAction = {
  id: string;
  userId: string;
  amountMl: number;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
};

export type D1WellnessReminderAction = {
  id: string;
  userId: string;
  activity: string;
  amount: number;
  expiresAt: Date;
  usedAt: Date | null;
  status: string;
  createdAt: Date;
};

export type D1DueWaterReminder = Pick<
  WaterSettings,
  | "userId"
  | "telegramChatId"
  | "quietHoursEnabled"
  | "quietHoursStart"
  | "quietHoursEnd"
  | "intervalMinutes"
  | "goalMl"
  | "servingMl"
  | "nextReminderAt"
>;

export type D1DueHealthReminder = {
  userId: string;
  telegramChatId: string | null;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  intervalMinutes: number;
  nextReminderAt: Date | null;
  movementQuickAddMinutes?: number;
};

type D1WaterSettingsRow = Omit<WaterSettings, "enabled" | "telegramEnabled" | "quietHoursEnabled" | "nextReminderAt" | "updatedAt"> & {
  enabled: number;
  telegramEnabled: number;
  quietHoursEnabled: number;
  nextReminderAt: string | null;
  updatedAt: string;
};

type D1HealthSettingsRow = Omit<HealthSettings, "eyeRemindersEnabled" | "movementRemindersEnabled" | "nextEyeReminderAt" | "nextMovementReminderAt" | "updatedAt"> & {
  eyeRemindersEnabled: number;
  movementRemindersEnabled: number;
  nextEyeReminderAt: string | null;
  nextMovementReminderAt: string | null;
  updatedAt: string;
};

function dateToText(value: Date | null) {
  return value?.toISOString() ?? null;
}

function parseDate(value: string | null, label: string): Date | null {
  if (value === null) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new Error(`Invalid ${label} timestamp in D1.`);
  return parsed;
}

function parseBoolean(value: number, label: string) {
  if (value !== 0 && value !== 1) throw new Error(`Invalid ${label} boolean in D1.`);
  return value === 1;
}

function mapWaterSettings(row: D1WaterSettingsRow): WaterSettings {
  const updatedAt = parseDate(row.updatedAt, "water reminder settings updated_at");
  if (!updatedAt) throw new Error("Missing water reminder settings updated_at in D1.");
  return {
    ...row,
    enabled: parseBoolean(row.enabled, "water reminder settings enabled"),
    telegramEnabled: parseBoolean(row.telegramEnabled, "water reminder settings telegram_enabled"),
    quietHoursEnabled: parseBoolean(row.quietHoursEnabled, "water reminder settings quiet_hours_enabled"),
    nextReminderAt: parseDate(row.nextReminderAt, "water reminder settings next_reminder_at"),
    updatedAt,
  };
}

function mapHealthSettings(row: D1HealthSettingsRow): HealthSettings {
  const updatedAt = parseDate(row.updatedAt, "health reminder settings updated_at");
  if (!updatedAt) throw new Error("Missing health reminder settings updated_at in D1.");
  return {
    ...row,
    eyeRemindersEnabled: parseBoolean(row.eyeRemindersEnabled, "health reminder settings eye_reminders_enabled"),
    movementRemindersEnabled: parseBoolean(row.movementRemindersEnabled, "health reminder settings movement_reminders_enabled"),
    nextEyeReminderAt: parseDate(row.nextEyeReminderAt, "health reminder settings next_eye_reminder_at"),
    nextMovementReminderAt: parseDate(row.nextMovementReminderAt, "health reminder settings next_movement_reminder_at"),
    updatedAt,
  };
}

function mapWaterAction(row: {
  id: string;
  userId: string;
  amountMl: number;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}): D1WaterReminderAction {
  const expiresAt = parseDate(row.expiresAt, "water reminder action expires_at");
  const usedAt = parseDate(row.usedAt, "water reminder action used_at");
  const createdAt = parseDate(row.createdAt, "water reminder action created_at");
  if (!expiresAt || !createdAt) throw new Error(`Invalid water reminder action timestamps for ${row.id} in D1.`);
  return { ...row, expiresAt, usedAt, createdAt };
}

function mapWellnessAction(row: {
  id: string;
  userId: string;
  activity: string;
  amount: number;
  expiresAt: string;
  usedAt: string | null;
  status: string;
  createdAt: string;
}): D1WellnessReminderAction {
  const expiresAt = parseDate(row.expiresAt, "wellness tracking action expires_at");
  const usedAt = parseDate(row.usedAt, "wellness tracking action used_at");
  const createdAt = parseDate(row.createdAt, "wellness tracking action created_at");
  if (!expiresAt || !createdAt) throw new Error(`Invalid wellness tracking action timestamps for ${row.id} in D1.`);
  return { ...row, expiresAt, usedAt, createdAt };
}

function assertSuccess(success: boolean, message: string) {
  if (!success) throw new Error(message);
}

function chunks<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let offset = 0; offset < items.length; offset += size) {
    result.push(items.slice(offset, offset + size));
  }
  return result;
}

const WATER_SETTINGS_COLUMNS = `
  user_id AS userId, enabled, telegram_enabled AS telegramEnabled,
  telegram_chat_id AS telegramChatId, quiet_hours_enabled AS quietHoursEnabled,
  quiet_hours_start AS quietHoursStart, quiet_hours_end AS quietHoursEnd,
  time_zone AS timeZone, interval_minutes AS intervalMinutes,
  goal_ml AS goalMl, serving_ml AS servingMl, daily_reset_at AS dailyResetAt,
  next_reminder_at AS nextReminderAt, updated_at AS updatedAt
`;

const HEALTH_SETTINGS_COLUMNS = `
  user_id AS userId, eye_break_goal AS eyeBreakGoal,
  eye_daily_reset_at AS eyeDailyResetAt,
  eye_reminders_enabled AS eyeRemindersEnabled,
  eye_reminder_interval_minutes AS eyeReminderIntervalMinutes,
  next_eye_reminder_at AS nextEyeReminderAt,
  movement_goal_minutes AS movementGoalMinutes,
  movement_quick_add_minutes AS movementQuickAddMinutes,
  movement_large_add_minutes AS movementLargeAddMinutes,
  movement_undo_minutes AS movementUndoMinutes,
  movement_daily_reset_at AS movementDailyResetAt,
  movement_reminders_enabled AS movementRemindersEnabled,
  movement_reminder_interval_minutes AS movementReminderIntervalMinutes,
  next_movement_reminder_at AS nextMovementReminderAt,
  updated_at AS updatedAt
`;

export async function getD1WaterReminderSettings(db: D1Database, userId: string) {
  const row = await db.prepare(`
    SELECT ${WATER_SETTINGS_COLUMNS}
    FROM water_reminder_settings
    WHERE user_id = ?
  `).bind(userId).first<D1WaterSettingsRow>();
  return row ? mapWaterSettings(row) : undefined;
}

export async function getD1HealthReminderSettings(db: D1Database, userId: string) {
  const row = await db.prepare(`
    SELECT ${HEALTH_SETTINGS_COLUMNS}
    FROM health_reminder_settings
    WHERE user_id = ?
  `).bind(userId).first<D1HealthSettingsRow>();
  return row ? mapHealthSettings(row) : undefined;
}

type WaterSettingsValues = Omit<WaterSettings, "userId" | "updatedAt">;
type HealthSettingsValues = Omit<HealthSettings, "userId" | "updatedAt">;

function prepareD1WaterReminderSettingsUpsert(
  db: D1Database,
  userId: string,
  values: WaterSettingsValues,
  updatedAt: Date,
) {
  return db.prepare(`
    INSERT INTO water_reminder_settings (
      user_id, enabled, telegram_enabled, telegram_chat_id, quiet_hours_enabled,
      quiet_hours_start, quiet_hours_end, time_zone, interval_minutes, goal_ml,
      serving_ml, daily_reset_at, next_reminder_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      enabled = excluded.enabled,
      telegram_enabled = excluded.telegram_enabled,
      telegram_chat_id = excluded.telegram_chat_id,
      quiet_hours_enabled = excluded.quiet_hours_enabled,
      quiet_hours_start = excluded.quiet_hours_start,
      quiet_hours_end = excluded.quiet_hours_end,
      time_zone = excluded.time_zone,
      interval_minutes = excluded.interval_minutes,
      goal_ml = excluded.goal_ml,
      serving_ml = excluded.serving_ml,
      daily_reset_at = excluded.daily_reset_at,
      next_reminder_at = excluded.next_reminder_at,
      updated_at = excluded.updated_at
    RETURNING ${WATER_SETTINGS_COLUMNS}
  `).bind(
    userId,
    Number(values.enabled),
    Number(values.telegramEnabled),
    values.telegramChatId,
    Number(values.quietHoursEnabled),
    values.quietHoursStart,
    values.quietHoursEnd,
    values.timeZone,
    values.intervalMinutes,
    values.goalMl,
    values.servingMl,
    values.dailyResetAt,
    dateToText(values.nextReminderAt),
    updatedAt.toISOString(),
  );
}

function prepareD1HealthReminderSettingsUpsert(
  db: D1Database,
  userId: string,
  values: HealthSettingsValues,
  updatedAt: Date,
) {
  return db.prepare(`
    INSERT INTO health_reminder_settings (
      user_id, eye_break_goal, eye_daily_reset_at, eye_reminders_enabled,
      eye_reminder_interval_minutes, next_eye_reminder_at, movement_goal_minutes,
      movement_quick_add_minutes, movement_large_add_minutes, movement_undo_minutes,
      movement_daily_reset_at, movement_reminders_enabled,
      movement_reminder_interval_minutes, next_movement_reminder_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      eye_break_goal = excluded.eye_break_goal,
      eye_daily_reset_at = excluded.eye_daily_reset_at,
      eye_reminders_enabled = excluded.eye_reminders_enabled,
      eye_reminder_interval_minutes = excluded.eye_reminder_interval_minutes,
      next_eye_reminder_at = excluded.next_eye_reminder_at,
      movement_goal_minutes = excluded.movement_goal_minutes,
      movement_quick_add_minutes = excluded.movement_quick_add_minutes,
      movement_large_add_minutes = excluded.movement_large_add_minutes,
      movement_undo_minutes = excluded.movement_undo_minutes,
      movement_daily_reset_at = excluded.movement_daily_reset_at,
      movement_reminders_enabled = excluded.movement_reminders_enabled,
      movement_reminder_interval_minutes = excluded.movement_reminder_interval_minutes,
      next_movement_reminder_at = excluded.next_movement_reminder_at,
      updated_at = excluded.updated_at
    RETURNING ${HEALTH_SETTINGS_COLUMNS}
  `).bind(
    userId,
    values.eyeBreakGoal,
    values.eyeDailyResetAt,
    Number(values.eyeRemindersEnabled),
    values.eyeReminderIntervalMinutes,
    dateToText(values.nextEyeReminderAt),
    values.movementGoalMinutes,
    values.movementQuickAddMinutes,
    values.movementLargeAddMinutes,
    values.movementUndoMinutes,
    values.movementDailyResetAt,
    Number(values.movementRemindersEnabled),
    values.movementReminderIntervalMinutes,
    dateToText(values.nextMovementReminderAt),
    updatedAt.toISOString(),
  );
}

export async function upsertD1ReminderSettings(
  db: D1Database,
  userId: string,
  waterValues: WaterSettingsValues,
  healthValues: HealthSettingsValues,
  updatedAt: Date,
) {
  const [waterResult, healthResult] = await db.batch<D1WaterSettingsRow, D1HealthSettingsRow>([
    prepareD1WaterReminderSettingsUpsert(db, userId, waterValues, updatedAt),
    prepareD1HealthReminderSettingsUpsert(db, userId, healthValues, updatedAt),
  ]);
  assertSuccess(waterResult.success, "Unable to save water reminder settings to D1.");
  assertSuccess(healthResult.success, "Unable to save health reminder settings to D1.");
  if (!waterResult.results[0] || !healthResult.results[0]) {
    throw new Error("D1 did not return both saved reminder settings.");
  }
  return [mapWaterSettings(waterResult.results[0]), mapHealthSettings(healthResult.results[0])] as const;
}

export async function listD1DueWaterReminders(db: D1Database, now: Date, limit: number) {
  const result = await db.prepare(`
    SELECT
      user_id AS userId, telegram_chat_id AS telegramChatId,
      quiet_hours_enabled AS quietHoursEnabled,
      quiet_hours_start AS quietHoursStart, quiet_hours_end AS quietHoursEnd,
      interval_minutes AS intervalMinutes, goal_ml AS goalMl,
      serving_ml AS servingMl, next_reminder_at AS nextReminderAt
    FROM water_reminder_settings
    WHERE enabled = 1 AND telegram_enabled = 1
      AND (next_reminder_at <= ? OR next_reminder_at IS NULL)
    ORDER BY next_reminder_at ASC
    LIMIT ?
  `).bind(now.toISOString(), limit).all<{
    userId: string;
    telegramChatId: string | null;
    quietHoursEnabled: number;
    quietHoursStart: string;
    quietHoursEnd: string;
    intervalMinutes: number;
    goalMl: number;
    servingMl: number;
    nextReminderAt: string | null;
  }>();
  assertSuccess(result.success, "Unable to read due water reminders from D1.");
  return result.results.map((row): D1DueWaterReminder => ({
    ...row,
    quietHoursEnabled: parseBoolean(row.quietHoursEnabled, "water reminder quiet_hours_enabled"),
    nextReminderAt: parseDate(row.nextReminderAt, "water reminder next_reminder_at"),
  }));
}

type ScheduleUpdate = { userId: string; previousNextReminderAt: Date; intervalMinutes: number };

async function updateD1WaterSchedules(
  db: D1Database,
  settings: ScheduleUpdate[],
  now: Date,
  restore: boolean,
) {
  if (!settings.length) return [];
  const updatedUsers: Array<{ userId: string }> = [];
  for (const batch of chunks(settings, 18)) {
    const newTimes = batch.map((setting) => restore
      ? setting.previousNextReminderAt
      : new Date(now.getTime() + setting.intervalMinutes * 60_000));
    const assignments = batch.map(() => "WHEN ? THEN ?").join(" ");
    const where = batch.map(() => "(user_id = ? AND next_reminder_at = ?)").join(" OR ");
    const bindings = [
      ...batch.flatMap((setting, index) => [setting.userId, newTimes[index].toISOString()]),
      now.toISOString(),
      ...batch.flatMap((setting) => [
        setting.userId,
        (restore
          ? new Date(now.getTime() + setting.intervalMinutes * 60_000)
          : setting.previousNextReminderAt).toISOString(),
      ]),
    ];
    const result = await db.prepare(`
      UPDATE water_reminder_settings
      SET next_reminder_at = CASE user_id ${assignments} ELSE next_reminder_at END,
          updated_at = ?
      WHERE ${where}
      RETURNING user_id AS userId
    `).bind(...bindings).all<{ userId: string }>();
    assertSuccess(result.success, "Unable to update water reminder schedule in D1.");
    updatedUsers.push(...result.results);
  }
  return updatedUsers;
}

export async function initializeD1WaterReminders(
  db: D1Database,
  settings: D1DueWaterReminder[],
  now: Date,
) {
  const uninitialized = settings.filter((setting) => !setting.nextReminderAt);
  if (!uninitialized.length) return [];
  const updatedUsers: Array<{ userId: string }> = [];
  for (const batch of chunks(uninitialized, 18)) {
    const assignments = batch.map(() => "WHEN ? THEN ?").join(" ");
    const placeholders = batch.map(() => "?").join(", ");
    const result = await db.prepare(`
      UPDATE water_reminder_settings
      SET next_reminder_at = CASE user_id ${assignments} ELSE next_reminder_at END,
          updated_at = ?
      WHERE enabled = 1 AND telegram_enabled = 1 AND next_reminder_at IS NULL
        AND user_id IN (${placeholders})
      RETURNING user_id AS userId
    `).bind(
      ...batch.flatMap((setting) => [
        setting.userId,
        new Date(now.getTime() + setting.intervalMinutes * 60_000).toISOString(),
      ]),
      now.toISOString(),
      ...batch.map(({ userId }) => userId),
    ).all<{ userId: string }>();
    assertSuccess(result.success, "Unable to initialize water reminder schedule in D1.");
    updatedUsers.push(...result.results);
  }
  return updatedUsers;
}

export async function claimD1WaterReminders(db: D1Database, settings: D1DueWaterReminder[], now: Date) {
  const due = settings.filter((setting) => setting.nextReminderAt);
  return updateD1WaterSchedules(db, due.map((setting) => ({
    userId: setting.userId,
    previousNextReminderAt: setting.nextReminderAt!,
    intervalMinutes: setting.intervalMinutes,
  })), now, false);
}

export async function restoreD1WaterReminders(db: D1Database, settings: D1DueWaterReminder[], now: Date) {
  const due = settings.filter((setting) => setting.nextReminderAt);
  return updateD1WaterSchedules(db, due.map((setting) => ({
    userId: setting.userId,
    previousNextReminderAt: setting.nextReminderAt!,
    intervalMinutes: setting.intervalMinutes,
  })), now, true);
}

type HealthReminderKind = "eye" | "movement";

async function listD1DueHealthReminders(
  db: D1Database,
  kind: HealthReminderKind,
  now: Date,
  limit: number,
): Promise<D1DueHealthReminder[]> {
  const nextAtColumn = kind === "eye" ? "next_eye_reminder_at" : "next_movement_reminder_at";
  const enabledColumn = kind === "eye" ? "eye_reminders_enabled" : "movement_reminders_enabled";
  const intervalColumn = kind === "eye" ? "eye_reminder_interval_minutes" : "movement_reminder_interval_minutes";
  const result = await db.prepare(`
    SELECT
      h.user_id AS userId, w.telegram_chat_id AS telegramChatId,
      w.quiet_hours_enabled AS quietHoursEnabled,
      w.quiet_hours_start AS quietHoursStart, w.quiet_hours_end AS quietHoursEnd,
      h.${intervalColumn} AS intervalMinutes,
      h.${nextAtColumn} AS nextReminderAt,
      ${kind === "movement" ? "h.movement_quick_add_minutes AS movementQuickAddMinutes" : "NULL AS movementQuickAddMinutes"}
    FROM health_reminder_settings h
    INNER JOIN water_reminder_settings w ON w.user_id = h.user_id
    WHERE w.telegram_enabled = 1 AND h.${enabledColumn} = 1
      AND h.${nextAtColumn} <= ?
    ORDER BY h.${nextAtColumn} ASC
    LIMIT ?
  `).bind(now.toISOString(), limit).all<{
    userId: string;
    telegramChatId: string | null;
    quietHoursEnabled: number;
    quietHoursStart: string;
    quietHoursEnd: string;
    intervalMinutes: number;
    nextReminderAt: string | null;
    movementQuickAddMinutes: number | null;
  }>();
  assertSuccess(result.success, `Unable to read due ${kind} reminders from D1.`);
  return result.results.map((row) => {
    const {
      movementQuickAddMinutes,
      quietHoursEnabled,
      nextReminderAt,
      ...settings
    } = row;
    return {
      ...settings,
      quietHoursEnabled: parseBoolean(quietHoursEnabled, `${kind} reminder quiet_hours_enabled`),
      nextReminderAt: parseDate(nextReminderAt, `${kind} reminder next_reminder_at`),
      ...(kind === "movement" ? { movementQuickAddMinutes: movementQuickAddMinutes ?? 5 } : {}),
    };
  });
}

export function listD1DueEyeReminders(db: D1Database, now: Date, limit: number) {
  return listD1DueHealthReminders(db, "eye", now, limit);
}

export function listD1DueMovementReminders(db: D1Database, now: Date, limit: number) {
  return listD1DueHealthReminders(db, "movement", now, limit);
}

export async function claimD1HealthReminders(
  db: D1Database,
  kind: HealthReminderKind,
  settings: D1DueHealthReminder[],
  now: Date,
) {
  if (!settings.length) return [];
  const nextAtColumn = kind === "eye" ? "next_eye_reminder_at" : "next_movement_reminder_at";
  const claimedUsers: Array<{ userId: string }> = [];
  for (const batch of chunks(settings, 18)) {
    const assignments = batch.map(() => "WHEN ? THEN ?").join(" ");
    const where = batch.map(() => `(user_id = ? AND ${nextAtColumn} = ? AND ${nextAtColumn} <= ?)`).join(" OR ");
    const result = await db.prepare(`
      UPDATE health_reminder_settings
      SET ${nextAtColumn} = CASE user_id ${assignments} ELSE ${nextAtColumn} END,
          updated_at = ?
      WHERE ${where}
      RETURNING user_id AS userId
    `).bind(
      ...batch.flatMap((setting) => [
        setting.userId,
        new Date(now.getTime() + setting.intervalMinutes * 60_000).toISOString(),
      ]),
      now.toISOString(),
      ...batch.flatMap((setting) => [
        setting.userId,
        setting.nextReminderAt!.toISOString(),
        now.toISOString(),
      ]),
    ).all<{ userId: string }>();
    assertSuccess(result.success, `Unable to claim ${kind} reminder schedules in D1.`);
    claimedUsers.push(...result.results);
  }
  return claimedUsers;
}

export async function restoreD1HealthReminders(
  db: D1Database,
  kind: HealthReminderKind,
  settings: D1DueHealthReminder[],
  now: Date,
) {
  if (!settings.length) return [];
  const nextAtColumn = kind === "eye" ? "next_eye_reminder_at" : "next_movement_reminder_at";
  const restoredUsers: Array<{ userId: string }> = [];
  for (const batch of chunks(settings, 18)) {
    const assignments = batch.map(() => "WHEN ? THEN ?").join(" ");
    const where = batch.map(() => `(user_id = ? AND ${nextAtColumn} = ?)`).join(" OR ");
    const result = await db.prepare(`
      UPDATE health_reminder_settings
      SET ${nextAtColumn} = CASE user_id ${assignments} ELSE ${nextAtColumn} END,
          updated_at = ?
      WHERE ${where}
      RETURNING user_id AS userId
    `).bind(
      ...batch.flatMap((setting) => [setting.userId, setting.nextReminderAt!.toISOString()]),
      now.toISOString(),
      ...batch.flatMap((setting) => [
        setting.userId,
        new Date(now.getTime() + setting.intervalMinutes * 60_000).toISOString(),
      ]),
    ).all<{ userId: string }>();
    assertSuccess(result.success, `Unable to restore ${kind} reminder schedules in D1.`);
    restoredUsers.push(...result.results);
  }
  return restoredUsers;
}

export async function insertD1WaterReminderActions(
  db: D1Database,
  actions: Array<{ id: string; userId: string; amountMl: number; expiresAt: Date }>,
) {
  if (!actions.length) return;
  for (const batch of chunks(actions, 18)) {
    const values = batch.map(() => "(?, ?, ?, ?)").join(", ");
    const result = await db.prepare(`
      INSERT INTO water_reminder_actions (id, user_id, amount_ml, expires_at)
      VALUES ${values}
    `).bind(...batch.flatMap((action) => [
      action.id,
      action.userId,
      action.amountMl,
      action.expiresAt.toISOString(),
    ])).run();
    assertSuccess(result.success, "Unable to create water reminder actions in D1.");
  }
}

export async function deleteD1WaterReminderActions(db: D1Database, actionIds: string[]) {
  if (!actionIds.length) return;
  for (const batch of chunks(actionIds, 80)) {
    const placeholders = batch.map(() => "?").join(", ");
    const result = await db.prepare(`
      DELETE FROM water_reminder_actions WHERE id IN (${placeholders})
    `).bind(...batch).run();
    assertSuccess(result.success, "Unable to delete water reminder actions from D1.");
  }
}

export async function getD1WaterReminderAction(db: D1Database, actionId: string) {
  const row = await db.prepare(`
    SELECT id, user_id AS userId, amount_ml AS amountMl,
      expires_at AS expiresAt, used_at AS usedAt, created_at AS createdAt
    FROM water_reminder_actions
    WHERE id = ?
  `).bind(actionId).first<{
    id: string;
    userId: string;
    amountMl: number;
    expiresAt: string;
    usedAt: string | null;
    createdAt: string;
  }>();
  return row ? mapWaterAction(row) : undefined;
}

export async function markD1WaterReminderActionUsed(db: D1Database, actionId: string, now: Date) {
  const result = await db.prepare(`
    UPDATE water_reminder_actions SET used_at = ?
    WHERE id = ? AND used_at IS NULL
  `).bind(now.toISOString(), actionId).run();
  assertSuccess(result.success, "Unable to mark water reminder action as used in D1.");
}

export async function insertD1WellnessReminderActions(
  db: D1Database,
  actions: Array<{ id: string; userId: string; activity: string; amount: number; expiresAt: Date }>,
) {
  if (!actions.length) return;
  for (const batch of chunks(actions, 18)) {
    const values = batch.map(() => "(?, ?, ?, ?, ?)").join(", ");
    const result = await db.prepare(`
      INSERT INTO wellness_tracking_actions (id, user_id, activity, amount, expires_at)
      VALUES ${values}
    `).bind(...batch.flatMap((action) => [
      action.id,
      action.userId,
      action.activity,
      action.amount,
      action.expiresAt.toISOString(),
    ])).run();
    assertSuccess(result.success, "Unable to create wellness tracking actions in D1.");
  }
}

export async function deleteD1WellnessReminderActions(db: D1Database, actionIds: string[]) {
  if (!actionIds.length) return;
  for (const batch of chunks(actionIds, 80)) {
    const placeholders = batch.map(() => "?").join(", ");
    const result = await db.prepare(`
      DELETE FROM wellness_tracking_actions WHERE id IN (${placeholders})
    `).bind(...batch).run();
    assertSuccess(result.success, "Unable to delete wellness tracking actions from D1.");
  }
}

export async function getD1WellnessReminderAction(db: D1Database, actionId: string) {
  const row = await db.prepare(`
    SELECT id, user_id AS userId, activity, amount,
      expires_at AS expiresAt, used_at AS usedAt, status,
      created_at AS createdAt
    FROM wellness_tracking_actions
    WHERE id = ?
  `).bind(actionId).first<{
    id: string;
    userId: string;
    activity: string;
    amount: number;
    expiresAt: string;
    usedAt: string | null;
    status: string;
    createdAt: string;
  }>();
  return row ? mapWellnessAction(row) : undefined;
}

export async function claimD1WellnessReminderAction(
  db: D1Database,
  actionId: string,
  status: string,
  now: Date,
) {
  const result = await db.prepare(`
    UPDATE wellness_tracking_actions SET used_at = ?, status = ?
    WHERE id = ? AND used_at IS NULL AND expires_at > ?
    RETURNING id
  `).bind(now.toISOString(), status, actionId, now.toISOString()).all<{ id: string }>();
  assertSuccess(result.success, "Unable to claim wellness tracking action in D1.");
  return result.results[0];
}

export async function cleanupD1ReminderActions(db: D1Database, now: Date) {
  const timestamp = now.toISOString();
  const water = await db.prepare(`
    DELETE FROM water_reminder_actions WHERE expires_at < ?
  `).bind(timestamp).run();
  assertSuccess(water.success, "Unable to clean expired water reminder actions from D1.");
  const wellness = await db.prepare(`
    DELETE FROM wellness_tracking_actions WHERE expires_at < ?
  `).bind(timestamp).run();
  assertSuccess(wellness.success, "Unable to clean expired wellness tracking actions from D1.");
}

export async function listD1TelegramSettings(db: D1Database, userIds: string[]) {
  if (!userIds.length) return [];
  const settings = [];
  for (const batch of chunks(userIds, 80)) {
    const placeholders = batch.map(() => "?").join(", ");
    const result = await db.prepare(`
      SELECT user_id AS userId, telegram_chat_id AS telegramChatId,
        telegram_enabled AS telegramEnabled,
        quiet_hours_enabled AS quietHoursEnabled,
        quiet_hours_start AS quietHoursStart,
        quiet_hours_end AS quietHoursEnd
      FROM water_reminder_settings
      WHERE telegram_enabled = 1 AND user_id IN (${placeholders})
    `).bind(...batch).all<{
      userId: string;
      telegramChatId: string | null;
      telegramEnabled: number;
      quietHoursEnabled: number;
      quietHoursStart: string;
      quietHoursEnd: string;
    }>();
    assertSuccess(result.success, "Unable to read Telegram reminder settings from D1.");
    settings.push(...result.results.map((row) => ({
      ...row,
      telegramEnabled: parseBoolean(row.telegramEnabled, "Telegram settings telegram_enabled"),
      quietHoursEnabled: parseBoolean(row.quietHoursEnabled, "Telegram settings quiet_hours_enabled"),
    })));
  }
  return settings;
}
