"use client";

import { useMemo } from "react";
import { Line } from "react-chartjs-2";
import "chart.js/auto";
import { Clock } from "lucide-react";
import { useRecords } from "@/hooks/record.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import { APP_TZ } from "@/utils/datetime";

function getLastSevenDays(language: "en" | "km") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const today = new Date(Date.UTC(getPart("year"), getPart("month") - 1, getPart("day")));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - 6 + index);
    return {
      date: date.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", {
        weekday: "short",
        timeZone: "UTC",
      }).format(date),
    };
  });
}

const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

export default function WeeklyWorkChart() {
  const { t, language } = useLanguage();
  const days = useMemo(() => getLastSevenDays(language), [language]);
  const query = useRecords({ page: 1, pageSize: 100, dateFrom: days[0].date, dateTo: days[6].date });
  const totals = days.map(({ date, label }) => {
    const minutes = (query.data?.data ?? [])
      .filter((record) => record.workDate === date)
      .reduce((total, record) => total + (record.totalMinutes ?? 0), 0);
    return { date, label, minutes, hours: minutes / 60 };
  });
  const weeklyMinutes = totals.reduce((total, day) => total + day.minutes, 0);
  const maximumHours = Math.max(4, Math.ceil(Math.max(...totals.map((day) => day.minutes / 60)) / 2) * 2);

  return (
    <section className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/2.5">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5 sm:pt-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-indigo-50 to-violet-100 text-indigo-700 ring-1 ring-inset ring-indigo-100/80">
            <Clock size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t("Work hours")}</h2>
            <p className="mt-1 text-xs text-slate-500">{t("Daily hours over the last 7 days")}</p>
          </div>
        </div>
        <div className="rounded-xl bg-indigo-50/80 px-3 py-2 text-right ring-1 ring-inset ring-indigo-100/80">
          <p className="text-base font-bold tabular-nums tracking-tight text-indigo-950">
            {query.isLoading ? "—" : formatDuration(weeklyMinutes)}
          </p>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600">{t("this week")}</p>
        </div>
      </div>

      {query.isError ? (
        <p className="px-4 py-10 text-center text-sm text-slate-500">{t("Couldn't load weekly work hours.")}</p>
      ) : query.isLoading ? (
        <div className="flex h-56 items-end gap-3 px-5 pb-7 pt-6" aria-label={t("Loading work hours chart")}>
          {days.map(({ date }, index) => <div key={date} className="flex-1 animate-pulse rounded-t-lg bg-slate-100" style={{ height: `${38 + ((index * 31) % 49)}%` }} />)}
        </div>
      ) : (
        <div className="relative min-h-56 flex-1 px-2 pb-3 pt-2 sm:px-4">
          <Line
            role="img"
            aria-label={t("Daily hours over the last 7 days")}
            data={{
              labels: totals.map((day) => day.label),
              datasets: [{
                data: totals.map((day) => day.hours),
                backgroundColor: (context) => {
                  const { ctx, chartArea } = context.chart;
                  if (!chartArea) return "rgba(99, 102, 241, 0.12)";
                  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                  gradient.addColorStop(0, "rgba(99, 102, 241, 0.24)");
                  gradient.addColorStop(1, "rgba(99, 102, 241, 0.015)");
                  return gradient;
                },
                borderColor: "#6366f1",
                borderWidth: 3,
                fill: true,
                tension: 0.35,
                pointRadius: (context) => context.dataIndex === totals.length - 1 ? 5 : 3,
                pointHoverRadius: 7,
                pointHitRadius: 10,
                pointBackgroundColor: (context) => context.dataIndex === totals.length - 1 ? "#4f46e5" : "#fff",
                pointBorderColor: (context) => context.dataIndex === totals.length - 1 ? "#4f46e5" : "#818cf8",
                pointBorderWidth: 2,
              }],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              animation: { duration: 650, easing: "easeOutQuart" },
              interaction: { mode: "index", intersect: false },
              layout: { padding: { top: 14, right: 8, left: 0, bottom: 0 } },
              plugins: {
                legend: { display: false },
                tooltip: {
                  backgroundColor: "rgba(15, 23, 42, 0.94)",
                  titleColor: "#fff",
                  bodyColor: "#e2e8f0",
                  cornerRadius: 12,
                  padding: 11,
                  displayColors: false,
                  callbacks: {
                    label: (context) => `${formatDuration(Math.round(Number(context.raw) * 60))} · ${t("Work hours")}`,
                  },
                },
              },
              scales: {
                x: {
                  grid: { display: false },
                  border: { display: false },
                  ticks: {
                    color: (context) => context.index === totals.length - 1 ? "#4f46e5" : "#64748b",
                    font: { size: 11 },
                    padding: 10,
                  },
                },
                y: {
                  min: 0,
                  max: maximumHours,
                  grid: { color: "rgba(148, 163, 184, 0.16)", tickBorderDash: [4, 5], drawTicks: false },
                  border: { display: false },
                  ticks: {
                    maxTicksLimit: 5,
                    color: "#94a3b8",
                    font: { size: 10 },
                    padding: 9,
                    callback: (value) => `${value}h`,
                  },
                },
              },
            }}
          />
        </div>
      )}
    </section>
  );
}
