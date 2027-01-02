import { and, eq } from "drizzle-orm";
import db from "@/db/db";
import { moneySettingsTable } from "@/modules/money-settings/db/tables/money_settings";
import {
  getDefaultSpendingCategories,
  MONTHLY_BUDGET_CENTS,
} from "@/modules/spending/components/spending-data";
import {
  getDefaultSpendingCategoryIcon,
  SPENDING_CATEGORY_ICON_IDS,
  type SpendingCategory,
  type SpendingCategoryIcon,
} from "@/modules/spending/dtos/spendingCategory";

const MAX_CATEGORY_COUNT = 32;
const MAX_CATEGORY_BUDGET_CENTS = 1_000_000_000;

export function parseSpendingCategories(value: unknown): SpendingCategory[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_CATEGORY_COUNT) {
    return null;
  }

  const ids = new Set<string>();
  const labels = new Set<string>();
  const categories: SpendingCategory[] = [];
  let activeCount = 0;
  let activeBudgetCents = 0;

  for (const item of value) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return null;
    const category = item as Record<string, unknown>;
    const icon = category.icon === undefined
      ? getDefaultSpendingCategoryIcon(typeof category.id === "string" ? category.id : "")
      : SPENDING_CATEGORY_ICON_IDS.find((iconId) => iconId === category.icon);
    if (
      typeof category.id !== "string" ||
      !/^[a-z0-9-]{1,32}$/i.test(category.id) ||
      typeof category.label !== "string" ||
      typeof category.budgetCents !== "number" ||
      !Number.isInteger(category.budgetCents) ||
      category.budgetCents < 0 ||
      category.budgetCents > MAX_CATEGORY_BUDGET_CENTS ||
      typeof category.color !== "string" ||
      !/^#[\da-f]{6}$/i.test(category.color) ||
      !icon ||
      typeof category.isActive !== "boolean"
    ) {
      return null;
    }

    const label = category.label.trim();
    const normalizedLabel = label.toLocaleLowerCase();
    if (
      !label ||
      label.length > 50 ||
      ids.has(category.id) ||
      labels.has(normalizedLabel)
    ) {
      return null;
    }

    ids.add(category.id);
    labels.add(normalizedLabel);
    if (category.isActive) {
      activeCount += 1;
      activeBudgetCents += category.budgetCents;
    }
    categories.push({
      id: category.id,
      label,
      budgetCents: category.budgetCents,
      color: category.color,
      icon: icon as SpendingCategoryIcon,
      isActive: category.isActive,
    });
  }

  if (activeCount === 0 || activeBudgetCents > MAX_CATEGORY_BUDGET_CENTS) return null;
  return categories;
}

export async function getUserSpendingCategories(userId: string): Promise<SpendingCategory[]> {
  const [settings] = await db
    .select({
      spendingCategories: moneySettingsTable.spendingCategories,
      monthlyBudgetCents: moneySettingsTable.monthlyBudgetCents,
    })
    .from(moneySettingsTable)
    .where(and(
      eq(moneySettingsTable.userId, userId),
      eq(moneySettingsTable.currency, "USD"),
    ))
    .limit(1);

  if (!settings?.spendingCategories) {
    return getDefaultSpendingCategories(settings?.monthlyBudgetCents ?? MONTHLY_BUDGET_CENTS);
  }

  const categories = parseSpendingCategories(settings.spendingCategories);
  if (!categories) throw new Error("Stored spending categories are invalid.");
  return categories;
}
