import { sql } from "drizzle-orm";
import {
  check,
  integer,
  pgTable,
  numeric,
  primaryKey,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import { usersTable } from "@/db/tables/users";

export const moneySettingsTable = pgTable(
  "money_settings",
  {
    userId: varchar("user_id", { length: 255 }).references(
      () => usersTable.userId,
      { onDelete: "cascade" },
    ),
    monthlySalary: numeric("monthly_salary", {
      precision: 14,
      scale: 2,
      mode: "number",
    })
      .notNull()
      .default(0),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    taxRate: numeric("tax_rate", { precision: 5, scale: 2, mode: "number" })
      .notNull()
      .default(0),
    monthlyBudgetCents: integer("monthly_budget_cents").notNull().default(0),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.currency] }),
    check("money_settings_monthly_budget_cents_check", sql`${table.monthlyBudgetCents} >= 0`),
  ],
);
