import { usersTable } from "@/modules/auth/db/tables/users";
import { sql } from "drizzle-orm";
import { check, date, index, integer, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const spendingExpensesTable = pgTable(
  "spending_expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: varchar("user_id", { length: 255 })
      .notNull()
      .references(() => usersTable.userId, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    transactionType: varchar("transaction_type", { length: 7 }).notNull().default("OUTCOME"),
    category: varchar("category", { length: 32 }).notNull(),
    expenseDate: date("expense_date").notNull(),
    expenseTime: varchar("expense_time", { length: 5 }),
    paymentMethod: varchar("payment_method", { length: 32 }).notNull(),
    note: varchar("note", { length: 240 }),
    receiptName: varchar("receipt_name", { length: 255 }),
    receiptObjectKey: varchar("receipt_object_key", { length: 512 }),
    receiptDataUrl: text("receipt_data_url"),
    status: varchar("status", { length: 16 }).notNull().default("PAID"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    check("spending_expenses_amount_cents_check", sql`${table.amountCents} > 0`),
    check("spending_expenses_currency_check", sql`${table.currency} in ('USD', 'KHR')`),
    index("spending_expenses_user_date_idx").on(table.userId, table.expenseDate),
    index("spending_expenses_user_created_at_idx").on(table.userId, table.createdAt),
  ],
);
