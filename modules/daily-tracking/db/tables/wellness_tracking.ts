import { usersTable } from "@/modules/auth/db/tables/users";
import { index, integer, pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const wellnessTrackingLogsTable = pgTable("wellness_tracking_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => usersTable.userId, { onDelete: "cascade" }),
  activity: varchar("activity", { length: 16 }).notNull(),
  amount: integer("amount").notNull(),
  loggedOn: varchar("logged_on", { length: 10 }).notNull(),
  source: varchar("source", { length: 20 }).notNull().default("telegram"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("wellness_tracking_logs_user_date_idx").on(table.userId, table.loggedOn)]);

export const wellnessTrackingActionsTable = pgTable("wellness_tracking_actions", {
  id: uuid("id").primaryKey(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => usersTable.userId, { onDelete: "cascade" }),
  activity: varchar("activity", { length: 16 }).notNull(),
  amount: integer("amount").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  status: varchar("status", { length: 16 }).notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("wellness_tracking_actions_expires_at_idx").on(table.expiresAt)]);
