import { usersTable } from "@/db/tables/users";
import { index, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

export const techFeedItemsTable = pgTable("tech_feed_items", {
  id: varchar("id", { length: 512 }).primaryKey(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => usersTable.userId, { onDelete: "cascade" }),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
}, (table) => [index("tech_feed_items_user_sent_idx").on(table.userId, table.sentAt)]);
