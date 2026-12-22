"use client";

import { useDailyTrackingSummary } from "@/hooks/daily-tracking-summary.hook";
import { useLanguage } from "@/i18n/LanguageProvider";

const formatNumber = (value: number) => new Intl.NumberFormat().format(value);

export default function DailyTrackingChart() {
  const { t, language } = useLanguage();
  const query = useDailyTrackingSummary();
  const days = query.data?.data ?? [];
  const metrics = [
    {
      key: "waterMl",
      label: "Water",
      unit: "mL",
      color: "#0ea5e9",
      value: (day: (typeof days)[number]) => day.waterMl,
    },
    {
      key: "eyeBreaks",
      label: "Eye breaks",
      unit: "",
      color: "#8b5cf6",
      value: (day: (typeof days)[number]) => day.eyeBreaks,
    },
    {
      key: "movementMinutes",
      label: "Movement",
      unit: "min",
      color: "#10b981",
      value: (day: (typeof days)[number]) => day.movementMinutes,
    },
  ];
  const weekday = (date: string) => new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025]">
      <div className="px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
        <h2 className="text-sm font-semibold text-slate-900">{t("Daily Tracking")}</h2>
        <p className="mt-1 text-xs text-slate-500">{t("Your activity over the last 7 days")}</p>
      </div>

      {query.isError ? (
        <p className="px-4 py-8 text-center text-sm text-slate-500">{t("Couldn't load daily tracking history.")}</p>
      ) : query.isLoading ? (
        <div className="space-y-4 px-4 pb-5" aria-label={t("Loading daily tracking chart")}>
          {metrics.map(({ key }) => <div key={key} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 px-4 pb-2 sm:px-5">
          {metrics.map((metric) => {
            const total = days.reduce((sum, day) => sum + metric.value(day), 0);
            const maxValue = Math.max(1, ...days.map(metric.value));
            return (
              <div key={metric.key} className="py-3">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-600">{t(metric.label)}</p>
                  <p className="text-xs font-semibold tabular-nums text-slate-800">
                    {formatNumber(total)} {metric.unit && <span className="font-normal text-slate-500">{metric.unit}</span>}
                  </p>
                </div>
                <svg role="img" aria-label={t(`${metric.label} for the last seven days`)} viewBox="0 0 350 54" className="h-11 w-full">
                  {days.map((day, index) => {
                    const value = Math.max(0, metric.value(day));
                    const height = value === 0 ? 2 : Math.max(5, (value / maxValue) * 34);
                    const x = 38 + index * 42;
                    return <g key={day.date}>
                      <title>{`${weekday(day.date)}: ${formatNumber(value)} ${metric.unit}`}</title>
                      <rect x={x} y="4" width="24" height="36" rx="7" fill="#f1f5f9" />
                      <rect x={x} y={40 - height} width="24" height={height} rx="7" fill={metric.color} opacity={index === days.length - 1 ? 1 : 0.72} />
                    </g>;
                  })}
                </svg>
              </div>
            );
          })}
          <div className="grid grid-cols-7 pb-2 pt-1" aria-hidden="true">
            {days.map((day, index) => <span key={day.date} className={`text-center text-[9px] sm:text-[10px] ${index === days.length - 1 ? "font-semibold text-indigo-700" : "text-slate-500"}`}>{weekday(day.date)}</span>)}
          </div>
        </div>
      )}
    </section>
  );
}
