"use client";

import { useMemo } from "react";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import "chart.js/auto";
import { useLanguage } from "@/i18n/LanguageProvider";
import ChartSkeleton from "@/components/ChartSkeleton";
import {
  calculateCategorySpending,
  calculateDailySeries,
  calculateMonthlySeries,
  getMonthLabel,
  type Expense,
  type SpendingCategory,
} from "./spending-data";

type SpendingAnalyticsProps = {
  expenses: Expense[];
  categories: SpendingCategory[];
  monthKey: string;
  loading: boolean;
};

const formatMoney = (cents: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);

export default function SpendingAnalytics({
  expenses,
  categories,
  monthKey,
  loading,
}: SpendingAnalyticsProps) {
  const { language, t } = useLanguage();
  const locale = language === "km" ? "km-KH" : "en-US";
  const dailySeries = useMemo(
    () => calculateDailySeries(expenses, monthKey),
    [expenses, monthKey],
  );
  const monthlySeries = useMemo(
    () => calculateMonthlySeries(expenses, monthKey),
    [expenses, monthKey],
  );
  const categorySeries = useMemo(
    () => calculateCategorySpending(expenses, monthKey, categories)
      .filter(({ amountCents }) => amountCents > 0),
    [categories, expenses, monthKey],
  );
  const monthLabel = getMonthLabel(monthKey, locale);
  const formatTooltip = (value: number) => formatMoney(value, locale);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t("Spending analytics")}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("USD totals; KHR is converted at 1 USD = 4,000 KHR.")}
          </p>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
          {monthLabel}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.025] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5 lg:col-span-2">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-800">{t("Daily spending")}</h3>
            <p className="mt-1 text-xs text-slate-500">{t("Expense totals by day for")} {monthLabel}</p>
          </div>
          {loading ? (
            <ChartSkeleton variant="line" className="h-56 rounded-xl sm:h-64" label={t("Loading daily spending chart")} />
          ) : <div className="h-56 sm:h-64">
            <Line
              role="img"
              aria-label={`Daily spending for ${monthLabel}`}
              data={{
                labels: dailySeries.map(({ day }) => day),
                datasets: [{
                  label: t("Daily spending"),
                  data: dailySeries.map(({ amountCents }) => amountCents),
                  borderColor: "#5266d8",
                  backgroundColor: "rgba(82, 102, 216, 0.12)",
                  borderWidth: 2.5,
                  pointRadius: 2,
                  pointHoverRadius: 5,
                  pointBackgroundColor: "#fff",
                  pointBorderColor: "#5266d8",
                  pointBorderWidth: 2,
                  fill: true,
                  tension: 0.35,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                interaction: { intersect: false, mode: "index" },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: {
                      title: (items) => `${monthLabel} ${items[0]?.label ?? ""}`,
                      label: (context) => `${t("Spent")}: ${formatTooltip(Number(context.raw))}`,
                    },
                  },
                },
                scales: {
                  x: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: { autoSkip: true, maxTicksLimit: 12, color: "#94a3b8" },
                  },
                  y: {
                    beginAtZero: true,
                    border: { display: false },
                    grid: { color: "rgba(148, 163, 184, 0.16)" },
                    ticks: {
                      color: "#94a3b8",
                      callback: (value) => formatTooltip(Number(value)),
                    },
                  },
                },
              }}
            />
          </div>}
        </article>

        <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.025] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-800">{t("Monthly spending")}</h3>
            <p className="mt-1 text-xs text-slate-500">{t("Six-month comparison ending")} {monthLabel}</p>
          </div>
          {loading ? (
            <ChartSkeleton variant="bar" className="h-56 rounded-xl" label={t("Loading monthly spending chart")} />
          ) : <div className="h-56">
            <Bar
              role="img"
              aria-label={`Monthly spending comparison ending ${monthLabel}`}
              data={{
                labels: monthlySeries.map(({ month }) => getMonthLabel(month, locale).split(" ")[0]),
                datasets: [{
                  label: t("Monthly spending"),
                  data: monthlySeries.map(({ amountCents }) => amountCents),
                  backgroundColor: monthlySeries.map(({ month }) =>
                    month === monthKey ? "#5266d8" : "rgba(82, 102, 216, 0.22)",
                  ),
                  borderRadius: 7,
                  maxBarThickness: 38,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: {
                      title: (items) => {
                        const month = monthlySeries[items[0]?.dataIndex ?? -1]?.month;
                        return month ? getMonthLabel(month, locale) : "";
                      },
                      label: (context) => `${t("Spent")}: ${formatTooltip(Number(context.raw))}`,
                    },
                  },
                },
                scales: {
                  x: { grid: { display: false }, border: { display: false }, ticks: { color: "#94a3b8" } },
                  y: {
                    beginAtZero: true,
                    border: { display: false },
                    grid: { color: "rgba(148, 163, 184, 0.16)" },
                    ticks: { color: "#94a3b8", callback: (value) => formatTooltip(Number(value)) },
                  },
                },
              }}
            />
          </div>}
        </article>

        <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.025] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-800">{t("Spending by category")}</h3>
            <p className="mt-1 text-xs text-slate-500">{t("Where your money went this month")}</p>
          </div>
          {loading ? (
            <ChartSkeleton variant="donut" withLegend className="h-56 rounded-xl" label={t("Loading category spending chart")} />
          ) : categorySeries.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-sm text-slate-400">
              {t("No outcomes in this month yet.")}
            </div>
          ) : (
            <div className="grid min-h-56 gap-4 sm:grid-cols-[minmax(9rem,0.8fr)_minmax(0,1.2fr)] sm:items-center">
              <div className="mx-auto h-48 w-full max-w-52">
                <Doughnut
                  role="img"
                  aria-label={`Spending by category for ${monthLabel}`}
                  data={{
                    labels: categorySeries.map(({ label }) => label),
                    datasets: [{
                      data: categorySeries.map(({ amountCents }) => amountCents),
                      backgroundColor: categorySeries.map(({ color }) => color),
                      borderColor: "#fff",
                      borderWidth: 3,
                      hoverOffset: 5,
                    }],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: "68%",
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        callbacks: {
                          label: (context) => {
                            const total = categorySeries.reduce((sum, item) => sum + item.amountCents, 0);
                            const amount = Number(context.raw);
                            const share = total > 0 ? Math.round((amount / total) * 100) : 0;
                            return `${formatTooltip(amount)} · ${share}%`;
                          },
                        },
                      },
                    },
                  }}
                />
              </div>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-1">
                {categorySeries.map(({ id, label, amountCents, color }) => (
                  <li key={id} className="flex min-w-0 items-center gap-2">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-xs text-slate-600">{label}</span>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-800">{formatTooltip(amountCents)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
