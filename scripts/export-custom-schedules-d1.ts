import "dotenv/config";
import db from "../db/db";
import { customScheduleActionsTable } from "../db/tables/custom_schedule_actions";
import { customSchedulesTable } from "../db/tables/custom_schedules";

function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (value instanceof Date) return `'${value.toISOString()}'`;
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") return String(value);
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return `'${text.replaceAll("'", "''")}'`;
}

function insertStatement(table: string, columns: string[], values: unknown[]) {
  return `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.map(sqlLiteral).join(", ")});`;
}

async function main() {
  const [schedules, actions] = await Promise.all([
    db.select().from(customSchedulesTable).orderBy(customSchedulesTable.id),
    db.select().from(customScheduleActionsTable).orderBy(customScheduleActionsTable.id),
  ]);
  const statements = [
    "-- Custom schedules exported from Neon. Import only into an empty D1 target.",
    `-- Expected custom_schedules rows: ${schedules.length}`,
    `-- Expected custom_schedule_actions rows: ${actions.length}`,
    ...schedules.map((schedule) => insertStatement("custom_schedules", [
      "id",
      "user_id",
      "title",
      "icon",
      "description",
      "scheduled_time",
      "schedule_date",
      "repeat_interval_minutes",
      "repeat_until_time",
      "days_of_week",
      "notification_enabled",
      "done_button_enabled",
      "auto_disable_after_done",
      "enabled",
      "last_triggered_on",
      "last_triggered_at",
      "completed_on",
      "created_at",
      "updated_at",
    ], [
      schedule.id,
      schedule.userId,
      schedule.title,
      schedule.icon,
      schedule.description,
      schedule.scheduledTime,
      schedule.scheduleDate,
      schedule.repeatIntervalMinutes,
      schedule.repeatUntilTime,
      JSON.stringify(schedule.daysOfWeek),
      schedule.notificationEnabled,
      schedule.doneButtonEnabled,
      schedule.autoDisableAfterDone,
      schedule.enabled,
      schedule.lastTriggeredOn,
      schedule.lastTriggeredAt,
      schedule.completedOn,
      schedule.createdAt,
      schedule.updatedAt,
    ])),
    ...actions.map((action) => insertStatement("custom_schedule_actions", [
      "id",
      "custom_schedule_id",
      "user_id",
      "scheduled_on",
      "status",
      "expires_at",
      "used_at",
      "created_at",
    ], [
      action.id,
      action.customScheduleId,
      action.userId,
      action.scheduledOn,
      action.status,
      action.expiresAt,
      action.usedAt,
      action.createdAt,
    ])),
  ];
  process.stdout.write(`${statements.join("\n")}\n`);
}

main().catch((error: unknown) => {
  console.error("Unable to export custom schedule data from Neon", error);
  process.exitCode = 1;
});
