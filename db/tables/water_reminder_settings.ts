import { usersTable } from "@/db/tables/users";
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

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
    dailyResetAt: varchar("daily_reset_at", { length: 5 }).notNull().default("00:00"),
    reminderMessage: varchar("reminder_message", { length: 500 }).notNull().default("A quick reminder to pause and drink some water."),
    nextReminderAt: timestamp("next_reminder_at"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    check(
      "water_reminder_interval_minutes_check",
      sql`${table.intervalMinutes} BETWEEN 1 AND 240`,
    ),
    check(
      "water_reminder_goal_ml_check",
      sql`${table.goalMl} BETWEEN 250 AND 6000`,
    ),
    check(
      "water_reminder_serving_ml_check",
      sql`${table.servingMl} BETWEEN 100 AND 1000`,
    ),
    index("water_reminder_settings_due_idx").on(table.nextReminderAt),
  ],
);
