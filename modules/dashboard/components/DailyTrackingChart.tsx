"use client";

import { useDailyTrackingSummary } from "@/modules/daily-tracking/hooks/daily-tracking-summary.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import { Activity, Droplets, Eye } from "lucide-react";
import { Line } from "react-chartjs-2";
import ChartSkeleton from "@/components/ChartSkeleton";
import "chart.js/auto";

const formatNumber = (value: number) => new Intl.NumberFormat().format(value);

export default function DailyTrackingChart() {
  const { t, language } = useLanguage();
  const query = useDailyTrackingSummary();
  const days = query.data?.data ?? [];
  const waterDays = (query.data?.waterDays ?? []).map((day) => ({
    ...day,
    eyeBreaks: 0,
    movementMinutes: 0,
  }));
  const metrics = [
    {
      key: "waterMl",
      label: "Water",
      unit: "mL",
      color: "#0ea5e9",
      tint: "#e0f2fe",
      icon: Droplets,
      value: (day: (typeof days)[number]) => day.waterMl,
    },
    {
      key: "eyeBreaks",
      label: "Eye breaks",
      unit: "",
      color: "#8b5cf6",
      tint: "#f3e8ff",
      icon: Eye,
      value: (day: (typeof days)[number]) => day.eyeBreaks,
    },
    {
      key: "movementMinutes",
      label: "Movement",
      unit: "min",
      color: "#10b981",
      tint: "#d1fae5",
      icon: Activity,
      value: (day: (typeof days)[number]) => day.movementMinutes,
    },
  ];
  const weekday = (date: string) => new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/2.5">
      <div className="flex items-center gap-3 px-4 pb-4 pt-4 sm:px-5 sm:pt-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-emerald-50 to-sky-50 text-emerald-700 ring-1 ring-inset ring-emerald-100/80">
          <Activity size={18} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{t("Daily Tracking")}</h2>
          <p className="mt-1 text-xs text-slate-500">{t("Your activity over the last 7 days")}</p>
        </div>
      </div>

      {query.isError ? (
        <p className="px-4 py-8 text-center text-sm text-slate-500">{t("Couldn't load daily tracking history.")}</p>
      ) : query.isLoading ? (
        <div className="space-y-3 px-4 pb-4 sm:px-5" role="status" aria-label={t("Loading daily tracking chart")}>
          {metrics.map(({ key, label, color, tint, icon: Icon }) => (
            <div key={key} className="grid h-24 grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3 sm:grid-cols-[minmax(0,8rem)_minmax(0,1fr)] sm:gap-4 sm:p-4">
              <div className="animate-pulse">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: tint, color }}><Icon size={17} aria-hidden="true" /></span>
                  <span className="h-3 w-16 rounded bg-slate-200" />
                </div>
                <span className="mt-3 block h-5 w-20 rounded bg-slate-200" />
              </div>
              <ChartSkeleton variant="line" className="h-full min-w-0" label={t(`Loading ${label} chart`)} />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3 px-4 pb-4 sm:px-5 sm:pb-5">
          {metrics.map((metric) => {
            const metricDays = metric.key === "waterMl" ? waterDays : days;
            const total = metricDays.reduce((sum, day) => sum + metric.value(day), 0);
            const maxValue = Math.max(1, ...metricDays.map(metric.value)) * 1.2;
            const Icon = metric.icon;
            return (
              <article key={metric.key} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-slate-100 bg-linear-to-br from-white to-slate-50/80 p-3 shadow-sm shadow-slate-900/[0.025] sm:grid-cols-[minmax(0,8rem)_minmax(0,1fr)] sm:gap-4 sm:p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-white/80" style={{ backgroundColor: metric.tint, color: metric.color }}>
                      <Icon size={17} strokeWidth={2.2} aria-hidden="true" />
                    </span>
                    <p className="text-sm font-semibold leading-tight text-slate-700">{t(metric.label)}</p>
                  </div>
                  <p className="mt-2 text-lg font-bold tabular-nums tracking-tight text-slate-900">
                    {formatNumber(total)}{metric.unit && <span className="ml-1 text-xs font-semibold tracking-normal text-slate-500">{metric.unit}</span>}
                  </p>
                </div>
                <div className="min-w-0">
                  <div className="h-14 w-full">
                    <Line
                      role="img"
                      aria-label={`${t(metric.label)}: ${formatNumber(total)} ${metric.unit}`}
                      data={{
                        labels: metricDays.map((day) => weekday(day.date)),
                        datasets: [{
                          data: metricDays.map(metric.value),
                          backgroundColor: (context) => {
                            const { ctx, chartArea } = context.chart;
                            if (!chartArea) return `${metric.color}22`;
                            const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                            gradient.addColorStop(0, `${metric.color}38`);
                            gradient.addColorStop(1, `${metric.color}03`);
                            return gradient;
                          },
                          borderColor: metric.color,
                          borderWidth: 2.5,
                          fill: true,
                          tension: 0.38,
                          pointRadius: (context) => context.dataIndex === metricDays.length - 1 ? 3.5 : 0,
                          pointHoverRadius: 4,
                          pointHitRadius: 8,
                          pointBackgroundColor: metric.color,
                          pointBorderColor: "#fff",
                          pointBorderWidth: 2,
                        }],
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        animation: { duration: 450, easing: "easeOutQuart" },
                        interaction: { mode: "index", intersect: false },
                        layout: { padding: { top: 4, right: 2, left: 2, bottom: 0 } },
                        plugins: {
                          legend: { display: false },
                          tooltip: {
                            backgroundColor: "rgba(15, 23, 42, 0.94)",
                            titleColor: "#fff",
                            bodyColor: "#e2e8f0",
                            cornerRadius: 10,
                            padding: 10,
                            displayColors: false,
                            yAlign: "bottom",
                            callbacks: {
                              label: (context) => `${formatNumber(Number(context.raw))}${metric.unit ? ` ${metric.unit}` : ""} · ${t(metric.label)}`,
                            },
                          },
                        },
                        scales: {
                          x: { display: false, grid: { display: false }, border: { display: false } },
                          y: { display: false, min: 0, max: maxValue, grid: { display: false }, border: { display: false } },
                        },
                      }}
                    />
                  </div>
                  <div className="mt-1 grid grid-cols-7 gap-x-1" aria-hidden="true">
                    {metricDays.map((day, index) => <span key={day.date} className={`min-w-0 text-center text-[9px] leading-4 sm:text-[10px] ${index === metricDays.length - 1 ? "font-semibold text-indigo-700" : "text-slate-400"}`}>{weekday(day.date)}</span>)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
