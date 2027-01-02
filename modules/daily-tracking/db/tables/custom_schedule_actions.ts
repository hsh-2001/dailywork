import { customSchedulesTable } from "@/modules/daily-tracking/db/tables/custom_schedules";
import { usersTable } from "@/modules/auth/db/tables/users";
import { index, integer, pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const customScheduleActionsTable = pgTable(
  "custom_schedule_actions",
  {
    id: uuid("id").primaryKey(),
    customScheduleId: integer("custom_schedule_id")
      .notNull()
      .references(() => customSchedulesTable.id, { onDelete: "cascade" }),
    userId: varchar("user_id", { length: 255 })
      .notNull()
      .references(() => usersTable.userId, { onDelete: "cascade" }),
    scheduledOn: varchar("scheduled_on", { length: 10 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("custom_schedule_actions_expires_at_idx").on(table.expiresAt),
    index("custom_schedule_actions_schedule_id_idx").on(table.customScheduleId),
  ],
);
