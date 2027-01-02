"use client";

import { useState } from "react";
import { Alert, App, Button, Form, Input, InputNumber, Modal, Radio } from "antd";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  getDefaultSpendingCategoryIcon,
  SPENDING_CATEGORY_ICON_IDS,
  type SpendingCategoryIcon,
} from "@/shares/dtos/spending/spendingCategory";
import { getSpendingCategoryIcon } from "@/app/tracking-spending/category-icons";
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
  const { notification, modal } = App.useApp();
  const saveSettings = useSaveMoneySettings();
  const [categoryForm] = Form.useForm<{ label: string; budget: number; icon: SpendingCategoryIcon }>();
  const selectedCategoryIcon = Form.useWatch("icon", categoryForm);
  const [categories, setCategories] = useState(initialCategories);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [draggingCategoryId, setDraggingCategoryId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(new Set());

  const activeCategories = categories.filter(({ id, isActive }) =>
    isActive && !pendingDeleteIds.has(id),
  );
  const archivedCategories = categories.filter(({ id, isActive }) =>
    !isActive && !pendingDeleteIds.has(id),
  );
  const query = searchText.trim().toLocaleLowerCase();
  const visibleActiveCategories = activeCategories.filter(({ label }) =>
    label.toLocaleLowerCase().includes(query),
  );
  const visibleArchivedCategories = archivedCategories.filter(({ label }) =>
    label.toLocaleLowerCase().includes(query),
  );
  const monthlyBudgetCents = getSpendingBudgetCents(
    categories.filter(({ id }) => !pendingDeleteIds.has(id)),
  );
  const updateCategory = (id: string, updates: Partial<SpendingCategory>) => {
    setCategories((current) =>
      current.map((category) => category.id === id ? { ...category, ...updates } : category),
    );
  };
  const openCategoryEditor = (category: SpendingCategory) => {
    categoryForm.resetFields();
    categoryForm.setFieldsValue({
      label: category.label,
      budget: category.budgetCents / 100,
      icon: category.icon ?? getDefaultSpendingCategoryIcon(category.id),
    });
    setEditingCategoryId(category.id);
    setIsCategoryDialogOpen(true);
  };
  const moveActiveCategory = (categoryId: string, destinationIndex: number) => {
    setCategories((current) => {
      const active = current.filter(({ isActive }) => isActive);
      const archived = current.filter(({ isActive }) => !isActive);
      const sourceIndex = active.findIndex(({ id }) => id === categoryId);
      if (sourceIndex < 0) return current;

      const [category] = active.splice(sourceIndex, 1);
      const adjustedIndex = Math.max(0, Math.min(destinationIndex, active.length));
      active.splice(adjustedIndex, 0, category);
      return [...active, ...archived];
    });
  };
  const reorderCategory = (categoryId: string, targetId: string, insertAfter: boolean) => {
    setCategories((current) => {
      const active = current.filter(({ isActive }) => isActive);
      const archived = current.filter(({ isActive }) => !isActive);
      const sourceIndex = active.findIndex(({ id }) => id === categoryId);
      const targetIndex = active.findIndex(({ id }) => id === targetId);
      if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return current;

      const [category] = active.splice(sourceIndex, 1);
      const adjustedTargetIndex = active.findIndex(({ id }) => id === targetId);
      active.splice(adjustedTargetIndex + Number(insertAfter), 0, category);
      return [...active, ...archived];
    });
    setDraggingCategoryId(null);
  };

  const addCategory = () => {
    if (categories.length - pendingDeleteIds.size >= MAX_CATEGORY_COUNT) {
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
    categoryForm.resetFields();
    setEditingCategoryId(null);
    categoryForm.setFieldsValue({ label, budget: 0, icon: "wallet-cards" });
    setIsCategoryDialogOpen(true);
  };

  const archiveCategory = (category: SpendingCategory) => {
    if (activeCategories.length <= 1) {
      notification.error({ title: t("Keep at least one active category.") });
      return;
    }
    updateCategory(category.id, { isActive: false });
  };

  const deleteCategory = (category: SpendingCategory) => {
    modal.confirm({
      title: t("Delete custom category?"),
      content: t("This removes the category when you save. Categories used by transactions must be archived."),
      okText: t("Delete"),
      cancelText: t("Cancel"),
      okButtonProps: { danger: true },
      onOk: () => setPendingDeleteIds((current) => new Set(current).add(category.id)),
    });
  };

  const saveCategories = (categoriesToSave: SpendingCategory[] = categories, closeDialog = false) => {
    const normalizedCategories = categoriesToSave
      .filter(({ id }) => !pendingDeleteIds.has(id))
      .map((category) => ({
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
        onSuccess: () => {
          setCategories(normalizedCategories);
          setPendingDeleteIds(new Set());
          if (closeDialog) {
            setEditingCategoryId(null);
            setIsCategoryDialogOpen(false);
          }
          notification.success({ title: t("Spending categories saved.") });
        },
        onError: (error) => {
          setPendingDeleteIds(new Set());
          notification.error({
            title: t(error.message) || t("Unable to save spending categories."),
          });
        },
      },
    );
  };

  const submitCategoryForm = (values: { label: string; budget: number; icon: SpendingCategoryIcon }) => {
    const existingCategory = categories.find(({ id }) => id === editingCategoryId);
    const updatedCategory: SpendingCategory = existingCategory
      ? {
          ...existingCategory,
          label: values.label.trim(),
          budgetCents: Math.round(values.budget * 100),
          icon: values.icon,
        }
      : {
          id: crypto.randomUUID().replaceAll("-", ""),
          label: values.label.trim(),
          budgetCents: Math.round(values.budget * 100),
          color: CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length],
          icon: values.icon,
          isActive: true,
        };
    const nextCategories = existingCategory
      ? categories.map((category) => category.id === updatedCategory.id ? updatedCategory : category)
      : [...categories, updatedCategory];
    saveCategories(nextCategories, true);
  };

  const renderCategory = (category: SpendingCategory, archived = false, index = 0) => {
    const Icon = getSpendingCategoryIcon(category.icon ?? getDefaultSpendingCategoryIcon(category.id));
    return (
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
      className={`grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2.5 py-3.5 transition-colors sm:grid-cols-[2rem_minmax(0,1fr)_10rem_7.5rem] sm:items-center sm:gap-4 sm:py-4 ${draggingCategoryId === category.id ? "opacity-50" : ""} ${draggingCategoryId && !archived ? "bg-blue-50/50" : ""}`}
    >
      <div className="flex items-center gap-1 sm:gap-2">
        {!archived && (
          <div className="flex flex-col items-center text-slate-400">
            <span
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", category.id);
                setDraggingCategoryId(category.id);
              }}
              onDragEnd={() => setDraggingCategoryId(null)}
              className="hidden cursor-grab touch-none sm:inline-flex"
              aria-label={`${t("Drag to reorder")} ${category.label}`}
            >
              <GripVertical size={17} aria-hidden="true" />
            </span>
            <div className="mt-1 flex sm:hidden">
              <Button
                size="small"
                type="text"
                icon={<ArrowUp size={13} />}
                aria-label={`${t("Move up")} ${category.label}`}
                disabled={index === 0}
                onClick={() => moveActiveCategory(category.id, index - 1)}
                className="!h-6 !w-6 !p-0 text-slate-500"
              />
              <Button
                size="small"
                type="text"
                icon={<ArrowDown size={13} />}
                aria-label={`${t("Move down")} ${category.label}`}
                disabled={index === activeCategories.length - 1}
                onClick={() => moveActiveCategory(category.id, index + 1)}
                className="!h-6 !w-6 !p-0 text-slate-500"
              />
            </div>
          </div>
        )}
      </div>
      <button
        type="button"
        aria-label={`${t("Edit category")} ${category.label}`}
        onClick={() => openCategoryEditor(category)}
        className="col-span-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-4"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${category.color}20`, color: category.color }}>
            <Icon size={15} aria-hidden="true" />
          </span>
          <span className="min-w-0 truncate font-medium text-slate-800">{category.label}</span>
          <Pencil size={14} className="ml-auto shrink-0 text-slate-400" aria-hidden="true" />
        </span>
        <span className="flex items-center justify-between gap-2 sm:justify-end">
          <span className="text-xs text-slate-400 sm:hidden">{t("Monthly budget")}</span>
          <span className="font-semibold tabular-nums text-slate-800">{formatBudget(category.budgetCents, language === "km" ? "km-KH" : "en-US")}</span>
        </span>
      </button>
      <div className="col-span-2 flex justify-end gap-1 sm:col-span-1">
          {archived ? (
            <Button
              size="middle"
              type="text"
              icon={<ArchiveRestore size={15} />}
              onClick={() => updateCategory(category.id, { isActive: true })}
              className="text-slate-500"
            >
              {t("Restore")}
            </Button>
          ) : (
            <Button
              size="middle"
              type="text"
              icon={<Archive size={15} />}
              onClick={() => archiveCategory(category)}
              disabled={activeCategories.length <= 1}
              className="text-slate-500"
            >
              {t("Archive")}
            </Button>
          )}
          {!EXPENSE_CATEGORIES.some(({ id }) => id === category.id) && (
            <Button
              size="middle"
              type="text"
              danger
              icon={<Trash2 size={15} />}
              aria-label={`${t("Delete")} ${category.label}`}
              title={t("Delete custom category")}
              onClick={() => deleteCategory(category)}
              className="text-slate-500"
            />
          )}
      </div>
    </li>
    );
  };

  return (
    <div className="overflow-hidden">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-1 text-lg font-bold tracking-tight text-slate-900">{t("Budget categories")}</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {activeCategories.length} {t("categories")}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium tabular-nums text-slate-600">
            {formatBudget(monthlyBudgetCents, language === "km" ? "km-KH" : "en-US")} {t("total")}
          </span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="primary" icon={<Plus size={16} />} onClick={addCategory}>
            {t("Add category")}
          </Button>
          <Input
            allowClear
            prefix={<Search size={15} className="text-slate-400" />}
            placeholder={t("Search categories")}
            aria-label={t("Search categories")}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            className="sm:w-52"
          />
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-y border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-medium text-slate-500 sm:grid-cols-[2rem_minmax(0,1fr)_10rem_7.5rem] sm:gap-4 sm:px-6">
        <span className="hidden sm:block" />
        <span>{t("Category")}</span>
        <span className="text-right">{t("Monthly budget")}</span>
        <span className="hidden text-right sm:block">{t("Actions")}</span>
      </div>
      <ul className="divide-y divide-slate-100 px-4 sm:px-6">
        {visibleActiveCategories.map((category) =>
          renderCategory(category, false, activeCategories.findIndex(({ id }) => id === category.id)),
        )}
        {visibleActiveCategories.length === 0 && (
          <li className="py-8 text-center text-sm text-slate-500">{t("No categories found.")}</li>
        )}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-4 sm:px-6">
        <span className="font-semibold text-slate-900">{t("Total monthly budget")}</span>
        <div className="flex items-center gap-4">
          <span className="font-bold tabular-nums text-slate-900">{formatBudget(monthlyBudgetCents, language === "km" ? "km-KH" : "en-US")}</span>
          <span className="text-xs text-slate-500">{activeCategories.length} {t("items active")}</span>
        </div>
      </div>

      {archivedCategories.length > 0 && (
        <div className="space-y-2 px-4 py-4 sm:px-6">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("Archived categories")}</h3>
          <ul className="divide-y divide-slate-100">
            {visibleArchivedCategories.map((category) => renderCategory(category, true))}
          </ul>
        </div>
      )}

      <div className="flex justify-end px-4 pb-4 sm:px-6">
        <Button
          size="large"
          type="primary"
          onClick={() => saveCategories()}
          loading={saveSettings.isPending}
          disabled={saveSettings.isPending}
        >
          {t("Save category settings")}
        </Button>
      </div>

      <Modal
        open={isCategoryDialogOpen}
        title={t(editingCategoryId ? "Update category" : "Add category")}
        okText={t(editingCategoryId ? "Save changes" : "Add category")}
        cancelText={t("Cancel")}
        width={520}
        confirmLoading={saveSettings.isPending}
        okButtonProps={{ style: { background: "var(--app-accent)", borderColor: "var(--app-accent)" } }}
        cancelButtonProps={{ style: { borderColor: "var(--app-line)", color: "var(--app-ink)" } }}
        onCancel={() => {
          setIsCategoryDialogOpen(false);
          setEditingCategoryId(null);
        }}
        onOk={() => categoryForm.submit()}
        destroyOnHidden
      >
        <Form form={categoryForm} layout="vertical" onFinish={submitCategoryForm}>
          <div className="grid gap-x-4 sm:grid-cols-[minmax(0,1fr)_180px]">
            <Form.Item
              name="label"
              label={t("Category name")}
              rules={[{ required: true, whitespace: true, message: t("Category names must be non-empty and unique.") }]}
            >
              <Input maxLength={50} />
            </Form.Item>
            <Form.Item
              name="budget"
              label={t("Monthly budget")}
              rules={[{ required: true, message: t("Enter a budget limit.") }]}
            >
              <InputNumber
                min={0}
                max={10_000_000}
                precision={2}
                step={25}
                prefix="$"
                className="w-full"
                style={{ width: "100%" }}
              />
            </Form.Item>
          </div>
          <Form.Item name="icon" label={t("Category icon")} rules={[{ required: true }]}>
            <Radio.Group
              aria-label={t("Category icon")}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(5, 42px)",
                gap: 8,
                maxHeight: 194,
                overflowY: "auto",
                padding: "2px 4px 2px 2px",
              }}
            >
              {SPENDING_CATEGORY_ICON_IDS.map((iconId) => {
                const Icon = getSpendingCategoryIcon(iconId);
                const selected = selectedCategoryIcon === iconId;
                return (
                  <Radio.Button
                    key={iconId}
                    value={iconId}
                    aria-label={`${t("Category icon")} ${iconId}`}
                    style={{
                      display: "flex",
                      width: 42,
                      height: 42,
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 0,
                      border: `1px solid ${selected ? "var(--app-accent)" : "var(--app-line)"}`,
                      borderRadius: 10,
                      color: selected ? "var(--app-accent)" : "var(--app-ink)",
                      background: selected ? "color-mix(in srgb, var(--app-accent) 9%, white)" : "white",
                    }}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </Radio.Button>
                );
              })}
            </Radio.Group>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
