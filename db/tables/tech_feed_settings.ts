import { usersTable } from "@/db/tables/users";
import { boolean, integer, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const techFeedSettingsTable = pgTable("tech_feed_settings", {
  userId: varchar("user_id", { length: 255 }).primaryKey().references(() => usersTable.userId, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(false),
  youtubeEnabled: boolean("youtube_enabled").notNull().default(true),
  xEnabled: boolean("x_enabled").notNull().default(false),
  topics: text("topics").notNull().default("Java Programming, Spring Boot, DevOps"),
  telegramChatId: varchar("telegram_chat_id", { length: 255 }),
  youtubeYear: integer("youtube_year"),
  intervalMinutes: integer("interval_minutes").notNull().default(60),
  nextCheckAt: timestamp("next_check_at"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
