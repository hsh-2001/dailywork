import { usersTable } from "@/db/tables/users";
import { boolean, index, integer, jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";
import { DEFAULT_MOVEMENT_REMINDER_ACTIONS } from "@/utils/movement-reminder-messages";

export const healthReminderSettingsTable = pgTable(
  "health_reminder_settings",
  {
    userId: varchar("user_id", { length: 255 })
      .primaryKey()
      .references(() => usersTable.userId, { onDelete: "cascade" }),
    eyeBreakGoal: integer("eye_break_goal").notNull().default(8),
    eyeRemindersEnabled: boolean("eye_reminders_enabled").notNull().default(false),
    eyeReminderIntervalMinutes: integer("eye_reminder_interval_minutes").notNull().default(20),
    eyeReminderMessage: varchar("eye_reminder_message", { length: 500 })
      .notNull()
      .default("👁️ EYE RESET\n\n🎯 Look about 20 feet away.\n⏱️ Let your eyes rest for 20 seconds.\n\n💬 Look at something about 20 feet away for 20 seconds.\n\n⏱️ 20-20-20 · Daily Wellbeing"),
    nextEyeReminderAt: timestamp("next_eye_reminder_at"),
    movementGoalMinutes: integer("movement_goal_minutes").notNull().default(30),
    movementRemindersEnabled: boolean("movement_reminders_enabled").notNull().default(false),
    movementReminderIntervalMinutes: integer("movement_reminder_interval_minutes").notNull().default(60),
    movementReminderMessage: varchar("movement_reminder_message", { length: 500 })
      .notNull()
      .default("🚶 TIME TO MOVE\n\nStand up, take a short walk, and give your body a break."),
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
