import { usersTable } from "@/db/tables/users";
import { boolean, index, integer, jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";
import { DEFAULT_MOVEMENT_REMINDER_ACTIONS } from "@/utils/movement-reminder-messages";
import { DEFAULT_EYE_REMINDER_MESSAGE } from "@/utils/eye-reminder-message";

export const healthReminderSettingsTable = pgTable(
  "health_reminder_settings",
  {
    userId: varchar("user_id", { length: 255 })
      .primaryKey()
      .references(() => usersTable.userId, { onDelete: "cascade" }),
    eyeBreakGoal: integer("eye_break_goal").notNull().default(8),
    eyeDailyResetAt: varchar("eye_daily_reset_at", { length: 5 }).notNull().default("00:00"),
    eyeRemindersEnabled: boolean("eye_reminders_enabled").notNull().default(false),
    eyeReminderIntervalMinutes: integer("eye_reminder_interval_minutes").notNull().default(20),
    eyeReminderMessage: varchar("eye_reminder_message", { length: 500 })
      .notNull()
      .default(DEFAULT_EYE_REMINDER_MESSAGE),
    nextEyeReminderAt: timestamp("next_eye_reminder_at"),
    movementGoalMinutes: integer("movement_goal_minutes").notNull().default(30),
    movementQuickAddMinutes: integer("movement_quick_add_minutes").notNull().default(5),
    movementLargeAddMinutes: integer("movement_large_add_minutes").notNull().default(10),
    movementUndoMinutes: integer("movement_undo_minutes").notNull().default(5),
    movementDailyResetAt: varchar("movement_daily_reset_at", { length: 5 }).notNull().default("00:00"),
    movementRemindersEnabled: boolean("movement_reminders_enabled").notNull().default(false),
    movementReminderIntervalMinutes: integer("movement_reminder_interval_minutes").notNull().default(60),
    movementReminderMessage: varchar("movement_reminder_message", { length: 500 })
      .notNull()
      .default(DEFAULT_MOVEMENT_REMINDER_ACTIONS[0].message),
    movementReminderActions: jsonb("movement_reminder_actions")
      .$type<typeof DEFAULT_MOVEMENT_REMINDER_ACTIONS>()
      .notNull()
      .default(DEFAULT_MOVEMENT_REMINDER_ACTIONS),
    nextMovementReminderAt: timestamp("next_movement_reminder_at"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("health_reminder_settings_eye_due_idx").on(table.nextEyeReminderAt),
    index("health_reminder_settings_movement_due_idx").on(table.nextMovementReminderAt),
  ],
);
