import { usersTable } from "@/modules/auth/db/tables/users";
import { index, integer, pgTable, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";

export const waterIntakeLogsTable = pgTable(
  "water_intake_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: varchar("user_id", { length: 255 }).notNull().references(() => usersTable.userId, { onDelete: "cascade" }),
    amountMl: integer("amount_ml").notNull(),
    loggedOn: varchar("logged_on", { length: 10 }).notNull(),
    source: varchar("source", { length: 20 }).notNull().default("manual"),
    actionId: uuid("action_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("water_intake_logs_user_date_idx").on(table.userId, table.loggedOn),
    uniqueIndex("water_intake_logs_action_id_unique").on(table.actionId),
  ],
);

export const waterReminderActionsTable = pgTable(
  "water_reminder_actions",
  {
    id: uuid("id").primaryKey(),
    userId: varchar("user_id", { length: 255 }).notNull().references(() => usersTable.userId, { onDelete: "cascade" }),
    amountMl: integer("amount_ml").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("water_reminder_actions_expires_at_idx").on(table.expiresAt)],
);
