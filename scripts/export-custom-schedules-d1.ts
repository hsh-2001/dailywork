import "dotenv/config";
import db from "../db/db";
import { customScheduleActionsTable } from "../modules/daily-tracking/db/tables/custom_schedule_actions";
import { customSchedulesTable } from "../modules/daily-tracking/db/tables/custom_schedules";
import { insertStatement } from "./d1-export-helpers";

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
