import { boolean, integer, pgTable, primaryKey, timestamp, varchar } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const permissionsTable = pgTable(
  "permissions",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    key: varchar({ length: 100 }).notNull().unique(),
    label: varchar({ length: 100 }).notNull(),
    description: varchar({ length: 255 }).notNull(),
    isAdminOnly: boolean("is_admin_only").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
);

export const menusTable = pgTable(
  "menus",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    key: varchar({ length: 100 }).notNull().unique(),
    label: varchar({ length: 100 }).notNull(),
    mobileLabel: varchar("mobile_label", { length: 100 }),
    href: varchar({ length: 255 }).notNull().unique(),
    icon: varchar({ length: 50 }).notNull(),
    section: varchar({ length: 50 }).notNull(),
    permissionId: integer("permission_id").notNull().references(() => permissionsTable.id, { onDelete: "restrict" }),
    sortOrder: integer("sort_order").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
);

export const userPermissionsTable = pgTable(
  "user_permissions",
  {
    userId: varchar("user_id", { length: 255 }).notNull().references(() => usersTable.userId, { onDelete: "cascade" }),
    permissionId: integer("permission_id").notNull().references(() => permissionsTable.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.permissionId] })],
);
