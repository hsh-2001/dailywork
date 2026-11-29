import { usersTable } from "@/db/tables/users";
import { boolean, index, integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

export const waterReminderSettingsTable = pgTable(
  "water_reminder_settings",
  {
    userId: varchar("user_id", { length: 255 })
      .primaryKey()
      .references(() => usersTable.userId, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    telegramEnabled: boolean("telegram_enabled").notNull().default(false),
    telegramChatId: varchar("telegram_chat_id", { length: 255 }),
    quietHoursEnabled: boolean("quiet_hours_enabled").notNull().default(true),
    quietHoursStart: varchar("quiet_hours_start", { length: 5 }).notNull().default("22:00"),
    quietHoursEnd: varchar("quiet_hours_end", { length: 5 }).notNull().default("07:00"),
    timeZone: varchar("time_zone", { length: 64 }).notNull().default("Asia/Phnom_Penh"),
    intervalMinutes: integer("interval_minutes").notNull().default(60),
    goalMl: integer("goal_ml").notNull().default(2000),
    servingMl: integer("serving_ml").notNull().default(250),
    reminderMessage: varchar("reminder_message", { length: 500 }).notNull().default("A quick reminder to pause and drink some water."),
    nextReminderAt: timestamp("next_reminder_at"),
    eyeBreakGoal: integer("eye_break_goal").notNull().default(8),
    eyeRemindersEnabled: boolean("eye_reminders_enabled").notNull().default(false),
    eyeReminderIntervalMinutes: integer("eye_reminder_interval_minutes").notNull().default(20),
    eyeReminderMessage: varchar("eye_reminder_message", { length: 500 }).notNull().default(""),
    nextEyeReminderAt: timestamp("next_eye_reminder_at"),
    movementGoalMinutes: integer("movement_goal_minutes").notNull().default(30),
    movementRemindersEnabled: boolean("movement_reminders_enabled").notNull().default(false),
    movementReminderIntervalMinutes: integer("movement_reminder_interval_minutes").notNull().default(60),
    movementReminderMessage: varchar("movement_reminder_message", { length: 500 }).notNull().default("Take a short stretch or movement break."),
    nextMovementReminderAt: timestamp("next_movement_reminder_at"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("water_reminder_settings_due_idx").on(table.nextReminderAt),
    index("eye_reminder_settings_due_idx").on(table.nextEyeReminderAt),
    index("movement_reminder_settings_due_idx").on(table.nextMovementReminderAt),
  ],
);
