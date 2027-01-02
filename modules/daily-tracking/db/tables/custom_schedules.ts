import { usersTable } from "@/modules/auth/db/tables/users";
import { boolean, index, integer, jsonb, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core";

export const customSchedulesTable = pgTable(
  "custom_schedules",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 255 })
      .notNull()
      .references(() => usersTable.userId, { onDelete: "cascade" }),
    title: varchar("title", { length: 100 }).notNull(),
    icon: varchar("icon", { length: 16 }).notNull().default("🔔"),
    description: varchar("description", { length: 500 }).notNull().default(""),
    scheduledTime: varchar("scheduled_time", { length: 5 }).notNull(),
    scheduleDate: varchar("schedule_date", { length: 10 }),
    repeatIntervalMinutes: integer("repeat_interval_minutes"),
    repeatUntilTime: varchar("repeat_until_time", { length: 5 }),
    daysOfWeek: jsonb("days_of_week").$type<number[]>().notNull().default([1, 2, 3, 4, 5, 6, 7]),
    notificationEnabled: boolean("notification_enabled").notNull().default(true),
    doneButtonEnabled: boolean("done_button_enabled").notNull().default(false),
    autoDisableAfterDone: boolean("auto_disable_after_done").notNull().default(false),
    enabled: boolean("enabled").notNull().default(true),
    lastTriggeredOn: varchar("last_triggered_on", { length: 10 }),
    lastTriggeredAt: varchar("last_triggered_at", { length: 16 }),
    completedOn: varchar("completed_on", { length: 10 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("custom_schedules_user_id_idx").on(table.userId),
    index("custom_schedules_enabled_time_idx").on(table.enabled, table.scheduledTime),
    index("custom_schedules_enabled_date_idx").on(table.enabled, table.scheduleDate),
  ],
);
