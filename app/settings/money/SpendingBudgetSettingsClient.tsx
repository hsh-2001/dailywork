"use client";

import { useState } from "react";
import { Alert, App, Button, Input, InputNumber } from "antd";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, GripVertical, Plus } from "lucide-react";
import { useMoneySettings, useSaveMoneySettings } from "@/hooks/money-settings.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  EXPENSE_CATEGORIES,
  getSpendingBudgetCents,
  type SpendingCategory,
} from "@/app/tracking-spending/spending-data";

const MAX_CATEGORY_COUNT = 32;
const CATEGORY_COLORS = EXPENSE_CATEGORIES.map(({ color }) => color);

function formatBudget(cents: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export default function SpendingBudgetSettingsClient() {
  const { t } = useLanguage();
  const settingsQuery = useMoneySettings();

  if (settingsQuery.isLoading) {
    return <p className="px-4 py-6 text-sm text-slate-500 sm:px-5">{t("Loading money settings…")}</p>;
  }
  if (settingsQuery.isError || !settingsQuery.data) {
    return (
      <div className="p-4 sm:p-5">
        <Alert
          type="error"
          showIcon
          message={t("Unable to load money settings.")}
          action={<Button size="small" onClick={() => settingsQuery.refetch()}>{t("Try again")}</Button>}
        />
      </div>
    );
  }

  return (
    <SpendingCategorySettingsForm
      categories={settingsQuery.data.data.categories ?? EXPENSE_CATEGORIES}
    />
  );
}

function SpendingCategorySettingsForm({ categories: initialCategories }: { categories: SpendingCategory[] }) {
  const { t, language } = useLanguage();
  const { notification } = App.useApp();
  const saveSettings = useSaveMoneySettings();
  const [categories, setCategories] = useState(initialCategories);
  const [draggingCategoryId, setDraggingCategoryId] = useState<string | null>(null);

  const activeCategories = categories.filter(({ isActive }) => isActive);
  const archivedCategories = categories.filter(({ isActive }) => !isActive);
  const monthlyBudgetCents = getSpendingBudgetCents(categories);
  const updateCategory = (id: string, updates: Partial<SpendingCategory>) => {
    setCategories((current) =>
      current.map((category) => category.id === id ? { ...category, ...updates } : category),
    );
  };
  const moveActiveCategory = (categoryId: string, destinationIndex: number) => {
    setCategories((current) => {
      const active = current.filter(({ isActive }) => isActive);
      const archived = current.filter(({ isActive }) => !isActive);
      const sourceIndex = active.findIndex(({ id }) => id === categoryId);
      if (sourceIndex < 0) return current;

      const [category] = active.splice(sourceIndex, 1);
      const adjustedIndex = Math.max(
        0,
        Math.min(destinationIndex - (destinationIndex > sourceIndex ? 1 : 0), active.length),
      );
      active.splice(adjustedIndex, 0, category);
      return [...active, ...archived];
    });
  };
  const reorderCategory = (categoryId: string, targetId: string, insertAfter: boolean) => {
    const targetIndex = activeCategories.findIndex(({ id }) => id === targetId);
    if (targetIndex >= 0 && categoryId !== targetId) {
      moveActiveCategory(categoryId, targetIndex + Number(insertAfter));
    }
    setDraggingCategoryId(null);
  };

  const addCategory = () => {
    if (categories.length >= MAX_CATEGORY_COUNT) {
      notification.error({ title: t("You can have up to 32 spending categories.") });
      return;
    }

    const baseName = t("New category");
    let label = baseName;
    let suffix = 1;
    while (categories.some((category) => category.label.toLocaleLowerCase() === label.toLocaleLowerCase())) {
      label = `${baseName} ${suffix}`;
      suffix += 1;
    }

    setCategories((current) => [
      ...current,
      {
        id: crypto.randomUUID().replaceAll("-", ""),
        label,
        budgetCents: 0,
        color: CATEGORY_COLORS[current.length % CATEGORY_COLORS.length],
        isActive: true,
      },
    ]);
  };

  const archiveCategory = (category: SpendingCategory) => {
    if (activeCategories.length <= 1) {
      notification.error({ title: t("Keep at least one active category.") });
      return;
    }
    updateCategory(category.id, { isActive: false });
  };

  const saveCategories = () => {
    const normalizedCategories = categories.map((category) => ({
      ...category,
      label: category.label.trim(),
    }));
    const labels = normalizedCategories.map(({ label }) => label.toLocaleLowerCase());
    const budget = getSpendingBudgetCents(normalizedCategories);

    if (normalizedCategories.some(({ label }) => !label) || new Set(labels).size !== labels.length) {
      notification.error({ title: t("Category names must be non-empty and unique.") });
      return;
    }
    if (budget > 1_000_000_000) {
      notification.error({ title: t("The active category budgets exceed the allowed monthly budget.") });
      return;
    }

    saveSettings.mutate(
      { currency: "USD", monthlyBudgetCents: budget, categories: normalizedCategories },
      {
        onSuccess: () => notification.success({ title: t("Spending categories saved.") }),
        onError: () => notification.error({ title: t("Unable to save spending categories.") }),
      },
    );
  };

  const renderCategory = (category: SpendingCategory, archived = false, index = 0) => (
    <li
      key={category.id}
      onDragOver={(event) => {
        if (!archived && draggingCategoryId) event.preventDefault();
      }}
      onDrop={(event) => {
        event.preventDefault();
        if (draggingCategoryId && !archived) {
          const { top, height } = event.currentTarget.getBoundingClientRect();
          reorderCategory(draggingCategoryId, category.id, event.clientY > top + height / 2);
        }
      }}
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 rounded-xl border border-slate-200/80 bg-white p-3 shadow-sm shadow-slate-900/[0.025] transition-colors sm:grid-cols-[auto_minmax(0,1fr)_12rem_auto] sm:gap-3 sm:rounded-2xl sm:p-4 ${draggingCategoryId === category.id ? "opacity-50" : ""} ${draggingCategoryId && !archived ? "hover:border-blue-300" : ""}`}
    >
      <div className="col-span-2 flex min-w-0 items-center gap-1 sm:contents">
        {archived ? (
          <span className="hidden sm:block" />
        ) : (
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <span
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", category.id);
                setDraggingCategoryId(category.id);
              }}
              onDragEnd={() => setDraggingCategoryId(null)}
              className="cursor-grab touch-none text-slate-400 active:cursor-grabbing"
              aria-hidden="true"
            >
              <GripVertical size={18} />
            </span>
            <Button
              size="small"
              type="text"
              icon={<ArrowUp size={15} />}
              aria-label={`${t("Move up")} ${category.label}`}
              disabled={index === 0}
              onClick={() => moveActiveCategory(category.id, index - 1)}
              className="!h-7 !w-7 !p-0 text-slate-500"
            />
            <Button
              size="small"
              type="text"
              icon={<ArrowDown size={15} />}
              aria-label={`${t("Move down")} ${category.label}`}
              disabled={index === activeCategories.length - 1}
              onClick={() => moveActiveCategory(category.id, index + 2)}
              className="!h-7 !w-7 !p-0 text-slate-500"
            />
          </div>
        )}
        <Input
          size="large"
          aria-label={t("Category name")}
          value={category.label}
          maxLength={50}
          disabled={archived}
          onChange={(event) => updateCategory(category.id, { label: event.target.value })}
          className="w-full! min-w-0 flex-1 sm:flex-none"
        />
      </div>
      <InputNumber
        size="large"
        aria-label={`${category.label} ${t("Budget limit")}`}
        min={0}
        max={10_000_000}
        precision={2}
        step={25}
        prefix="$"
        value={category.budgetCents / 100}
        disabled={archived}
        onChange={(value) =>
          updateCategory(category.id, { budgetCents: Math.round((value ?? 0) * 100) })
        }
        className="w-full!"
      />
      {archived ? (
        <Button
          size="large"
          icon={<ArchiveRestore size={16} />}
          onClick={() => updateCategory(category.id, { isActive: true })}
        >
          {t("Restore")}
        </Button>
      ) : (
        <Button
          size="large"
          icon={<Archive size={16} />}
          onClick={() => archiveCategory(category)}
          disabled={activeCategories.length <= 1}
        >
          {t("Archive")}
        </Button>
      )}
    </li>
  );

  return (
    <div className="space-y-5 px-4 py-4 sm:px-5">
      <div className="space-y-1">
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {t("Update category names and limits, add categories, or archive ones you no longer use.")}
        </p>
        <p className="mt-1 text-xs text-slate-500">{t("Drag and drop categories to change their order.")}</p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-blue-100 bg-linear-to-br from-blue-50/80 to-indigo-50/50 p-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            {t("Monthly budget")}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-slate-950">
            {formatBudget(monthlyBudgetCents, language === "km" ? "km-KH" : "en-US")}
          </p>
        </div>
        <p className="max-w-sm text-xs leading-5 text-slate-600">
          {t("Monthly budget is the sum of active category budgets.")}
        </p>
      </div>

      <ul className="space-y-2.5">
        {activeCategories.map((category, index) => renderCategory(category, false, index))}
      </ul>

      {archivedCategories.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {t("Archived categories")}
          </h3>
          <ul className="space-y-2.5">
            {archivedCategories.map((category) => renderCategory(category, true))}
          </ul>
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between">
        <Button size="large" icon={<Plus size={16} />} onClick={addCategory}>
          {t("Add category")}
        </Button>
        <Button
          size="large"
          type="primary"
          onClick={saveCategories}
          loading={saveSettings.isPending}
          disabled={saveSettings.isPending}
        >
          {t("Save category settings")}
        </Button>
      </div>
    </div>
  );
}
