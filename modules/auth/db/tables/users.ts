import {
  integer,
  boolean,
  pgTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const usersTable = pgTable(
  "users",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    username: varchar({ length: 255 }).notNull().unique(),
    email: varchar({ length: 255 }).notNull().unique(),
    userId: varchar("user_id", { length: 255 }),
    name: varchar({ length: 255 }),
    image: varchar({ length: 2048 }),
    isUseBonus: boolean("is_use_bonus").default(true).notNull(),
    role: varchar({ length: 16 }).default("USER").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    phone: varchar({ length: 20 }).unique(),
    // PBKDF2 password hash for local email and password authentication.
    password: varchar({ length: 255 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    modifiedAt: timestamp("modified_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("users_user_id_unique").on(table.userId)],
);
