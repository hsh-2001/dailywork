"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChartNoAxesCombined, Eye, EyeOff } from "lucide-react";
import { Pie } from "react-chartjs-2";
import "chart.js/auto";
import { useBonusCalculationSettings } from "@/modules/overtime/hooks/bonus-calculation-settings.hook";
import { useSalarySettings } from "@/modules/overtime/hooks/salary-settings.hook";
import recordService from "@/modules/overtime/services/record.service";
import { calculateRecordBonus, formatBonusMoney } from "@/utils/bonus-estimate";
import { APP_TZ } from "@/utils/datetime";
import { useLanguage } from "@/i18n/LanguageProvider";
import ChartSkeleton from "@/components/ChartSkeleton";

const PAGE_SIZE = 100;
const MONTH_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#f43f5e", "#8b5cf6"];

function getLastSixMonths(language: "en" | "km") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const year = getPart("year");
  const month = getPart("month");
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - 5 + index, 1));
    return {
      key: date.toISOString().slice(0, 7),
      date: date.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date),
    };
  });
  const dateTo = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);

  return { months, dateFrom: months[0].date, dateTo };
}

type MonthlyBonusChartProps = {
  amountVisible: boolean;
  onToggleAmountVisibility: () => void;
};

export default function MonthlyBonusChart({
  amountVisible,
  onToggleAmountVisibility,
}: MonthlyBonusChartProps) {
  const { t, language } = useLanguage();
  const range = useMemo(() => getLastSixMonths(language), [language]);
  const recordsQuery = useQuery({
    queryKey: ["ot-records", "monthly-bonus-chart", range.dateFrom, range.dateTo],
    enabled: amountVisible,
    queryFn: async () => {
      const firstPage = await recordService.getRecords({
        page: 1,
        pageSize: PAGE_SIZE,
        dateFrom: range.dateFrom,
        dateTo: range.dateTo,
      });
      const remainingPages = await Promise.all(
        Array.from(
          { length: Math.max(0, firstPage.pagination.totalPages - 1) },
          (_, index) =>
            recordService.getRecords({
              page: index + 2,
              pageSize: PAGE_SIZE,
              dateFrom: range.dateFrom,
              dateTo: range.dateTo,
            }),
        ),
      );
      return [firstPage, ...remainingPages].flatMap((page) => page.data);
    },
  });
  const salaryQuery = useSalarySettings(amountVisible);
  const calculationQuery = useBonusCalculationSettings(amountVisible);
  const salary = salaryQuery.data?.data.find((setting) => setting.currency === "USD");
  const settings = calculationQuery.data?.data;
  const rates = useMemo(() => ({
    weekday: settings?.weekdayMultiplier ?? 1,
    normalHoliday: settings?.normalHolidayMultiplier ?? 2,
    weekend: settings?.weekendMultiplier ?? 2,
    specialDay: settings?.specialDayMultiplier ?? 2,
  }), [
    settings?.weekdayMultiplier,
    settings?.normalHolidayMultiplier,
    settings?.weekendMultiplier,
    settings?.specialDayMultiplier,
  ]);
  const workingDays = settings?.workingDaysPerMonth ?? 22;
  const hoursPerWorkday = settings?.hoursPerWorkday ?? 8;
  const hourlyRate = salary && workingDays > 0 && hoursPerWorkday > 0
    ? salary.monthlySalary / workingDays / hoursPerWorkday
    : 0;
  const monthlyAmounts = useMemo(() => {
    const amountsByMonth = new Map(range.months.map(({ key }) => [key, 0]));
    for (const record of recordsQuery.data ?? []) {
      const key = record.workDate.slice(0, 7);
      if (!amountsByMonth.has(key)) continue;
      const weightedMinutes = calculateRecordBonus(record, rates).multiplied;
      const grossBonus = (weightedMinutes * hourlyRate) / 60;
      amountsByMonth.set(
        key,
        (amountsByMonth.get(key) ?? 0) + grossBonus * (1 - (salary?.taxRate ?? 0) / 100),
      );
    }
    return range.months.map((month) => ({
      ...month,
      amount: amountsByMonth.get(month.key) ?? 0,
    }));
  }, [range.months, recordsQuery.data, rates, hourlyRate, salary?.taxRate]);
  const totalBonus = monthlyAmounts.reduce((total, month) => total + month.amount, 0);
  const isLoading = recordsQuery.isLoading || salaryQuery.isLoading || calculationQuery.isLoading;
  const isError = recordsQuery.isError || salaryQuery.isError || calculationQuery.isError;
  const percentFormatter = new Intl.NumberFormat(language === "km" ? "km-KH" : "en", {
    style: "percent",
    maximumFractionDigits: 0,
  });

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/2.5">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5 sm:py-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-indigo-50 to-violet-100 text-indigo-700 ring-1 ring-inset ring-indigo-100/80">
            <ChartNoAxesCombined size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t("Monthly OT budget")}</h2>
            <p className="mt-1 text-xs text-slate-500">{t("OT budget distribution for the last six months")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-right text-base font-bold tabular-nums tracking-tight text-slate-900">
            {!amountVisible
              ? "••••••"
              : isLoading
                ? "—"
                : isError || !salary || salary.monthlySalary <= 0
                  ? t("Unavailable")
                  : formatBonusMoney(totalBonus, "USD")}
          </p>
          <button
            type="button"
            aria-label={t(amountVisible ? "Hide OT budget amount" : "Show OT budget amount")}
            aria-pressed={amountVisible}
            onClick={onToggleAmountVisibility}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
          >
            {amountVisible
              ? <EyeOff size={16} aria-hidden="true" />
              : <Eye size={16} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {!amountVisible ? (
        <div className="mx-4 mb-4 flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center sm:mx-5 sm:mb-5">
          <Eye size={22} className="text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-700">{t("OT budget amounts are hidden")}</p>
          <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">{t("Show OT budget amount to view monthly history")}</p>
        </div>
      ) : isError ? (
        <p className="px-4 py-10 text-center text-sm text-slate-500">{t("Couldn't load monthly OT budget history.")}</p>
      ) : isLoading ? (
        <div className="grid gap-5 border-t border-slate-100 px-4 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(16rem,0.85fr)_minmax(0,1.15fr)] lg:items-center">
          <ChartSkeleton variant="donut" className="h-56" label={t("Loading monthly OT budget chart")} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
            {range.months.map(({ key }) => (
              <div key={key} className="animate-pulse rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-slate-200" /><span className="h-2 w-16 rounded bg-slate-200" /></div>
                <div className="mt-3 h-4 w-24 max-w-full rounded bg-slate-200" />
                <div className="mt-2 h-2 w-10 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      ) : !salary || salary.monthlySalary <= 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
          <p className="text-sm text-slate-600">{t("Set salary to see your monthly OT budget history.")}</p>
          <Link href="/settings/salary" className="mt-2 text-sm font-semibold text-indigo-700 underline underline-offset-2">
            {t("Set salary")}
          </Link>
        </div>
      ) : totalBonus <= 0 ? (
        <p className="px-4 py-10 text-center text-sm text-slate-500">{t("No OT budget recorded in the last six months.")}</p>
      ) : (
        <div className="grid items-center gap-5 border-t border-slate-100 px-4 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(16rem,0.85fr)_minmax(0,1.15fr)]">
          <div className="mx-auto h-56 w-full max-w-72">
            <Pie
              role="img"
              aria-label={t("OT budget distribution for the last six months")}
              data={{
                labels: monthlyAmounts.map((month) => month.label),
                datasets: [{
                  data: monthlyAmounts.map((month) => month.amount),
                  backgroundColor: MONTH_COLORS,
                  borderColor: "#fff",
                  borderWidth: 4,
                  hoverOffset: 8,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 450, easing: "easeOutQuart" },
                layout: { padding: 8 },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    titleColor: "#fff",
                    bodyColor: "#e2e8f0",
                    cornerRadius: 12,
                    padding: 11,
                    callbacks: {
                      label: (context) => {
                        const share = totalBonus > 0 ? Number(context.parsed) / totalBonus : 0;
                        return `${formatBonusMoney(Number(context.parsed), "USD")} · ${percentFormatter.format(share)}`;
                      },
                    },
                  },
                },
              }}
            />
          </div>
          <ul aria-label={t("OT budget distribution for the last six months")} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
            {monthlyAmounts.map((month, index) => (
              <li key={month.key} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: MONTH_COLORS[index] }} aria-hidden="true" />
                  <span className="truncate text-xs font-medium text-slate-600">{month.label}</span>
                </div>
                <p className="mt-2 truncate text-sm font-bold tabular-nums text-slate-900">{formatBonusMoney(month.amount, "USD")}</p>
                <p className="mt-0.5 text-[10px] font-medium tabular-nums text-slate-500">
                  {percentFormatter.format(month.amount / totalBonus)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
