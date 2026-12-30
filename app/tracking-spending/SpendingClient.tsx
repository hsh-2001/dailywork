"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  App as AntdApp,
  Button,
  DatePicker,
  Empty,
  Grid,
  Input,
  Modal,
  Progress,
  Select,
  Skeleton,
  Table,
  Tag,
  Tooltip,
} from "antd";
import type { TableColumnsType } from "antd";
import dayjs from "dayjs";
import {
  Activity,
  ArrowRight,
  ArrowDownRight,
  ArrowDownToLine,
  ArrowUpRight,
  Banknote,
  ChartNoAxesCombined,
  CarFront,
  Clapperboard,
  ChevronDown,
  Ellipsis,
  Filter,
  GraduationCap,
  HeartPulse,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Send,
  ShoppingBag,
  Target,
  TableProperties,
  Trash2,
  Utensils,
  WalletCards,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTrackingSpending } from "@/hooks/tracking-spending.hook";
import { useMoneySettings } from "@/hooks/money-settings.hook";
import ExpenseModal from "./ExpenseModal";
import MobileDatePicker from "@/components/MobileDatePicker";
import MobileSelect from "@/components/MobileSelect";
import SpendingAnalytics from "./SpendingAnalytics";
import {
  calculateCategorySpending,
  calculateSummary,
  convertExpenseAmountToUsdCents,
  EXPENSE_CATEGORIES,
  formatExpenseAmount,
  getMonthKey,
  getMonthLabel,
  getMonthRange,
  getSpendingBudgetCents,
  type Expense,
  type ExpenseCategoryId,
  type ExpenseInput,
} from "./spending-data";
import { useLanguage } from "@/i18n/LanguageProvider";

const CATEGORY_ICONS: Partial<Record<ExpenseCategoryId, LucideIcon>> = {
  food: Utensils,
  transportation: CarFront,
  shopping: ShoppingBag,
  bills: ReceiptText,
  entertainment: Clapperboard,
  healthcare: HeartPulse,
  education: GraduationCap,
  other: Ellipsis,
};

const formatMoney = (cents: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);

const primaryActionClass = "h-10! rounded-xl! px-3! sm:px-4!";
const secondaryActionClass = "h-10! rounded-xl! px-3! sm:px-4!";

const formatDate = (date: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

function getPercentLabel(value: number) {
  return `${Math.abs(value * 100).toFixed(0)}%`;
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "blue",
  loading,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: React.ReactNode;
  tone?: "blue" | "green" | "red" | "amber";
  loading: boolean;
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-rose-50 text-rose-700",
    amber: "bg-amber-50 text-amber-700",
  };
  const accents = {
    blue: "bg-blue-500",
    green: "bg-emerald-500",
    red: "bg-rose-500",
    amber: "bg-amber-500",
  };

  return (
    <article className="relative min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.025] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5">
      <span className={`absolute inset-x-4 top-0 h-0.5 rounded-full opacity-70 ${accents[tone]}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      {loading ? (
        <Skeleton.Input active size="small" className="mt-3! w-32!" />
      ) : (
        <p className="mt-3 truncate text-2xl font-bold tabular-nums tracking-tight text-slate-950">{value}</p>
      )}
      <div className="mt-2 min-h-5 text-xs text-slate-500">{detail}</div>
    </article>
  );
}

export default function SpendingClient() {
  const { message } = AntdApp.useApp();
  const { language, t } = useLanguage();
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const locale = language === "km" ? "km-KH" : "en-US";
  const [monthKey, setMonthKey] = useState(getMonthKey());
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [activeTab, setActiveTab] = useState("data-table");
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [searchText, setSearchText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategoryId | "all">("all");
  const [dateRange, setDateRange] = useState<[string | null, string | null] | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const shouldFocusExpenseFilters = useRef(false);
  const transactionsSectionRef = useRef<HTMLElement>(null);
  const filterToggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (activeTab !== "data-table" || !shouldFocusExpenseFilters.current) return;
    shouldFocusExpenseFilters.current = false;
    transactionsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    filterToggleRef.current?.focus({ preventScroll: true });
  }, [activeTab]);
  const monthRange = useMemo(() => getMonthRange(monthKey), [monthKey]);
  const {
    expenses,
    isReady: expensesReady,
    error: expensesError,
    refetch,
    addExpense,
    updateExpense,
    deleteExpense,
  } = useTrackingSpending(monthRange.dateFrom, monthRange.dateTo);
  const moneySettingsQuery = useMoneySettings();
  const categories = moneySettingsQuery.data?.data.categories ?? EXPENSE_CATEGORIES;
  const monthlyBudgetCents =
    moneySettingsQuery.data?.data.monthlyBudgetCents ?? getSpendingBudgetCents(categories);
  const isReady = expensesReady && !moneySettingsQuery.isLoading;
  const loadError = expensesError ?? moneySettingsQuery.error;

  const monthExpenses = useMemo(
    () => expenses.filter((expense) => expense.date.startsWith(`${monthKey}-`)),
    [expenses, monthKey],
  );
  const summary = useMemo(
    () => calculateSummary(expenses, monthKey, monthlyBudgetCents),
    [expenses, monthKey, monthlyBudgetCents],
  );
  const categorySpending = useMemo(
    () => calculateCategorySpending(expenses, monthKey, categories),
    [categories, expenses, monthKey],
  );
  const filteredExpenses = useMemo(() => {
    const query = searchText.trim().toLocaleLowerCase();
    return monthExpenses.filter((expense) => {
      const categoryLabel = categories.find(({ id }) => id === expense.category)?.label ?? "";
      const matchesSearch = !query ||
        expense.name.toLocaleLowerCase().includes(query) ||
        (expense.note ?? "").toLocaleLowerCase().includes(query) ||
        categoryLabel.toLocaleLowerCase().includes(query);
      const matchesCategory = categoryFilter === "all" || expense.category === categoryFilter;
      const matchesDates = !dateRange ||
        ((!dateRange[0] || expense.date >= dateRange[0]) &&
          (!dateRange[1] || expense.date <= dateRange[1]));
      return matchesSearch && matchesCategory && matchesDates;
    });
  }, [categories, categoryFilter, dateRange, monthExpenses, searchText]);
  const activeFilterLabels = [
    searchText.trim() ? `${t("Search")}: ${searchText.trim()}` : null,
    categoryFilter !== "all"
      ? `${t("Category")}: ${categories.find(({ id }) => id === categoryFilter)?.label ?? categoryFilter}`
      : null,
    dateRange && (dateRange[0] || dateRange[1])
      ? `${t("Date")}: ${dateRange[0] ? dayjs(dateRange[0]).format("MMM D, YYYY") : "…"} – ${dateRange[1] ? dayjs(dateRange[1]).format("MMM D, YYYY") : "…"}`
      : null,
  ].filter((label): label is string => Boolean(label));
  const clearFilters = () => {
    setSearchText("");
    setCategoryFilter("all");
    setDateRange(null);
  };
  const showCategoryExpenses = (categoryId: ExpenseCategoryId) => {
    shouldFocusExpenseFilters.current = true;
    setSearchText("");
    setCategoryFilter(categoryId);
    setDateRange(null);
    setIsFilterOpen(true);
    setActiveTab("data-table");
  };
  const monthLabel = getMonthLabel(monthKey, locale);
  const overBudget = summary.remainingCents < 0;
  const percentChange = summary.percentChange;
  const averageChange = summary.averageChange;

  const openNewExpense = () => {
    setEditingExpense(null);
    setExpenseModalOpen(true);
  };

  const openEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseModalOpen(true);
  };

  const closeExpenseModal = () => {
    setExpenseModalOpen(false);
    setEditingExpense(null);
  };

  const saveExpense = async (expense: ExpenseInput) => {
    try {
      if (editingExpense) {
        await updateExpense({ id: editingExpense.id, expense });
        message.success(t("Transaction updated."));
      } else {
        await addExpense(expense);
        message.success(t("Transaction added."));
      }
      closeExpenseModal();
    } catch (saveError) {
      message.error(saveError instanceof Error ? saveError.message : t("Could not save this transaction."));
    }
  };

  const confirmDelete = (expense: Expense) => {
    Modal.confirm({
      title: t("Delete this transaction?"),
      content: `“${expense.name}” ${t("will be permanently removed from your account.")}`,
      okText: t("Delete"),
      cancelText: t("Cancel"),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteExpense(expense.id);
          message.success(t("Transaction deleted."));
        } catch (deleteError) {
          message.error(deleteError instanceof Error ? deleteError.message : t("Could not delete this transaction."));
          throw deleteError;
        }
      },
    });
  };

  const exportReport = async (sendToTelegram: boolean) => {
    setIsExporting(true);
    try {
      const response = await fetch("/api/v1/spending/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthKey, sendToTelegram }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message ?? t("Unable to export money records report."));
      }
      if (sendToTelegram) {
        message.success(t("Money records CSV sent to Telegram."));
      } else {
        const csv = await response.blob();
        const url = URL.createObjectURL(csv);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = response.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/i)?.[1]
          ?? `spending-report-${monthKey}.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
      }
      setExportDialogOpen(false);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t("Unable to export money records report."));
    } finally {
      setIsExporting(false);
    }
  };

  const columns: TableColumnsType<Expense> = [
    {
      title: t("Date"),
      dataIndex: "date",
      key: "date",
      width: 130,
      sorter: (left, right) =>
        left.date.localeCompare(right.date) || (left.time ?? "").localeCompare(right.time ?? ""),
      defaultSortOrder: "descend",
      render: (date: string, expense) => (
        <span className="whitespace-nowrap text-slate-600">
          {formatDate(date, locale)}
          {expense.time && <span className="mt-0.5 block text-xs text-slate-400">{expense.time}</span>}
        </span>
      ),
    },
    {
      title: t("Description"),
      dataIndex: "name",
      key: "name",
      width: 220,
      render: (_name: string, expense) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{expense.name}</p>
          {expense.note && <p className="mt-0.5 truncate text-xs text-slate-400">{expense.note}</p>}
          {expense.receiptName && <p className="mt-0.5 truncate text-xs text-blue-600">{t("Receipt")}: {expense.receiptName}</p>}
        </div>
      ),
    },
    {
      title: t("Type"),
      dataIndex: "transactionType",
      key: "transactionType",
      width: 100,
      render: (type: Expense["transactionType"]) => (
        <Tag color={type === "INCOME" ? "green" : "orange"} className="!mr-0 rounded-full! px-2.5!">
          {type === "INCOME" ? t("Income") : t("Outcome")}
        </Tag>
      ),
    },
    {
      title: t("Category"),
      dataIndex: "category",
      key: "category",
      width: 170,
      render: (category: ExpenseCategoryId) => {
        const definition = categories.find((item) => item.id === category);
        const Icon = CATEGORY_ICONS[category] ?? WalletCards;
        return (
          <span className="inline-flex items-center gap-2 whitespace-nowrap text-slate-600">
            <Icon size={15} style={{ color: definition?.color }} aria-hidden="true" />
            {definition?.label}
          </span>
        );
      },
    },
    {
      title: t("Payment method"),
      dataIndex: "paymentMethod",
      key: "paymentMethod",
      width: 155,
      render: (method: string) => <span className="whitespace-nowrap text-slate-600">{method}</span>,
    },
    {
      title: t("Amount"),
      dataIndex: "amountCents",
      key: "amountCents",
      width: 135,
      align: "right",
      sorter: (left, right) =>
        convertExpenseAmountToUsdCents(left) - convertExpenseAmountToUsdCents(right),
      render: (_amount: number, expense) => (
        <span className={`whitespace-nowrap font-bold tabular-nums ${expense.transactionType === "INCOME" ? "text-emerald-600" : "text-slate-900"}`}>
          {expense.transactionType === "INCOME" ? "+" : "-"}{formatExpenseAmount(expense.amountCents, expense.currency, locale)}
        </span>
      ),
    },
    {
      title: t("Status"),
      dataIndex: "status",
      key: "status",
      width: 100,
      render: () => <Tag color="green" className="!mr-0 rounded-full! px-2.5!">{t("Paid")}</Tag>,
    },
    {
      title: t("Actions"),
      key: "actions",
      width: 100,
      align: "right",
      render: (_value: unknown, expense) => (
        <div className="flex justify-end gap-1">
          <Tooltip title={t("Edit transaction")}>
            <Button
              type="text"
              size="middle"
              aria-label={`Edit ${expense.name}`}
              icon={<Pencil size={15} />}
              onClick={() => openEditExpense(expense)}
            />
          </Tooltip>
          <Tooltip title={t("Delete transaction")}>
            <Button
              type="text"
              danger
              size="middle"
              aria-label={`Delete ${expense.name}`}
              icon={<Trash2 size={15} />}
              onClick={() => confirmDelete(expense)}
            />
          </Tooltip>
        </div>
      ),
    },
  ];

  const comparisonDetail = percentChange === null ? (
    <span>{t("No previous month data")}</span>
  ) : (
    <span className={`inline-flex items-center gap-1 font-medium ${percentChange > 0 ? "text-rose-600" : "text-emerald-600"}`}>
      {percentChange > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
      {getPercentLabel(percentChange)} {t("vs previous month")}
    </span>
  );

  const averageDetail = averageChange === null ? (
    <span>{t("Compared with the previous month")}</span>
  ) : (
    <span className={`inline-flex items-center gap-1 font-medium ${averageChange > 0 ? "text-rose-600" : "text-emerald-600"}`}>
      {averageChange > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
      {getPercentLabel(averageChange)} {t("vs previous period")}
    </span>
  );

  return (
    <main className="min-h-screen bg-[linear-gradient(145deg,#f8fafc_0%,#f8fafc_55%,#eff6ff_100%)]">
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <header className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm shadow-slate-900/[0.025] backdrop-blur-sm sm:p-5 md:flex-row md:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-blue-700">
              <WalletCards size={13} aria-hidden="true" />
              Personal finance
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{t("Money records")}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{t("Monitor income and outcomes, and manage your monthly budget.")}</p>
            <p className="mt-1.5 flex items-center gap-2 text-xs text-slate-400">
              {t("Your transactions are securely stored with your account.")}
              <span className="hidden size-1 rounded-full bg-slate-300 sm:inline-block" aria-hidden="true" />
              <span className="hidden sm:inline">{t("KHR converts at 1 USD = 4,000 KHR")}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isMobile ? (
              <MobileDatePicker
                title={t("Select money record month")}
                placeholder={t("Select month")}
                precision="month"
                value={dayjs(`${monthKey}-01`)}
                onChange={(date) => {
                  if (!date) return;
                  setMonthKey(date.format("YYYY-MM"));
                  setDateRange(null);
                }}
              />
            ) : (
              <DatePicker
                size="large"
                aria-label={t("Select money record month")}
                picker="month"
                format="MMM YYYY"
                value={dayjs(`${monthKey}-01`)}
                onChange={(date) => {
                  if (!date) return;
                  setMonthKey(date.format("YYYY-MM"));
                  setDateRange(null);
                }}
                allowClear={false}
                className="h-10 min-w-36"
              />
            )}
            <Button size="middle" icon={<ArrowDownToLine size={16} />} onClick={() => setExportDialogOpen(true)} className={secondaryActionClass} disabled={!isReady || Boolean(loadError) || monthExpenses.length === 0}>
              {t("Export CSV")}
            </Button>
            <Button size="middle" type="primary" icon={<Plus size={16} />} onClick={openNewExpense} className={primaryActionClass}>
              {t("Add transaction")}
            </Button>
          </div>
        </header>

        {loadError && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {expensesError ? t("Transactions could not be loaded.") : t("Money settings could not be loaded.")}{" "}
                {loadError instanceof Error ? loadError.message : "Please try again."}
              </span>
              <Button
                size="middle"
                onClick={() => {
                  if (expensesError) void refetch();
                  if (moneySettingsQuery.isError) void moneySettingsQuery.refetch();
                }}
              >
                Retry
              </Button>
            </div>
          </div>
        )}

        <div role="group" aria-label={t("Money views")} className="grid w-full max-w-md grid-cols-2 rounded-full border border-slate-200/90 bg-slate-100/80 p-1 sm:mx-auto">
          <button
            type="button"
            aria-pressed={activeTab === "data-table"}
            onClick={() => setActiveTab("data-table")}
            className={`flex h-9 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 ${activeTab === "data-table" ? "border border-white bg-white shadow-sm" : "text-slate-500 hover:bg-white/70 hover:text-slate-900"}`}
            style={activeTab === "data-table" ? { color: "var(--app-accent)" } : undefined}
          >
            <TableProperties size={16} strokeWidth={activeTab === "data-table" ? 2.2 : 1.8} aria-hidden="true" />
            {t("Data table")}
          </button>
          <button
            type="button"
            aria-pressed={activeTab === "details"}
            onClick={() => setActiveTab("details")}
            className={`flex h-9 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 ${activeTab === "details" ? "border border-white bg-white shadow-sm" : "text-slate-500 hover:bg-white/70 hover:text-slate-900"}`}
            style={activeTab === "details" ? { color: "var(--app-accent)" } : undefined}
          >
            <ChartNoAxesCombined size={16} strokeWidth={activeTab === "details" ? 2.2 : 1.8} aria-hidden="true" />
            {t("Details")}
          </button>
        </div>

        {activeTab === "details" && <div role="tabpanel" className="space-y-7">
        <section aria-label={`Financial summary for ${monthLabel}`} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard
            icon={WalletCards}
            label={`${t("Total outcome")} · ${monthLabel}`}
            value={formatMoney(summary.spendingCents, locale)}
            detail={comparisonDetail}
            tone={percentChange !== null && percentChange > 0 ? "red" : "blue"}
            loading={!isReady}
          />
          <SummaryCard
            icon={Banknote}
            label={`${t("Total income")} · ${monthLabel}`}
            value={formatMoney(summary.incomeCents, locale)}
            detail={`${formatMoney(summary.balanceCents, locale)} ${t("net balance")}`}
            tone="green"
            loading={!isReady}
          />
          <SummaryCard
            icon={Target}
            label={t("Monthly budget")}
            value={formatMoney(summary.monthlyBudgetCents, locale)}
            detail={(
              <span>
                Spent {formatMoney(summary.spendingCents, locale)} · Remaining {formatMoney(summary.remainingCents, locale)}
              </span>
            )}
            tone="blue"
            loading={!isReady}
          />
          <SummaryCard
            icon={Banknote}
            label={t("Remaining balance")}
            value={formatMoney(summary.remainingCents, locale)}
            detail={
              <div>
                <div className="mb-1 flex justify-between gap-2">
                  <span>{overBudget ? "Over budget" : "Budget used"}</span>
                  <span className={`font-semibold ${overBudget ? "text-rose-600" : "text-slate-600"}`}>
                    {Math.round(summary.budgetUsage * 100)}%
                  </span>
                </div>
                <Progress
                  percent={Math.min(100, Math.round(summary.budgetUsage * 100))}
                  showInfo={false}
                  size="small"
                  strokeColor={overBudget ? "#e11d48" : "#2563eb"}
                  trailColor="#e2e8f0"
                />
              </div>
            }
            tone={overBudget ? "red" : "green"}
            loading={!isReady}
          />
          <SummaryCard
            icon={Activity}
            label={t("Daily average outcome")}
            value={formatMoney(Math.round(summary.dailyAverageCents), locale)}
            detail={averageDetail}
            tone={averageChange !== null && averageChange > 0 ? "amber" : "green"}
            loading={!isReady}
          />
        </section>

        <SpendingAnalytics
          expenses={expenses}
          categories={categories}
          monthKey={monthKey}
          loading={!isReady}
        />

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t("Outcome categories")}</h2>
              <p className="mt-1 text-sm text-slate-500">
                Monthly totals shown in USD equivalent; KHR converts at 1 USD = 4,000 KHR.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">{monthLabel}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {categorySpending.map((category) => {
              const Icon = CATEGORY_ICONS[category.id] ?? WalletCards;
              const exceeded = category.isActive && category.amountCents > category.budgetCents;
              return (
                <article
                  key={category.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${t("Filter by category")} ${category.label}`}
                  onClick={() => showCategoryExpenses(category.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      showCategoryExpenses(category.id);
                    }
                  }}
                  className="group min-w-0 cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm shadow-slate-900/[0.025] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${category.color}16`, color: category.color }}>
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <h3 className="truncate text-sm font-semibold text-slate-800">{category.label}</h3>
                    </div>
                    <span className="flex shrink-0 items-center gap-2">
                      {!category.isActive ? (
                        <Tag className="!mr-0 rounded-full! text-[10px]!">{t("Archived")}</Tag>
                      ) : exceeded && (
                        <Tag color="red" className="!mr-0 rounded-full! text-[10px]!">{t("Over budget")}</Tag>
                      )}
                      <ArrowRight size={15} aria-hidden="true" className="text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
                    </span>
                  </div>
                  <div className="mt-4 flex items-baseline justify-between gap-2">
                    <p className="truncate text-lg font-bold tabular-nums text-slate-900">{formatMoney(category.amountCents, locale)}</p>
                    <span className="shrink-0 text-xs tabular-nums text-slate-500">{Math.round(category.share * 100)}%</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {category.isActive
                      ? `of ${formatMoney(category.budgetCents, locale)} budget`
                      : t("Archived category")}
                  </p>
                  {category.isActive && (
                    <Progress
                      className="mt-2"
                      percent={Math.min(100, Math.round(category.budgetUsage * 100))}
                      showInfo={false}
                      size="small"
                      strokeColor={exceeded ? "#e11d48" : category.color}
                      trailColor="#f1f5f9"
                    />
                  )}
                </article>
              );
            })}
          </div>
        </section>
        </div>}

        {activeTab === "data-table" && <div role="tabpanel">
        <section ref={transactionsSectionRef} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025]">
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-white px-4 py-3 sm:px-5 sm:py-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{t("Recent transactions")}</h2>
                  <p className="mt-1 text-sm text-slate-500">{monthExpenses.length} {t("transactions in")} {monthLabel}</p>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-2.5">
              <button
                ref={filterToggleRef}
                type="button"
                aria-expanded={isFilterOpen}
                aria-controls="spending-expense-filters"
                aria-label={`${t(isFilterOpen ? "Hide" : "Show")} ${t("filters")}`}
                onClick={() => setIsFilterOpen((isOpen) => !isOpen)}
                className={`flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 ${isFilterOpen ? "mb-3" : ""}`}
              >
                <span className="flex items-center gap-1.5">
                  <Filter size={14} className="text-slate-500" aria-hidden="true" />
                  {t("Filter expenses")}
                  {activeFilterLabels.length > 0 && (
                    <span
                      aria-label={`${activeFilterLabels.length} ${t("active filters")}`}
                      className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-slate-800"
                    >
                      {activeFilterLabels.length} {t("active")}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  {t(isFilterOpen ? "Hide" : "Show")}
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={`transition-transform ${isFilterOpen ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {!isFilterOpen && activeFilterLabels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" aria-label={t("Applied filters")}>
                  {activeFilterLabels.map((label) => (
                    <span key={label} title={label} className="max-w-full truncate rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-700">
                      {label}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded px-1 py-1 text-[10px] font-semibold text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-slate-900"
                  >
                    {t("Clear")}
                  </button>
                </div>
              )}
              <div
                id="spending-expense-filters"
                hidden={!isFilterOpen}
                className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1fr)_12rem_18rem]"
              >
                <Input
                  size="large"
                  allowClear
                  prefix={<Search size={15} className="text-slate-400" />}
                  placeholder={t("Search transactions")}
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                />
                {isMobile ? (
                  <MobileSelect
                    title={t("Category")}
                    placeholder={t("All categories")}
                    allowClear
                    value={categoryFilter === "all" ? undefined : categoryFilter}
                    onChange={(value) => setCategoryFilter(value ?? "all")}
                    options={categories.map(({ id, label }) => ({ value: id, label }))}
                  />
                ) : (
                  <Select
                    size="large"
                    value={categoryFilter}
                    onChange={setCategoryFilter}
                    options={[
                      { value: "all", label: t("All categories") },
                      ...categories.map(({ id, label }) => ({ value: id, label })),
                    ]}
                  />
                )}
                {isMobile ? (
                  <div className="grid grid-cols-2 gap-2">
                    <MobileDatePicker
                      title={t("Start date")}
                      placeholder={t("Start date")}
                      allowClear
                      value={dateRange?.[0] ? dayjs(dateRange[0]) : null}
                      onChange={(value) => {
                        const from = value?.format("YYYY-MM-DD") ?? null;
                        if (!from && !dateRange?.[1]) {
                          setDateRange(null);
                        } else {
                          const to = dateRange?.[1] ?? null;
                          setDateRange([from, to && from && from > to ? from : to]);
                        }
                      }}
                    />
                    <MobileDatePicker
                      title={t("End date")}
                      placeholder={t("End date")}
                      allowClear
                      value={dateRange?.[1] ? dayjs(dateRange[1]) : null}
                      onChange={(value) => {
                        const to = value?.format("YYYY-MM-DD") ?? null;
                        if (!to && !dateRange?.[0]) {
                          setDateRange(null);
                        } else {
                          const from = dateRange?.[0] ?? null;
                          setDateRange([from && to && to < from ? to : from, to]);
                        }
                      }}
                    />
                  </div>
                ) : (
                  <DatePicker.RangePicker
                    size="large"
                    className="w-full"
                    format="MMM D, YYYY"
                    placeholder={[t("Start date"), t("End date")]}
                    value={[
                      dateRange?.[0] ? dayjs(dateRange[0]) : null,
                      dateRange?.[1] ? dayjs(dateRange[1]) : null,
                    ]}
                    onChange={(dates) =>
                      setDateRange(
                        dates?.[0] && dates[1]
                          ? [dates[0].format("YYYY-MM-DD"), dates[1].format("YYYY-MM-DD")]
                          : null,
                      )
                    }
                  />
                )}
                </div>
            </div>
          </div>
          <div className="p-3 sm:p-5">
            <Table<Expense>
              rowKey="id"
              columns={columns}
              dataSource={filteredExpenses}
              loading={!isReady}
              scroll={{ x: 960 }}
              pagination={{
                pageSize: 8,
                showSizeChanger: true,
                pageSizeOptions: [8, 16, 32, 50],
                showTotal: (total, range) => `${range[0]}-${range[1]} ${t("of")} ${total} ${t("transactions")}`,
              }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={monthExpenses.length === 0
                      ? t("No transactions this month yet. Use Add transaction above to start tracking.")
                      : t("No transactions match these filters.")}
                  />
                ),
              }}
            />
          </div>
        </section>
        </div>}
      </div>

      <ExpenseModal
        open={expenseModalOpen}
        expense={editingExpense}
        categories={categories}
        onClose={closeExpenseModal}
        onSave={saveExpense}
      />

      <Modal
        title={t("Export money records report")}
        open={exportDialogOpen}
        onCancel={() => !isExporting && setExportDialogOpen(false)}
        footer={null}
        closable={!isExporting}
        maskClosable={!isExporting}
        destroyOnHidden
        width={440}
      >
        <div className="space-y-4 py-2">
          <p className="text-sm text-slate-600">
            {t("Download")} {monthExpenses.length} {t("transactions from")} {monthLabel} {t("as a CSV file, or send it to Telegram.")}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              block
              icon={<ArrowDownToLine size={15} />}
              loading={isExporting}
              disabled={isExporting}
              onClick={() => void exportReport(false)}
              className="rounded-xl!"
            >
              {t("Download CSV")}
            </Button>
            <Button
              block
              type="primary"
              icon={<Send size={15} />}
              loading={isExporting}
              disabled={isExporting}
              onClick={() => void exportReport(true)}
              className="rounded-xl!"
            >
              {t("Send to Telegram")}
            </Button>
          </div>
        </div>
      </Modal>
    </main>
  );
}
