"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Button } from "antd";
import { Line } from "react-chartjs-2";
import "chart.js/auto";
import { ArrowUpRight, WalletCards } from "lucide-react";
import { useTrackingSpending } from "@/modules/spending/hooks/tracking-spending.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import ChartSkeleton from "@/components/ChartSkeleton";
import {
  calculateMonthSpending,
  calculateMonthlySeries,
  getMonthLabel,
  getMonthRange,
} from "@/modules/spending/components/spending-data";

type SpendingDashboardChartProps = {
  monthKey: string;
};

const formatMoney = (cents: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);

function getShortMonthLabel(monthKey: string, locale: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export default function SpendingDashboardChart({ monthKey }: SpendingDashboardChartProps) {
  const { t, language } = useLanguage();
  const locale = language === "km" ? "km-KH" : "en-US";
  const range = useMemo(() => getMonthRange(monthKey, 6), [monthKey]);
  const { expenses, isReady, error, refetch } = useTrackingSpending(range.dateFrom, range.dateTo);
  const monthlySeries = useMemo(
    () => calculateMonthlySeries(expenses, monthKey),
    [expenses, monthKey],
  );
  const monthTotal = useMemo(
    () => calculateMonthSpending(expenses, monthKey),
    [expenses, monthKey],
  );
  const monthLabel = getMonthLabel(monthKey, locale);
  const formatTooltip = (cents: number) => formatMoney(cents, locale);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025]">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5 sm:py-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset" style={{ backgroundColor: "rgb(82 102 216 / 8%)", color: "var(--app-accent)", boxShadow: "inset 0 0 0 1px rgb(82 102 216 / 10%)" }}>
            <WalletCards size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t("Spending overview")}</h2>
            <p className="mt-1 text-xs text-slate-500">
              {t("Monthly expenses over the past six months")}
            </p>
          </div>
        </div>
        <Link
          href="/tracking-spending"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {t("View spending")}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </header>

      {error ? (
        <div role="alert" className="border-t border-slate-100 px-4 py-8 text-center sm:px-5">
          <p className="text-sm text-slate-600">{t("Couldn’t load spending history.")}</p>
          <Button className="mt-3" onClick={() => void refetch()}>
            {t("Try again")}
          </Button>
        </div>
      ) : !isReady ? (
        <div className="border-t border-slate-100 px-4 py-5 sm:px-5">
          <ChartSkeleton variant="line" className="h-72 rounded-xl" label={t("Loading spending chart")} />
        </div>
      ) : expenses.length === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center border-t border-slate-100 px-4 py-8 text-center">
          <WalletCards size={24} className="text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-800">{t("No spending recorded yet")}</p>
          <p className="mt-1 text-xs text-slate-500">{t("Add an expense to see your monthly trend.")}</p>
          <Link
            href="/tracking-spending"
            className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {t("Start tracking spending")}
          </Link>
        </div>
      ) : (
        <div className="border-t border-slate-100 px-4 py-4 sm:px-5 sm:py-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                {t("Total spent this month")}
              </p>
              <p className="mt-1 text-sm text-slate-500">{monthLabel}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-slate-950">
                {formatMoney(monthTotal, locale)}
              </p>
            </div>
            <p className="max-w-xs text-xs leading-5 text-slate-500">
              {t("KHR is converted at 1 USD = 4,000 KHR")}
            </p>
          </div>
          <div className="h-64 min-w-0 sm:h-72">
            <Line
              role="img"
              aria-label={t("Monthly spending for the last six months")}
              data={{
                labels: monthlySeries.map(({ month }) => getShortMonthLabel(month, locale)),
                datasets: [{
                  label: t("Spending"),
                  data: monthlySeries.map(({ amountCents }) => amountCents),
                  borderColor: "#5266d8",
                  backgroundColor: (context) => {
                    const { ctx, chartArea } = context.chart;
                    if (!chartArea) return "rgba(82, 102, 216, 0.12)";
                    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                    gradient.addColorStop(0, "rgba(82, 102, 216, 0.28)");
                    gradient.addColorStop(1, "rgba(82, 102, 216, 0.015)");
                    return gradient;
                  },
                  borderWidth: 3,
                  fill: true,
                  tension: 0.35,
                  pointRadius: monthlySeries.map(({ month }) => month === monthKey ? 5 : 3),
                  pointHoverRadius: 7,
                  pointHitRadius: 12,
                  pointBackgroundColor: monthlySeries.map(({ month }) =>
                    month === monthKey ? "#5266d8" : "#fff",
                  ),
                  pointBorderColor: "#5266d8",
                  pointBorderWidth: 2.5,
                  pointHoverBorderWidth: 3,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 450, easing: "easeOutQuart" },
                interaction: { mode: "index", intersect: false },
                layout: { padding: { top: 8, right: 4, left: 4 } },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    titleColor: "#fff",
                    bodyColor: "#e2e8f0",
                    cornerRadius: 10,
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                      title: (items) => {
                        const month = monthlySeries[items[0]?.dataIndex ?? -1]?.month;
                        return month ? getMonthLabel(month, locale) : "";
                      },
                      label: (context) => formatTooltip(Number(context.raw)),
                    },
                  },
                },
                scales: {
                  x: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: { color: "#64748b", maxRotation: 0 },
                  },
                  y: {
                    beginAtZero: true,
                    border: { display: false },
                    grid: { color: "rgba(148, 163, 184, 0.16)" },
                    ticks: {
                      color: "#64748b",
                      maxTicksLimit: 5,
                      callback: (value) => formatTooltip(Number(value)),
                    },
                  },
                },
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
