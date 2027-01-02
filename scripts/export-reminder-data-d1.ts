import "dotenv/config";
import db from "../db/db";
import { waterReminderActionsTable } from "../modules/daily-tracking/db/tables/water_intake";
import { waterReminderSettingsTable } from "../modules/daily-tracking/db/tables/water_reminder_settings";
import { healthReminderSettingsTable } from "../modules/daily-tracking/db/tables/health_reminder_settings";
import { wellnessTrackingActionsTable } from "../modules/daily-tracking/db/tables/wellness_tracking";
import { upsertStatement } from "./d1-export-helpers";

async function main() {
  const [waterSettings, healthSettings, waterActions, wellnessActions] = await Promise.all([
    db.select().from(waterReminderSettingsTable).orderBy(waterReminderSettingsTable.userId),
    db.select().from(healthReminderSettingsTable).orderBy(healthReminderSettingsTable.userId),
    db.select().from(waterReminderActionsTable).orderBy(waterReminderActionsTable.id),
    db.select().from(wellnessTrackingActionsTable).orderBy(wellnessTrackingActionsTable.id),
  ]);
  const statements = [
    "-- Reminder settings and action records exported from Neon. Import only into an empty D1 target.",
    `-- Expected water_reminder_settings rows: ${waterSettings.length}`,
    `-- Expected health_reminder_settings rows: ${healthSettings.length}`,
    `-- Expected water_reminder_actions rows: ${waterActions.length}`,
    `-- Expected wellness_tracking_actions rows: ${wellnessActions.length}`,
    ...waterSettings.map((settings) => upsertStatement("water_reminder_settings", [
      "user_id",
      "enabled",
      "telegram_enabled",
      "telegram_chat_id",
      "quiet_hours_enabled",
      "quiet_hours_start",
      "quiet_hours_end",
      "time_zone",
      "interval_minutes",
      "goal_ml",
      "serving_ml",
      "daily_reset_at",
      "next_reminder_at",
      "updated_at",
    ], [
      settings.userId,
      settings.enabled,
      settings.telegramEnabled,
      settings.telegramChatId,
      settings.quietHoursEnabled,
      settings.quietHoursStart,
      settings.quietHoursEnd,
      settings.timeZone,
      settings.intervalMinutes,
      settings.goalMl,
      settings.servingMl,
      settings.dailyResetAt,
      settings.nextReminderAt,
      settings.updatedAt,
    ], "user_id", [
      "enabled",
      "telegram_enabled",
      "telegram_chat_id",
      "quiet_hours_enabled",
      "quiet_hours_start",
      "quiet_hours_end",
      "time_zone",
      "interval_minutes",
      "goal_ml",
      "serving_ml",
      "daily_reset_at",
      "next_reminder_at",
      "updated_at",
    ], "excluded.updated_at > water_reminder_settings.updated_at")),
    ...healthSettings.map((settings) => upsertStatement("health_reminder_settings", [
      "user_id",
      "eye_break_goal",
      "eye_daily_reset_at",
      "eye_reminders_enabled",
      "eye_reminder_interval_minutes",
      "next_eye_reminder_at",
      "movement_goal_minutes",
      "movement_quick_add_minutes",
      "movement_large_add_minutes",
      "movement_undo_minutes",
      "movement_daily_reset_at",
      "movement_reminders_enabled",
      "movement_reminder_interval_minutes",
      "next_movement_reminder_at",
      "updated_at",
    ], [
      settings.userId,
      settings.eyeBreakGoal,
      settings.eyeDailyResetAt,
      settings.eyeRemindersEnabled,
      settings.eyeReminderIntervalMinutes,
      settings.nextEyeReminderAt,
      settings.movementGoalMinutes,
      settings.movementQuickAddMinutes,
      settings.movementLargeAddMinutes,
      settings.movementUndoMinutes,
      settings.movementDailyResetAt,
      settings.movementRemindersEnabled,
      settings.movementReminderIntervalMinutes,
      settings.nextMovementReminderAt,
      settings.updatedAt,
    ], "user_id", [
      "eye_break_goal",
      "eye_daily_reset_at",
      "eye_reminders_enabled",
      "eye_reminder_interval_minutes",
      "next_eye_reminder_at",
      "movement_goal_minutes",
      "movement_quick_add_minutes",
      "movement_large_add_minutes",
      "movement_undo_minutes",
      "movement_daily_reset_at",
      "movement_reminders_enabled",
      "movement_reminder_interval_minutes",
      "next_movement_reminder_at",
      "updated_at",
    ], "excluded.updated_at > health_reminder_settings.updated_at")),
    ...waterActions.map((action) => upsertStatement("water_reminder_actions", [
      "id",
      "user_id",
      "amount_ml",
      "expires_at",
      "used_at",
      "created_at",
    ], [
      action.id,
      action.userId,
      action.amountMl,
      action.expiresAt,
      action.usedAt,
      action.createdAt,
    ], "id", [
      "used_at",
    ], "excluded.used_at IS NOT NULL AND (water_reminder_actions.used_at IS NULL OR excluded.used_at > water_reminder_actions.used_at)")),
    ...wellnessActions.map((action) => upsertStatement("wellness_tracking_actions", [
      "id",
      "user_id",
      "activity",
      "amount",
      "expires_at",
      "used_at",
      "status",
      "created_at",
    ], [
      action.id,
      action.userId,
      action.activity,
      action.amount,
      action.expiresAt,
      action.usedAt,
      action.status,
      action.createdAt,
    ], "id", [
      "used_at",
      "status",
    ], "excluded.used_at IS NOT NULL AND (wellness_tracking_actions.used_at IS NULL OR excluded.used_at > wellness_tracking_actions.used_at)")),
  ];
  process.stdout.write(`${statements.join("\n")}\n`);
}

main().catch((error: unknown) => {
  console.error("Unable to export reminder settings and actions from Neon", error);
  process.exitCode = 1;
});
